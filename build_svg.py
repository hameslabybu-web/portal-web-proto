#!/usr/bin/env python3
import re, sys, pathlib

root = pathlib.Path(__file__).parent
html = (root / "index.html").read_text(encoding="utf-8")

m = re.search(r"<!--GAME-->\n(.*?)\n<!--/GAME-->", html, re.S)
if not m:
    sys.exit("GAME markers not found")
game = m.group(1)

# the embedded copy keeps its own CDATA wrappers; markup inside must be XML well-formed
svg = (
    '<?xml version="1.0" encoding="UTF-8"?>\n'
    '<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none" style="background:#07090d">\n'
    '  <foreignObject x="0" y="0" width="100%" height="100%">\n'
    '    <html xmlns="http://www.w3.org/1999/xhtml">\n'
    '      <head>\n'
    '        <meta charset="utf-8"/>\n'
    '        <title>portal // web proto v2</title>\n'
    '      </head>\n'
    '      <body style="margin:0;background:#07090d;overflow:hidden">\n'
    + game + '\n'
    '      </body>\n'
    '    </html>\n'
    '  </foreignObject>\n'
    '</svg>\n'
)

(root / "index.svg").write_text(svg, encoding="utf-8")

# validate XML
import xml.etree.ElementTree as ET
ET.fromstring(svg)
print("index.svg written and XML-valid, bytes:", len(svg.encode()))
