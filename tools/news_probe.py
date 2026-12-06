import json, re, html, sys, os, urllib.parse
import http.cookiejar, urllib.request
op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
def get(u):
    return op.open(urllib.request.Request(u, headers={"User-Agent": "Mozilla/5.0"}), timeout=25).read()
os.makedirs("/tmp/pr", exist_ok=True)
items = json.load(open("data/news.json"))["items"]
n = 0
for k, r in enumerate(items[:12]):
    h = get(r["l"])
    open(f"/tmp/pr/{k}.html", "wb").write(h)
    t = h.decode("utf-8", "replace")
    pdf = [html.unescape(a) for a in re.findall(r'href="([^"]*DWN\.jsp[^"]*)"', t)]
    pdf = [a for a in pdf if ".pdf" in urllib.parse.unquote(a).lower()] if pdf else []
    print(k, r["s"], len(h), len(pdf))
    if pdf:
        u = "https://www.molit.go.kr" + pdf[0]
        open(f"/tmp/pr/{k}.pdf", "wb").write(get(u))
