# stitches the shared head, nav and footer into each page
import os, re
OUT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
V = "1"
def head(title, desc, extra=""):
    return f'''<!DOCTYPE html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>{title}</title><meta name="description" content="{desc}"><meta name="theme-color" content="#060307">
<link rel="icon" href="/favicon.svg?v={V}" type="image/svg+xml"><link rel="icon" href="/favicon.png?v={V}" type="image/png"><link rel="apple-touch-icon" href="/apple-touch-icon.png?v={V}">
<meta property="og:title" content="{title}"><meta property="og:description" content="{desc}"><meta property="og:image" content="/og.jpg"><meta name="twitter:card" content="summary_large_image">
<link rel="preload" href="/assets/fonts/is.woff2" as="font" type="font/woff2" crossorigin><link rel="preload" href="/assets/fonts/mr.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/assets/css/omen.css?v={V}">{extra}
<script src="/assets/js/config.js?v={V}"></script>
<script type="importmap">{{"imports":{{"three":"/assets/vendor/three.module.js","three/addons/":"/assets/vendor/addons/"}}}}</script>
</head>'''
NAV = '''<header class="top"><a class="wm" href="/" aria-label="omen"><i></i>omen</a>
<nav class="links"><a href="/">Home</a><a href="/seal">Seal a call</a><a href="/board">Board</a><a href="/docs">Docs</a></nav>
<div class="rt"><span class="pill"><i class="dot" id="nd"></i>round <b id="nr">—</b></span><button class="btn sm" id="conn">connect</button></div><div class="prog"></div></header>'''
FOOT = '''<footer class="foot"><div class="wrap"><a class="wm" href="/" style="font-size:20px"><i></i>omen</a><span>Sealed calls on Solana.</span><span>time by drand quicknet · <span id="utc">--:--:--</span> UTC</span><span class="sp"><a href="/seal">seal</a><a href="/board">board</a><a href="/docs">docs</a></span></div></footer>
<button class="tbtn" id="tbtn">&gt;_ press /</button><div class="term" id="term"><div class="wt"><i></i><i></i><i></i><span>omen@drand:~</span><span class="rr">esc to close</span></div><pre id="tout"></pre><form id="tf"><span>›</span><input id="tin" autocomplete="off" spellcheck="false" placeholder="type help"></form></div><div class="toast" id="toast"></div>'''
for f in sorted(os.listdir(os.path.dirname(os.path.abspath(__file__)))):
    if not f.endswith(".src.html"): continue
    s = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), f)).read()
    m = re.match(r"<!--(.*?)\|(.*?)-->\n", s); s = s[m.end():]
    pre = ""
    if f == "index.src.html": pre = '\n<script>try{if(!sessionStorage.getItem("omen:intro")&&!location.hash&&!new URLSearchParams(location.search).has("nointro")&&!matchMedia("(prefers-reduced-motion: reduce)").matches)document.documentElement.classList.add("i")}catch(e){}</script>'
    out = head(m.group(1), m.group(2), pre) + s.replace("<!--NAV-->", NAV).replace("<!--FOOT-->", FOOT).replace("?v=V", "?v=" + V)
    open(os.path.join(OUT, f.replace(".src", "")), "w").write(out); print("built", f.replace(".src", ""))
