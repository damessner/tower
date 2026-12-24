#!/usr/bin/env python3
"""Inline the Vite build into one HTML file for the Android WebView.

Android WebView CORS-blocks external ES modules from file://, so the APK's
bundled fallback must be a single self-contained index.html.

Usage: python3 scripts/inline_dist.py [dist_dir] [out_file]
Defaults: dist -> android/app/assets/index.html
Build dist first with a relative base: npx vite build --base=./
"""
import pathlib
import re
import sys

root = pathlib.Path(__file__).resolve().parent.parent
dist = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else root / "dist"
out = (pathlib.Path(sys.argv[2]) if len(sys.argv) > 2
       else root / "android/app/assets/index.html")

html = (dist / "index.html").read_text(encoding="utf-8")


def inline_css(match: re.Match) -> str:
    href = match.group(1).lstrip("./")
    return "<style>\n" + (dist / href).read_text(encoding="utf-8") + "\n</style>"


def inline_js(match: re.Match) -> str:
    src = match.group(1).lstrip("./")
    js = (dist / src).read_text(encoding="utf-8").replace("</script", "<\\/script")
    error_hook = (
        '<script>\nwindow.addEventListener("error",function(e){'
        'var r=document.getElementById("root");'
        'if(r&&!r.dataset.mounted){r.innerHTML='
        '"<div style=\\"color:#f4f1e8;font-family:sans-serif;padding:24px\\">'
        '<h2>Tower failed to start</h2><p>"+(e.message||"Unknown error")+'
        '"</p><p>Screenshot this and send it to Muse.</p></div>";}});\n'
    )
    return error_hook + js + "\n</script>"


html = re.sub(r'<link[^>]+href="([^"]+\.css)"[^>]*>', inline_css, html)
html = re.sub(r'<script[^>]+src="([^"]+\.js)"[^>]*></script>', inline_js, html)
html = html.replace(
    '<div id="root"></div>',
    '<div id="root"><div style="color:#f4f1e8;font-family:sans-serif;'
    'padding:24px">Loading Tower…</div></div>',
)

if "./assets/" in html or "/assets/" in html:
    raise SystemExit("inline failed: external asset reference remains")

out.parent.mkdir(parents=True, exist_ok=True)
out.write_text(html, encoding="utf-8")
print(f"inlined {len(html)} bytes -> {out}")
