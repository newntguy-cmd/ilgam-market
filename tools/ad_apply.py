"""네이버 검색광고 조정(입찰가·키워드 추가·하루 예산)을 API로 반영합니다. 설정은 tools/ad_plan.json."""
import base64, hashlib, hmac, json, os, sys, time, urllib.parse, urllib.request
BASE = "https://api.searchad.naver.com"
import builtins, atexit
if os.environ.get("GITHUB_ACTIONS"):
    # 공개 저장소라 실행 기록에 키워드·입찰가 같은 광고 정보를 남기지 않습니다. 줄 수만 남깁니다.
    _P, _N = builtins.print, [0, 0]
    def print(*a, **k):
        _N[0] += 1
        if any(w in " ".join(map(str, a)) for w in ("실패", "오류", "error", "Error")): _N[1] += 1
    atexit.register(lambda: _P(f"광고 반영 끝: 기록 {_N[0]}줄, 실패 {_N[1]}건 (상세는 비공개)"))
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


def estimate():
    for dev in ("MOBILE", "PC"):
        for kw in ("나라장터입찰공고", "입찰공고", "관급공사"):
            items = [{"key": kw, "position": i} for i in range(1, 6)]
            r = call("POST", "/estimate/average-position-bid/keyword", body={"device": dev, "items": items})
            if r:
                print("예상", dev, kw, " / ".join(f"{e['position']}위 {e['bid']}원" for e in r.get("estimate", [])))


def probe(words):
    out = {}
    for i in range(0, len(words), 5):
        r = call("GET", "/keywordstool", {"hintKeywords": ",".join(w.replace(" ", "") for w in words[i:i + 5]), "showDetail": "1"}) or {}
        for k in r.get("keywordList", []):
            out[k["relKeyword"]] = k
        time.sleep(0.3)
    num = lambda v: 5 if isinstance(v, str) else v
    rows = sorted(out.values(), key=lambda k: -(num(k["monthlyPcQcCnt"]) + num(k["monthlyMobileQcCnt"])))
    import re
    pick = [k for k in rows if re.search("입찰|낙찰|개찰|조달|나라장터|관급|현장|영업|납품|공고|수주", k["relKeyword"])]
    print("검색량", json.dumps([[k["relKeyword"], num(k["monthlyPcQcCnt"]) + num(k["monthlyMobileQcCnt"]), k.get("compIdx"), k.get("plAvgDepth")] for k in pick[:400]], ensure_ascii=False))


plan = json.load(open(os.path.join(os.path.dirname(__file__), "ad_plan.json"), encoding="utf-8"))
if os.environ.get("PROBE"):
    probe(plan.get("probe", [])); sys.exit(0)
