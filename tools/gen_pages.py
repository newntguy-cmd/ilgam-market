from urllib.parse import quote
"""법인 업체별 전용 페이지(c/<사업자번호>/index.html), 사이트맵, robots.txt 를 만듭니다.

검색엔진이 읽을 수 있는 정적 페이지입니다. 법인만 만들고(개인사업자는 만들지 않음),
대표자명은 쓰지 않습니다. 같은 입력이면 같은 출력이 나오도록 시각 정보는 넣지 않습니다.
"""
import html
import json
import os
import re
import shutil
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import HEADER, FOOTER, SCRIPTS

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = sys.argv[1] if len(sys.argv) > 1 else ROOT
SITE = "https://ilgammarket.co.kr"
d = json.load(open(os.path.join(ROOT, "data", "public.json"), encoding="utf-8"))
corp = d.get("corp") or {}
try:
    PRD = json.load(open(os.path.join(ROOT, "data", "prdct.json"), encoding="utf-8"))
except Exception:
    PRD = {}


def prd_card(biz):
    """조달청에 등록된 공급 물품·업종(나라장터 사용자정보)"""
    v = PRD.get(biz) or {}
    ps, ls = v.get("p") or [], v.get("l") or []
    if not ps and not ls:
        return ""
    def chips(xs):
        return "".join(f'<li>{e(n)}{"<i>제조</i>" if m else ""}</li>' for n, m in xs)
    h = '<section class="card prd"><h2>조달청 등록 품목</h2>'
    if ps:
        h += f'<p class="pk">공급 물품 <b>{len(ps)}</b>개</p><ul class="pch">{chips(ps[:24])}</ul>'
        if len(ps) > 24:
            h += f'<details><summary>{len(ps) - 24}개 더 보기</summary><ul class="pch">{chips(ps[24:])}</ul></details>'
    if ls:
        h += f'<p class="pk">등록 업종 <b>{len(ls)}</b>개</p><ul class="pch lic">{"".join(f"<li>{e(n)}</li>" for n in ls)}</ul>'
    h += ('<p class="note">※ 나라장터에 등록된 물품·업종입니다. 실제 취급 품목과 다를 수 있습니다.</p>'
          '<style>.prd .pk{margin:14px 0 8px;font-size:15px;color:#5b5f62}.prd .pk b{color:#126352}.prd .pch{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;gap:8px}'
          '.prd .pch li{padding:7px 12px;border:1px solid #d9d2c2;border-radius:999px;background:#fff;font-size:15px;font-weight:600;word-break:keep-all}'
          '.prd .pch li i{font-style:normal;margin-left:6px;padding:1px 6px;border-radius:6px;background:#126352;color:#fff;font-size:12px}'
          '.prd .lic li{background:#f6f2e8}.prd details{margin-top:10px}.prd summary{cursor:pointer;font-weight:700;color:#126352;padding:6px 0}.prd details .pch{margin-top:6px}</style></section>')
    return h
import gen_orgs
ORG_OK = gen_orgs.eligible(d)
olink = lambda dm: (f'<a href="/o/{quote(gen_orgs.oslug(dm))}/">{html.escape(dm)}</a>' if dm in ORG_OK else html.escape(dm))
e = html.escape


def money(n):
    if not n:
        return "-"
    eok = n / 1e8
    if eok >= 1:
        return (f"{eok:,.0f}" if eok >= 100 else f"{eok:.1f}") + "억"
    return f"{round(n / 1e4):,}만"


def fmt_biz(b):
    return f"{b[:3]}-{b[3:5]}-{b[5:]}" if len(b) == 10 else b


def clean_addr(a):
    a = re.sub(r"\s*\(\s*\)\s*", " ", a or "")
    a = re.sub(r"-0(?=\s|\(|$)", "", a)
    return re.sub(r"\s+", " ", a).strip()


def src(r):
    u = r.get("u") or ""
    if not u and re.match(r"^[A-Z0-9]+-\d{3}$", r.get("id") or ""):
        n, o = r["id"].split("-")
        u = f"https://www.g2b.go.kr/link/PNPE027_01/single/?bidPbancNo={n}&bidPbancOrd={o}"
    return u if re.match(r"^https://([a-z0-9.-]+\.)?g2b\.go\.kr/", u) else ""


by = {}
for r in d["items"]:
    if r.get("b"):
        by.setdefault(r["b"], []).append(r)

