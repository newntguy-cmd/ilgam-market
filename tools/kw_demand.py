"""네이버 키워드 도구로 '누가, 얼마나 찾는지' 월간 검색량을 모읍니다. 결과는 암호화해 kwstats 브랜치에만 저장."""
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



SEEDS = {
    "입찰자(건설사)": ["나라장터입찰공고", "입찰정보", "낙찰정보", "개찰결과", "입찰정보사이트"],
    "협력업체 영업": ["건설현장정보", "신규공사현장", "착공예정현장", "공사현장찾기", "현장영업"],
    "가설·현장 품목": ["현장사무실", "컨테이너임대", "가설재임대", "비계임대", "안전용품납품"],
    "자재·납품": ["건설자재영업", "관급자재", "조달청납품", "자재납품", "건축자재도매"],
    "현장 정보": ["공사내역서", "물량내역서", "건설수주", "공사수주정보", "건설뉴스"],
    "경쟁·대체": ["산업의역군", "공새로", "건설정보사이트", "인포21C", "비드프로"],
}
out = {"at": time.strftime("%Y-%m-%d %H:%M"), "groups": {}}
for g, seeds in SEEDS.items():
    r = call("GET", "/keywordstool", {"hintKeywords": ",".join(seeds), "showDetail": "1"})
    rows = []
    for k in (r or {}).get("keywordList", []):
        def n(v):
            try: return int(v)
            except Exception: return 5  # "< 10" 은 5로
        pc, mo = n(k.get("monthlyPcQcCnt")), n(k.get("monthlyMobileQcCnt"))
        rows.append({"kw": k.get("relKeyword"), "pc": pc, "mo": mo, "tot": pc + mo, "comp": k.get("compIdx"), "seed": k.get("relKeyword") in seeds,
                     "clk": round(float(k.get("monthlyAvePcClkCnt") or 0) + float(k.get("monthlyAveMobileClkCnt") or 0), 1)})
    rows.sort(key=lambda x: -x["tot"])
    out["groups"][g] = rows
    print(g, len(rows))
    time.sleep(1)
os.makedirs("/tmp/kw", exist_ok=True)
json.dump(out, open("/tmp/kw/kw.json", "w"), ensure_ascii=False)
