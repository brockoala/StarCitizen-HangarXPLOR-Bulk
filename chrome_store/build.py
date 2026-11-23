"""Package the selection-only Chrome extension using only bundled files."""

import argparse
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo


ROOT = Path(__file__).resolve().parents[1]


def build(output_dir: Path) -> Path:
    manifest_file = ROOT / "manifest_chrome.json"
    manifest = json.loads(manifest_file.read_text(encoding="utf-8"))
    paths = {
        "LICENSE",
        "chrome_store/CREDITS.md",
        "chrome_store/PRIVACY.md",
        "chrome_store/about.js",
        manifest["action"]["default_popup"],
        *manifest["icons"].values(),
    }
    for script in manifest["content_scripts"]:
        paths.update(script["js"])
        paths.update(script["css"])
    for group in manifest["web_accessible_resources"]:
        paths.update(group["resources"])

    entries = {path: (ROOT / path).read_bytes() for path in paths}
    entries["manifest.json"] = manifest_file.read_bytes()
    output_dir.mkdir(parents=True, exist_ok=True)
    output = output_dir / f'hangar-selection-tools-{manifest["version"]}.zip'
    with ZipFile(output, "w") as archive:
        for path, contents in sorted(entries.items()):
            archive.writestr(ZipInfo(path), contents, compress_type=ZIP_DEFLATED)
    return output.resolve()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output_dir", type=Path, help="Directory for the Chrome Web Store ZIP")
    print(build(parser.parse_args().output_dir))
