"""사이트 지도의 주소를 네이버·빙(IndexNow)에 알려 빨리 수집되게 합니다."""
import re, json, sys, urllib.request, glob, time
KEY = "d2c4d214dfce0cf92e84fea783b90a74"
HOST = "ilgammarket.co.kr"
urls = []
for f in sorted(glob.glob("sitemap-*.xml")):
    urls += re.findall(r"<loc>([^<]+)</loc>", open(f, encoding="utf-8").read())
pri = lambda u: (0 if u.rstrip('/').count('/') <= 3 else 1 if '/a/' in u or '/b/' in u else 2)
urls = sorted(set(urls), key=pri)
lim = int(sys.argv[1]) if len(sys.argv) > 1 else 10000
urls = urls[:lim]
print("보낼 주소", len(urls))
for ep in ("https://searchadvisor.naver.com/indexnow", "https://api.indexnow.org/indexnow"):
    for i in range(0, len(urls), 10000):
        body = json.dumps({"host": HOST, "key": KEY, "keyLocation": f"https://{HOST}/{KEY}.txt", "urlList": urls[i:i+10000]}).encode()
        req = urllib.request.Request(ep, data=body, headers={"Content-Type": "application/json; charset=utf-8"})
        try:
            r = urllib.request.urlopen(req, timeout=60); print(ep, i, r.status)
        except Exception as e:
            print(ep, i, "오류", getattr(e, "code", ""), str(e)[:120])
        time.sleep(2)
