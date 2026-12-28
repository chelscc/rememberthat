#!/usr/bin/env python3
"""Add 'Save from Instagram and Facebook' to a copy of Sv2.
Usage: python3 patch.py <sv2 index.html> <output.html> [--app]
  --app  also swaps the preview's <title>/claude:search lines for the real app's head
         (manifest, home screen icon), as used on the GitHub sv2 branch
Touches Sv2 in three small places, so it can be re-applied to any later Sv2:
  1. a 'share' screen in render()'s view list
  2. a 'Save from other apps' card on the Me screen
  3. share.css before </style> and share.js as its own <script> before </body>
"""
import sys, pathlib
here = pathlib.Path(__file__).resolve().parent
src, out = sys.argv[1], sys.argv[2]
app = "--app" in sys.argv[3:]
s = pathlib.Path(src).read_text(encoding="utf8")
if 'id="rt-share"' in s:
    # already has the feature: just swap in the newest share.js
    js = (here / "share.js").read_text(encoding="utf8")
    i = s.index('<script id="rt-share">') + len('<script id="rt-share">')
    j = s.index("</script>", i)
    s = s[:i] + "\n" + js + "\n" + s[j:]
    pathlib.Path(out).write_text(s, encoding="utf8")
    print("updated share.js", len(s))
    sys.exit(0)

def rep(old, new):
    global s
    n = s.count(old)
    if n != 1:
        sys.exit(f"expected 1 match, found {n}: {old[:60]!r}")
    s = s.replace(old, new)

rep('me:vMe,bin:vBin}', 'me:vMe,bin:vBin,share:()=>vShare()}')
rep(' <div class="lab">Your saves</div>', ' ${typeof rtMeRows==="function"?rtMeRows():""}\n <div class="lab">Your saves</div>')
if app:
    import re
    head = """<title>Remember That</title>
<meta name="theme-color" content="#ffffff">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
<meta name="apple-mobile-web-app-title" content="Remember That">
<link rel="manifest" href="manifest.webmanifest">
<link rel="apple-touch-icon" href="icons/icon-180.png">
<link rel="icon" type="image/png" href="icons/icon-192.png">"""
    s, n = re.subn(r'<title>Remember That Sv2</title>\s*(<meta name="claude:search"[^>]*>)?', lambda m: head, s, count=1)
    if n != 1:
        sys.exit("couldn't find the preview title")
css = (here / "share.css").read_text(encoding="utf8")
js = (here / "share.js").read_text(encoding="utf8")
i = s.rfind("</style>")
s = s[:i] + css + s[i:]
i = s.rfind("</body>")
s = s[:i] + '<script id="rt-share">\n' + js + "\n</script>\n" + s[i:]
pathlib.Path(out).parent.mkdir(parents=True, exist_ok=True)
pathlib.Path(out).write_text(s, encoding="utf8")
print("ok", len(s))