camps = call("GET", "/ncc/campaigns") or []
for c in camps:
    if plan.get("dailyBudget"):
        c2 = dict(c); c2["useDailyBudget"] = True; c2["dailyBudget"] = plan["dailyBudget"]
        r = call("PUT", f"/ncc/campaigns/{c['nccCampaignId']}", {"fields": "budget"}, c2)
        print("하루 예산", "반영" if r else "실패")
    for g in call("GET", "/ncc/adgroups", {"nccCampaignId": c["nccCampaignId"]}) or []:
        if plan.get("groupBid") and g.get("bidAmt") != plan["groupBid"]:
            g3 = dict(g); g3["bidAmt"] = plan["groupBid"]
            print("광고그룹 기본 입찰가", "반영" if call("PUT", f"/ncc/adgroups/{g['nccAdgroupId']}", {"fields": "bidAmt"}, g3) else "실패")
        mw = plan.get("mobileWeight")
        if mw and g.get("mobileNetworkBidWeight") != mw:
            done = False
            for f in ("networkBidWeight", "bidWeight", "mobileNetworkBidWeight"):
                g4 = dict(g); g4["mobileNetworkBidWeight"] = mw
                if call("PUT", f"/ncc/adgroups/{g['nccAdgroupId']}", {"fields": f}, g4):
                    done = True; print("모바일 가중치", mw, "% 반영 (", f, ")"); break
            if not done:
                print("모바일 가중치 실패")
        print("현재 모바일 가중치", g.get("mobileNetworkBidWeight"), "PC", g.get("pcNetworkBidWeight"))
        if plan.get("groupBudget") and g.get("dailyBudget") != plan["groupBudget"]:
            g2 = dict(g); g2["useDailyBudget"] = True; g2["dailyBudget"] = plan["groupBudget"]
            print("광고그룹 하루 예산", "반영" if call("PUT", f"/ncc/adgroups/{g['nccAdgroupId']}", {"fields": "budget"}, g2) else "실패")
        kws = call("GET", "/ncc/keywords", {"nccAdgroupId": g["nccAdgroupId"]}) or []
        have = {k["keyword"]: k for k in kws}
        ok = 0
        for name, bid in plan.get("bids", {}).items():
            k = have.get(name)
            if not k:
                continue
            k2 = dict(k); k2["bidAmt"] = bid; k2["useGroupBidAmt"] = False
            if call("PUT", f"/ncc/keywords/{k['nccKeywordId']}", {"fields": "bidAmt"}, k2):
                ok += 1
        print("입찰가 변경", ok, "개")
        for name in plan.get("off", []):
            k = have.get(name)
            if k and not k.get("userLock"):
                k2 = dict(k); k2["userLock"] = True
                print("키워드 끔", name, "성공" if call("PUT", f"/ncc/keywords/{k['nccKeywordId']}", {"fields": "userLock"}, k2) else "실패")
        for name, k in have.items():
            if k.get("userLock") and name not in plan.get("off", []) and (name in plan.get("bids", {}) or name in plan.get("add", {})):
                k2 = dict(k); k2["userLock"] = False
                print("키워드 켬", name, "성공" if call("PUT", f"/ncc/keywords/{k['nccKeywordId']}", {"fields": "userLock"}, k2) else "실패")
        new = [{"nccAdgroupId": g["nccAdgroupId"], "keyword": n, "bidAmt": b, "useGroupBidAmt": False} for n, b in plan.get("add", {}).items() if n not in have]
        added = 0
        for i in range(0, len(new), 50):
            r = call("POST", "/ncc/keywords", {"nccAdgroupId": g["nccAdgroupId"]}, new[i:i + 50])
            if r:
                added += len(r)
        print("키워드 추가", added, "개 /", len(new), "개 시도")
        break  # 첫 광고그룹(핵심키워드)에만
    groups = call("GET", "/ncc/adgroups", {"nccCampaignId": c["nccCampaignId"]}) or []
    base = groups[0] if groups else None
    for G in plan.get("groups", []):
        g = next((x for x in groups if x["name"] == G["name"]), None)
        if not g and base:
            body = {"nccCampaignId": c["nccCampaignId"], "name": G["name"], "pcChannelId": base["pcChannelId"], "mobileChannelId": base["mobileChannelId"], "bidAmt": G["bid"], "adgroupType": base.get("adgroupType") or "WEB_SITE"}
            g = call("POST", "/ncc/adgroups", None, body)
            print("광고그룹 생성", G["name"], "성공" if g else "실패")
        if not g:
            continue
        gid = g["nccAdgroupId"]
        mw = plan.get("mobileWeight")
        if mw and g.get("mobileNetworkBidWeight") != mw:
            g4 = dict(g); g4["mobileNetworkBidWeight"] = mw
            print(G["name"], "모바일 가중치", "반영" if call("PUT", f"/ncc/adgroups/{gid}", {"fields": "networkBidWeight"}, g4) else "실패")
        ads = call("GET", "/ncc/ads", {"nccAdgroupId": gid}) or []
        for a in ads:  # 소재 칸(그룹당 5개) 비우기: 꺼 둔 소재 중 지울 것
            if (a.get("ad") or {}).get("headline") in plan.get("adDelete", []):
                print(G["name"], "소재 삭제", a["ad"]["headline"], "성공" if call("DELETE", f"/ncc/ads/{a['nccAdId']}") is not None else "실패")
        ads = call("GET", "/ncc/ads", {"nccAdgroupId": gid}) or []
        have_h = {(a.get("ad") or {}).get("headline") for a in ads}
        for ad in G.get("ads", []):
            if ad["headline"] in have_h:
                continue
            body = {"type": "TEXT_45", "nccAdgroupId": gid, "ad": {"headline": ad["headline"], "description": ad["description"], "pc": {"final": G["url"]}, "mobile": {"final": G["url"]}}}
            print(G["name"], "소재 추가", ad["headline"], "성공" if call("POST", "/ncc/ads", None, body) else "실패")
        if G.get("sublinks"):
            ext = call("GET", "/ncc/ad-extensions", {"ownerId": gid}) or []
            if not any(e.get("type") == "SUB_LINKS" for e in ext):
                r = call("POST", "/ncc/ad-extensions", None, {"ownerId": gid, "type": "SUB_LINKS", "adExtension": G["sublinks"]})
                print(G["name"], "서브링크", "성공" if r else "실패")
        bext = call("GET", "/ncc/ad-extensions", {"ownerId": base["nccAdgroupId"]}) or []
        gext = call("GET", "/ncc/ad-extensions", {"ownerId": gid}) or []
        for e in bext:
            print("기존그룹 확장", e.get("type"), e.get("status"), e.get("inspectStatus"), "켜짐" if not e.get("userLock") else "꺼짐", e.get("regTm", "")[:16], json.dumps(e.get("adExtension"), ensure_ascii=False)[:260])
        for e in gext:
            print("새그룹 확장", G["name"], e.get("type"), e.get("status"), e.get("inspectStatus"), "켜짐" if not e.get("userLock") else "꺼짐", e.get("regTm", "")[:16], json.dumps(e.get("adExtension"), ensure_ascii=False)[:260])
        J = lambda e: json.dumps(e.get("adExtension"), sort_keys=True)
        for t in plan.get("recopy", []):  # 기존그룹의 가장 최근 것으로 맞춤(이미지형 서브링크: 바꿔치기)
            src = sorted([e for e in bext if e.get("type") == t and not e.get("userLock")], key=lambda e: e.get("regTm", ""))
            mine = [e for e in gext if e.get("type") == t]
            if src and mine and not any(J(m) == J(src[-1]) for m in mine):
                for e in mine:
                    print(G["name"], "확장 지움", t, "성공" if call("DELETE", f"/ncc/ad-extensions/{e['nccAdExtensionId']}") is not None else "실패")
                body = {"ownerId": gid, "type": t, "adExtension": src[-1].get("adExtension")}
                print(G["name"], "확장 복사", t, "성공" if call("POST", "/ncc/ad-extensions", None, body) else "실패")
            gext = [e for e in gext if e.get("type") != t] + [{"type": t}]
        for t in plan.get("mirrorAdd", []):  # 기존그룹 최신 것을 추가하고, 기존그룹에서 꺼 둔 것과 같은 건 여기서도 끔
            src = sorted([e for e in bext if e.get("type") == t and not e.get("userLock")], key=lambda e: e.get("regTm", ""))
            mine = [e for e in gext if e.get("type") == t and e.get("nccAdExtensionId")]
            if src and not any(J(m) == J(src[-1]) for m in mine):
                live = {J(e) for e in src}
                for m in mine:  # 기존그룹에 더는 없는 옛 그림은 지워서 칸을 비움
                    if J(m) not in live:
                        print(G["name"], "옛 확장 지움", t, "성공" if call("DELETE", f"/ncc/ad-extensions/{m['nccAdExtensionId']}") is not None else "실패")
                body = {"ownerId": gid, "type": t, "adExtension": src[-1].get("adExtension")}
                print(G["name"], "확장 추가(최신)", t, "성공" if call("POST", "/ncc/ad-extensions", None, body) else "실패")
            mine = [e for e in (call("GET", "/ncc/ad-extensions", {"ownerId": gid}) or []) if e.get("type") == t]
            for e in src[:-1]:  # 새 그림 심사 중에도 썸네일이 비지 않게 기존그룹의 이전 것도 같이 둠
                if not any(J(m) == J(e) for m in mine):
                    body = {"ownerId": gid, "type": t, "adExtension": e.get("adExtension")}
                    print(G["name"], "확장 추가(이전)", t, "성공" if call("POST", "/ncc/ad-extensions", None, body) else "실패")
            locked = {J(e) for e in bext if e.get("type") == t and e.get("userLock")}
            for m in mine:
                if J(m) in locked and not m.get("userLock"):
                    m2 = dict(m); m2["userLock"] = True
                    print(G["name"], "확장 끔", t, "성공" if call("PUT", f"/ncc/ad-extensions/{m['nccAdExtensionId']}", {"fields": "userLock"}, m2) else "실패")
            gext = [e for e in gext if e.get("type") != t] + [{"type": t}]
        gt = {e.get("type") for e in gext}
        for e in bext:
            t = e.get("type")
            if t in gt or t == "SUB_LINKS":
                continue
            body = {"ownerId": gid, "type": t, "adExtension": e.get("adExtension")}
            if e.get("pcChannelId"): body["pcChannelId"] = e["pcChannelId"]
            if e.get("mobileChannelId"): body["mobileChannelId"] = e["mobileChannelId"]
            print(G["name"], "확장 복사", t, "성공" if call("POST", "/ncc/ad-extensions", None, body) else "실패")
        for owner in (base["nccAdgroupId"], gid):  # 추가제목·프로모션 같은 확장소재
            cur = call("GET", "/ncc/ad-extensions", {"ownerId": owner}) or []
            types = {e.get("type") for e in cur}
            for x in plan.get("extras", []):
                if x["type"] in types:
                    old = [e for e in cur if e.get("type") == x["type"]]
                    want = x["try"][0]
                    if not x.get("replace") or any(all((e.get("adExtension") or {}).get(k) == v for k, v in want.items()) for e in old):
                        continue
                    for e in old:  # 문구를 바꿀 때: 예전 확장을 지우고 새로 넣음
                        print("확장 교체 전 삭제", x["type"], "성공" if call("DELETE", f"/ncc/ad-extensions/{e['nccAdExtensionId']}") is not None else "실패")
                for body_ext in x["try"]:
                    r = call("POST", "/ncc/ad-extensions", None, {"ownerId": owner, "type": x["type"], "adExtension": body_ext})
                    print("확장 추가", x["type"], "성공" if r else "실패", json.dumps(body_ext, ensure_ascii=False))
                    if r: break
        kws = call("GET", "/ncc/keywords", {"nccAdgroupId": gid}) or []
        have = {k["keyword"] for k in kws}
        new = [{"nccAdgroupId": gid, "keyword": n, "bidAmt": b, "useGroupBidAmt": False} for n, b in G.get("keywords", {}).items() if n not in have]
        added = 0
        for n in new:  # 하나씩: 거절되는 키워드가 있어도 나머지는 들어가게
            if call("POST", "/ncc/keywords", {"nccAdgroupId": gid}, [n]):
                added += 1
        print(G["name"], "키워드 추가", added, "/", len(new), "· 전체", len(have) + added)
        nb = 0
        for k in kws:
            b = G.get("keywords", {}).get(k["keyword"])
            if b and k.get("bidAmt") != b:
                k2 = dict(k); k2["bidAmt"] = b; k2["useGroupBidAmt"] = False
                if call("PUT", f"/ncc/keywords/{k['nccKeywordId']}", {"fields": "bidAmt"}, k2):
                    nb += 1
        print(G["name"], "입찰가 변경", nb, "개")
        for k in kws:
            msg = plan.get("reinspect", {}).get(k["keyword"])
            if msg:
                print(G["name"], "재검토 전 상태", k["keyword"], k.get("status"), k.get("inspectStatus"))
                if k.get("inspectStatus") == "APPROVED":
                    continue
                k2 = dict(k); k2["inspectRequestMsg"] = msg
                ok = None
                for f in ("inspect", "inspectRequestMsg"):
                    ok = call("PUT", f"/ncc/keywords/{k['nccKeywordId']}", {"fields": f}, k2)
                    print(G["name"], "재검토 요청", k["keyword"], f, "성공" if ok else "실패", (ok or {}).get("inspectStatus") if isinstance(ok, dict) else "")
                    if ok: break
        for k in kws:
            if k.get("userLock") and k["keyword"] not in plan.get("off", []) and k["keyword"] in G.get("keywords", {}):
                k2 = dict(k); k2["userLock"] = False
                print(G["name"], "키워드 켬", k["keyword"], "성공" if call("PUT", f"/ncc/keywords/{k['nccKeywordId']}", {"fields": "userLock"}, k2) else "실패")
            if k["keyword"] in plan.get("off", []) and not k.get("userLock"):
                k2 = dict(k); k2["userLock"] = True
                print(G["name"], "키워드 끔", k["keyword"], "성공" if call("PUT", f"/ncc/keywords/{k['nccKeywordId']}", {"fields": "userLock"}, k2) else "실패")
    for g in (call("GET", "/ncc/adgroups", {"nccCampaignId": c["nccCampaignId"]}) or []):
        for a in (call("GET", "/ncc/ads", {"nccAdgroupId": g["nccAdgroupId"]}) or []):
            h = (a.get("ad") or {}).get("headline")
            if h in plan.get("adOff", []) and not a.get("userLock"):
                a2 = dict(a); a2["userLock"] = True
                print("소재 끔", h, "성공" if call("PUT", f"/ncc/ads/{a['nccAdId']}", {"fields": "userLock"}, a2) else "실패")
    break
estimate()
