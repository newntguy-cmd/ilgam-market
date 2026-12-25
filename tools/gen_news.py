"""건설 뉴스 페이지(news/)를 만듭니다.

국토교통부가 공식 RSS로 내보내는 보도자료·입찰안내 중 건설과 관련된 것만 골라 '제목과 원문 링크'만 보여 줍니다.
(내용·저작권은 해당 기관에 있습니다.) 받아 오지 못하면 지난번 목록(data/news.json)을 그대로 씁니다.
"""
import datetime as dt
import html
import json
import os
import re
import http.cookiejar
import urllib.request
import xml.etree.ElementTree as ET
import hashlib
import urllib.parse
from email.utils import parsedate_to_datetime

from common import FOOTER, HEADER, SCRIPTS, band

e = html.escape
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FEEDS = [("보도자료", "https://www.molit.go.kr/dev/board/board_rss.jsp?rss_id=NEWS"),
         ("입찰안내", "https://www.molit.go.kr/dev/board/board_rss.jsp?rss_id=tender")]
KEEP = ("건설", "공사", "시공", "입찰", "발주", "주택", "아파트", "재건축", "재개발", "정비사업", "인프라", "SOC", "도로", "철도", "교량", "터널", "하천", "댐",
        "공항", "항만", "신도시", "택지", "분양", "건축", "스마트건설", "부실", "감리", "사업비", "하자", "도시", "국토", "토지", "임대", "공공주택", "안전", "수주", "계약")
DROP = ("택시", "버스", "카드", "운전", "자동차", "항공권", "화물차")
CAP = 120
SITE = "https://ilgammarket.co.kr"


def fetch(url):
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (ilgammarket news; +https://ilgammarket.co.kr)"})
    op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))  # 쿠키를 받아야 307 반복이 풀립니다
    raw = op.open(req, timeout=25).read()
    out = []
    for it in ET.fromstring(raw).iter("item"):
        t = (it.findtext("title") or "").strip()
        l = (it.findtext("link") or "").strip()
        p = it.findtext("pubDate") or ""
        try:
            d = parsedate_to_datetime(p).astimezone(dt.timezone(dt.timedelta(hours=9))).strftime("%Y-%m-%d")
        except Exception:
            d = (it.findtext("{http://purl.org/dc/elements/1.1/}date") or "")[:10]
        if t and l.startswith("http") and d:
            out.append({"t": re.sub(r"\s+", " ", t), "l": l, "d": d})
    return out


def nid(link):
    return hashlib.sha1(link.encode()).hexdigest()[:12]


