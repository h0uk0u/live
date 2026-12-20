"""Rebuild binary assets for the Phase 3 Tauri app from the PWA bundle.

The repository stores the character parts as data URLs inside
model/assets.js (text), so the PNG parts and icons are reconstructed
here at build time instead of being committed as binaries.
"""
import base64
import json
import os
import re
import struct

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))


def decode_data_url(url):
    return base64.b64decode(url.split(",", 1)[1])


def main():
    assets_js = open(os.path.join(ROOT, "model", "assets.js"), encoding="utf-8").read()
    asset = json.loads(assets_js[len("window.SOUKA_ASSET="):].rstrip().rstrip(";"))

    parts_dir = os.path.join(ROOT, "phase3", "web", "Parts")
    os.makedirs(parts_dir, exist_ok=True)
    for part_id, url in asset["textures"].items():
        with open(os.path.join(parts_dir, part_id + ".png"), "wb") as f:
            f.write(decode_data_url(url))
    print(f"parts: {len(asset['textures'])}")

    icon_svg = open(os.path.join(ROOT, "icon.svg"), encoding="utf-8").read()
    match = re.search(r'href="(data:image/png;base64,[^"]+)"', icon_svg)
    if not match:
        raise SystemExit("icon.svg does not contain an embedded PNG")
    icon_png = decode_data_url(match.group(1))

    icons_dir = os.path.join(ROOT, "phase3", "icons")
    os.makedirs(icons_dir, exist_ok=True)
    with open(os.path.join(icons_dir, "icon.png"), "wb") as f:
        f.write(icon_png)

    # Minimal ICO container wrapping the PNG (supported by Windows).
    header = struct.pack("<HHH", 0, 1, 1)
    entry = struct.pack(
        "<BBBBHHII", 0, 0, 0, 0, 1, 32, len(icon_png), len(header) + 16
    )
    with open(os.path.join(icons_dir, "icon.ico"), "wb") as f:
        f.write(header + entry + icon_png)
    print("icons: icon.png, icon.ico")

    extra_path = os.path.join(ROOT, "phase3", "assets-extra.json")
    if os.path.exists(extra_path):
        extra = json.load(open(extra_path, encoding="utf-8"))
        for rel, b64 in extra.items():
            target = os.path.join(ROOT, rel)
            os.makedirs(os.path.dirname(target), exist_ok=True)
            with open(target, "wb") as f:
                f.write(base64.b64decode(b64))
        print(f"extra: {len(extra)}")


if __name__ == "__main__":
    main()