STYLE = "/page.css?v=19"
# 공고 첨부 문서(내역서·공고문): data/bf 조각을 모두 읽어 낙찰 이력 행에 붙입니다
BF = {}
for _f in (os.listdir(os.path.join(ROOT, "data", "bf")) if os.path.isdir(os.path.join(ROOT, "data", "bf")) else []):
    if _f.endswith(".json"):
        try:
            BF.update(json.load(open(os.path.join(ROOT, "data", "bf", _f), encoding="utf-8")))
        except Exception:
            pass
ATT_ASSET = ('<style>.att{margin-top:8px}.att summary{display:inline-flex;align-items:center;gap:6px;cursor:pointer;font-size:14px;font-weight:800;color:#8a6a28;list-style:none;padding:4px 10px;border:1.5px solid #e6dcc6;border-radius:999px;background:#fffdf8}.att summary::-webkit-details-marker{display:none}.att[open] summary{border-color:#c9a45c;background:#fbf4e3}'
             '.att ul{margin:8px 0 0;padding:0;list-style:none;display:grid;gap:5px}.att a{display:flex;align-items:center;gap:8px;padding:8px 10px;border:1px solid #e6dcc6;border-radius:9px;background:#fffdf8;text-decoration:none;color:#2d3134;font-size:14px;font-weight:600}.att a.hl{border-color:#c9a45c;background:#fbf4e3}.att i{flex:none;font-style:normal;font-size:11px;font-weight:800;padding:2px 6px;border-radius:5px;background:#1a7762;color:#fff}.att span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.att em{flex:none;font-style:normal;font-size:12.5px;color:#8a6a28;font-weight:800}</style>'
             '<script>document.addEventListener("click",function(e){var a=e.target.closest&&e.target.closest("a.bfa");if(!a)return;if(document.documentElement.classList.contains("ig-in")){e.preventDefault();location.href=a.getAttribute("data-u")}});</script>')


def att(r):
    fl = BF.get(r.get("id") or "")
    if not fl:
        return ""
    fl = sorted(fl, key=lambda x: 0 if "내역" in x[0] else 1)
    li = "".join(f'<li><a class="bfa{" hl" if "내역" in n else ""}" href="/?join=1" data-u="{e(u)}"><i>{e((n.rsplit(".", 1)[-1] if "." in n else "파일").upper()[:5])}</i><span>{e(n)}</span><em>받기</em></a></li>' for n, u in fl)
    lab = "내역서·첨부 " if any("내역" in n for n, _ in fl) else "첨부 문서 "
    return f'<details class="att"><summary>{lab}{len(fl)}개</summary><ul>{li}</ul></details>'


made = {}
# 관련 업체(같은 지역·같은 공종) 연결: 구글이 '얇은 페이지'로 보지 않게 고유 정보와 내부 링크를 붙입니다
_SUM = {}
for _b, _rs in by.items():
    _rg = {}
    _kd = {}
    for _r in _rs:
        if _r.get("rg") not in ("미분류", "기타", "", None):
            _rg[_r["rg"]] = _rg.get(_r["rg"], 0) + 1
        _k = (_r.get("kind") or "").replace("공사업", "")
        if _k:
            _kd[_k] = _kd.get(_k, 0) + 1
    _SUM[_b] = (_rs[0]["co"], max(_rg, key=_rg.get) if _rg else "", max(_kd, key=_kd.get) if _kd else "", sum(r["amt"] or 0 for r in _rs), len(_rs))
_BYRK = {}
for _b, (_n, _g, _k, _t, _c) in _SUM.items():
    if _g:
        _BYRK.setdefault((_g, _k), []).append(_b)
        _BYRK.setdefault((_g, ""), []).append(_b)
for _v in _BYRK.values():
    _v.sort(key=lambda b: -_SUM[b][3])
_POS = {key: {b: i for i, b in enumerate(v)} for key, v in _BYRK.items()}
# 지금 자료에는 없지만 페이지가 남아 있는 업체(지난 낙찰 업체): 다른 업체 페이지에서 2곳씩 돌아가며 링크합니다.
_OLD = []
_cd = os.path.join(OUT, "c")
if os.path.isdir(_cd):
    for _n in sorted(os.listdir(_cd)):
        if re.fullmatch(r"\d{10}", _n) and _n not in _SUM:
            try:
                _m = re.search(r"<h1[^>]*>([^<]+)", open(os.path.join(_cd, _n, "index.html"), encoding="utf-8").read())
                if _m:
                    _OLD.append((_n, html.unescape(_m.group(1)).strip()))
            except Exception:
                pass
