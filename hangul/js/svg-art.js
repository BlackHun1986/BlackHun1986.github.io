/* 자체 제작 파스텔 동화풍 SVG 일러스트 (초급 30 + 중급 22 + 고급 14 = 66종) */
(function (global) {
  function wrap(inner, bg = "#FFF8EC") {
    return `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" role="img" aria-hidden="true">
      <rect x="4" y="4" width="112" height="112" rx="26" fill="${bg}"/>
      ${inner}
    </svg>`;
  }

  const ART = {
    /* ===== 초급반 30 ===== */
    "나비": wrap(`
      <ellipse cx="38" cy="46" rx="22" ry="18" transform="rotate(-20 38 46)" fill="#FFD166" stroke="#E89E25" stroke-width="2.5"/>
      <ellipse cx="82" cy="46" rx="22" ry="18" transform="rotate(20 82 46)" fill="#FFD166" stroke="#E89E25" stroke-width="2.5"/>
      <ellipse cx="42" cy="74" rx="16" ry="14" transform="rotate(15 42 74)" fill="#FF9F6E" stroke="#E06D3B" stroke-width="2.5"/>
      <ellipse cx="78" cy="74" rx="16" ry="14" transform="rotate(-15 78 74)" fill="#FF9F6E" stroke="#E06D3B" stroke-width="2.5"/>
      <circle cx="35" cy="44" r="6" fill="#FFF3C4"/><circle cx="85" cy="44" r="6" fill="#FFF3C4"/>
      <rect x="55" y="36" width="10" height="48" rx="5" fill="#5D4037"/>
      <circle cx="60" cy="34" r="7" fill="#5D4037"/>
      <path d="M56 28 Q48 16 42 20" fill="none" stroke="#5D4037" stroke-width="2.5" stroke-linecap="round"/>
      <path d="M64 28 Q72 16 78 20" fill="none" stroke="#5D4037" stroke-width="2.5" stroke-linecap="round"/>
      <circle cx="42" cy="20" r="3" fill="#FF6B6B"/><circle cx="78" cy="20" r="3" fill="#FF6B6B"/>
    `, "#FFF7E8"),

    "사과": wrap(`
      <path d="M60 32 C42 24 24 40 26 64 C28 86 44 98 60 94 C76 98 92 86 94 64 C96 40 78 24 60 32 Z" fill="#FF5C5C" stroke="#D93838" stroke-width="2.5"/>
      <path d="M60 32 Q62 18 70 15" fill="none" stroke="#795548" stroke-width="4" stroke-linecap="round"/>
      <path d="M62 26 Q78 16 86 28 Q74 36 62 26 Z" fill="#63C776" stroke="#3D9A50" stroke-width="2"/>
      <ellipse cx="43" cy="52" rx="6" ry="12" transform="rotate(-18 43 52)" fill="#FF9494" opacity="0.7"/>
      <circle cx="48" cy="64" r="3" fill="#4A2020"/><circle cx="72" cy="64" r="3" fill="#4A2020"/>
      <path d="M54 72 Q60 78 66 72" fill="none" stroke="#4A2020" stroke-width="2.5" stroke-linecap="round"/>
    `, "#FFF0F0"),

    "바나나": wrap(`
      <path d="M26 78 C42 96 86 88 94 42 C95 34 89 28 85 32 C76 58 50 74 28 68 C22 66 20 72 26 78 Z" fill="#FFE066" stroke="#E0A800" stroke-width="2.5"/>
      <path d="M36 82 C54 96 90 82 96 44" fill="none" stroke="#FFF3B0" stroke-width="4" stroke-linecap="round"/>
      <rect x="85" y="24" width="8" height="10" rx="3" transform="rotate(15 89 29)" fill="#8D6E63"/>
      <circle cx="24" cy="73" r="3.5" fill="#8D6E63"/>
    `, "#FFFBE6"),

    "포도": wrap(`
      <path d="M60 18 L60 32" stroke="#795548" stroke-width="4" stroke-linecap="round"/>
      <path d="M60 26 Q78 16 84 28 Q72 36 60 26 Z" fill="#63C776" stroke="#3D9A50" stroke-width="2"/>
      <g fill="#9B6BFF" stroke="#6E40C9" stroke-width="2">
        <circle cx="44" cy="44" r="11"/><circle cx="60" cy="44" r="11"/><circle cx="76" cy="44" r="11"/>
        <circle cx="51" cy="60" r="11"/><circle cx="69" cy="60" r="11"/>
        <circle cx="55" cy="76" r="11"/><circle cx="65" cy="76" r="11"/>
        <circle cx="60" cy="90" r="10"/>
      </g>
      <g fill="#D1B8FF" opacity="0.7">
        <circle cx="40" cy="40" r="3"/><circle cx="56" cy="40" r="3"/><circle cx="72" cy="40" r="3"/>
        <circle cx="47" cy="56" r="3"/><circle cx="65" cy="56" r="3"/>
      </g>
    `, "#F6F0FF"),

    "오리": wrap(`
      <ellipse cx="64" cy="78" rx="30" ry="20" fill="#FFD94A" stroke="#E0A500" stroke-width="2.5"/>
      <circle cx="46" cy="46" r="19" fill="#FFD94A" stroke="#E0A500" stroke-width="2.5"/>
      <path d="M22 48 Q28 42 36 46 Q34 55 24 54 Q19 52 22 48 Z" fill="#FF8C42" stroke="#D96820" stroke-width="2"/>
      <circle cx="41" cy="42" r="3.2" fill="#3D2B1F"/>
      <circle cx="42" cy="41" r="1.1" fill="#FFF"/>
      <path d="M58 72 Q74 66 80 78 Q68 86 58 78 Z" fill="#FFCA28" stroke="#E0A500" stroke-width="2"/>
      <path d="M22 96 Q42 88 60 96 Q78 104 98 96" fill="none" stroke="#64C5EB" stroke-width="4" stroke-linecap="round"/>
    `, "#EAF9FF"),

    "사자": wrap(`
      <g fill="#E67E22" stroke="#B95A0B" stroke-width="2">
        <circle cx="60" cy="28" r="14"/><circle cx="82" cy="36" r="14"/><circle cx="90" cy="58" r="14"/>
        <circle cx="82" cy="80" r="14"/><circle cx="60" cy="88" r="14"/><circle cx="38" cy="80" r="14"/>
        <circle cx="30" cy="58" r="14"/><circle cx="38" cy="36" r="14"/>
      </g>
      <circle cx="40" cy="34" r="9" fill="#F8C471" stroke="#C78A28" stroke-width="2"/>
      <circle cx="80" cy="34" r="9" fill="#F8C471" stroke="#C78A28" stroke-width="2"/>
      <circle cx="60" cy="58" r="26" fill="#FBD17A" stroke="#C78A28" stroke-width="2.5"/>
      <circle cx="50" cy="53" r="3.5" fill="#3B2414"/><circle cx="70" cy="53" r="3.5" fill="#3B2414"/>
      <polygon points="55,61 65,61 60,67" fill="#6E3B18"/>
      <path d="M52 70 Q60 76 68 70" fill="none" stroke="#6E3B18" stroke-width="2.5" stroke-linecap="round"/>
    `, "#FFF5E6"),

    "하마": wrap(`
      <circle cx="38" cy="34" r="9" fill="#A68CC7" stroke="#7A5FA0" stroke-width="2.5"/>
      <circle cx="82" cy="34" r="9" fill="#A68CC7" stroke="#7A5FA0" stroke-width="2.5"/>
      <circle cx="60" cy="54" r="26" fill="#B59CD6" stroke="#7A5FA0" stroke-width="2.5"/>
      <ellipse cx="60" cy="74" rx="30" ry="20" fill="#CCB6E8" stroke="#7A5FA0" stroke-width="2.5"/>
      <circle cx="48" cy="48" r="3.5" fill="#2D223B"/><circle cx="72" cy="48" r="3.5" fill="#2D223B"/>
      <circle cx="47" cy="71" r="4" fill="#7A5FA0"/><circle cx="73" cy="71" r="4" fill="#7A5FA0"/>
      <rect x="46" y="84" width="7" height="7" rx="2" fill="#FFF" stroke="#7A5FA0" stroke-width="1.5"/>
      <rect x="67" y="84" width="7" height="7" rx="2" fill="#FFF" stroke="#7A5FA0" stroke-width="1.5"/>
    `, "#F6F1FF"),

    "고래": wrap(`
      <path d="M54 34 Q50 20 40 22" fill="none" stroke="#5BC0EB" stroke-width="3.5" stroke-linecap="round"/>
      <path d="M58 34 Q62 18 72 22" fill="none" stroke="#5BC0EB" stroke-width="3.5" stroke-linecap="round"/>
      <path d="M22 66 C22 42 54 36 74 48 C84 54 90 66 96 58 C100 52 106 54 102 64 C98 72 90 74 84 78 C72 88 22 90 22 66 Z" fill="#4DA8DA" stroke="#2874A6" stroke-width="2.5"/>
      <path d="M24 72 Q46 84 74 78 C64 88 30 88 24 72 Z" fill="#D6F0FF"/>
      <circle cx="38" cy="60" r="3.5" fill="#1B3A4B"/>
      <path d="M30 70 Q38 75 46 70" fill="none" stroke="#1B3A4B" stroke-width="2.2" stroke-linecap="round"/>
    `, "#E8F7FF"),

    "개구리": wrap(`
      <circle cx="40" cy="38" r="13" fill="#7AD968" stroke="#459E35" stroke-width="2.5"/>
      <circle cx="80" cy="38" r="13" fill="#7AD968" stroke="#459E35" stroke-width="2.5"/>
      <circle cx="40" cy="38" r="7" fill="#FFF"/><circle cx="80" cy="38" r="7" fill="#FFF"/>
      <circle cx="41" cy="38" r="3.5" fill="#222"/><circle cx="79" cy="38" r="3.5" fill="#222"/>
      <ellipse cx="60" cy="68" rx="34" ry="24" fill="#7AD968" stroke="#459E35" stroke-width="2.5"/>
      <ellipse cx="60" cy="76" rx="22" ry="12" fill="#D9F99D"/>
      <circle cx="36" cy="64" r="5" fill="#FF9EB5" opacity="0.7"/><circle cx="84" cy="64" r="5" fill="#FF9EB5" opacity="0.7"/>
      <path d="M44 66 Q60 78 76 66" fill="none" stroke="#2E6B23" stroke-width="3" stroke-linecap="round"/>
    `, "#EFFCE8"),

    "기린": wrap(`
      <line x1="50" y1="20" x2="50" y2="30" stroke="#A66B2C" stroke-width="3"/><circle cx="50" cy="18" r="4" fill="#A66B2C"/>
      <line x1="68" y1="20" x2="68" y2="30" stroke="#A66B2C" stroke-width="3"/><circle cx="68" cy="18" r="4" fill="#A66B2C"/>
      <rect x="49" y="54" width="20" height="50" rx="8" fill="#FFD166" stroke="#C98A1B" stroke-width="2.5"/>
      <ellipse cx="59" cy="40" rx="20" ry="16" fill="#FFD166" stroke="#C98A1B" stroke-width="2.5"/>
      <ellipse cx="38" cy="32" rx="7" ry="4" transform="rotate(-20 38 32)" fill="#FFD166" stroke="#C98A1B" stroke-width="2"/>
      <ellipse cx="80" cy="32" rx="7" ry="4" transform="rotate(20 80 32)" fill="#FFD166" stroke="#C98A1B" stroke-width="2"/>
      <circle cx="51" cy="37" r="3" fill="#3B2414"/><circle cx="67" cy="37" r="3" fill="#3B2414"/>
      <ellipse cx="59" cy="47" rx="10" ry="6" fill="#FFF0C2"/>
      <circle cx="56" cy="70" r="5" fill="#D47F2A"/><circle cx="63" cy="84" r="4.5" fill="#D47F2A"/><circle cx="55" cy="95" r="4" fill="#D47F2A"/>
    `, "#FFF9E6"),

    "버스": wrap(`
      <rect x="16" y="34" width="88" height="48" rx="12" fill="#FFD166" stroke="#D99B00" stroke-width="2.5"/>
      <rect x="16" y="64" width="88" height="8" fill="#FF8C42"/>
      <rect x="24" y="42" width="18" height="16" rx="4" fill="#B8ECFF" stroke="#4D96B8" stroke-width="2"/>
      <rect x="48" y="42" width="18" height="16" rx="4" fill="#B8ECFF" stroke="#4D96B8" stroke-width="2"/>
      <rect x="72" y="42" width="24" height="16" rx="4" fill="#B8ECFF" stroke="#4D96B8" stroke-width="2"/>
      <circle cx="34" cy="84" r="11" fill="#444"/><circle cx="34" cy="84" r="5" fill="#DDD"/>
      <circle cx="86" cy="84" r="11" fill="#444"/><circle cx="86" cy="84" r="5" fill="#DDD"/>
      <circle cx="98" cy="72" r="4" fill="#FFF3B0"/>
    `, "#FFF8E1"),

    "기차": wrap(`
      <circle cx="34" cy="24" r="7" fill="#DCEEF8"/><circle cx="48" cy="18" r="9" fill="#DCEEF8"/>
      <rect x="28" y="30" width="12" height="18" rx="3" fill="#5D6D7E"/>
      <rect x="22" y="46" width="44" height="34" rx="8" fill="#FF6B6B" stroke="#C93B3B" stroke-width="2.5"/>
      <rect x="64" y="32" width="34" height="48" rx="8" fill="#4EA8DE" stroke="#2874A6" stroke-width="2.5"/>
      <rect x="72" y="40" width="18" height="16" rx="4" fill="#FFF3C4" stroke="#2874A6" stroke-width="2"/>
      <circle cx="36" cy="84" r="10" fill="#3B3B3B"/><circle cx="36" cy="84" r="4" fill="#FFD166"/>
      <circle cx="62" cy="84" r="10" fill="#3B3B3B"/><circle cx="62" cy="84" r="4" fill="#FFD166"/>
      <circle cx="86" cy="84" r="10" fill="#3B3B3B"/><circle cx="86" cy="84" r="4" fill="#FFD166"/>
    `, "#EEF7FF"),

    "모자": wrap(`
      <path d="M28 70 C28 38 92 38 92 70 Z" fill="#FF9F6E" stroke="#D96B38" stroke-width="2.5"/>
      <rect x="28" y="60" width="64" height="10" fill="#FFD166"/>
      <ellipse cx="60" cy="74" rx="44" ry="12" fill="#FF8C5A" stroke="#D96B38" stroke-width="2.5"/>
      <circle cx="60" cy="34" r="7" fill="#FFF3C4" stroke="#D99B00" stroke-width="2"/>
    `, "#FFF3EB"),

    "구두": wrap(`
      <path d="M24 46 L46 46 L52 64 C66 64 96 66 96 80 L96 86 L24 86 Z" fill="#FF6B8B" stroke="#C7385B" stroke-width="2.5" stroke-linejoin="round"/>
      <rect x="24" y="84" width="72" height="8" rx="3" fill="#6D4C41"/>
      <path d="M44 62 Q58 52 68 64" fill="none" stroke="#FFF" stroke-width="3.5" stroke-linecap="round"/>
      <circle cx="56" cy="58" r="5" fill="#FFD166" stroke="#C7385B" stroke-width="2"/>
    `, "#FFF0F5"),

    "치마": wrap(`
      <rect x="40" y="26" width="40" height="12" rx="4" fill="#FF7EA5" stroke="#D44A75" stroke-width="2.5"/>
      <path d="M40 38 L80 38 L98 92 Q60 100 22 92 Z" fill="#FF9EBB" stroke="#D44A75" stroke-width="2.5" stroke-linejoin="round"/>
      <line x1="50" y1="38" x2="42" y2="93" stroke="#D44A75" stroke-width="2" opacity="0.5"/>
      <line x1="60" y1="38" x2="60" y2="95" stroke="#D44A75" stroke-width="2" opacity="0.5"/>
      <line x1="70" y1="38" x2="78" y2="93" stroke="#D44A75" stroke-width="2" opacity="0.5"/>
    `, "#FFF0F6"),

    "우산": wrap(`
      <path d="M60 22 L60 88 C60 98 46 98 46 88" fill="none" stroke="#795548" stroke-width="5" stroke-linecap="round"/>
      <path d="M18 60 C18 28 102 28 102 60 Q88 52 74 60 Q60 52 46 60 Q32 52 18 60 Z" fill="#6EC6FF" stroke="#2882C4" stroke-width="2.5"/>
      <path d="M46 60 C46 34 74 34 74 60 Q60 52 46 60 Z" fill="#FFD166" stroke="#2882C4" stroke-width="2"/>
    `, "#EAF6FF"),

    "해바라기": wrap(`
      <rect x="56" y="72" width="8" height="32" rx="4" fill="#52B788"/>
      <ellipse cx="44" cy="88" rx="12" ry="6" transform="rotate(-25 44 88)" fill="#74C69D"/>
      <g fill="#FFD166" stroke="#E59800" stroke-width="1.8">
        <ellipse cx="60" cy="24" rx="8" ry="14"/><ellipse cx="60" cy="76" rx="8" ry="14"/>
        <ellipse cx="34" cy="50" rx="14" ry="8"/><ellipse cx="86" cy="50" rx="14" ry="8"/>
        <ellipse cx="41" cy="31" rx="9" ry="13" transform="rotate(-45 41 31)"/>
        <ellipse cx="79" cy="69" rx="9" ry="13" transform="rotate(-45 79 69)"/>
        <ellipse cx="79" cy="31" rx="9" ry="13" transform="rotate(45 79 31)"/>
        <ellipse cx="41" cy="69" rx="9" ry="13" transform="rotate(45 41 69)"/>
      </g>
      <circle cx="60" cy="50" r="18" fill="#7F4F24" stroke="#582F0E" stroke-width="2.5"/>
      <circle cx="54" cy="47" r="2.5" fill="#FFF"/><circle cx="66" cy="47" r="2.5" fill="#FFF"/>
      <path d="M54 55 Q60 60 66 55" fill="none" stroke="#FFF" stroke-width="2.2" stroke-linecap="round"/>
    `, "#FFFBE6"),

    "무지개": wrap(`
      <path d="M18 82 A42 42 0 0 1 102 82" fill="none" stroke="#FF6B6B" stroke-width="9" stroke-linecap="round"/>
      <path d="M26 82 A34 34 0 0 1 94 82" fill="none" stroke="#FFA94D" stroke-width="9" stroke-linecap="round"/>
      <path d="M34 82 A26 26 0 0 1 86 82" fill="none" stroke="#FFE066" stroke-width="9" stroke-linecap="round"/>
      <path d="M42 82 A18 18 0 0 1 78 82" fill="none" stroke="#69DB7C" stroke-width="9" stroke-linecap="round"/>
      <path d="M50 82 A10 10 0 0 1 70 82" fill="none" stroke="#74C0FC" stroke-width="9" stroke-linecap="round"/>
      <g fill="#FFF" stroke="#CBD5E1" stroke-width="2">
        <circle cx="24" cy="84" r="11"/><circle cx="36" cy="86" r="9"/>
        <circle cx="96" cy="84" r="11"/><circle cx="84" cy="86" r="9"/>
      </g>
    `, "#EEF8FF"),

    "토끼": wrap(`
      <ellipse cx="45" cy="32" rx="9" ry="22" transform="rotate(-10 45 32)" fill="#FFF" stroke="#D1C4E9" stroke-width="2.5"/>
      <ellipse cx="75" cy="32" rx="9" ry="22" transform="rotate(10 75 32)" fill="#FFF" stroke="#D1C4E9" stroke-width="2.5"/>
      <ellipse cx="45" cy="34" rx="4.5" ry="14" transform="rotate(-10 45 34)" fill="#FFB3C6"/>
      <ellipse cx="75" cy="34" rx="4.5" ry="14" transform="rotate(10 75 34)" fill="#FFB3C6"/>
      <circle cx="60" cy="68" r="28" fill="#FFF" stroke="#D1C4E9" stroke-width="2.5"/>
      <circle cx="49" cy="64" r="3.5" fill="#3B2E4A"/><circle cx="71" cy="64" r="3.5" fill="#3B2E4A"/>
      <ellipse cx="60" cy="71" rx="4" ry="3" fill="#FF8FAB"/>
      <circle cx="41" cy="73" r="5" fill="#FFD6E0"/><circle cx="79" cy="73" r="5" fill="#FFD6E0"/>
      <path d="M54 77 Q60 82 66 77" fill="none" stroke="#3B2E4A" stroke-width="2.2" stroke-linecap="round"/>
    `, "#FDF2F8"),

    "거북이": wrap(`
      <circle cx="94" cy="66" r="13" fill="#8CD97E" stroke="#47963A" stroke-width="2.5"/>
      <circle cx="98" cy="63" r="2.5" fill="#222"/>
      <rect x="30" y="76" width="12" height="16" rx="5" fill="#8CD97E" stroke="#47963A" stroke-width="2"/>
      <rect x="68" y="76" width="12" height="16" rx="5" fill="#8CD97E" stroke="#47963A" stroke-width="2"/>
      <path d="M22 76 C22 38 86 38 86 76 Z" fill="#4CAF50" stroke="#2E7D32" stroke-width="2.5"/>
      <polygon points="54,48 66,58 60,72 48,72 42,58" fill="#81C784" stroke="#2E7D32" stroke-width="2"/>
      <rect x="20" y="74" width="68" height="8" rx="4" fill="#FFD166" stroke="#C98A1B" stroke-width="2"/>
    `, "#EDFCEB"),

    "다람쥐": wrap(`
      <path d="M74 84 C104 84 108 42 86 34 C74 30 70 46 80 54 C88 60 84 74 72 74 Z" fill="#D4844A" stroke="#9C5624" stroke-width="2.5"/>
      <circle cx="48" cy="36" r="8" fill="#E09458" stroke="#9C5624" stroke-width="2"/>
      <circle cx="68" cy="36" r="8" fill="#E09458" stroke="#9C5624" stroke-width="2"/>
      <circle cx="56" cy="54" r="20" fill="#E8A26A" stroke="#9C5624" stroke-width="2.5"/>
      <ellipse cx="56" cy="82" rx="18" ry="16" fill="#E8A26A" stroke="#9C5624" stroke-width="2.5"/>
      <ellipse cx="56" cy="84" rx="10" ry="10" fill="#FFE8CC"/>
      <circle cx="49" cy="51" r="3" fill="#2D1B0E"/><circle cx="63" cy="51" r="3" fill="#2D1B0E"/>
      <ellipse cx="56" cy="58" rx="3.5" ry="2.5" fill="#6D3B16"/>
    `, "#FFF5EB"),

    "두부": wrap(`
      <polygon points="26,50 60,32 94,50 60,68" fill="#FFFDF7" stroke="#D7CCC8" stroke-width="2.5"/>
      <polygon points="26,50 60,68 60,94 26,76" fill="#F5EFE6" stroke="#D7CCC8" stroke-width="2.5"/>
      <polygon points="94,50 60,68 60,94 94,76" fill="#EFE6D8" stroke="#D7CCC8" stroke-width="2.5"/>
      <circle cx="46" cy="70" r="2.8" fill="#4E342E"/><circle cx="56" cy="75" r="2.8" fill="#4E342E"/>
      <path d="M48 79 Q52 83 56 80" fill="none" stroke="#4E342E" stroke-width="2" stroke-linecap="round"/>
      <circle cx="62" cy="48" r="4" fill="#63C776"/><circle cx="52" cy="52" r="3" fill="#63C776"/>
    `, "#FBF8F3"),

    "고구마": wrap(`
      <path d="M22 76 C22 48 64 26 96 36 C104 40 98 68 68 84 C44 96 22 92 22 76 Z" fill="#A63A50" stroke="#782235" stroke-width="2.5"/>
      <ellipse cx="46" cy="64" rx="18" ry="11" transform="rotate(-24 46 64)" fill="#FFE066" stroke="#E0A800" stroke-width="2"/>
      <circle cx="72" cy="52" r="3" fill="#FFF"/><circle cx="82" cy="47" r="3" fill="#FFF"/>
    `, "#FFF0F3"),

    "피자": wrap(`
      <polygon points="60,20 98,92 22,92" fill="#FFD166" stroke="#D99B00" stroke-width="2.5" stroke-linejoin="round"/>
      <path d="M18 90 Q60 102 102 90" fill="none" stroke="#E08E45" stroke-width="11" stroke-linecap="round"/>
      <circle cx="58" cy="50" r="7" fill="#E63946"/><circle cx="46" cy="72" r="7" fill="#E63946"/><circle cx="72" cy="74" r="7" fill="#E63946"/>
      <circle cx="62" cy="66" r="4" fill="#52B788"/><circle cx="52" cy="58" r="3.5" fill="#52B788"/>
    `, "#FFF6E5"),

    "치즈": wrap(`
      <polygon points="22,60 88,30 98,54 22,60" fill="#FFE680" stroke="#E0A800" stroke-width="2.5" stroke-linejoin="round"/>
      <path d="M22 60 L98 54 L98 86 L22 86 Z" fill="#FFD147" stroke="#E0A800" stroke-width="2.5" stroke-linejoin="round"/>
      <circle cx="42" cy="72" r="7" fill="#F0B400"/><circle cx="68" cy="68" r="9" fill="#F0B400"/><circle cx="84" cy="78" r="5" fill="#F0B400"/>
    `, "#FFFCE8"),

    "시계": wrap(`
      <circle cx="34" cy="30" r="10" fill="#FF8C5A" stroke="#D45A28" stroke-width="2.5"/>
      <circle cx="86" cy="30" r="10" fill="#FF8C5A" stroke="#D45A28" stroke-width="2.5"/>
      <circle cx="60" cy="62" r="34" fill="#FF9F6E" stroke="#D45A28" stroke-width="2.5"/>
      <circle cx="60" cy="62" r="26" fill="#FFFDF7" stroke="#D45A28" stroke-width="2"/>
      <line x1="60" y1="62" x2="60" y2="44" stroke="#3B2E4A" stroke-width="4" stroke-linecap="round"/>
      <line x1="60" y1="62" x2="74" y2="62" stroke="#FF5C5C" stroke-width="3.5" stroke-linecap="round"/>
      <circle cx="60" cy="62" r="4" fill="#3B2E4A"/>
    `, "#FFF4EC"),

    "비누": wrap(`
      <rect x="24" y="50" width="72" height="42" rx="18" fill="#A0E7E5" stroke="#48B2AF" stroke-width="2.5"/>
      <rect x="34" y="58" width="52" height="24" rx="11" fill="#C8F7F5"/>
      <circle cx="36" cy="34" r="9" fill="#E0F7FA" stroke="#7AD7F0" stroke-width="2"/>
      <circle cx="56" cy="26" r="12" fill="#E0F7FA" stroke="#7AD7F0" stroke-width="2"/>
      <circle cx="82" cy="34" r="8" fill="#E0F7FA" stroke="#7AD7F0" stroke-width="2"/>
      <circle cx="52" cy="22" r="3" fill="#FFF"/>
    `, "#ECFEFF"),

    "카메라": wrap(`
      <rect x="44" y="28" width="32" height="14" rx="5" fill="#5C7CFA" stroke="#3B5BDB" stroke-width="2.5"/>
      <rect x="18" y="38" width="84" height="54" rx="14" fill="#748FFC" stroke="#3B5BDB" stroke-width="2.5"/>
      <circle cx="60" cy="65" r="19" fill="#FFF" stroke="#3B5BDB" stroke-width="2.5"/>
      <circle cx="60" cy="65" r="12" fill="#3B5BDB"/><circle cx="55" cy="60" r="4" fill="#B8ECFF"/>
      <circle cx="86" cy="50" r="5" fill="#FFD166"/>
    `, "#EEF2FF"),

    "피아노": wrap(`
      <rect x="18" y="34" width="84" height="56" rx="10" fill="#4A4E69" stroke="#22223B" stroke-width="2.5"/>
      <g fill="#FFF" stroke="#9A8C98" stroke-width="1.5">
        <rect x="24" y="48" width="12" height="36" rx="2"/><rect x="36" y="48" width="12" height="36" rx="2"/>
        <rect x="48" y="48" width="12" height="36" rx="2"/><rect x="60" y="48" width="12" height="36" rx="2"/>
        <rect x="72" y="48" width="12" height="36" rx="2"/><rect x="84" y="48" width="12" height="36" rx="2"/>
      </g>
      <g fill="#22223B">
        <rect x="32" y="48" width="8" height="22" rx="2"/><rect x="44" y="48" width="8" height="22" rx="2"/>
        <rect x="68" y="48" width="8" height="22" rx="2"/><rect x="80" y="48" width="8" height="22" rx="2"/>
      </g>
    `, "#F4F3FA"),

    "코끼리": wrap(`
      <ellipse cx="30" cy="56" rx="16" ry="22" fill="#90CAF9" stroke="#4285C4" stroke-width="2.5"/>
      <ellipse cx="90" cy="56" rx="16" ry="22" fill="#90CAF9" stroke="#4285C4" stroke-width="2.5"/>
      <circle cx="60" cy="54" r="24" fill="#A5D8FF" stroke="#4285C4" stroke-width="2.5"/>
      <path d="M54 64 L54 88 C54 96 68 96 68 88 L68 80" fill="none" stroke="#4285C4" stroke-width="10" stroke-linecap="round"/>
      <path d="M54 64 L54 88 C54 96 68 96 68 88 L68 80" fill="none" stroke="#A5D8FF" stroke-width="6" stroke-linecap="round"/>
      <circle cx="50" cy="48" r="3.2" fill="#1E3A5F"/><circle cx="70" cy="48" r="3.2" fill="#1E3A5F"/>
    `, "#EDF7FF"),

    /* ===== 중급반 22 ===== */
    "곰": wrap(`
      <circle cx="34" cy="34" r="12" fill="#B07D52" stroke="#7A4F2B" stroke-width="2.5"/>
      <circle cx="86" cy="34" r="12" fill="#B07D52" stroke="#7A4F2B" stroke-width="2.5"/>
      <circle cx="34" cy="34" r="6" fill="#E3B58F"/><circle cx="86" cy="34" r="6" fill="#E3B58F"/>
      <circle cx="60" cy="60" r="30" fill="#B07D52" stroke="#7A4F2B" stroke-width="2.5"/>
      <ellipse cx="60" cy="68" rx="14" ry="11" fill="#F0D1B5"/>
      <circle cx="48" cy="54" r="3.5" fill="#2E1A0C"/><circle cx="72" cy="54" r="3.5" fill="#2E1A0C"/>
      <ellipse cx="60" cy="64" rx="5" ry="3.5" fill="#4A2B13"/>
      <path d="M54 72 Q60 77 66 72" fill="none" stroke="#4A2B13" stroke-width="2.2" stroke-linecap="round"/>
    `, "#FBF3EB"),

    "별": wrap(`
      <polygon points="60,16 72,44 102,47 79,67 86,96 60,81 34,96 41,67 18,47 48,44" fill="#FFD93D" stroke="#E09F00" stroke-width="3" stroke-linejoin="round"/>
      <circle cx="51" cy="56" r="3" fill="#5A3E00"/><circle cx="69" cy="56" r="3" fill="#5A3E00"/>
      <path d="M54 65 Q60 71 66 65" fill="none" stroke="#5A3E00" stroke-width="2.5" stroke-linecap="round"/>
    `, "#FFFBE6"),

    "달": wrap(`
      <path d="M74 22 C44 22 26 44 28 70 C30 92 54 102 78 94 C58 90 50 74 52 56 C54 40 62 28 74 22 Z" fill="#FFE066" stroke="#D9A300" stroke-width="2.5" stroke-linejoin="round"/>
      <circle cx="82" cy="36" r="4" fill="#FFF3B0"/><circle cx="92" cy="54" r="3" fill="#FFF3B0"/>
    `, "#1E2952"),

    "집": wrap(`
      <polygon points="60,20 18,56 102,56" fill="#FF6B6B" stroke="#C93B3B" stroke-width="2.5" stroke-linejoin="round"/>
      <rect x="28" y="56" width="64" height="42" rx="4" fill="#FFF3D6" stroke="#D4A373" stroke-width="2.5"/>
      <rect x="50" y="70" width="20" height="28" rx="4" fill="#A67C52" stroke="#6F4E37" stroke-width="2"/>
      <rect x="34" y="66" width="12" height="12" rx="2" fill="#90E0EF" stroke="#4895EF" stroke-width="2"/>
      <rect x="74" y="66" width="12" height="12" rx="2" fill="#90E0EF" stroke="#4895EF" stroke-width="2"/>
    `, "#FFF5EE"),

    "꽃": wrap(`
      <rect x="57" y="66" width="6" height="36" rx="3" fill="#52B788"/>
      <ellipse cx="44" cy="84" rx="11" ry="6" transform="rotate(-25 44 84)" fill="#74C69D"/>
      <g fill="#FF8FAB" stroke="#E05780" stroke-width="2">
        <circle cx="60" cy="32" r="14"/><circle cx="78" cy="46" r="14"/><circle cx="71" cy="66" r="14"/>
        <circle cx="49" cy="66" r="14"/><circle cx="42" cy="46" r="14"/>
      </g>
      <circle cx="60" cy="50" r="13" fill="#FFD166" stroke="#D99B00" stroke-width="2"/>
    `, "#FFF0F5"),

    "공": wrap(`
      <circle cx="60" cy="60" r="38" fill="#FFF" stroke="#334155" stroke-width="3"/>
      <polygon points="60,44 74,54 69,70 51,70 46,54" fill="#334155"/>
      <path d="M60 44 L60 22 M74 54 L94 48 M69 70 L82 90 M51 70 L38 90 M46 54 L26 48" stroke="#334155" stroke-width="2.5"/>
    `, "#F1F8F5"),

    "수박": wrap(`
      <path d="M16 56 A44 44 0 0 0 104 56 Z" fill="#40916C" stroke="#2D6A4F" stroke-width="2.5"/>
      <path d="M23 56 A37 37 0 0 0 97 56 Z" fill="#FF595E" stroke="#FFF" stroke-width="3"/>
      <ellipse cx="44" cy="66" rx="2.5" ry="4" fill="#2B2D42"/><ellipse cx="60" cy="72" rx="2.5" ry="4" fill="#2B2D42"/>
      <ellipse cx="76" cy="66" rx="2.5" ry="4" fill="#2B2D42"/><ellipse cx="52" cy="80" rx="2.5" ry="4" fill="#2B2D42"/>
      <ellipse cx="68" cy="80" rx="2.5" ry="4" fill="#2B2D42"/>
    `, "#F0FFF4"),

    "딸기": wrap(`
      <path d="M60 32 C34 30 26 56 44 82 C52 94 68 94 76 82 C94 56 86 30 60 32 Z" fill="#FF4D6D" stroke="#C9184A" stroke-width="2.5"/>
      <path d="M40 34 Q50 22 60 32 Q70 22 80 34 Q68 42 60 36 Q52 42 40 34 Z" fill="#52B788" stroke="#2D6A4F" stroke-width="2"/>
      <g fill="#FFE066">
        <circle cx="48" cy="52" r="2.3"/><circle cx="60" cy="48" r="2.3"/><circle cx="72" cy="52" r="2.3"/>
        <circle cx="52" cy="66" r="2.3"/><circle cx="68" cy="66" r="2.3"/><circle cx="60" cy="78" r="2.3"/>
      </g>
    `, "#FFF0F3"),

    "연필": wrap(`
      <g transform="rotate(-35 60 60)">
        <rect x="48" y="20" width="24" height="62" rx="3" fill="#FFD166" stroke="#D99B00" stroke-width="2.5"/>
        <rect x="48" y="14" width="24" height="12" rx="4" fill="#FF8FAB" stroke="#D44A75" stroke-width="2"/>
        <rect x="48" y="24" width="24" height="6" fill="#CBD5E1"/>
        <polygon points="48,82 72,82 60,104" fill="#F3D5B5" stroke="#B07D52" stroke-width="2"/>
        <polygon points="55,95 65,95 60,104" fill="#334155"/>
      </g>
    `, "#FFFBEB"),

    "책상": wrap(`
      <rect x="18" y="42" width="84" height="14" rx="5" fill="#DDA15E" stroke="#9C6644" stroke-width="2.5"/>
      <rect x="24" y="56" width="10" height="40" rx="3" fill="#BC6C25"/>
      <rect x="86" y="56" width="10" height="40" rx="3" fill="#BC6C25"/>
      <rect x="34" y="56" width="52" height="16" rx="3" fill="#E9C46A" stroke="#9C6644" stroke-width="2"/>
      <circle cx="60" cy="64" r="3" fill="#6F4E37"/>
    `, "#FDF6EC"),

    "강아지": wrap(`
      <ellipse cx="30" cy="56" rx="11" ry="22" transform="rotate(15 30 56)" fill="#B07D52" stroke="#7A4F2B" stroke-width="2.5"/>
      <ellipse cx="90" cy="56" rx="11" ry="22" transform="rotate(-15 90 56)" fill="#B07D52" stroke="#7A4F2B" stroke-width="2.5"/>
      <circle cx="60" cy="58" r="28" fill="#E6BE8A" stroke="#9C6644" stroke-width="2.5"/>
      <ellipse cx="60" cy="68" rx="13" ry="10" fill="#FFF3E0"/>
      <circle cx="49" cy="52" r="3.5" fill="#2E1A0C"/><circle cx="71" cy="52" r="3.5" fill="#2E1A0C"/>
      <ellipse cx="60" cy="63" rx="5" ry="3.5" fill="#3B2414"/>
      <ellipse cx="60" cy="76" rx="4.5" ry="5.5" fill="#FF758F"/>
    `, "#FFF7EC"),

    "물고기": wrap(`
      <polygon points="80,60 104,40 104,80" fill="#FF9F43" stroke="#D97316" stroke-width="2.5" stroke-linejoin="round"/>
      <ellipse cx="54" cy="60" rx="32" ry="22" fill="#4EA8DE" stroke="#2874A6" stroke-width="2.5"/>
      <path d="M52 38 Q62 24 72 42" fill="#FFD166" stroke="#D99B00" stroke-width="2"/>
      <circle cx="38" cy="54" r="5" fill="#FFF"/><circle cx="37" cy="54" r="2.5" fill="#1E293B"/>
      <path d="M56 44 Q64 60 56 76" fill="none" stroke="#B8ECFF" stroke-width="3" stroke-linecap="round"/>
    `, "#E8F8FF"),

    "자동차": wrap(`
      <path d="M26 62 L38 38 L78 38 L92 62 Z" fill="#FF6B6B" stroke="#C93B3B" stroke-width="2.5" stroke-linejoin="round"/>
      <rect x="16" y="60" width="88" height="24" rx="10" fill="#FF6B6B" stroke="#C93B3B" stroke-width="2.5"/>
      <polygon points="42,43 56,43 56,58 34,58" fill="#D8F3FF"/>
      <polygon points="62,43 74,43 84,58 62,58" fill="#D8F3FF"/>
      <circle cx="36" cy="84" r="11" fill="#334155"/><circle cx="36" cy="84" r="5" fill="#E2E8F0"/>
      <circle cx="84" cy="84" r="11" fill="#334155"/><circle cx="84" cy="84" r="5" fill="#E2E8F0"/>
    `, "#FFF1F2"),

    "구름": wrap(`
      <g fill="#FFF" stroke="#90C8F0" stroke-width="2.5">
        <circle cx="42" cy="64" r="18"/><circle cx="62" cy="52" r="22"/><circle cx="82" cy="64" r="16"/>
        <rect x="40" y="62" width="44" height="20" stroke="none"/>
      </g>
      <path d="M36 82 L86 82" stroke="#90C8F0" stroke-width="2.5" stroke-linecap="round"/>
      <circle cx="54" cy="62" r="2.8" fill="#475569"/><circle cx="68" cy="62" r="2.8" fill="#475569"/>
      <path d="M57 69 Q61 73 65 69" fill="none" stroke="#475569" stroke-width="2" stroke-linecap="round"/>
    `, "#E6F4FF"),

    "바람": wrap(`
      <path d="M18 46 L74 46 C86 46 86 30 74 30 C66 30 64 36 66 40" fill="none" stroke="#4EA8DE" stroke-width="5.5" stroke-linecap="round"/>
      <path d="M18 64 L90 64 C102 64 102 48 90 48" fill="none" stroke="#72EFDD" stroke-width="5.5" stroke-linecap="round"/>
      <path d="M26 82 L76 82 C88 82 88 96 76 96 C68 96 66 90 68 86" fill="none" stroke="#64DFDF" stroke-width="5.5" stroke-linecap="round"/>
    `, "#ECFEFF"),

    "가방": wrap(`
      <path d="M44 34 C44 20 76 20 76 34" fill="none" stroke="#D96B38" stroke-width="5" stroke-linecap="round"/>
      <rect x="24" y="34" width="72" height="60" rx="16" fill="#FF9F6E" stroke="#D96B38" stroke-width="2.5"/>
      <rect x="34" y="58" width="52" height="24" rx="8" fill="#FFD166" stroke="#D99B00" stroke-width="2"/>
      <rect x="54" y="54" width="12" height="8" rx="3" fill="#FFF"/>
    `, "#FFF5EC"),

    "신발": wrap(`
      <path d="M24 44 L48 44 L58 60 L92 64 C98 66 98 84 90 86 L24 86 Z" fill="#4EA8DE" stroke="#2874A6" stroke-width="2.5" stroke-linejoin="round"/>
      <rect x="22" y="82" width="74" height="10" rx="5" fill="#FFF" stroke="#2874A6" stroke-width="2"/>
      <line x1="50" y1="54" x2="62" y2="54" stroke="#FFF" stroke-width="3" stroke-linecap="round"/>
      <line x1="54" y1="62" x2="66" y2="62" stroke="#FFF" stroke-width="3" stroke-linecap="round"/>
    `, "#EDF7FF"),

    "칫솔": wrap(`
      <g transform="rotate(-35 60 60)">
        <rect x="54" y="20" width="12" height="82" rx="6" fill="#63D2B4" stroke="#2F9E80" stroke-width="2.5"/>
        <rect x="66" y="24" width="16" height="22" rx="4" fill="#FFF" stroke="#94A3B8" stroke-width="2"/>
        <line x1="66" y1="30" x2="82" y2="30" stroke="#94A3B8" stroke-width="1.5"/>
        <line x1="66" y1="36" x2="82" y2="36" stroke="#94A3B8" stroke-width="1.5"/>
        <line x1="66" y1="42" x2="82" y2="42" stroke="#94A3B8" stroke-width="1.5"/>
      </g>
    `, "#ECFEF8"),

    "안경": wrap(`
      <circle cx="38" cy="62" r="18" fill="#E0F2FE" stroke="#3B5BDB" stroke-width="4.5"/>
      <circle cx="82" cy="62" r="18" fill="#E0F2FE" stroke="#3B5BDB" stroke-width="4.5"/>
      <path d="M56 60 Q60 54 64 60" fill="none" stroke="#3B5BDB" stroke-width="4.5" stroke-linecap="round"/>
      <line x1="16" y1="56" x2="22" y2="58" stroke="#3B5BDB" stroke-width="4" stroke-linecap="round"/>
      <line x1="98" y1="58" x2="104" y2="56" stroke="#3B5BDB" stroke-width="4" stroke-linecap="round"/>
    `, "#EEF2FF"),

    "우유": wrap(`
      <polygon points="40,26 80,26 86,44 34,44" fill="#90E0EF" stroke="#3B82C4" stroke-width="2.5" stroke-linejoin="round"/>
      <rect x="34" y="44" width="52" height="52" rx="6" fill="#FFF" stroke="#3B82C4" stroke-width="2.5"/>
      <rect x="34" y="64" width="52" height="18" fill="#90E0EF"/>
      <text x="60" y="78" text-anchor="middle" font-size="13" font-weight="bold" fill="#1E40AF" font-family="sans-serif">MILK</text>
    `, "#EFF8FF"),

    "떡": wrap(`
      <ellipse cx="44" cy="68" rx="22" ry="15" fill="#FFB3C6" stroke="#D96B8C" stroke-width="2.5"/>
      <ellipse cx="76" cy="68" rx="22" ry="15" fill="#B7E4C7" stroke="#52B788" stroke-width="2.5"/>
      <ellipse cx="60" cy="52" rx="22" ry="15" fill="#FFFDF7" stroke="#D4A373" stroke-width="2.5"/>
      <circle cx="60" cy="50" r="4" fill="#FF8FAB"/>
    `, "#FFF8F0"),

    "빵": wrap(`
      <path d="M22 68 C22 36 98 36 98 68 L98 80 C98 86 92 90 86 90 L34 90 C28 90 22 86 22 80 Z" fill="#F4A261" stroke="#B5651D" stroke-width="2.5"/>
      <path d="M40 50 Q46 58 42 66" fill="none" stroke="#FFF3D6" stroke-width="3.5" stroke-linecap="round"/>
      <path d="M60 46 Q66 56 62 64" fill="none" stroke="#FFF3D6" stroke-width="3.5" stroke-linecap="round"/>
      <path d="M80 50 Q86 58 82 66" fill="none" stroke="#FFF3D6" stroke-width="3.5" stroke-linecap="round"/>
    `, "#FFF6EB"),

    /* ===== 고급반 14 ===== */
    "공룡": wrap(`
      <path d="M24 88 C28 66 44 58 58 58 L58 36 C58 24 76 22 84 30 C92 38 86 50 76 50 L72 50 L72 88 Z" fill="#6BCB77" stroke="#2D8A3E" stroke-width="2.5" stroke-linejoin="round"/>
      <rect x="44" y="84" width="12" height="14" rx="4" fill="#6BCB77" stroke="#2D8A3E" stroke-width="2"/>
      <rect x="64" y="84" width="12" height="14" rx="4" fill="#6BCB77" stroke="#2D8A3E" stroke-width="2"/>
      <circle cx="76" cy="36" r="3" fill="#1B4332"/>
      <circle cx="54" cy="68" r="4.5" fill="#B7E4C7"/><circle cx="66" cy="76" r="3.5" fill="#B7E4C7"/>
    `, "#EEFCF0"),

    "비행기": wrap(`
      <g transform="rotate(-20 60 60)">
        <ellipse cx="60" cy="60" rx="40" ry="12" fill="#74C0FC" stroke="#2874A6" stroke-width="2.5"/>
        <polygon points="52,52 68,52 58,22 48,24" fill="#FFD166" stroke="#D99B00" stroke-width="2"/>
        <polygon points="52,68 68,68 58,98 48,96" fill="#FFD166" stroke="#D99B00" stroke-width="2"/>
        <polygon points="24,54 34,54 20,38 14,42" fill="#FF6B6B" stroke="#C93B3B" stroke-width="2"/>
        <circle cx="76" cy="58" r="3.5" fill="#FFF"/><circle cx="64" cy="58" r="3.5" fill="#FFF"/>
      </g>
    `, "#EAF6FF"),

    "무당벌레": wrap(`
      <circle cx="60" cy="34" r="14" fill="#334155"/>
      <circle cx="60" cy="66" r="28" fill="#FF4D4F" stroke="#B91C1C" stroke-width="2.5"/>
      <line x1="60" y1="38" x2="60" y2="94" stroke="#334155" stroke-width="3"/>
      <circle cx="46" cy="56" r="5" fill="#334155"/><circle cx="74" cy="56" r="5" fill="#334155"/>
      <circle cx="48" cy="76" r="4.5" fill="#334155"/><circle cx="72" cy="76" r="4.5" fill="#334155"/>
      <circle cx="54" cy="31" r="2.2" fill="#FFF"/><circle cx="66" cy="31" r="2.2" fill="#FFF"/>
    `, "#FFF1F2"),

    "소방차": wrap(`
      <rect x="16" y="42" width="58" height="40" rx="6" fill="#EF4444" stroke="#B91C1C" stroke-width="2.5"/>
      <path d="M74 48 L96 48 L104 64 L104 82 L74 82 Z" fill="#EF4444" stroke="#B91C1C" stroke-width="2.5"/>
      <rect x="78" y="54" width="18" height="14" rx="3" fill="#BAE6FD"/>
      <rect x="22" y="32" width="46" height="8" rx="3" fill="#E2E8F0" stroke="#64748B" stroke-width="2"/>
      <rect x="80" y="38" width="10" height="10" rx="3" fill="#FACC15"/>
      <circle cx="36" cy="84" r="10" fill="#1E293B"/><circle cx="36" cy="84" r="4" fill="#FFF"/>
      <circle cx="88" cy="84" r="10" fill="#1E293B"/><circle cx="88" cy="84" r="4" fill="#FFF"/>
    `, "#FEF2F2"),

    "구급차": wrap(`
      <rect x="16" y="42" width="58" height="40" rx="6" fill="#FFF" stroke="#94A3B8" stroke-width="2.5"/>
      <path d="M74 48 L96 48 L104 64 L104 82 L74 82 Z" fill="#FFF" stroke="#94A3B8" stroke-width="2.5"/>
      <rect x="78" y="54" width="18" height="14" rx="3" fill="#BAE6FD"/>
      <rect x="40" y="50" width="10" height="24" rx="2" fill="#EF4444"/>
      <rect x="33" y="57" width="24" height="10" rx="2" fill="#EF4444"/>
      <rect x="78" y="38" width="12" height="10" rx="3" fill="#EF4444"/>
      <circle cx="36" cy="84" r="10" fill="#1E293B"/><circle cx="88" cy="84" r="10" fill="#1E293B"/>
    `, "#F8FAFC"),

    "경찰차": wrap(`
      <path d="M26 62 L38 40 L78 40 L92 62 Z" fill="#1E3A8A" stroke="#0F172A" stroke-width="2.5"/>
      <rect x="16" y="60" width="88" height="24" rx="9" fill="#FFF" stroke="#0F172A" stroke-width="2.5"/>
      <rect x="52" y="30" width="16" height="10" rx="3" fill="#EF4444"/>
      <rect x="60" y="30" width="8" height="10" rx="2" fill="#3B82F6"/>
      <rect x="38" y="46" width="40" height="14" rx="3" fill="#BAE6FD"/>
      <circle cx="36" cy="84" r="10" fill="#1E293B"/><circle cx="84" cy="84" r="10" fill="#1E293B"/>
    `, "#EFF6FF"),

    "헬리콥터": wrap(`
      <line x1="22" y1="30" x2="98" y2="30" stroke="#334155" stroke-width="5" stroke-linecap="round"/>
      <line x1="60" y1="30" x2="60" y2="44" stroke="#334155" stroke-width="4"/>
      <ellipse cx="64" cy="60" rx="28" ry="18" fill="#FFD166" stroke="#D99B00" stroke-width="2.5"/>
      <path d="M64 44 A22 16 0 0 1 88 60 L64 60 Z" fill="#BAE6FD"/>
      <line x1="18" y1="58" x2="38" y2="58" stroke="#D99B00" stroke-width="6" stroke-linecap="round"/>
      <circle cx="18" cy="58" r="7" fill="#FF6B6B"/>
      <path d="M40 88 L88 88" stroke="#475569" stroke-width="4" stroke-linecap="round"/>
    `, "#FFFBEB"),

    "펭귄": wrap(`
      <ellipse cx="60" cy="64" rx="28" ry="34" fill="#334155"/>
      <ellipse cx="60" cy="68" rx="18" ry="25" fill="#FFF"/>
      <circle cx="50" cy="48" r="3.5" fill="#1E293B"/><circle cx="70" cy="48" r="3.5" fill="#1E293B"/>
      <polygon points="53,54 67,54 60,64" fill="#FF9F43"/>
      <ellipse cx="46" cy="96" rx="10" ry="5" fill="#FF9F43"/><ellipse cx="74" cy="96" rx="10" ry="5" fill="#FF9F43"/>
    `, "#EFF6FF"),

    "돌고래": wrap(`
      <path d="M24 72 C28 38 66 28 86 48 C96 58 94 74 102 82 C92 86 84 80 78 74 C60 82 36 86 24 72 Z" fill="#60A5FA" stroke="#2563EB" stroke-width="2.5"/>
      <path d="M54 36 Q66 20 72 38" fill="#60A5FA" stroke="#2563EB" stroke-width="2"/>
      <circle cx="42" cy="58" r="3.2" fill="#1E3A8A"/>
      <path d="M30 70 Q52 78 72 68" fill="none" stroke="#DBEAFE" stroke-width="4" stroke-linecap="round"/>
    `, "#EBF5FF"),

    "아이스크림": wrap(`
      <polygon points="40,56 80,56 60,104" fill="#F4A261" stroke="#C97B36" stroke-width="2.5" stroke-linejoin="round"/>
      <circle cx="48" cy="48" r="16" fill="#FFB3C6" stroke="#E05780" stroke-width="2"/>
      <circle cx="72" cy="48" r="16" fill="#A0E7E5" stroke="#48B2AF" stroke-width="2"/>
      <circle cx="60" cy="34" r="16" fill="#FFF3B0" stroke="#E0A800" stroke-width="2"/>
      <circle cx="60" cy="18" r="5" fill="#EF4444"/>
    `, "#FFF5F8"),

    "샌드위치": wrap(`
      <polygon points="20,76 60,26 100,76" fill="#F3D5B5" stroke="#B07D52" stroke-width="3" stroke-linejoin="round"/>
      <path d="M22 76 L98 76" stroke="#52B788" stroke-width="6" stroke-linecap="round"/>
      <path d="M24 82 L96 82" stroke="#EF4444" stroke-width="5" stroke-linecap="round"/>
      <path d="M22 88 L98 88" stroke="#FFD166" stroke-width="6" stroke-linecap="round"/>
      <rect x="20" y="92" width="80" height="8" rx="4" fill="#E6BE8A" stroke="#B07D52" stroke-width="2"/>
    `, "#FFF9F0"),

    "닭": wrap(`
      <circle cx="52" cy="24" r="6" fill="#EF4444"/><circle cx="60" cy="22" r="7" fill="#EF4444"/><circle cx="68" cy="25" r="5" fill="#EF4444"/>
      <ellipse cx="60" cy="68" rx="28" ry="24" fill="#FFFDF7" stroke="#CBD5E1" stroke-width="2.5"/>
      <circle cx="56" cy="44" r="16" fill="#FFFDF7" stroke="#CBD5E1" stroke-width="2.5"/>
      <polygon points="36,44 46,40 46,50" fill="#FF9F43"/>
      <circle cx="52" cy="41" r="2.8" fill="#1E293B"/>
      <path d="M58 64 Q76 60 78 74 Q64 80 58 70 Z" fill="#F1F5F9" stroke="#CBD5E1" stroke-width="2"/>
    `, "#FFFBEB"),

    "흙": wrap(`
      <path d="M16 90 Q38 42 60 52 Q82 42 104 90 Z" fill="#8D5B4C" stroke="#5C3A2E" stroke-width="2.5"/>
      <circle cx="44" cy="74" r="4" fill="#6D4337"/><circle cx="68" cy="68" r="5" fill="#6D4337"/><circle cx="78" cy="80" r="3.5" fill="#6D4337"/>
      <path d="M60 52 L60 32" stroke="#52B788" stroke-width="4" stroke-linecap="round"/>
      <ellipse cx="50" cy="34" rx="10" ry="6" transform="rotate(-25 50 34)" fill="#74C69D"/>
      <ellipse cx="70" cy="34" rx="10" ry="6" transform="rotate(25 70 34)" fill="#74C69D"/>
    `, "#F7F3EE"),

    "별빛": wrap(`
      <polygon points="60,18 69,44 96,46 75,62 82,88 60,73 38,88 45,62 24,46 51,44" fill="#FFE066" stroke="#F59E0B" stroke-width="2.5" stroke-linejoin="round"/>
      <path d="M26 26 L30 34 L38 30 L30 38 L26 46 L22 38 L14 34 L22 30 Z" fill="#FFF3B0"/>
      <path d="M90 22 L93 28 L99 25 L93 31 L90 37 L87 31 L81 28 L87 25 Z" fill="#FFF3B0"/>
    `, "#1E2952")
  };

  global.HangulArt = {
    get(word) {
      if (ART[word]) return ART[word];
      return wrap(`<text x="60" y="72" text-anchor="middle" font-size="36" font-weight="bold" fill="#FF7E5F">${word.slice(0, 2)}</text>`, "#FFF5EB");
    },
    has(word) {
      return !!ART[word];
    }
  };
})(window);
