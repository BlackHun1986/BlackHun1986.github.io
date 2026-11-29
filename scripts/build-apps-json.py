#!/usr/bin/env python3
"""Scan top-level app folders and write apps.json for the launcher.

A folder is an app if it contains app.json and/or manifest.json.
app.json, when present, overrides matching fields from the web manifest.

To add an app: create a top-level folder with a manifest.json (and optionally
app.json), then push. This script runs in GitHub Actions and rewrites apps.json.

Each app gets a `version` and `updatedAt` so the launcher can badge apps
that changed since the tablet last opened them.
"""
from __future__ import annotations

import hashlib
import json
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "apps.json"

SKIP_DIRS = {
    ".git",
    ".github",
    "fonts",
    "icons",
    "scripts",
    "node_modules",
}

SKIP_FILE_NAMES = {".DS_Store", "Thumbs.db"}

# When a folder has no description in app.json or the manifest.
FALLBACK_DESCRIPTION = {
    "trike": "트리케라톱스 트리가 숲과 들판을 여행하며 공룡 친구들을 만나요",
    "sticker": "오늘의 할 일을 하고 별과 하트 스티커를 모아요",
    "space": "태양계와 우리은하를 탐험하고, 나만의 행성도 만들어요",
    "dino": "지구에서 공룡 시대로 떠나 공룡 친구들을 만나요",
}

# Default display order for known apps; others follow alphabetically after.
PREFERRED_ORDER = ["sticker", "space", "dino", "trike"]


def load_json(path: Path) -> dict | None:
    if not path.is_file():
        return None
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        print(f"warning: could not read {path}: {exc}", file=sys.stderr)
        return None
    return data if isinstance(data, dict) else None


def pick_icon(manifest: dict, folder: str) -> str:
    icons = manifest.get("icons") or []
    chosen = None
    for icon in icons:
        if not isinstance(icon, dict) or not icon.get("src"):
            continue
        sizes = str(icon.get("sizes") or "")
        purpose = str(icon.get("purpose") or "any")
        if "maskable" in purpose and "any" not in purpose:
            continue
        if chosen is None:
            chosen = icon
        if "192" in sizes:
            chosen = icon
            break
    src = (chosen or {}).get("src") or "icons/icon-192.png"
    if src.startswith("/"):
        return src
    return f"/{folder}/{src.lstrip('./')}"


def iso_utc(ts: int) -> str:
    return datetime.fromtimestamp(int(ts), tz=timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def git_marker(folder: Path) -> tuple[str, str] | None:
    """Last commit that touched this folder: (sha, updatedAt UTC)."""
    try:
        out = subprocess.check_output(
            ["git", "log", "-1", "--format=%H %ct", "--", folder.name],
            cwd=ROOT,
            text=True,
            stderr=subprocess.DEVNULL,
        ).strip()
    except (OSError, subprocess.CalledProcessError):
        return None
    if not out:
        return None
    parts = out.split()
    if len(parts) < 2:
        return None
    sha, ts = parts[0], parts[1]
    try:
        return sha, iso_utc(int(ts))
    except ValueError:
        return None


def content_marker(folder: Path) -> tuple[str, str]:
    """Stable hash of the folder's files, plus latest mtime as updatedAt."""
    digest = hashlib.sha256()
    latest = 0
    files = []
    for path in folder.rglob("*"):
        if not path.is_file():
            continue
        if path.name in SKIP_FILE_NAMES:
            continue
        if any(part.startswith(".") and part != "." for part in path.relative_to(folder).parts):
            continue
        files.append(path)
    for path in sorted(files, key=lambda p: p.relative_to(folder).as_posix()):
        rel = path.relative_to(folder).as_posix()
        digest.update(rel.encode("utf-8"))
        digest.update(b"\0")
        try:
            data = path.read_bytes()
            latest = max(latest, int(path.stat().st_mtime))
        except OSError:
            continue
        digest.update(hashlib.sha256(data).digest())
        digest.update(b"\n")
    version = "sha256:" + digest.hexdigest()[:16]
    updated = iso_utc(latest) if latest else datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    return version, updated


def folder_marker(folder: Path) -> tuple[str, str]:
    # Prefer the last git commit that touched the folder (Action uses fetch-depth: 0).
    # Fall back to a content hash so a shallow or non-git copy still gets a marker.
    git = git_marker(folder)
    if git:
        return git
    return content_marker(folder)


def build_entry(folder: str, manifest: dict, app: dict, version: str, updated_at: str) -> dict | None:
    merged = dict(manifest)
    merged.update({k: v for k, v in app.items() if v is not None})
    if merged.get("hidden") is True:
        return None
    name = merged.get("name") or merged.get("short_name") or folder
    short_name = merged.get("short_name") or name
    description = merged.get("description") or FALLBACK_DESCRIPTION.get(folder, "")
    icon = merged.get("icon") or pick_icon(manifest, folder)
    if icon and not str(icon).startswith("/"):
        icon = f"/{folder}/{str(icon).lstrip('./')}"
    url = merged.get("url") or f"/{folder}/"
    if not str(url).startswith("/"):
        url = f"/{folder}/{str(url).lstrip('./')}"
    order = merged.get("order")
    if order is None:
        order = PREFERRED_ORDER.index(folder) + 1 if folder in PREFERRED_ORDER else 100 + len(folder)
    try:
        order = int(order)
    except (TypeError, ValueError):
        order = 100
    return {
        "id": folder,
        "name": name,
        "short_name": short_name,
        "description": description,
        "url": url,
        "icon": icon,
        "theme_color": merged.get("theme_color") or "#FFB703",
        "background_color": merged.get("background_color") or "#FFF6E8",
        "order": order,
        "version": version,
        "updatedAt": updated_at,
    }


def main() -> int:
    apps: list[dict] = []
    for path in sorted(ROOT.iterdir(), key=lambda p: p.name):
        if not path.is_dir() or path.name in SKIP_DIRS or path.name.startswith("."):
            continue
        manifest = load_json(path / "manifest.json") or {}
        app = load_json(path / "app.json") or {}
        if not manifest and not app:
            continue
        version, updated_at = folder_marker(path)
        entry = build_entry(path.name, manifest, app, version, updated_at)
        if entry:
            apps.append(entry)
    apps.sort(key=lambda a: (a["order"], a["name"], a["id"]))
    payload = {
        "generated": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "apps": apps,
    }
    if OUT.is_file():
        try:
            prev = json.loads(OUT.read_text(encoding="utf-8"))
        except json.JSONDecodeError:
            prev = None
        if isinstance(prev, dict) and prev.get("apps") == apps:
            print(f"apps.json unchanged ({len(apps)} apps)")
            return 0
    text = json.dumps(payload, ensure_ascii=False, indent=2) + "\n"
    OUT.write_text(text, encoding="utf-8")
    print(f"wrote {OUT.relative_to(ROOT)} ({len(apps)} apps)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