_IDX = {b: i for i, b in enumerate(sorted(_SUM))}
def related(biz):
    n, g, k, t, c = _SUM[biz]
    if not g:
        return ""
    # 금액 큰 업체 4곳 + 목록에서 바로 옆 업체 4곳: 작은 업체 페이지도 다른 페이지에서 링크를 받아 검색에 잡히게 합니다.
    _lst = _BYRK.get((g, k), [])
    _pos = _POS.get((g, k), {}).get(biz, 0)
    _nb = [_lst[(_pos + j) % len(_lst)] for j in range(1, 7)] if len(_lst) > 1 else []
    out = [b for b in _lst[:6] if b != biz][:4]
    out += [b for b in _nb if b != biz and b not in out]
    out += [b for b in _lst if b != biz and b not in out][:12 - len(out)]
    if len(out) < 8:
        out += [b for b in _BYRK.get((g, ""), []) if b != biz and b not in out][:12 - len(out)]
    _seen, _u = {n}, []
    for b in out:
        if _SUM[b][0] not in _seen:
            _seen.add(_SUM[b][0]); _u.append(b)
    out = _u[:8]
    if not out:
        return ""
    lab = f"{e(g)} {e(k)} 낙찰 업체" if k else f"{e(g)} 낙찰 업체"
    li = "".join(f'<li><a href="/c/{b}/"><b>{e(_SUM[b][0])}</b><span>낙찰 {_SUM[b][4]}건 · {money(_SUM[b][3])}</span></a></li>' for b in out)
    _ol = ""
    if _OLD:
        _i = _IDX.get(biz, 0) * 2
        _pick = [_OLD[(_i + j) % len(_OLD)] for j in range(2)]
        _ol = '<p class="more">지난 낙찰 업체 ' + ' · '.join(f'<a href="/c/{b}/">{e(n)}</a>' for b, n in _pick) + '</p>'
    return f'<section class="card rel"><h2>같은 {lab}</h2><ul class="rel-l">{li}</ul>{_ol}<p class="more"><a href="/a/{quote(re.sub(r"[·ㆍ\s/]+", "-", g))}/">{e(g)} 낙찰 현장 전체 보기</a></p></section>'
