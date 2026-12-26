#!/usr/bin/env python3
"""Concatenate src/ parts into index.html and generate index.svg (XML-valid)."""
import pathlib, re, sys
import xml.etree.ElementTree as ET

root = pathlib.Path(__file__).parent
src = root / "src"

HTML_PARTS = ["00_head.html", "10_style.html", "99_tail.html"]
JS_PARTS = ["20_core.js", "30_levels.js", "40_world.js", "45_audio.js", "50_physics.js", "60_ui.js", "70_loop.js"]

out = []
for name in HTML_PARTS[:2]:
    p = src / name
    if not p.exists():
        sys.exit("missing src/" + name)
    out.append(p.read_text(encoding="utf-8").rstrip("\n"))

js = []
for name in JS_PARTS:
    p = src / name
    if not p.exists():
        sys.exit("missing src/" + name)
    js.append(p.read_text(encoding="utf-8").rstrip("\n"))
out.append("<script>//<![CDATA[\n" + "\n".join(js) + "\n//]]></script>")
out.append((src / "99_tail.html").read_text(encoding="utf-8").rstrip("\n"))

html = "\n".join(out) + "\n"
(root / "index.html").write_text(html, encoding="utf-8")

m = re.search(r"<!--GAME-->\n(.*?)\n<!--/GAME-->", html, re.S)
if not m:
    sys.exit("GAME markers not found")
game = m.group(1)
# the GAME block is a full document body: unwrap its closing body/html tags for the svg wrapper
game = re.sub(r"\s*</body>\s*</html>\s*$", "", game)

svg = (
    '<?xml version="1.0" encoding="UTF-8"?>\n'
    '<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none" style="background:#07090d">\n'
    '  <foreignObject x="0" y="0" width="100%" height="100%">\n'
    '    <html xmlns="http://www.w3.org/1999/xhtml">\n'
    '      <head>\n'
    '        <meta charset="utf-8"/>\n'
    '        <title>portal // web proto v4</title>\n'
    '      </head>\n'
    '      <body style="margin:0;background:#07090d;overflow:hidden">\n'
    + game + '\n'
    '      </body>\n'
    '    </html>\n'
    '  </foreignObject>\n'
    '</svg>\n'
)
(root / "index.svg").write_text(svg, encoding="utf-8")
ET.fromstring(svg)
print("index.html bytes:", len(html.encode()), "| index.svg bytes:", len(svg.encode()), "| XML valid")
