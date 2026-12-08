"""네이버 검색광고 조정(입찰가·키워드 추가·하루 예산)을 API로 반영합니다. 설정은 tools/ad_plan.json."""
import base64, hashlib, hmac, json, os, sys, time, urllib.parse, urllib.request
BASE = "https://api.searchad.naver.com"
CID, LIC, SEC = (os.environ[k].strip() for k in ("NAVER_AD_CUSTOMER_ID", "NAVER_AD_ACCESS_LICENSE", "NAVER_AD_SECRET_KEY"))


def call(method, path, params=None, body=None):
    ts = str(int(time.time() * 1000))
    sig = base64.b64encode(hmac.new(SEC.encode(), f"{ts}.{method}.{path}".encode(), hashlib.sha256).digest()).decode()
    q = ("?" + urllib.parse.urlencode(params)) if params else ""
    data = json.dumps(body).encode() if body is not None else None
    h = {"X-Timestamp": ts, "X-API-KEY": LIC, "X-Customer": CID, "X-Signature": sig, "Content-Type": "application/json; charset=UTF-8"}
    try:
        r = urllib.request.urlopen(urllib.request.Request(BASE + path + q, data=data, headers=h, method=method), timeout=30)
        t = r.read()
        return json.loads(t) if t else {}
    except urllib.error.HTTPError as e:
        print("오류", method, path, e.code, e.read()[:300].decode("utf-8", "replace"))
        return None


