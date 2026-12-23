#!/usr/bin/env python3
"""Static validation for standalone HTML demos in reference/."""
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlparse
import re
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[1]
REF = ROOT / "reference"
errors = []
checked = 0

class Document(HTMLParser):
    def __init__(self, path):
        super().__init__(convert_charrefs=True)
        self.path = path
        self.ids = set()
        self.links = []
        self.scripts = []
        self.current_script = None
        self.has_doctype = False
        self.has_title = False
        self.has_lang = False

    def handle_decl(self, decl):
        if decl.lower().startswith("doctype html"):
            self.has_doctype = True

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "html" and attrs.get("lang"):
            self.has_lang = True
        if tag == "title":
            self.has_title = True
        if attrs.get("id"):
            value = attrs["id"]
            if value in self.ids:
                errors.append(f"{self.path}: duplicate id #{value}")
            self.ids.add(value)
        for key in ("src", "href"):
            value = attrs.get(key)
            if value:
                self.links.append((key, value))
        if tag == "script":
            self.current_script = {"attrs": attrs, "text": []}

    def handle_data(self, data):
        if self.current_script is not None:
            self.current_script["text"].append(data)

    def handle_endtag(self, tag):
        if tag == "script" and self.current_script is not None:
            self.scripts.append(self.current_script)
            self.current_script = None

def fail(message):
    errors.append(message)

if not REF.is_dir():
    print("reference/: directory not found", file=sys.stderr)
    sys.exit(1)

html_files = sorted(p for p in REF.rglob("*.html") if p.is_file())
if not html_files:
    fail("reference/: no HTML files found")

with tempfile.TemporaryDirectory(prefix="tc-reference-") as tmp:
    temp_root = Path(tmp)
    for html in html_files:
        checked += 1
        rel = html.relative_to(ROOT)
        doc = Document(rel.as_posix())
        try:
            source = html.read_text(encoding="utf-8")
        except UnicodeDecodeError as exc:
            fail(f"{rel}: not valid UTF-8 ({exc})")
            continue
        try:
            doc.feed(source)
            doc.close()
        except Exception as exc:
            fail(f"{rel}: HTML parsing failed: {exc}")
            continue

        if not re.search(r"<!doctype\\s+html\\s*>", source, re.I):
            fail(f"{rel}: missing <!doctype html>")
        if not doc.has_lang:
            fail(f"{rel}: <html> is missing its lang attribute")
        if not doc.has_title:
            fail(f"{rel}: missing <title>")

        for attr, value in doc.links:
            parsed = urlparse(value)
            if parsed.scheme or value.startswith(("#", "data:", "blob:")):
                if parsed.scheme and parsed.scheme not in ("https", "http", "data", "blob"):
                    fail(f"{rel}: unsupported URL scheme in {attr}={value}")
                continue
            local = (html.parent / value.split("#", 1)[0].split("?", 1)[0]).resolve()
            if not local.exists():
                fail(f"{rel}: missing local {attr} target: {value}")

        for index, item in enumerate(doc.scripts):
            attrs = item["attrs"]
            src = attrs.get("src")
            if src:
                parsed = urlparse(src)
                if parsed.scheme in ("http", "https"):
                    if parsed.scheme != "https":
                        fail(f"{rel}: external script must use HTTPS: {src}")
                    if "@" not in parsed.path and "jsdelivr.net" in parsed.netloc:
                        fail(f"{rel}: jsDelivr dependency should be version-pinned: {src}")
                    continue
                local = (html.parent / src.split("?", 1)[0]).resolve()
                if not local.is_file():
                    fail(f"{rel}: missing local script: {src}")
                elif local.suffix in (".js", ".mjs", ".cjs"):
                    check_path = local
                else:
                    continue
            else:
                code = "".join(item["text"]).strip()
                if not code or attrs.get("type", "").lower() in ("application/json", "application/ld+json", "importmap"):
                    continue
                check_path = temp_root / f"inline-{checked}-{index}.mjs"
                check_path.write_text(code, encoding="utf-8")
            result = subprocess.run(
                ["node", "--check", str(check_path)],
                text=True, capture_output=True
            )
            if result.returncode:
                fail(f"{rel}: JavaScript syntax error in script #{index + 1}:\n{result.stderr.strip()}")

if errors:
    print(f"REFERENCE VALIDATION FAILED ({len(errors)} issue(s), {checked} HTML file(s) scanned)")
    for error in errors:
        print(f"::error::{error.replace(chr(10), ' ')}")
    sys.exit(1)

print(f"REFERENCE VALIDATION PASSED: {checked} HTML file(s), local asset paths and JavaScript syntax checked.")
