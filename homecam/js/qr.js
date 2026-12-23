/* Zero-dependency QR Code Generator (Byte Mode, ECC Level M, Versions 1-10) */
(function (global) {
  'use strict';

  const GF_EXP = new Uint8Array(512);
  const GF_LOG = new Uint8Array(256);
  (function initGF() {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      GF_EXP[i] = x;
      GF_LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
  })();

  function gfMul(a, b) {
    return a === 0 || b === 0 ? 0 : GF_EXP[GF_LOG[a] + GF_LOG[b]];
  }

  function rsGeneratorPoly(deg) {
    let poly = [1];
    for (let i = 0; i < deg; i++) {
      const next = new Array(poly.length + 1).fill(0);
      const factor = GF_EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    return poly;
  }

  function rsEncode(data, ecLen) {
    const gen = rsGeneratorPoly(ecLen);
    const out = new Uint8Array(data.length + ecLen);
    out.set(data);
    for (let i = 0; i < data.length; i++) {
      const coef = out[i];
      if (coef !== 0) {
        for (let j = 0; j < gen.length; j++) {
          out[i + j] ^= gfMul(gen[j], coef);
        }
      }
    }
    return out.slice(data.length);
  }

  // [version]: [totalDataCodewords, ecPerBlock, [[numBlocks, dataCwPerBlock], ...], alignmentPositions]
  // ECC Level M
  const VERSIONS_M = {
    1:  [16,  10, [[1, 16]], []],
    2:  [28,  16, [[1, 28]], [6, 18]],
    3:  [44,  26, [[1, 44]], [6, 22]],
    4:  [64,  18, [[2, 32]], [6, 26]],
    5:  [86,  24, [[2, 43]], [6, 30]],
    6:  [108, 16, [[4, 27]], [6, 34]],
    7:  [124, 18, [[4, 31]], [6, 22, 38]],
    8:  [154, 22, [[2, 38], [2, 39]], [6, 24, 42]],
    9:  [182, 22, [[3, 36], [2, 37]], [6, 26, 46]],
    10: [216, 26, [[4, 43], [1, 44]], [6, 28, 50]]
  };

  // Format info for ECC Level M (00) + mask 0..7, precomputed with BCH(15,5) & XOR 0x5412
  const FORMAT_M = [
    0x5412, 0x5125, 0x5e7c, 0x5b4b,
    0x45f9, 0x40ce, 0x4f97, 0x4aa0
  ];

  // Version info for versions 7..10 (BCH(18,6))
  const VERSION_BITS = {
    7:  0x07c94,
    8:  0x085bc,
    9:  0x09a99,
    10: 0x0a4d3
  };

  function encodeQR(text) {
    const bytes = new TextEncoder().encode(text);
    let ver = 0;
    for (let v = 1; v <= 10; v++) {
      const cap = VERSIONS_M[v][0];
      const headerBits = 4 + (v <= 9 ? 8 : 16);
      if (Math.ceil((headerBits + bytes.length * 8) / 8) <= cap) {
        ver = v;
        break;
      }
    }
    if (!ver) throw new Error('Text too long for QR v1-10');

    const [totalData, ecLen, groups, alignPos] = VERSIONS_M[ver];
    const bits = [];
    const pushBits = (val, len) => {
      for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
    };

    // Byte mode indicator (0100)
    pushBits(0b0100, 4);
    pushBits(bytes.length, ver <= 9 ? 8 : 16);
    for (const b of bytes) pushBits(b, 8);

    const maxBits = totalData * 8;
    const term = Math.min(4, maxBits - bits.length);
    pushBits(0, term);
    while (bits.length % 8 !== 0) bits.push(0);

    const dataCw = [];
    for (let i = 0; i < bits.length; i += 8) {
      let b = 0;
      for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
      dataCw.push(b);
    }
    const padBytes = [0xec, 0x11];
    let pi = 0;
    while (dataCw.length < totalData) {
      dataCw.push(padBytes[pi & 1]);
      pi++;
    }

    // Split into blocks & compute ECC
    const blocks = [];
    const ecBlocks = [];
    let offset = 0;
    for (const [count, cwLen] of groups) {
      for (let i = 0; i < count; i++) {
        const blk = dataCw.slice(offset, offset + cwLen);
        offset += cwLen;
        blocks.push(blk);
        ecBlocks.push(rsEncode(blk, ecLen));
      }
    }

    // Interleave data and EC codewords
    const finalCw = [];
    const maxDataLen = Math.max(...blocks.map(b => b.length));
    for (let i = 0; i < maxDataLen; i++) {
      for (const blk of blocks) if (i < blk.length) finalCw.push(blk[i]);
    }
    for (let i = 0; i < ecLen; i++) {
      for (const ec of ecBlocks) finalCw.push(ec[i]);
    }

    const size = ver * 4 + 17;
    const mat = Array.from({ length: size }, () => new Int8Array(size)); // 0 empty, 1 dark, -1 light
    const isFunc = Array.from({ length: size }, () => new Uint8Array(size));

    const setFunc = (r, c, dark) => {
      if (r < 0 || r >= size || c < 0 || c >= size) return;
      mat[r][c] = dark ? 1 : -1;
      isFunc[r][c] = 1;
    };

    const drawFinder = (r0, c0) => {
      for (let r = -1; r <= 7; r++) {
        for (let c = -1; c <= 7; c++) {
          const rr = r0 + r, cc = c0 + c;
          if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
          const inOuter = r >= 0 && r <= 6 && c >= 0 && c <= 6;
          const onBorder = r === 0 || r === 6 || c === 0 || c === 6;
          const inCore = r >= 2 && r <= 4 && c >= 2 && c <= 4;
          setFunc(rr, cc, inOuter && (onBorder || inCore));
        }
      }
    };

    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    // Alignment patterns
    for (const r of alignPos) {
      for (const c of alignPos) {
        if ((r < 9 && c < 9) || (r < 9 && c > size - 9) || (r > size - 9 && c < 9)) continue;
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
            setFunc(r + dr, c + dc, dark);
          }
        }
      }
    }

    // Timing patterns
    for (let i = 8; i < size - 8; i++) {
      if (!isFunc[6][i]) setFunc(6, i, i % 2 === 0);
      if (!isFunc[i][6]) setFunc(i, 6, i % 2 === 0);
    }

    // Dark module + reserve format areas
    setFunc(size - 8, 8, true);
    for (let i = 0; i < 9; i++) {
      if (!isFunc[8][i]) isFunc[8][i] = 1;
      if (!isFunc[i][8]) isFunc[i][8] = 1;
    }
    for (let i = size - 8; i < size; i++) {
      isFunc[8][i] = 1;
      isFunc[i][8] = 1;
    }

    // Version info (v >= 7)
    if (ver >= 7) {
      const vb = VERSION_BITS[ver];
      for (let i = 0; i < 18; i++) {
        const bit = ((vb >>> i) & 1) === 1;
        const r = Math.floor(i / 3);
        const c = size - 11 + (i % 3);
        setFunc(r, c, bit);
        setFunc(c, r, bit);
      }
    }

    // Place data bits
    const dataBits = [];
    for (const cw of finalCw) {
      for (let b = 7; b >= 0; b--) dataBits.push((cw >>> b) & 1);
    }

    let bitIdx = 0;
    let upward = true;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let vert = 0; vert < size; vert++) {
        const r = upward ? size - 1 - vert : vert;
        for (let j = 0; j < 2; j++) {
          const c = right - j;
          if (!isFunc[r][c]) {
            const bit = bitIdx < dataBits.length ? dataBits[bitIdx++] : 0;
            mat[r][c] = bit ? 1 : -1;
          }
        }
      }
      upward = !upward;
    }

    const maskFns = [
      (r, c) => (r + c) % 2 === 0,
      (r, c) => r % 2 === 0,
      (r, c) => c % 3 === 0,
      (r, c) => (r + c) % 3 === 0,
      (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
      (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
      (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
      (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0
    ];

    const applyMaskAndFormat = (maskIdx) => {
      const m = mat.map(row => new Int8Array(row));
      const fn = maskFns[maskIdx];
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          if (!isFunc[r][c] && fn(r, c)) m[r][c] = -m[r][c];
        }
      }
      const fmt = FORMAT_M[maskIdx];
      const setFmt = (r, c, bit) => { m[r][c] = bit ? 1 : -1; };
      for (let i = 0; i < 6; i++) setFmt(i, 8, (fmt >>> i) & 1);
      setFmt(7, 8, (fmt >>> 6) & 1);
      setFmt(8, 8, (fmt >>> 7) & 1);
      setFmt(8, 7, (fmt >>> 8) & 1);
      for (let i = 9; i < 15; i++) setFmt(8, 14 - i, (fmt >>> i) & 1);

      for (let i = 0; i < 8; i++) setFmt(8, size - 1 - i, (fmt >>> i) & 1);
      for (let i = 8; i < 15; i++) setFmt(size - 15 + i, 8, (fmt >>> i) & 1);
      return m;
    };

    const scoreMatrix = (m) => {
      let penalty = 0;
      for (let r = 0; r < size; r++) {
        let run = 1;
        for (let c = 1; c < size; c++) {
          if (m[r][c] === m[r][c - 1]) {
            run++;
            if (run === 5) penalty += 3;
            else if (run > 5) penalty += 1;
          } else run = 1;
        }
      }
      for (let c = 0; c < size; c++) {
        let run = 1;
        for (let r = 1; r < size; r++) {
          if (m[r][c] === m[r - 1][c]) {
            run++;
            if (run === 5) penalty += 3;
            else if (run > 5) penalty += 1;
          } else run = 1;
        }
      }
      for (let r = 0; r < size - 1; r++) {
        for (let c = 0; c < size - 1; c++) {
          const v = m[r][c];
          if (v === m[r][c + 1] && v === m[r + 1][c] && v === m[r + 1][c + 1]) penalty += 3;
        }
      }
      return penalty;
    };

    let best = null;
    let bestScore = Infinity;
    for (let k = 0; k < 8; k++) {
      const candidate = applyMaskAndFormat(k);
      const sc = scoreMatrix(candidate);
      if (sc < bestScore) {
        bestScore = sc;
        best = candidate;
      }
    }
    return { size, matrix: best };
  }

  function renderToCanvas(canvas, text, opts) {
    const options = Object.assign({ fg: '#4A3525', bg: '#FFFFFF', quiet: 3 }, opts);
    const { size, matrix } = encodeQR(text);
    const total = size + options.quiet * 2;
    const w = canvas.width;
    const h = canvas.height;
    const cell = Math.floor(Math.min(w, h) / total);
    const padX = Math.floor((w - cell * total) / 2);
    const padY = Math.floor((h - cell * total) / 2);

    const ctx = canvas.getContext('2d');
    ctx.fillStyle = options.bg;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = options.fg;

    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (matrix[r][c] === 1) {
          const x = padX + (c + options.quiet) * cell;
          const y = padY + (r + options.quiet) * cell;
          ctx.fillRect(x, y, cell, cell);
        }
      }
    }
    return { size };
  }

  global.HomeCamQR = { encodeQR, renderToCanvas };
})(window);
