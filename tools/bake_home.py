"""첫 화면의 '실시간 낙찰' 띠와 '오늘 전화할 곳' 표를 HTML에 미리 채웁니다.
화면이 열린 뒤 자료가 늦게 들어와 글자가 생기거나 바뀌어 보이는 일을 없애기 위함."""
import json, os, re, html, datetime as dt
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def money(n):
    if not n: return "-"
    e = n / 1e8
    if e >= 10000: return "%.1f조" % (e / 1e4)
    if e >= 1: return ("{:,}".format(round(e)) if e >= 100 else "%.1f" % e) + "억"
    return "{:,}만".format(round(n / 1e4))
def md(x): return "%d.%d" % (int(x[5:7]), int(x[8:10])) if x else ""
E = html.escape
def main():
    p = os.path.join(ROOT, "index.html"); s = open(p, encoding="utf-8").read()
    it = json.load(open(os.path.join(ROOT, "data", "recent.json"), encoding="utf-8"))["items"]
    today = (dt.datetime.now(dt.timezone.utc).replace(tzinfo=None) + dt.timedelta(hours=9)).date()
    mx = dt.date.fromisoformat(max(x["d"] for x in it))
    # 실시간 낙찰 띠 (app.js paintTicker 와 같은 규칙)
    rows = sorted([x for x in it if x["d"] >= str(mx - dt.timedelta(days=2))], key=lambda x: -(x.get("amt") or 0))[:14]
    one = "".join('<span class="lp-tki"><em>%s · %s</em><b>%s</b><strong>%s</strong><span>%s</span></span>' % (
        md(x["d"]), E(x.get("rg") or ""), E(x["nm"][:26] + "…" if len(x["nm"]) > 26 else x["nm"]), money(x.get("amt")), E(x.get("co") or "")) for x in rows)
    s = re.sub(r'(<div class="lp-tkr" id="lpTk")[^>]*>.*?(</div></div></div>)', lambda m: m.group(1) + '>' + one + one + m.group(2), s, count=1, flags=re.S)
    # 오늘 전화할 곳 (app.js paintLive 와 같은 규칙)
    dd = lambda x: (dt.date.fromisoformat(x["cs"]) - today).days
    lo = str(mx - dt.timedelta(days=7))
    pool = [x for x in it if x.get("cs") and x.get("co") and x["d"] >= lo and 0 <= dd(x) <= 10]
    top = []
    for a, b in ((0, 1), (2, 5), (6, 10)):
        top += sorted([x for x in pool if a <= dd(x) <= b], key=lambda x: -(x.get("amt") or 0))[:2]
    if len(top) < 6: top += sorted([x for x in pool if x not in top], key=lambda x: -(x.get("amt") or 0))[:6 - len(top)]
    top.sort(key=lambda x: (dd(x), -(x.get("amt") or 0)))
    tr = ""
    for x in top:
        d = dd(x); hot = ' class="hot"' if d <= 3 else ""
        todo = ('<span class="now">지금</span>' if d <= 3 else '<span>이번 주</span>' if d <= 7 else '<span>미리 준비</span>')
        tr += ('<tr class="igpv" tabindex="0" data-id="' + E(x["id"]) + '"><td class="lcs"><i%s>%s</i><b>%s</b></td><td class="lnm"><b>%s</b><span>%s</span></td>'
               '<td class="lrg">%s</td><td class="lco">%s</td><td class="ln lam">%s</td><td class="ltd">%s</td></tr>') % (
            hot, "오늘 착공" if d == 0 else "D-%d" % d, md(x["cs"]), E(x["nm"]), E(x.get("dm") or ""), E(x.get("rg") or "-"), E(x["co"]), money(x.get("amt")), todo)
    # 첫 화면 '오늘 전화할 곳' 3곳 — 전국 + 16개 지역 모두 미리 (고른 지역이 처음부터 뜨게)
    def pick3(rg):
        pl = [x for x in pool if not rg or x.get("rg") == rg]
        t = []
        for a, b in ((0, 1), (2, 5), (6, 10)):
            t += sorted([x for x in pl if a <= dd(x) <= b], key=lambda x: -(x.get("amt") or 0))[:1]
        if len(t) < 3: t += sorted([x for x in pl if x not in t], key=lambda x: -(x.get("amt") or 0))[:3 - len(t)]
        t.sort(key=lambda x: (dd(x), -(x.get("amt") or 0)))
        return pl, t
    def row(x):
        return {"id": x["id"], "d": dd(x), "nm": x["nm"], "rg": x.get("rg") or "", "co": x["co"], "amt": money(x.get("amt"))}
    RGS = ["서울", "경기", "인천", "강원", "충북", "충남", "대전", "세종", "전북", "광주·전남", "경북", "대구", "경남", "부산", "울산", "제주"]
    CD = {}
    for rg in [""] + RGS:
        pl, t = pick3(rg); CD[rg] = {"n": len(pl), "r": [row(x) for x in t]}
    li = "".join('<li class="igpv" tabindex="0" data-id="%s"><i%s>%s</i><div class="cn"><b>%s</b><span>%s · %s</span></div><strong>%s</strong><em>업체 보기</em></li>' % (
        E(r["id"]), ' class="hot"' if r["d"] <= 3 else "", "오늘 착공" if r["d"] == 0 else "D-%d" % r["d"], E(r["nm"]), E(r["rg"]), E(r["co"]), r["amt"]) for r in CD[""]["r"])
    s = re.sub(r'(<ol class="lp-cl3" id="lpCallL")[^>]*>.*?(</ol>)', lambda m: m.group(1) + ' data-d="%s" data-rg="">' % today + li + m.group(2), s, count=1, flags=re.S)
    # 맨 아래 '아침 7:30 메일' 예시 — 오늘 아침 실제 자료 3곳
    ml = "".join('<li><i%s>%s</i><div><b>%s</b><span>%s · %s</span></div><strong>%s</strong></li>' % (
        ' class="hot"' if r["d"] <= 3 else "", "오늘 착공" if r["d"] == 0 else "D-%d" % r["d"], E(r["nm"]), E(r["rg"]), E(r["co"]), r["amt"]) for r in CD[""]["r"])
    s = re.sub(r'(<ol id="lpMailL">).*?(</ol>)', lambda m: m.group(1) + ml + m.group(2), s, count=1, flags=re.S)
    s = re.sub(r'(<div class="ms" id="lpMailS">)[^<]*(</div>)', lambda m: m.group(1) + "곧 착공하는 현장 %d곳 · %d월 %d일" % (len(CD[""]["r"]), today.month, today.day) + m.group(2), s, count=1)
    s = re.sub(r'(<span id="lpCallS">)[^<]*(</span>)', lambda m: m.group(1) + "전국 · 착공 10일 안 낙찰 현장 {:,}곳 중 가까운 순".format(CD[""]["n"]) + m.group(2), s, count=1)
    js = json.dumps(CD, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    s = re.sub(r'<script type="application/json" id="lpCallD">.*?</script>', lambda m: '<script type="application/json" id="lpCallD">' + js + '</script>', s, count=1, flags=re.S)
    # '어려운 이유' 카드 숫자 — 매일 아침 실제 자료로
    from collections import Counter
    cnt = Counter(x["d"] for x in it)
    days = sorted([d for d, n in cnt.items() if d < str(today) and n >= 300]) or sorted(cnt)
    d0 = days[-1]
    co7 = len({x["co"] for x in it if x.get("co") and x["d"] >= str(mx - dt.timedelta(days=6))})
    cs7 = len([x for x in it if x.get("cs") and 0 <= dd(x) <= 7])
    try:
        bd = json.load(open(os.path.join(ROOT, "data", "bids.json"), encoding="utf-8"))["items"]
        nb = len([x for x in bd if x.get("ct") == "공사" and x.get("cl", "")[:10] >= str(today)])
    except Exception:
        nb = 0
    def put(i, v):
        nonlocal s
        s = re.sub(r'(id="%s">)[^<]*(<)' % i, lambda m: m.group(1) + v + m.group(2), s, count=1)
    put("lpPainS", "나라장터 기록 · %d월 %d일 아침 기준" % (today.month, today.day))
    put("lpN0", "하루 {:,}건".format(cnt[d0]))
    put("lpN0d", "%d월 %d일 전국 관급공사 낙찰" % (int(d0[5:7]), int(d0[8:10])))
    put("lpN1", "이번 주 {:,}곳".format(co7))
    if nb: put("lpN2", "공고 {:,}건".format(nb))
    put("lpN3", "착공 {:,}곳".format(cs7))
    s = re.sub(r'(<tbody id="lpLive")[^>]*>.*?(</tbody>)', lambda m: m.group(1) + ' data-d="%s">' % today + tr + m.group(2), s, count=1, flags=re.S)
    s = re.sub(r'(<span id="lpLiveN">).*?(</span>)', lambda m: m.group(1) + "착공 10일 안 낙찰 현장 {:,}곳 중 착공 가까운 순".format(len(pool)) + m.group(2), s, count=1, flags=re.S)
    # 낙찰정보 화면 위 숫자 칸 4개 (app.js paintKpi 와 같은 값) — 화면이 열릴 때 빈칸에서 숫자로 바뀌어 보이지 않게
    R = json.load(open(os.path.join(ROOT, "data", "recent.json"), encoding="utf-8"))
    dc = {}
    for x in it: dc[x["d"]] = dc.get(x["d"], 0) + 1
    full = ([k for k in sorted(dc, reverse=True) if dc[k] >= 50] or [max(dc)])[0]
    day = [x for x in it if x["d"] == full]; sm = sum(x.get("amt") or 0 for x in day)
    n7 = json.load(open(os.path.join(ROOT, "data", "itx.json"), encoding="utf-8")).get("n7")
    V = {"today": (md(full) + " 낙찰된 공사", len(day), "건", "합계 " + money(sm) + " · 업체·금액 보기"), "cs7": ("이번 주 착공하는 현장", R.get("cs7"), "곳", "착공 날짜순 보기"),
         "doc": ("품목까지 보이는 현장", n7, "곳", "내 품목으로 찾기"), "all": ("두 달간 관급공사 낙찰", R.get("n"), "건", "지역·공종으로 찾기")}
    for k, (a, v, u, sub) in V.items():
        if v is None: continue
        s = re.sub(r'(<button type="button" data-k="%s"[^>]*>)<small>[^<]*</small><b>.*?</b><span>[^<]*</span>' % k,
                   lambda m: m.group(1) + '<small>%s</small><b>%s<i>%s</i></b><span>%s</span>' % (E(a), "{:,}".format(v), u, E(sub)), s, count=1)
    # 첫 화면 숫자 칩 3개
    for k, v, u in (("lpSA", len(day), "건"), ("lpSB", sum(1 for x in it if x.get("cs") and 0 <= (dt.date.fromisoformat(x["cs"]) - today).days <= 7), "곳"), ("lpSC", n7, "곳")):
        if v: s = re.sub(r'(id="%s">).*?(</b>)' % k, lambda m, v=v, u=u: m.group(1) + "{:,}<i>{}</i>".format(v, u) + m.group(2), s, count=1)
    s = re.sub(r'(id="lpSAl">)[^<]*(<)', lambda m: m.group(1) + md(full) + " 낙찰" + m.group(2), s, count=1)
    if R.get("updated"):
        s = re.sub(r'(id="wupd"[^>]*>)[^<]*(<)', lambda m: m.group(1) + md(R["updated"][:10]) + " 아침 기준 · 매일 갱신" + m.group(2), s, count=1)
    open(p, "w", encoding="utf-8").write(s)
    print("첫 화면 미리 채움:", len(rows), "띠,", len(top), "줄")
if __name__ == "__main__":
    main()
