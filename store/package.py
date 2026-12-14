"""Build the unsigned upload ZIP for both browser stores from the current source."""
import argparse
import json
import re
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

root = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("output", type=Path, help="Directory for the store ZIP")
args = parser.parse_args()
manifest = json.loads((root / "manifest.json").read_text(encoding="utf8"))
site = manifest.pop("host_permissions")
assert manifest.pop("content_scripts")[0]["matches"] == site
manifest["optional_host_permissions"] = site
manifest["permissions"] = ["alarms", "scripting"]
manifest["background"] = {"service_worker": "managed-worker.js"}
manifest["options_page"] = "recording.html"
manifest["content_security_policy"]["extension_pages"] = (
    "script-src 'self'; object-src 'none'; "
    "connect-src https://legends-rpg.com/deadzone-salvage/api.php https://kluxai.org/deadzone/api/chat; base-uri 'none'"
)
files = {"manifest.json": (json.dumps(manifest, indent=2, ensure_ascii=False) + "\n").encode()}
finder = (root / "finder.html").read_text(encoding="utf8")
def replace_once(pattern, replacement):
    global finder
    finder, count = re.subn(pattern, replacement, finder, flags=re.S)
    if count != 1:
        raise ValueError(f"Review the store popup markup; expected one match for {pattern}")

replace_once(r'  <script defer src="updates-panel\.js"></script>\n', '')
replace_once(r'<button id="updatesToggle".*?</button>',
             '<a class="footer-link" href="recording.html" target="_blank" rel="noopener">Recording</a>')
replace_once(r'    <section id="updatePanel".*?</section>\n', '')
files["finder.html"] = finder.encode()
for name in ("catalog.js", "catalog-levels.js", "community-view.js", "community-worker.js", "community.js",
             "credits.html", "field-log.css", "field-log.html", "field-log.js", "finder.js",
             "fair-trade.css", "fair-trade.js", "fair-trade-data.js",
             "live-pickups.js", "loot-collector.js", "loot-reader.js", "loot-store.js",
             "loot-worker.js", "search.js", "style.css","range.css"):
    files[name] = (root / name).read_bytes()
for name in ("managed-worker.js", "recording.html", "recording.js"):
    files[name] = (root / "store" / name).read_bytes()
for path in (root / "assets").rglob("*"):
    if path.is_file():
        files[path.relative_to(root).as_posix()] = path.read_bytes()
files["assets/icon-128.png"] = (root / "store/icon-128.png").read_bytes()

args.output.mkdir(parents=True, exist_ok=True)
zip_path = args.output / f'Dead-Zone-Salvage-Index-{manifest["version"]}-stores.zip'
with ZipFile(zip_path, "w") as archive:
    for name, content in sorted(files.items()):
        info = ZipInfo(name)
        info.create_system = 3
        info.external_attr = 0o100644 << 16
        archive.writestr(info, content, compress_type=ZIP_DEFLATED, compresslevel=9)
print(zip_path.resolve())