for biz, rows in by.items():
    rows.sort(key=lambda r: (r["d"], r["amt"]), reverse=True)
    name = rows[0]["co"]
    total = sum(r["amt"] or 0 for r in rows)
    regs = {}
    for r in rows:
        regs[r["rg"]] = regs.get(r["rg"], 0) + 1
    _rk = [k for k in regs if k not in ("미분류", "기타", "")] or list(regs)
    top = sorted(_rk, key=lambda k: -regs[k])[0]
    # 전화⁠·⁠주소는 정적 페이지에 싣지 않습니다. 로그인한 사용자에게만 서버에서 내려줍니다.
    latest = rows[0]["d"]
    title = f"{name} 관급공사 낙찰 {len(rows)}건 · 낙찰 현장 | 일감마켓"
    desc = f"{name}의 최근 관급공사 낙찰 {len(rows)}건, 합계 {money(total)}. 주로 {top} 지역. 사업자번호 {fmt_biz(biz)}" + ". 현장별 낙찰 금액과 발주처를 한곳에서 확인해요. 조달청 나라장터 공공데이터 기준."
    url = f"{SITE}/c/{biz}/"
    ld = {"@context": "https://schema.org", "@type": "Organization", "name": name, "taxID": fmt_biz(biz), "url": url}
    hist = "".join(
        f'<tr><td class="dt">{e(r["d"][5:].replace("-", "."))}{"<small>낙찰 예정</small>" if r.get("s") == "낙찰예정" else ""}{"<small>물품</small>" if r.get("ct") == "물품" else ""}</td><td><b>{e(r["nm"])}</b><small>{olink(r["dm"])}</small>{att(r)}</td>'
        f'<td class="amt">{money(r["amt"])}</td><td class="lk"></td></tr>'
        for r in rows[:50]
    )
    attx = ATT_ASSET if 'class="att"' in hist else ""
    info = f'<div class="l"><span>사업자번호</span><b>{fmt_biz(biz)}</b></div>'
    info += ('<div class="l" id="ct0"><span>주소</span><a class="lock" href="/?join=1"><svg width=\"15\" height=\"15\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><rect x=\"5\" y=\"11\" width=\"14\" height=\"9\" rx=\"2\"/><path d=\"M8 11V8a4 4 0 0 1 8 0v3\"/></svg><span class="dots">••• ••••• ••• ••••</span> 가입하기</a></div>')
    info += (f'<div class="l" id="ct" data-biz="{biz}"><span>대표 전화</span>'
             f'<a class="lock" href="/?join=1"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>'
             f'<span class="dots">0••-•••-••••</span> 가입하기</a></div>')
    page = f'''<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{e(title)}</title>
<meta name="description" content="{e(desc)}">
<link rel="canonical" href="{url}">
<meta property="og:type" content="website"><meta property="og:site_name" content="일감마켓"><meta property="og:title" content="{e(name)} · 낙찰 {len(rows)}건 {money(total)}"><meta property="og:description" content="{e(desc)}"><meta property="og:url" content="{url}"><meta property="og:image" content="https://ilgammarket.co.kr/og-2.png"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="https://ilgammarket.co.kr/og-2.png">
<link rel="icon" type="image/svg+xml" href="/img/icon.svg">
<meta name="theme-color" content="#2d3134"><link rel="stylesheet" href="{STYLE}"><link rel="stylesheet" href="/btn3d.css?v=238"><link rel="stylesheet" href="/ws.css?v=21">
<script>if(location.search.indexOf("embed")>-1)document.documentElement.className="embed"</script>
<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script><link rel="stylesheet" href="/fonts/pretendard/pretendard.css"><link rel="preload" href="/fonts/pretendard/woff2-dynamic-subset/PretendardVariable.subset.91.woff2" as="font" type="font/woff2" crossorigin><link rel="preload" href="/fonts/pretendard/woff2-dynamic-subset/PretendardVariable.subset.90.woff2" as="font" type="font/woff2" crossorigin><link rel="preload" href="/fonts/pretendard/woff2-dynamic-subset/PretendardVariable.subset.89.woff2" as="font" type="font/woff2" crossorigin><link rel="preload" href="/fonts/pretendard/woff2-dynamic-subset/PretendardVariable.subset.87.woff2" as="font" type="font/woff2" crossorigin><link rel="preload" href="/fonts/pretendard/woff2-dynamic-subset/PretendardVariable.subset.88.woff2" as="font" type="font/woff2" crossorigin><link rel="preload" href="/fonts/pretendard/woff2-dynamic-subset/PretendardVariable.subset.86.woff2" as="font" type="font/woff2" crossorigin><link rel="preload" href="/fonts/pretendard/woff2-dynamic-subset/PretendardVariable.subset.85.woff2" as="font" type="font/woff2" crossorigin><link rel="preload" href="/fonts/pretendard/woff2-dynamic-subset/PretendardVariable.subset.84.woff2" as="font" type="font/woff2" crossorigin></head>
<body>{HEADER}
<main class="wrap"><p class="crumb"><a href="/">홈</a> › 업체</p>
<div class="pgband"><h1>{e(name)}</h1>
<p class="sum">최근 낙찰 <b>{len(rows)}건</b> · 합계 <b>{money(total)}</b>{f' · 주요 지역 <b>{e(top)}</b>' if top not in ("미분류", "기타", "") else ''} · 가장 최근 낙찰 {int(latest[5:7])}월 {int(latest[8:10])}일</p></div>
<section class="card"><h2>업체 정보</h2>{info}<p class="note">※ 조달청(나라장터) 등록 정보입니다. 최신 정보와 다를 수 있습니다.</p></section>
{prd_card(biz)}
<section class="card"><h2>낙찰 이력</h2><table><tbody>{hist}</tbody></table>{attx}</section>
{f'<aside class="nca"><div><b>{e(top)}에 새 낙찰이 나면, 아침마다 메일로</b><span>지역을 정해 두면 그 지역 소식만 보내 드려요.</span></div><a href="/?join=1&amp;rg={quote(top)}">알림 받아보기</a></aside>' if top not in ("미분류", "기타", "") else '<aside class="nca"><div><b>내 지역 새 낙찰, 아침마다 메일로</b><span>지역을 정해 두면 그 지역 소식만 보내 드려요.</span></div><a href="/?join=1">알림 받아보기</a></aside>'}
{related(biz)}
<p class="more"><a class="btn" href="/#co">홈페이지에서 다른 업체 보기</a></p></main>
{FOOTER}{SCRIPTS}</body></html>
'''
    made[biz] = (page, latest)

cdir = os.path.join(OUT, "c")
os.makedirs(cdir, exist_ok=True)
for biz, (page, _) in made.items():
    p = os.path.join(cdir, biz)
    os.makedirs(p, exist_ok=True)
    f = os.path.join(p, "index.html")
    if not os.path.exists(f) or open(f, encoding="utf-8").read() != page:
        open(f, "w", encoding="utf-8").write(page)