def bodies(items, maxn=25):
    """각 소식의 본문(국토교통부 PDF, 공공누리 제1유형)을 data/newsb/<id>.json 에 한 번만 받아 둡니다."""
    try:
        import news_body
    except Exception as ex:
        print("본문 모듈 없음", ex)
        return
    d_ = os.path.join(ROOT, "data", "newsb")
    os.makedirs(d_, exist_ok=True)
    keep = {nid(r["l"]) + ".json" for r in items}
    for f in os.listdir(d_):
        if f not in keep:
            os.remove(os.path.join(d_, f))
    op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
    get = lambda u: op.open(urllib.request.Request(u, headers={"User-Agent": "Mozilla/5.0 (ilgammarket news; +https://ilgammarket.co.kr)"}), timeout=25).read()
    n = 0
    for r in items:
        fp = os.path.join(d_, nid(r["l"]) + ".json")
        if os.path.exists(fp) or n >= maxn:
            continue
        n += 1
        try:
            h = get(r["l"]).decode("utf-8", "replace")
            m = re.search(r"<strong>담당부서</strong>\s*<span>([^<]+)</span>", h)
            dept = html.unescape(m.group(1)).strip() if m else ""
            pdfs = [html.unescape(a) for a in re.findall(r'href="([^"]*(?:DWN|Download)[^"]*)"', h)]
            pdfs = [a for a in pdfs if ".pdf" in urllib.parse.unquote(a).lower()]
            out = {"t": r["t"], "d": r["d"], "s": r["s"], "dept": dept, "l": r["l"], "sub": [], "p": [], "when": ""}
            if pdfs:
                u = urllib.parse.urljoin(r["l"], pdfs[0])
                pdf = get(u)
                body = news_body.notice(pdf) if r["s"] == "입찰안내" else news_body.parse(pdf)
                out.update(body)
                out["pdf"] = u
            json.dump(out, open(fp, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
        except Exception as ex:
            print("본문 받기 실패", r["t"][:30], ex)


def relevant(t):
    return any(k in t for k in KEEP) and not any(k in t for k in DROP)


def build(out, site=SITE):
    path = os.path.join(ROOT, "data", "news.json")
    old = []
    if os.path.exists(path):
        try:
            old = json.load(open(path, encoding="utf-8")).get("items", [])
        except Exception:
            old = []
    got, fails = [], 0
    for src, url in FEEDS:
        try:
            for r in fetch(url):
                if relevant(r["t"]):
                    r["s"] = src
                    got.append(r)
        except Exception as ex:
            fails += 1
            print("뉴스 받기 실패", src, ex)
    seen, items = set(), []
    for r in got + old:
        if r["l"] in seen:
            continue
        seen.add(r["l"])
        items.append(r)
    items.sort(key=lambda r: r["d"], reverse=True)
    items = items[:CAP]
    if fails < len(FEEDS) or not os.path.exists(path):
        os.makedirs(os.path.dirname(path), exist_ok=True)
        json.dump({"updated": dt.datetime.now(dt.timezone(dt.timedelta(hours=9))).strftime("%Y-%m-%d %H:%M"), "items": items}, open(path, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    bodies(items)
    kst = dt.datetime.now(dt.timezone(dt.timedelta(hours=9)))
    today_s, yest_s = kst.strftime("%Y-%m-%d"), (kst - dt.timedelta(days=1)).strftime("%Y-%m-%d")
    wd = "월화수목금토일"
    def dlabel(d):
        x = dt.date.fromisoformat(d)
        tag = "오늘 " if d == today_s else ("어제 " if d == yest_s else "")
        return f"{tag}{x.month}월 {x.day}일 ({wd[x.weekday()]})"
    nb = sum(1 for r in items if r["s"] == "입찰안내")
    npr = len(items) - nb
    ntd = sum(1 for r in items if r["d"] == today_s)
    ntl = "오늘 올라온 소식"
    if not ntd and items:
        _ld = max(r["d"] for r in items); ntd = sum(1 for r in items if r["d"] == _ld)
        ntl = f"{int(_ld[5:7])}월 {int(_ld[8:10])}일 올라온 소식"
    ICB = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h6M9 17h6"/></svg>'
    ICP = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h13v14H4zM17 8h3v9a2 2 0 0 1-2 2M7 9h7M7 13h7"/></svg>'
    groups, order = {}, []
    for r in items:
        if r["d"] not in groups:
            groups[r["d"]] = []
            order.append(r["d"])
        groups[r["d"]].append(r)
    rows = ""
    for d in order:
        li = "".join(
            f'<li data-k="{e(r["s"])}" data-id="{nid(r["l"])}" tabindex="0" role="button"><span class="nk {"nb" if r["s"] == "입찰안내" else "np"}">{ICB if r["s"] == "입찰안내" else ICP}{e(r["s"])}</span>'
            f'<b class="ntt">{e(r["t"])}</b><span class="go2">읽기 ›</span></li>' for r in groups[d])
        rows += f'<h3 class="gd">{dlabel(d)}<small>{len(groups[d])}건</small></h3><ul class="nl">{li}</ul>'
    if not rows:
        rows = '<p class="empty">소식을 불러오는 중이에요. 잠시 뒤에 다시 와 주세요.</p>'
    upd = kst.strftime("%m.%d")
    css = ('.nt{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin:0 0 18px}.nt div{background:#fff;border:1px solid #e3e7ed;border-radius:14px;padding:16px 20px}'
           '.nt b{display:block;font-size:34px;line-height:1.1;font-weight:800;color:#14171c}.nt span{display:block;margin-top:4px;font-size:15px;font-weight:700;color:#42474c}'
           '.nw{display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:20px;align-items:start}.nf{display:flex;gap:8px;margin:0 0 6px;flex-wrap:wrap}'
           '.nf button{min-height:44px;padding:0 18px;border:1px solid #d8d2c4;border-radius:999px;background:#fff;color:#2d3134;font-size:16px;font-weight:700;cursor:pointer}'
           '.nf button[aria-pressed=true]{background:#14171c;border-color:#14171c;color:#fff}.nf button:focus-visible{outline:3px solid #c9a45c;outline-offset:2px}'
           '.gd{display:flex;align-items:baseline;gap:10px;margin:22px 0 4px;font-size:18px;font-weight:800;color:#2d3134}.gd small{font-size:14px;font-weight:700;color:#8a6a28}'
           '.nl{list-style:none;margin:0;padding:0}.nl li{display:flex;align-items:flex-start;gap:12px;padding:14px 0;border-top:1px solid #e3e7ed}.nl li[hidden]{display:none}'
           '.nk{flex:none;display:inline-flex;align-items:center;gap:5px;min-width:92px;justify-content:center;padding:5px 10px;border-radius:8px;font-size:13.5px;font-weight:800}'
           '.nb{background:#e3f1ec;color:#000000}.np{background:#ece9e2;color:#2d3134}'
           '.nl a,.nl .ntt{color:#2d3134;font-weight:700;font-size:17px;line-height:1.5;text-decoration:none;word-break:keep-all}.nl a:hover{color:#14171c;text-decoration:underline}.nl a:focus-visible{outline:3px solid #c9a45c;outline-offset:2px}'
           '.side{position:sticky;top:104px;background:#14171c;color:#fff;border-radius:16px;padding:20px;box-shadow:0 0 0 1px rgba(201,164,92,.5)}.side h2{margin:0 0 4px;font-size:19px;color:#fff}'
           '.side p.s{margin:0 0 12px;font-size:14px;color:#cfe8df}.side ol{list-style:none;margin:0;padding:0}.side li{padding:12px 0;border-top:1px solid rgba(230,200,131,.35)}'
           '.side li b{display:block;font-size:16px;line-height:1.45;font-weight:700;word-break:keep-all}.side li a{color:#ffe08f;font-weight:800;text-decoration:none;font-size:15px}.side li span{display:block;margin-top:2px;font-size:15px;color:#fbf3df}'
           '.side .go{display:block;margin-top:14px;text-align:center;padding:13px;border-radius:10px;background:linear-gradient(180deg,#f6e3ab,#d9b266);color:#2b2e32;font-weight:800;font-size:16px;text-decoration:none}'
           '.nl li[data-id]{cursor:pointer;border-radius:10px;margin:0 -10px;padding:14px 10px;transition:background .15s}.nl li[data-id]:hover{background:#f6f2e8}.nl li[data-id]:hover .ntt{color:#14171c}.nl li[data-id]:focus-visible{outline:3px solid #c9a45c;outline-offset:-3px}'
           '.nl li .go2{flex:none;margin-left:auto;align-self:center;color:#8a6a28;font-size:14px;font-weight:800;white-space:nowrap}'
           '#nv{position:fixed;z-index:60;left:50%;top:84px;transform:translateX(-50%);width:min(760px,calc(100vw - 24px));max-height:calc(100vh - 108px);display:flex;flex-direction:column;background:#fffdf8;border-radius:18px;box-shadow:0 24px 64px rgba(20,24,28,.28),0 0 0 1px rgba(45,49,52,.12);overflow:hidden}'
           '#nv[hidden]{display:none}#nv .vh{display:flex;align-items:center;gap:10px;padding:12px 14px 12px 22px;background:#2d3134;color:#fff;cursor:move;user-select:none;touch-action:none}'
           '#nv .vh b{font-size:15px;font-weight:800;letter-spacing:-.01em}#nv .vh span{font-size:14px;color:#d9dcdf}#nv .vx{margin-left:auto;width:44px;height:44px;border:0;border-radius:10px;background:rgba(255,255,255,.1);color:#fff;font-size:24px;line-height:1;cursor:pointer}#nv .vx:hover{background:rgba(255,255,255,.2)}#nv .vx:focus-visible{outline:3px solid #c9a45c}'
           '#nv .vb{overflow:auto;padding:26px 30px 8px;overscroll-behavior:contain}#nv h2{margin:0 0 10px;font-size:25px;line-height:1.42;font-weight:800;color:#1f2326;word-break:keep-all;letter-spacing:-.02em}'
           '#nv .vm{display:flex;flex-wrap:wrap;gap:6px 14px;margin:0 0 16px;font-size:14.5px;color:#5b6166}#nv .vm i{font-style:normal;font-weight:800;color:#14171c}'
           '#nv .vs{margin:0 0 18px;padding:12px 16px;border-left:4px solid #c9a45c;background:#f6f2e8;border-radius:0 10px 10px 0}#nv .vs p{margin:0;font-size:16.5px;font-weight:700;line-height:1.6;color:#2d3134;word-break:keep-all}'
           '#nv .vt p{margin:0 0 14px;font-size:17.5px;line-height:1.85;color:#2b2f33;word-break:keep-all}#nv .vt p.l2{padding-left:18px}#nv .vt p.l3{padding-left:36px;font-size:16.5px;color:#42474c}#nv .vt p.nt{padding-left:18px;font-size:15px;color:#6a7075}'
           '#nv .vt h3{margin:24px 0 10px;font-size:19px;font-weight:800;color:#14171c;word-break:keep-all}#nv .vt dl{display:grid;grid-template-columns:120px 1fr;gap:0;margin:0 0 16px;border-top:1px solid #e3e7ed}#nv .vt dt,#nv .vt dd{margin:0;padding:13px 4px;border-bottom:1px solid #e3e7ed;font-size:16.5px;line-height:1.55;word-break:keep-all}#nv .vt dt{font-weight:800;color:#5b6166}#nv .vt dd{font-weight:700;color:#1f2326}'
           '#nv .vf{display:flex;flex-wrap:wrap;align-items:center;gap:10px 16px;padding:16px 30px 20px;border-top:1px solid #ece6d8;background:#faf7f0;font-size:14px;color:#6a7075}#nv .vf a{margin-left:auto;display:inline-flex;align-items:center;min-height:44px;padding:0 18px;border-radius:10px;background:#14171c;color:#fff;font-weight:800;font-size:15px;text-decoration:none}#nv .vf a:focus-visible{outline:3px solid #c9a45c;outline-offset:2px}'
           '#nv .vl{padding:40px 0;text-align:center;color:#6a7075;font-size:16px}#nv .vt p,#nv .vs p{max-width:none}@media(max-width:560px){#nv{top:72px;max-height:calc(100vh - 160px)}#nv .vb{padding:20px 18px 6px}#nv h2{font-size:21px}#nv .vf{padding:14px 18px 18px}#nv .vt dl{grid-template-columns:96px 1fr}}'
           '.empty{color:#42474c}@media(max-width:900px){.nw{grid-template-columns:1fr}.side{position:static}}@media(max-width:560px){.nt b{font-size:26px}.nt div{padding:12px 14px}.nl li{flex-direction:column;gap:6px}}')
    js = ("<script>(function(){var bs=document.querySelectorAll('.nf button'),ls=document.querySelectorAll('.nl li'),gs=document.querySelectorAll('.gd');"
          "function f(k){bs.forEach(function(b){b.setAttribute('aria-pressed',b.dataset.k===k?'true':'false')});ls.forEach(function(l){l.hidden=k!=='전체'&&l.dataset.k!==k});"
          "gs.forEach(function(g){var u=g.nextElementSibling;g.hidden=!u.querySelector('li:not([hidden])');u.hidden=g.hidden})}bs.forEach(function(b){b.addEventListener('click',function(){f(b.dataset.k)})});"
          "fetch('/data/recent.json').then(function(r){return r.json()}).then(function(j){var it=j.items||[],mx='';it.forEach(function(x){if(x.d>mx)mx=x.d});"
          "var t=it.filter(function(x){return x.d===mx&&x.amt&&x.co}).sort(function(a,b){return b.amt-a.amt}).slice(0,3),o=document.getElementById('sd');if(!o||!t.length)return;"
          "function E(s){return String(s).replace(/[&<>\"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;'}[c]})}"
          "o.innerHTML=t.map(function(x){return '<li><b>'+E(x.nm)+'</b>'+(x.b?'<a href=\"/c/'+E(x.b)+'/\">'+E(x.co)+'</a>':'<span class=\"co\">'+E(x.co)+'</span>')+'<span>'+(x.amt/1e8).toFixed(1)+'억 · '+E(x.rg||'')+'</span></li>'}).join('');"
          "document.getElementById('sdd').textContent=Number(mx.slice(5,7))+'월 '+Number(mx.slice(8,10))+'일 낙찰 중 금액이 큰 현장'}).catch(function(){})})()</script>")
    vjs = r"""<div id="nv" hidden role="dialog" aria-modal="false" aria-labelledby="nvT"><div class="vh" id="nvH"><b id="nvK">보도자료</b><span id="nvD"></span><button type="button" class="vx" id="nvX" aria-label="닫기">×</button></div><div class="vb" id="nvB"></div><div class="vf" id="nvF"></div></div>
<script>(function(){var V=document.getElementById('nv'),B=document.getElementById('nvB'),F=document.getElementById('nvF'),H=document.getElementById('nvH'),last=null,fromPop=false,dx=0,dy=0;
function E(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function dlab(d){var x=new Date(d+'T00:00:00');return (x.getMonth()+1)+'월 '+x.getDate()+'일 ('+'일월화수목금토'[x.getDay()]+')'}
function render(j,li){var h='<h2 id="nvT">'+E(j.t)+'</h2><div class="vm"><i>국토교통부</i>'+(j.dept?'<span>'+E(j.dept)+'</span>':'')+'<span>'+dlab(j.d)+'</span>'+(j.when?'<span>보도시점 '+E(j.when)+'</span>':'')+'</div>';
if(j.sub&&j.sub.length)h+='<div class="vs">'+j.sub.map(function(x){return '<p>'+E(x)+'</p>'}).join('')+'</div>';
var p=j.p||[],t='',kv='';p.forEach(function(r){if(r[0]==='kv')kv+='<dt>'+E(r[1])+'</dt><dd>'+E(r[2])+'</dd>';else if(r[0]==='h')t+='<h3>'+E(r[1])+'</h3>';else t+='<p class="'+r[0]+'">'+E(r[1])+'</p>'});
if(kv)t='<dl>'+kv+'</dl><p class="nt">입찰에 참가하시기 전에 국토교통부 원문 공고문을 꼭 확인해 주세요.</p>'+t;
if(!t||j.bad)t+='<p class="nt">본문은 국토교통부 원문에서 확인해 주세요.</p>';
B.innerHTML=h+'<div class="vt">'+t+'</div>';B.scrollTop=0;
F.innerHTML='<span>출처: 국토교통부 '+E(j.s)+' · 공공누리 제1유형</span>'+(j.l?'<a href="'+E(j.l)+'" target="_blank" rel="noopener">국토교통부 원문 보기</a>':'')}
function open(li){last=li;var id=li.dataset.id,t=li.querySelector('.ntt').textContent,k=li.dataset.k;document.getElementById('nvK').textContent=k;document.getElementById('nvD').textContent=li.closest('ul').previousElementSibling.firstChild.textContent.replace(/^(오늘|어제) /,'');
B.innerHTML='<h2 id="nvT">'+E(t)+'</h2><div class="vl">본문을 불러오는 중이에요</div>';F.innerHTML='';
if(V.hidden){V.hidden=false;try{history.pushState({nv:1},'')}catch(x){}}
fetch('/data/newsb/'+id+'.json',{cache:'no-cache'}).then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(j){if(last===li)render(j,li)}).catch(function(){if(last===li){B.innerHTML='<h2 id="nvT">'+E(t)+'</h2><div class="vt"><p class="nt">본문을 정리하고 있어요. 잠시 뒤 다시 열어 주세요.</p></div>'}});
document.getElementById('nvX').focus({preventScroll:true})}
function close(){if(V.hidden)return;V.hidden=true;if(!fromPop){try{if(history.state&&history.state.nv)history.back()}catch(x){}}fromPop=false;if(last)last.focus({preventScroll:true})}
document.querySelectorAll('.nl li[data-id]').forEach(function(li){li.addEventListener('click',function(){open(li)});li.addEventListener('keydown',function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();open(li)}})});
document.getElementById('nvX').addEventListener('click',close);
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&!V.hidden)close()});
window.addEventListener('popstate',function(){if(!V.hidden){fromPop=true;close()}});
var sx,sy,ox,oy,drag=false;H.addEventListener('pointerdown',function(e){if(e.target.closest('.vx'))return;drag=true;sx=e.clientX;sy=e.clientY;ox=dx;oy=dy;H.setPointerCapture(e.pointerId)});
H.addEventListener('pointermove',function(e){if(!drag)return;dx=ox+e.clientX-sx;dy=Math.max(-60,oy+e.clientY-sy);V.style.transform='translate(calc(-50% + '+dx+'px),'+dy+'px)'});
H.addEventListener('pointerup',function(){drag=false})})()</script>"""
    sd_html, sdd = '<li><b>불러오는 중이에요</b></li>', '금액이 큰 낙찰 현장'
    try:
        rj = json.load(open(os.path.join(ROOT, "data", "recent.json"), encoding="utf-8")).get("items", [])
        mx = max((x.get("d", "") for x in rj), default="")
        top = sorted([x for x in rj if x.get("d") == mx and x.get("amt") and x.get("co")], key=lambda x: -x["amt"])[:3]
        if top:
            sd_html = "".join('<li><b>' + e(x["nm"]) + '</b>' + ('<a href="/c/' + e(x["b"]) + '/">' + e(x["co"]) + '</a>' if x.get("b") else '<span class="co">' + e(x["co"]) + '</span>') + '<span>' + f'{x["amt"] / 1e8:.1f}' + '억 · ' + e(x.get("rg") or "") + '</span></li>' for x in top)
            sdd = f"{int(mx[5:7])}월 {int(mx[8:10])}일 낙찰 중 금액이 큰 현장"
    except Exception as ex:
        print("큰 낙찰 미리 채우기 실패", ex)
    body = f'''<main class="wrap"><p class="crumb"><a href="/">홈</a> › 건설뉴스</p>
<h1>건설뉴스</h1>
<p class="sum">국토교통부가 올린 보도자료와 입찰안내 중 건설과 관련된 소식 · {upd} 기준</p>
<div class="nt"><div><b>{ntd}건</b><span>{ntl}</span></div><div><b>{nb}건</b><span>입찰안내</span></div><div><b>{npr}건</b><span>보도자료</span></div></div>
<div class="nw"><section class="card"><div class="nf" role="group" aria-label="종류"><button type="button" data-k="전체" aria-pressed="true">전체</button><button type="button" data-k="입찰안내" aria-pressed="false">입찰안내</button><button type="button" data-k="보도자료" aria-pressed="false">보도자료</button></div>{rows}</section>
<aside class="side"><h2>오늘의 큰 낙찰</h2><p class="s" id="sdd">{sdd}</p><ol id="sd">{sd_html}</ol><a class="go" href="/#win">낙찰 현장 전체 보기</a></aside></div>
<p class="note">※ 국토교통부가 공개한 보도자료·입찰안내(공공누리 제1유형)를 읽기 쉽게 정리했어요. 정확한 내용은 국토교통부 원문으로 확인해 주세요. 저작권은 해당 기관에 있으며, 일감마켓은 내용을 수정하거나 보증하지 않는 정보서비스입니다.</p>{js}</main>{vjs}'''
    title = "건설뉴스 · 국토교통부 보도자료·입찰안내 | 일감마켓"
    desc = "국토교통부가 올린 보도자료와 입찰안내 중 건설·주택·인프라 관련 소식을 매일 모아 보여 드립니다. 제목을 누르면 본문을 바로 읽을 수 있어요."
    url = f"{site}/news/"
    page = f'''<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{e(title)}</title>
<meta name="description" content="{e(desc)}">
<link rel="canonical" href="{url}">
<meta property="og:type" content="website"><meta property="og:site_name" content="일감마켓"><meta property="og:title" content="{e(title)}"><meta property="og:description" content="{e(desc)}"><meta property="og:url" content="{url}"><meta property="og:image" content="{site}/og.png">
<link rel="icon" type="image/svg+xml" href="/img/icon.svg">
<meta name="theme-color" content="#2d3134"><link rel="stylesheet" href="/page.css"><link rel="stylesheet" href="/btn3d.css?v=248"><link rel="stylesheet" href="/ws.css?v=39"><style>{css}</style>
<link rel="stylesheet" href="/fonts/pretendard/pretendard.css"><link rel="preload" href="/fonts/pretendard/woff2-dynamic-subset/PretendardVariable.subset.91.woff2" as="font" type="font/woff2" crossorigin><link rel="preload" href="/fonts/pretendard/woff2-dynamic-subset/PretendardVariable.subset.90.woff2" as="font" type="font/woff2" crossorigin><link rel="preload" href="/fonts/pretendard/woff2-dynamic-subset/PretendardVariable.subset.89.woff2" as="font" type="font/woff2" crossorigin><link rel="preload" href="/fonts/pretendard/woff2-dynamic-subset/PretendardVariable.subset.87.woff2" as="font" type="font/woff2" crossorigin><link rel="preload" href="/fonts/pretendard/woff2-dynamic-subset/PretendardVariable.subset.88.woff2" as="font" type="font/woff2" crossorigin><link rel="preload" href="/fonts/pretendard/woff2-dynamic-subset/PretendardVariable.subset.86.woff2" as="font" type="font/woff2" crossorigin><link rel="preload" href="/fonts/pretendard/woff2-dynamic-subset/PretendardVariable.subset.85.woff2" as="font" type="font/woff2" crossorigin><link rel="preload" href="/fonts/pretendard/woff2-dynamic-subset/PretendardVariable.subset.84.woff2" as="font" type="font/woff2" crossorigin></head>
<body>{HEADER.replace('aria-current="true"', '')}
{band(body)}
{FOOTER}{SCRIPTS}</body></html>
'''
    d_ = os.path.join(out, "news")
    os.makedirs(d_, exist_ok=True)
    open(os.path.join(d_, "index.html"), "w", encoding="utf-8").write(page)
    return [f"  <url><loc>{url}</loc><lastmod>{dt.date.today().isoformat()}</lastmod></url>"]
