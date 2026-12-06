import json, re, html, subprocess, sys, os
sys.path.insert(0, os.path.dirname(__file__))
import http.cookiejar, urllib.request
op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
def get(u):
    return op.open(urllib.request.Request(u, headers={"User-Agent": "Mozilla/5.0"}), timeout=25).read()
items = json.load(open("data/news.json"))["items"]
for s in ("보도자료", "입찰안내"):
    r = next(x for x in items if x["s"] == s)
    h = get(r["l"]).decode("utf-8", "replace")
    print("=====", s, r["l"])
    links = re.findall(r'href="([^"]+)"[^>]*>([^<]{0,200})', h)
    for a, t in links:
        if "DWN" in a or "Download" in a or ".pdf" in t.lower():
            print("LINK", html.unescape(a)[:200], "|", t.strip()[:80])
    i = h.find("bd_view")
    print(re.sub(r"\s+", " ", h[i:i+3000]))
    pdf = [html.unescape(a) for a, t in links if ".pdf" in (a + t).lower()]
    if pdf:
        u = pdf[0] if pdf[0].startswith("http") else "https://www.molit.go.kr" + pdf[0]
        open("/tmp/x.pdf", "wb").write(get(u))
        out = subprocess.run(["pdftotext", "/tmp/x.pdf", "-"], capture_output=True, text=True).stdout
        print("PDFTEXT", len(out)); print(out[:5000])