# 60일 창에서 빠진 업체 페이지도 지우지 않고 남깁니다(이미 검색에 잡힌 주소가 404가 되지 않게)
KEPT = sorted(n for n in os.listdir(cdir) if re.fullmatch(r"\d{10}", n) and n not in made and os.path.exists(os.path.join(cdir, n, "index.html")))

import gen_areas
AREA_URLS = gen_areas.build(d, OUT, SITE, set(made))
print(f"지역 페이지 {len(AREA_URLS)}개")
import gen_orgs
ORG_URLS = gen_orgs.build(d, OUT, SITE, set(made))
print(f"발주처 페이지 {len(ORG_URLS)}개")
import gen_bids
_bp = os.path.join(ROOT, "data", "bids.json")
BID_URLS = gen_bids.build(json.load(open(_bp, encoding="utf-8")), OUT, SITE, ORG_OK, gen_orgs.oslug) if os.path.exists(_bp) else []
print(f"입찰공고 페이지 {len(BID_URLS)}개")

import gen_news
NEWS_URLS = gen_news.build(OUT, SITE)
print("건설 뉴스 페이지 완료")
core = [f"  <url><loc>{SITE}/</loc></url>", f"  <url><loc>{SITE}/pro.html</loc></url>", f"  <url><loc>{SITE}/buy.html</loc></url>", f"  <url><loc>{SITE}/help.html</loc></url>", f"  <url><loc>{SITE}/for/subcontract.html</loc></url>", f"  <url><loc>{SITE}/for/sales.html</loc></url>"] + NEWS_URLS
comp = [f"  <url><loc>{SITE}/c/{b}/</loc><lastmod>{made[b][1]}</lastmod></url>" for b in sorted(made)] + [f"  <url><loc>{SITE}/c/{b}/</loc></url>" for b in KEPT]
urls = core + list(AREA_URLS) + list(ORG_URLS) + list(BID_URLS) + comp  # 핵심 페이지와 지역 페이지가 첫 파일에 오도록
# 사이트맵 인덱스: 파일 하나에 3,000개씩 나눕니다(네이버⁠·⁠구글 모두 대량 URL은 인덱스를 권장)
CHUNK = 3000
for old in os.listdir(OUT):
    if re.fullmatch(r"sitemap-\d+\.xml", old):
        os.remove(os.path.join(OUT, old))
parts = [urls[i:i + CHUNK] for i in range(0, len(urls), CHUNK)]
idx = []
for n, part in enumerate(parts, 1):
    open(os.path.join(OUT, f"sitemap-{n}.xml"), "w", encoding="utf-8").write(
        '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + "\n".join(part) + "\n</urlset>\n")
    idx.append(f"  <sitemap><loc>{SITE}/sitemap-{n}.xml</loc></sitemap>")
open(os.path.join(OUT, "sitemap.xml"), "w", encoding="utf-8").write(
    '<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + "\n".join(idx) + "\n</sitemapindex>\n")
open(os.path.join(OUT, "robots.txt"), "w", encoding="utf-8").write(f"User-agent: *\nAllow: /\nDisallow: /admin.html\nSitemap: {SITE}/sitemap.xml\n")
print(f"사이트맵 {len(parts)}개 파일, URL {len(urls)}개")
print(f"업체 페이지 {len(made)}개")

# 회사소개 페이지용 작은 통계 파일 (낙찰 전체 파일 6MB를 소개 페이지에서 받지 않도록)
import collections
_it = d["items"]
_win = [r for r in _it if r.get("s") == "낙찰" and r.get("co") and r.get("amt")]
_win.sort(key=lambda r: (r.get("d") or "", r.get("amt") or 0), reverse=True)
_ds = sorted(r["d"] for r in _it if r.get("d"))
_about = {
    "updated": d.get("updated"), "n": len(_it),
    "cos": len({r["co"] for r in _it if r.get("co")}),
    "amt": sum(r.get("amt") or 0 for r in _it),
    "from": _ds[0] if _ds else "", "to": _ds[-1] if _ds else "",
    "regions": collections.Counter(r["rg"] for r in _it if r.get("rg")).most_common(17),
    "cards": [{"rg": r["rg"], "nm": r["nm"], "co": r["co"], "amt": r["amt"], "d": r["d"], "b": r.get("b", "")} for r in _win[:18]],
}
json.dump(_about, open(os.path.join(OUT, "data", "about.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))

# 요금 안내 페이지 미리보기용 작은 파일 (낙찰 전체 파일을 요금 페이지에서 받지 않도록)
import datetime as _dt
_mx = max((r.get("d") or "" for r in _it), default="")
if _mx:
    _day = [r for r in _it if r.get("d") == _mx]
    _cut = (_dt.date.fromisoformat(_mx) - _dt.timedelta(days=7)).isoformat()
    _wk = [r for r in _it if (r.get("d") or "") > _cut]
    _top = sorted([r for r in _day if r.get("b")], key=lambda r: r.get("amt") or 0, reverse=True)[:6]
    json.dump({
        "mx": _mx, "wn": len(_wk), "wc": len({r.get("b") or r.get("co") for r in _wk}),
        "dn": len(_day), "dsum": sum(r.get("amt") or 0 for r in _day), "dco": len({r.get("co") for r in _day}),
        "rows": [{"co": r.get("co"), "amt": r.get("amt"), "rg": r.get("rg"), "nm": r.get("nm")} for r in _top],
    }, open(os.path.join(OUT, "data", "pv.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))

# 이번 주 동향 (최근 7일 vs 직전 7일) — 회사소개 페이지
import datetime as _dt
_end = _dt.date.fromisoformat(_about["to"]) if _about["to"] else _dt.date.today()
def _rng(a, b):  # (end-a, end-b]
    lo, hi = (_end - _dt.timedelta(days=a)).isoformat(), (_end - _dt.timedelta(days=b)).isoformat()
    return [r for r in _it if r.get("s") == "낙찰" and r.get("d") and hi < r["d"] <= lo]
_cur, _prev = _rng(0, 7), _rng(7, 14)
_cc = collections.Counter(r["rg"] for r in _cur if r.get("rg"))
_pc = collections.Counter(r["rg"] for r in _prev if r.get("rg"))
_tr = sorted(({"rg": k, "cur": _cc[k], "prev": _pc.get(k, 0), "diff": _cc[k] - _pc.get(k, 0)} for k in _cc), key=lambda x: -x["diff"])
_about["week"] = {"n": len(_cur), "pn": len(_prev), "amt": sum(r.get("amt") or 0 for r in _cur), "pamt": sum(r.get("amt") or 0 for r in _prev), "from": (_end - _dt.timedelta(days=6)).isoformat(), "to": _end.isoformat()}
_tr = [x for x in _tr if x["rg"] != "미분류"]
_about["up"] = [x for x in _tr if x["diff"] > 0][:4]
_about["down"] = [x for x in _tr[::-1][:3] if x["diff"] < 0]
_about["big"] = [{"rg": r["rg"], "nm": r["nm"], "co": r["co"], "amt": r["amt"]} for r in sorted(_cur, key=lambda r: -(r.get("amt") or 0))[:5]]
json.dump(_about, open(os.path.join(OUT, "data", "about.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))

# 메인 '둘러보기'용: 이번 주 많이 낙찰받은 업체, 지역별 이번 주 건수
_cn = collections.Counter(); _ca = collections.Counter(); _cb = {}
for r in _cur:
    if r.get("co"):
        _cn[r["co"]] += 1; _ca[r["co"]] += r.get("amt") or 0
        if r.get("b"): _cb[r["co"]] = r["b"]
_about["topco"] = [{"co": k, "n": v, "amt": _ca[k], "b": _cb.get(k, "")} for k, v in sorted(_cn.items(), key=lambda kv: (-kv[1], -_ca[kv[0]]))[:10]]
_about["regw"] = [{"rg": k, "cur": _cc[k], "prev": _pc.get(k, 0)} for k in sorted(_cc, key=lambda x: -_cc[x]) if k != "미분류"]
json.dump(_about, open(os.path.join(OUT, "data", "about.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
# 메인 화면 숫자: 처음 그려질 때부터 맞는 값이 보이도록 HTML 안의 자리 숫자도 오늘 값으로 맞춘다
try:
    import re as _re
    _wn = "{:,}".format(_about["week"]["n"])
    _ip = os.path.join(OUT, "index.html")
    _h = open(_ip, encoding="utf-8").read()
    for _id in ("hN", "mkn", "bnn"):
        _h = _re.sub(r'(id="%s">)[0-9,]+(<)' % _id, lambda m: m.group(1) + _wn + m.group(2), _h)
    # 새로고침할 때 숫자·글자가 바뀌며 깜빡이지 않게, 화면에 보이는 값을 처음부터 HTML에 넣어 둔다
    _h = _re.sub(r'(id="hfN">)[^<]*(<)', lambda m: m.group(1) + _wn + m.group(2), _h)
    _amt = _about.get("amt") or 0
    _jo = ("%.1f조원" % (_amt / 1e12)) if _amt >= 1e12 else "{:,}억원".format(round(_amt / 1e8))
    for _id, _v in (("dN", "{:,}건".format(_about.get("n") or 0)), ("dC", "{:,}곳".format(_about.get("cos") or 0)), ("dA", _jo)):
        _h = _re.sub(r'(id="%s"[^>]*>)[^<]*(<)' % _id, lambda m, v=_v: m.group(1) + v + m.group(2), _h)
    try:
        _rc = json.load(open(os.path.join(OUT, "data", "recent.json"), encoding="utf-8"))
        _it = [x for x in (_rc.get("items") or []) if x.get("amt") and x.get("nm") and x.get("rg") and x.get("rg") != "미분류"]
        if _it:
            _d = _it[0].get("d") or ""
            if len(_d) >= 10:
                _h = _re.sub(r'(id="hfD">)[^<]*(<)', lambda m: m.group(1) + "%d월 %d일 기준" % (int(_d[5:7]), int(_d[8:10])) + m.group(2), _h)
            def _won(a):
                a = float(a or 0)
                if a >= 1e8:
                    v = a / 1e8; t = ("%.0f" % v) if a >= 1e10 else ("%.1f" % v)
                    return (t[:-2] if t.endswith(".0") else t) + "억"
                return "{:,}만".format(round(a / 1e4))
            import html as _hl
            _lis = "".join('<li><span class="hf-rg">%s</span><span class="hf-t">%s</span><b class="hf-a">%s</b></li>' % (_hl.escape(x["rg"]), _hl.escape(x["nm"]), _won(x["amt"])) for x in _it[:6])
            _h = _re.sub(r'(<ul class="hf-l" id="hfL">).*?(</ul>)', lambda m: m.group(1) + _lis + m.group(2), _h, count=1, flags=_re.S)
            # '오늘' 띠(마감 입찰·최근 낙찰)도 처음부터 채워 둡니다. 화면이 열린 뒤 띠가 튀어나와 아래를 밀지 않게.
            try:
                import datetime as _dt
                _k = _dt.datetime.utcnow() + _dt.timedelta(hours=9)
                _td, _hm = _k.strftime("%Y-%m-%d"), _k.strftime("%H:%M")
                _tm = (_k + _dt.timedelta(days=1)).strftime("%Y-%m-%d")
                _tj = json.load(open(os.path.join(OUT, "data", "today.json"), encoding="utf-8")).get("t") or {}
                _by = {}
                for _kk, _vv in _tj.items():
                    _dd, _hh = _kk[:10], _kk[11:]
                    if _dd > _td or (_dd == _td and _hh > _hm):
                        _by[_dd] = _by.get(_dd, 0) + _vv
                _cnt = {}
                for x in (_rc.get("items") or []):
                    _cnt[x.get("d")] = _cnt.get(x.get("d"), 0) + 1
                _mx = max([d for d, c in _cnt.items() if d and c >= 100] or [""])
                if _by and _mx:
                    _d0 = sorted(_by)[0]
                    _wd = "월화수목금토일"[_dt.date.fromisoformat(_d0).weekday()]
                    _lab = "오늘 마감하는 입찰" if _d0 == _td else "내일 마감하는 입찰" if _d0 == _tm else "%d월 %d일(%s) 마감 입찰" % (int(_d0[5:7]), int(_d0[8:10]), _wd)
                    _its = [x for x in (_rc.get("items") or []) if x.get("d") == _mx]
                    _ncos = len({x.get("co") for x in _its if x.get("co")})
                    _h = _re.sub(r'<div class="td" id="td" hidden', '<div class="td" id="td"', _h, count=1)
                    _h = _re.sub(r'(id="tdA">)[^<]*(<)', lambda m: m.group(1) + "{:,}".format(_by[_d0]) + m.group(2), _h, count=1)
                    _h = _re.sub(r'(id="tdAl">)[^<]*(<)', lambda m: m.group(1) + _lab + m.group(2), _h, count=1)
                    _h = _re.sub(r'(id="tdB">)[^<]*(<)', lambda m: m.group(1) + "{:,}".format(len(_its)) + m.group(2), _h, count=1)
                    _h = _re.sub(r'<span id="tdBl"[^>]*>[^<]*(<)', lambda m: '<span id="tdBl" style="white-space:pre-line">%d월 %d일 낙찰\n업체 %s곳' % (int(_mx[5:7]), int(_mx[8:10]), "{:,}".format(_ncos)) + m.group(1), _h, count=1)
            except Exception as _e3:
                print("오늘 띠 미리 채우기 실패", _e3)
    except Exception as _e2:
        print("실시간 낙찰 미리 채움 건너뜀:", _e2)
    # 일감 마스터 화면 첫 줄과 하도급 화면 숫자도 처음부터 채워 둔다
    try:
        _pv = json.load(open(os.path.join(OUT, "data", "pv.json"), encoding="utf-8"))
        if _pv.get("wn"):
            _pp = os.path.join(OUT, "pro.html"); _ph = open(_pp, encoding="utf-8").read()
            _st = ('<p class="st" id="st">최근 7일, <span style="white-space:nowrap">낙찰된 업체 <b>{:,}곳</b></span> '
                   '<span style="white-space:nowrap">· 낙찰 <b>{:,}건</b></span></p>').format(_pv.get("wc") or 0, _pv["wn"])
            _ph = _re.sub(r'<p class="st" id="st"[^>]*>.*?</p>', lambda m: _st, _ph, count=1, flags=_re.S)
            try:
                import datetime as _dt
                _ri = json.load(open(os.path.join(OUT, "data", "recent.json"), encoding="utf-8"))["items"]
                _mx = max(x["d"] for x in _ri); _t = _dt.date.fromisoformat(_mx)
                _wk = {x.get("co") for x in _ri if x["d"] >= str(_t - _dt.timedelta(days=6)) and x.get("co")}
                _c7 = sum(1 for x in _ri if x.get("cs") and str(_t) <= x["cs"] <= str(_t + _dt.timedelta(days=7)))
                _n7 = json.load(open(os.path.join(OUT, "data", "itx.json"), encoding="utf-8")).get("n7") or 0
                for _k, _v in (("pkA", len(_wk)), ("pkB", _c7), ("pkC", _n7)):
                    if _v: _ph = _re.sub(r'(id="%s">)[^<]*(<)' % _k, lambda m, v=_v: m.group(1) + "{:,}곳".format(v) + m.group(2), _ph, count=1)
            except Exception as _e4:
                print("일감 마스터 숫자 칸 건너뜀:", _e4)
            open(_pp, "w", encoding="utf-8").write(_ph)
    except Exception as _e3:
        print("일감 마스터 첫 줄 채움 건너뜀:", _e3)
    try:
        import time as _tm
        for _sp in (os.path.join(OUT, "for", "subcontract.html"), os.path.join(OUT, "for", "sales.html")):
          if os.path.exists(_sp):
              _sh = open(_sp, encoding="utf-8").read()
              _lim = _tm.strftime("%Y-%m-%d", _tm.localtime(_tm.time() - 7 * 86400))
              _wk = [x for x in (_rc.get("items") or []) if ("공사" in (x.get("kind") or "") or "공사" in (x.get("nm") or "")) and (x.get("d") or "") >= _lim]
              _sh = _re.sub(r'(id="scW">)[^<]*(<)', lambda m: m.group(1) + "{:,}건".format(len(_wk)) + m.group(2), _sh)
              _sh = _re.sub(r'(id="scB">)[^<]*(<)', lambda m: m.group(1) + "{:,}곳".format(sum(1 for x in _wk if (x.get("amt") or 0) >= 1e9)) + m.group(2), _sh)
              def _m2(n):
                  n = float(n or 0)
                  if n >= 1e8:
                      e = n / 1e8; return ("{:,}".format(round(e)) if e >= 100 else "%.1f" % e) + "억"
                  return "{:,}만".format(round(n / 1e4))
              _top = sorted(_wk, key=lambda x: -(x.get("amt") or 0))[:8]
              _rows = "".join('<div class="sc-r"><span class="g">%s</span><div class="t"><b>%s</b><span>%s</span></div><span class="a">%s</span></div>' % (
                  _hl.escape(x.get("rg") or ""), _hl.escape(_re.sub(r"\s*입찰\s*공고$", "", x.get("nm") or "")),
                  _hl.escape(x.get("co") or "") + ((" · " + _hl.escape((x.get("kind") or "")[:-1] if (x.get("kind") or "").endswith("업") else (x.get("kind") or ""))) if x.get("kind") else ""), _m2(x.get("amt"))) for x in _top)
              if _rows:
                  _sh = _re.sub(r'(<div class="sc-l" id="scL">).*?(</div>\n<p class="sc-note">)', lambda m: m.group(1) + _rows + m.group(2), _sh, count=1, flags=_re.S)
              open(_sp, "w", encoding="utf-8").write(_sh)
    except Exception as _e4:
        print("하도급 화면 채움 건너뜀:", _e4)
    open(_ip, "w", encoding="utf-8").write(_h)
except Exception as _e:
    print("메인 숫자 맞춤 건너뜀:", _e)
