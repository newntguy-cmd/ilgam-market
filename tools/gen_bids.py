"""진행 중인 입찰공고 페이지(b/...)를 만듭니다.

data/bids.json(수집기가 내보낸 공개용 공고)을 지역별로 나눠 '마감이 가까운 순'으로 보여 줍니다.
담당자 이름·전화는 데이터에 없습니다. 같은 입력이면 같은 출력이 나옵니다.
"""
import datetime as dt
import html
import json
import os
import re
import shutil
from urllib.parse import quote

from common import FOOTER, HEADER, SCRIPTS, band
from gen_areas import money

e = html.escape
ROWS = 150
POP = '''<div id="bdp" role="dialog" aria-modal="false" aria-label="입찰공고 상세"><div class="bx"><div class="bhd"><b>입찰공고</b><button type="button" class="x" aria-label="닫기">×</button></div><div id="bdc"></div></div></div>
<script>(function(){var P=document.getElementById('bdp'),C=document.getElementById('bdc');function E(t){return String(t==null?'':t).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function R(k,v){return v?'<dt>'+k+'</dt><dd>'+E(v)+'</dd>':''}
function igBdw(C){var b=C.querySelector('.bdw');if(!b)return;var id=b.getAttribute('data-id'),A=window.IGAUTH,L=[];try{L=JSON.parse(localStorage.getItem('ilgam_bd')||'[]')||[]}catch(x){}function on(){b.textContent='마감 전날 알림 켜짐';b.classList.add('done')}if(L.indexOf(id)>-1&&A&&A.user)on();b.addEventListener('click',function(ev){if(!(A&&A.user))return;ev.preventDefault();if(b.classList.contains('done'))return;b.textContent='켜는 중…';A.pull().then(function(r){var c=(r&&r.cos)||[];if(c.indexOf('@공고:'+id)<0)c=c.concat('@공고:'+id);return A.push(c,!r||r.notify!==false)}).then(function(){if(L.indexOf(id)<0){L.push(id);try{localStorage.setItem('ilgam_bd',JSON.stringify(L))}catch(x){}}on()}).catch(function(){b.textContent='마감 전날 알림 받기'})})}
var BF={};function bfLoad(id){var L=document.getElementById('bfl');if(!L||!id)return;var k=(String(id).split('-')[0].replace(/\D/g,'')||'00').slice(-2);function draw(m){var f=(m||{})[id];if(!f||!f.length||L.getAttribute('data-id')!==id)return;f=f.slice().sort(function(a,b){return (/내역/.test(b[0])?1:0)-(/내역/.test(a[0])?1:0)});var on=document.documentElement.classList.contains('ig-in');L.innerHTML='<h4>첨부 문서 <span>내역서·공고문 '+f.length+'개</span></h4><ul>'+f.map(function(x){var ext=(/\.([a-z0-9]{2,5})$/i.exec(x[0])||['',''])[1].toUpperCase();return '<li>'+(on?'<a href="'+E(x[1])+'" target="_blank" rel="noopener"'+(/내역/.test(x[0])?' class="hl"':'')+'>':'<a href="/?join=1" class="lk'+(/내역/.test(x[0])?' hl':'')+'">')+'<i class="ft">'+E(ext||'파일')+'</i><span>'+E(x[0])+'</span>'+(on?'<b>내려받기</b>':'<b>가입하고 받기</b>')+'</a></li>'}).join('')+'</ul>'+(on?'':'<p class="bfn">가입하면 내역서를 바로 내려받을 수 있어요.</p>')}L.setAttribute('data-id',id);L.innerHTML='';if(BF[k])return draw(BF[k]);fetch('/data/bf/'+k+'.json').then(function(r){return r.ok?r.json():{}}).then(function(m){BF[k]=m;draw(m)}).catch(function(){})}
function W(c){var t=String(c||'').replace('T',' ');var m=/(\d+)-(\d+)-(\d+) (\d+:\d+)/.exec(t);if(!m)return t;var w='일월화수목금토'[new Date(+m[1],+m[2]-1,+m[3]).getDay()];return +m[2]+'월 '+ +m[3]+'일('+w+') '+m[4]}
function open(i){var d=(window.BDS||[])[i];if(!d)return;var who=d.dm||d.og,rg=d.rg&&d.rg!=='미분류'&&d.rg!=='기타'?d.rg:'';var kd=new Date(Date.now()+324e5).toISOString().slice(0,10),xx=Math.round((Date.parse(String(d.cl).slice(0,10))-Date.parse(kd))/864e5);d.dd=xx<=0?'D-day':'D-'+xx;var kn=String(d.kind||'').replace(/공사업$/,'공사')||'공사';var lead=E(who)+'에서 '+(d.pr?'<b>'+E(d.pr)+'</b> 규모 ':'')+E(kn)+(/[가-힣]$/.test(kn)&&/사$/.test(kn)?'를':'를')+' 내놨어요. <b>'+E(W(d.cl))+'</b>까지 입찰을 받아요.</p><p class="nx">낙찰 업체는 아직 정해지지 않았어요. 입찰이 끝나면 일감마켓에 올라와요.';
C.innerHTML=(d.dd?'<span class="dd'+(/^D-(0|1|2)$|D-day/.test(d.dd)?' hot':'')+'">'+(d.dd==='D-day'?'오늘 마감':'마감 '+E(d.dd))+'</span>':'')+'<h3>'+E(d.nm)+'</h3><p class="lead">'+lead+'</p><dl>'+R('발주한 곳',who)+R('지역',d.ar||d.rg)+R('추정가격',d.pr)+R('입찰 마감',W(d.cl))+'</dl><div class="bf" id="bfl"></div><details class="mo"><summary>공고 상세 더 보기</summary><dl>'+R('공고기관',d.og&&d.og!==d.dm?d.og:'')+R('업종',d.kind)+R('결과 확인',W(d.op))+R('입찰 방식',d.m)+R('공고 게시',d.pd)+'</dl></details><div class="ac"><a class="g bdw" href="/?join=1&bid='+encodeURIComponent(d.id)+'" data-id="'+E(d.id)+'">마감 전날 알림 받기</a><small class="gs">마감 하루 전 아침 7:30, 메일로 챙겨 드려요.</small><a class="t" href="/?join=1">'+(rg?E(rg)+' ':'')+'낙찰 소식, 아침 메일로 받기</a>'+(d.ol?'<a class="t" href="'+E(d.ol)+'">'+E(who)+'이 지난번에 일감을 준 업체 보기</a>':(d.al?'<a class="t" href="'+E(d.al)+'">'+E(rg)+' 지난 낙찰 현장 보기</a>':''))+'<a class="t" href="/market/?c=team&title='+encodeURIComponent(String(d.nm||'').slice(0,60)+' 같이 들어갈 업체 찾아요')+'">이 공고, 같이 들어갈 업체 찾기</a><button type="button" class="sh t" data-i="'+i+'">이 공고 공유하기</button></div><small>입찰 참가 전 나라장터의 공고문을 꼭 확인하세요. 일감마켓은 입찰을 주관·대행하지 않는 정보서비스입니다.</small>';bfLoad(d.id);igBdw(C);if(!P.classList.contains('on')){try{history.pushState({bdp:1},'')}catch(x){}}P.classList.add('on');P.querySelector('.x').focus()}
var bSkip=false;function close(fromPop){if(!P.classList.contains('on'))return;P.classList.remove('on');if(!fromPop&&history.state&&history.state.bdp){bSkip=true;history.back()}}
var gE=null,gR=false;window.__bdpGuard=function(e){if(e&&e===gE)return gR;gE=e||null;gR=false;if(bSkip){bSkip=false;gR=true}else if(P.classList.contains('on')){close(true);gR=true}return gR};window.addEventListener('popstate',function(e){window.__bdpGuard(e)});
document.addEventListener('click',function(e){var sb=e.target.closest&&e.target.closest('#bdp .sh');if(sb){var d=(window.BDS||[])[+sb.getAttribute('data-i')];if(d){var t=d.nm+' · 마감 '+String(d.cl||'').replace('T',' ')+(d.pr?' · '+d.pr:'')+'\\nhttps://ilgammarket.co.kr/b/';if(navigator.share){navigator.share({title:d.nm,text:t}).catch(function(){})}else if(navigator.clipboard){navigator.clipboard.writeText(t).then(function(){sb.textContent='복사했어요'})}}return}var b=e.target.closest&&e.target.closest('.bdo');if(b){open(+b.getAttribute('data-i'));return}if(e.target===P||(e.target.closest&&e.target.closest('#bdp .x')))close()});
document.addEventListener('keydown',function(e){if(e.key==='Escape')close()});
var H=P.querySelector('.bhd'),X=P.querySelector('.bx'),sx,sy,ox,oy,mv=false;H.addEventListener('pointerdown',function(e){if(e.target.closest('button'))return;var r=X.getBoundingClientRect();X.style.transform='none';X.style.left=r.left+'px';X.style.top=r.top+'px';sx=e.clientX;sy=e.clientY;ox=r.left;oy=r.top;mv=true;H.setPointerCapture(e.pointerId)});
H.addEventListener('pointermove',function(e){if(!mv)return;X.style.left=Math.min(Math.max(ox+e.clientX-sx,60-X.offsetWidth),innerWidth-60)+'px';X.style.top=Math.min(Math.max(oy+e.clientY-sy,0),innerHeight-56)+'px'});
H.addEventListener('pointerup',function(){mv=false})})()</script>
'''


SHORT_RX = re.compile(r"^\S+교육청\s+")
DMJ = r'''<script>(function(){if(window.__dmj)return;window.__dmj=1;document.addEventListener('click',function(e){var a=e.target.closest('.dmc a.chip');if(!a)return;e.preventDefault();var k=a.getAttribute('data-dm');a.parentNode.querySelectorAll('.chip').forEach(function(c){c.classList.toggle('on',c===a)});var n=0;document.querySelectorAll('#bl tbody tr').forEach(function(t){var ok=!k||t.getAttribute('data-dm')===k;t.style.display=ok?'':'none';if(ok)n++});var b=document.querySelector('#bs b');if(b)b.textContent=n.toLocaleString('ko-KR')+'건'})})()</script>'''
JSX = r'''<script>(function(){var N=document.getElementById('bnav');if(!N)return;var cache={};function put(h,html,push){var d=new DOMParser().parseFromString(html,'text/html');var L=d.getElementById('bl'),H=d.getElementById('bh'),S=d.getElementById('bs'),V=d.getElementById('bnav');if(!L||!V)return false;var m=/window\.BDS=(\[[\s\S]*?\]);/.exec(html);document.getElementById('bl').innerHTML=L.innerHTML;document.getElementById('bh').textContent=H.textContent;document.getElementById('bs').innerHTML=S.innerHTML;N.innerHTML=V.innerHTML;var M=d.getElementById('bdm'),M0=document.getElementById('bdm');if(M&&M0)M0.innerHTML=M.innerHTML;var c=d.querySelector('p.crumb'),c0=document.querySelector('p.crumb');if(c&&c0)c0.innerHTML=c.innerHTML;document.title=d.title;try{window.BDS=m?JSON.parse(m[1]):[]}catch(x){window.BDS=[]}if(window.igLive)window.igLive();if(push){try{history.pushState({h:h},'',h)}catch(x){}}return true}
function go(h,push){if(cache[h])return put(h,cache[h],push);fetch(h).then(function(r){return r.text()}).then(function(t){cache[h]=t;if(!put(h,t,push))location.href=h}).catch(function(){location.href=h})}
N.addEventListener('click',function(e){var a=e.target.closest('a.chip,a.tpt');if(!a||e.metaKey||e.ctrlKey)return;e.preventDefault();go(a.getAttribute('href'),true)});
window.addEventListener('popstate',function(e){if(window.__bdpGuard&&window.__bdpGuard(e))return;go(location.pathname,false)})})()</script>'''




ICONS = {
    "조명": '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.6.5 1.1 1.3 1.1 2.2h5c0-.9.5-1.7 1.1-2.2A6 6 0 0 0 12 3z"/></svg>',
    "분전반": '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 7v3M12 7v3M15 7v3M8 14h8M8 17h5"/></svg>',
    "변압기·수전": '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2L4 14h7l-1 8 9-12h-7z"/></svg>',
    "태양광": '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
    "CCTV": '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7l13 5-2 4-11-4zM16 12l4 1.5M6 13v6M3 19h6"/></svg>',
    "전체 분야": '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>',
    "물품 전체": '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 8l-9-5-9 5 9 5 9-5zM3 8v8l9 5 9-5V8M12 13v8"/></svg>',
}


def build(bids, out, site, org_ok=None, oslug=None):
    items = bids.get("items") or []
    _seen, _u = set(), []
    for r in items:
        k = (r.get("nm"), r.get("dm"), r.get("cl"), r.get("pr"))
        if k not in _seen:
            _seen.add(k)
            _u.append(r)
    items = _u
    org_ok = org_ok or set()
    if not items:
        return []
    upd = (bids.get("updated") or "")[:10]
    today = dt.date.fromisoformat(upd) if upd else dt.date.today()
    # 홈 '오늘' 띠용 작은 자료: 앞으로 3일 안에 마감하는 공고의 마감 시각만
    try:
        lim = (today + dt.timedelta(days=3)).isoformat()
        os.makedirs(os.path.join(out, "data"), exist_ok=True)
        json.dump({"updated": bids.get("updated") or "", "t": __import__("collections").Counter(r["cl"][:16].replace("T", " ") for r in items if r.get("cl") and r["cl"][:10] <= lim)},
                  open(os.path.join(out, "data", "today.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    except Exception as ex:
        print("today.json 실패", ex)
    bdir = os.path.join(out, "b")
    # 예전 페이지는 지우지 않고 덮어씁니다(검색에 잡힌 주소 404 방지)
    os.makedirs(bdir, exist_ok=True)
    for r in items:
        r["_k"] = r["rg"] if r.get("rg") and r["rg"] != "미분류" else ""
    by = {}
    for r in items:
        by.setdefault(r["_k"] or "기타", []).append(r)
    css = ('.chips{display:flex;flex-wrap:wrap;gap:10px;margin:0}.chip{display:inline-block;padding:10px 16px;border-radius:999px;background:#fff;border:1px solid #e8ded2;color:#2d3134;text-decoration:none;font-weight:600}'
           '.chip i{font-style:normal;color:#8a6a28;margin-left:4px}.chip:hover{border-color:#b8913f}.chip.on{background:#3f4349;color:#fff;border-color:#2d3134}.chip.on i{color:#e6c883}.dd{display:inline-block;white-space:nowrap;padding:3px 10px;border-radius:999px;background:#3f4349;color:#fff;font-size:13.5px;font-weight:700;line-height:1.3}td.dt{white-space:nowrap;vertical-align:top}td.dt small{display:block;margin-top:5px;color:#42474c}.dd.hot{background:#b3261e}.card h2.tp{margin-top:22px}.ctb{display:inline-block;margin-left:6px;padding:2px 8px;border-radius:6px;font-size:12.5px;font-weight:800;background:#ece6d6;color:#3f4349;vertical-align:1px}.ctb.m{background:#2a2e35;color:#fff}.tpg{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}.tpt .tx{display:flex;flex-direction:column;gap:3px;min-width:0}.tpt{display:flex;flex-direction:column;gap:4px;padding:14px 14px 12px;border:1.5px solid #e6dcc6;border-radius:14px;background:#fffdf8;text-decoration:none;color:#2d3134;box-shadow:0 2px 0 #e6dcc6;transition:transform .12s,box-shadow .12s}.tpt:hover{transform:translateY(-2px);box-shadow:0 4px 0 #d8c9a6;border-color:#c9a45c}.tpt .ic{width:34px;height:34px;border-radius:10px;background:#2a2e35;display:flex;align-items:center;justify-content:center;margin-bottom:4px}.tpt .ic svg{width:20px;height:20px;stroke:#fff;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}.tpt b{font-size:16.5px;line-height:1.3;word-break:keep-all}.tpt i{font-style:normal;font-size:14px;font-weight:700;color:#8a6a28}.tpt.cur{background:#2a2e35;border-color:#2a2e35;color:#fff;box-shadow:0 2px 0 #0f4f40}.tpt.cur .ic{background:#fff}.tpt.cur .ic svg{stroke:#2a2e35}.tpt.cur i{color:#d9efe6}.dmc{gap:8px}.dmc .chip{padding:8px 13px;font-size:15px}@media(max-width:600px){.dmc .chip{padding:7px 11px;font-size:14px}.tpg{grid-template-columns:1fr 1fr;gap:8px}.tpt{flex-direction:row;align-items:center;gap:10px;padding:11px 10px}.tpt .ic{margin:0;flex:none;width:32px;height:32px}.tpt b{font-size:15px}.tpt i{font-size:13px}}'
           'td.co{white-space:nowrap}.bdo{all:unset;cursor:pointer;font-weight:800;color:#2d3134;border-bottom:2px solid #c9a45c;line-height:1.5}.bdo:hover{color:#8a6a28}.bdo:focus-visible{outline:3px solid #c9a45c;outline-offset:2px}'
           '#bdp{position:fixed;inset:0;z-index:9999;display:none;align-items:center;justify-content:center;padding:18px;background:rgba(10,22,44,.62)}#bdp.on{display:flex}#bdp .bx{position:relative;width:min(560px,100%);max-height:90vh;overflow:auto;background:#fff;border-radius:22px;padding:28px 26px 24px;box-shadow:0 24px 60px rgba(0,0,0,.35)}#bdp h3{margin:0 40px 6px 0;font-size:23px;line-height:1.4;color:#2d3134;word-break:keep-all}#bdp .dd{margin-bottom:10px}#bdp dl{margin:16px 0 0;display:grid;grid-template-columns:96px minmax(0,1fr);gap:10px 12px;font-size:17px}#bdp dt{color:#42474c}#bdp dd{margin:0;font-weight:700;color:#2d3134}#bdp .x{position:absolute;top:14px;right:14px;width:42px;height:42px;border-radius:50%;border:0;background:#efe9da;font-size:22px;cursor:pointer}#bdp .ac{display:flex;flex-wrap:wrap;gap:10px;margin-top:22px}#bdp .ac a{flex:1;min-width:180px;text-align:center;padding:15px 18px;border-radius:12px;font-size:17px;font-weight:800;text-decoration:none;background:#3f4349;color:#fff}#bdp .ac a.g{background:#c9a45c;color:#2d3134}#bdp .ac button.sh{flex:1;min-width:180px;padding:15px 18px;border-radius:12px;font-family:inherit;font-size:17px;font-weight:800;cursor:pointer;background:#fff;color:#2d3134;border:2px solid #2d3134}#bdp small{display:block;margin-top:16px;font-size:14px;line-height:1.6;color:#42474c}#bdp .bf h4{margin:20px 0 8px;font-size:16px;color:#2d3134}#bdp .bf h4 span{margin-left:6px;font-size:13.5px;font-weight:600;color:#8a6a28}#bdp .bf ul{margin:0;padding:0;list-style:none;display:grid;gap:6px}#bdp .bf li{display:block;min-width:0}#bdp .bf a{width:100%;box-sizing:border-box;display:flex;align-items:center;gap:10px;padding:10px 12px;border:1px solid #e6dcc6;border-radius:10px;background:#fffdf8;text-decoration:none;color:#2d3134;font-size:15px}#bdp .bf a:hover{border-color:#c9a45c}#bdp .bf a.hl{border:1.5px solid #c9a45c;background:#fbf4e3}#bdp .bf .ft{flex:none;font-style:normal;font-size:11.5px;font-weight:800;padding:3px 6px;border-radius:5px;background:#2a2e35;color:#fff}#bdp .bf span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#bdp .bf b{flex:none;font-size:13.5px;color:#8a6a28}#bdp .bf .bfn{margin:8px 0 0;font-size:14px;color:#2a2e35;font-weight:700}'
           '@media(max-width:640px){.card table,.card tbody{display:block}.card tr{display:grid;grid-template-columns:78px minmax(0,1fr) auto;grid-template-areas:"d n a" "d c c";column-gap:10px;row-gap:3px;padding:11px 0;border-bottom:1px solid #ece7da}.card td{display:block;padding:0;border:0;min-width:0}td.dt{grid-area:d}.card td:nth-child(2){grid-area:n}td.co{grid-area:c;white-space:normal;font-size:13px;color:#43484d}td.amt{grid-area:a;text-align:right;white-space:nowrap}}')
    md = lambda x: x[5:10].replace("-", ".")

    def dday(cl):
        try:
            n = (dt.date.fromisoformat(cl[:10]) - today).days
        except ValueError:
            return ""
        return ("D-day" if n == 0 else f"D-{n}"), n <= 2

    pages = {}

    JSB = "<script>window.igLive=function(){var B=window.BDS||[],n=Date.now(),rm=0,k=new Date(n+324e5).toISOString().slice(0,10);document.querySelectorAll('#bl tbody tr').forEach(function(tr){var b=tr.querySelector('.bdo');var d=b&&B[b.getAttribute('data-i')];if(!d||!d.cl)return;var t=Date.parse(d.cl.replace(' ','T')+':00+09:00');if(t<n){tr.remove();rm++;return}var x=Math.round((Date.parse(d.cl.slice(0,10))-Date.parse(k))/864e5),s=tr.querySelector('.dd');if(s){s.textContent=x<=0?'D-day':'D-'+x;s.className='dd'+(x<=2?' hot':'')};var sm=tr.querySelector('td.dt small');if(sm){var hm=d.cl.slice(11,16);sm.textContent=x<=0?'오늘 '+hm+' 마감':x===1?'내일 '+hm+' 마감':(+d.cl.slice(5,7))+'/'+(+d.cl.slice(8,10))+' '+hm+' 마감'}});var bs=document.querySelector('#bs b');if(rm&&bs){var v=parseInt(bs.textContent.replace(/,/g,''),10);if(v)bs.textContent=Math.max(v-rm,0).toLocaleString()+'건'}};window.igLive()</script>"

    def add(path, label, rows, crumb, nav="", cap=ROWS, orgs=False):
        nowk = dt.datetime.now(dt.timezone(dt.timedelta(hours=9))).strftime("%Y-%m-%d %H:%M")
        rows = sorted([r for r in rows if r["cl"][:16].replace("T", " ") >= nowk], key=lambda r: (r["cl"], r["id"]))  # 이미 마감 시각이 지난 공고는 뺍니다
        total = len(rows)
        trs = ""
        det = []
        for r in rows[:cap]:
            dd = dday(r["cl"])
            ddh = f'<span class="dd{" hot" if dd and dd[1] else ""}">{dd[0]}</span>' if dd else ""
            nm = f'<button type="button" class="bdo" data-i="{len(det)}">{e(r["nm"])}</button>'
            ol = f'/o/{quote(oslug(r["dm"]))}/' if (oslug and r.get("dm") in org_ok) else ""
            det.append({"id": r["id"], "nm": r["nm"], "og": r.get("og") or "", "dm": r.get("dm") or "", "kind": r.get("kind") or "", "rg": r.get("rg") or "", "ar": r.get("ar") or "",
                        "pr": money(r["pr"]) if (r.get("pr") or 0) >= 5000 else "", "cl": r["cl"][:16], "op": (r.get("op") or "")[:16], "m": r.get("m") or "", "pd": r.get("pd") or "", "ol": ol,
                        "dd": dd[0] if dd else "", "al": (f'/a/{quote(re.sub(r"[·ㆍ\s/]+", "-", r["rg"]))}/' if r.get("rg") and r["rg"] not in ("미분류", "기타") and os.path.isdir(os.path.join(out, "a", re.sub(r"[·ㆍ\s/]+", "-", r["rg"]))) else "")})
            org = e(r.get("og") or r.get("dm") or "")
            kind = f' · {e(r["kind"])}' if r.get("kind") else ""
            ctb = '<span class="ctb m">물품</span>' if r.get("ct") == "물품" else '<span class="ctb">공사</span>' 
            trs += (f'<tr data-dm="{e(r.get("dm") or r.get("og") or "")}"><td class="dt">{ddh}{ctb}<small>{md(r["cl"])} 마감</small></td><td><b>{nm}</b><small>{org}{kind}</small></td>'
                    f'<td class="co">{e(r.get("ar") or "")}</td><td class="amt">{money(r["pr"]) if (r.get("pr") or 0) >= 5000 else ""}</td></tr>')
        title = f"{label} 나라장터 입찰공고 {total:,}건 · 마감 임박순 | 일감마켓"
        desc = f"{label} 나라장터에서 지금 입찰 중인 공사·물품 공고 {total:,}건. 마감이 가까운 순서로 정리했고, 조달청 나라장터 공공데이터를 매일 갱신합니다."
        dmc = {}
        for r in rows:
            k = r.get("dm") or r.get("og") or ""
            if k:
                dmc[k] = dmc.get(k, 0) + 1
        dms = sorted(dmc.items(), key=lambda kv: -kv[1])[:12] if orgs and total <= cap else []
        dms = [(k, SHORT_RX.sub("", k), n) for k, n in dms]
        dmh = ('<section class="card"><h2>수요기관별로 보기</h2><p class="chips dmc"><a class="chip on" href="#" data-dm="">전체 <i>' + f"{total:,}" + '</i></a>' + "".join(f'<a class="chip" href="#" data-dm="{e(k)}">{e(sk)} <i>{n}</i></a>' for k, sk, n in dms) + '</p></section>') if len(dms) >= 2 else ""
        _rgs = ('서울', '경기', '인천', '강원', '충북', '충남', '대전', '세종', '전북', '광주·전남', '경북', '대구', '경남', '부산', '울산', '제주')
        nca = (f'<aside class="nca" id="bnca"><div><b>{e(label)} 입찰공고와 낙찰, 아침마다 메일로</b><span>마감 임박 공고와 새 낙찰 현장을 매일 7:30에 챙겨 드려요.</span></div><a href="/?join=1&amp;rg={quote(label)}">알림 받아보기</a></aside>' if label in _rgs
               else '<aside class="nca" id="bnca"><div><b>내 지역 입찰공고와 낙찰, 아침마다 메일로</b><span>마감 임박 공고와 새 낙찰 현장을 매일 7:30에 챙겨 드려요.</span></div><a href="/?join=1">알림 받아보기</a></aside>')
        body = f'''<main class="wrap"><p class="crumb">{crumb}</p>
<h1 id="bh">{e(label)} 나라장터 입찰공고</h1>
<p class="sum" id="bs">조달청 나라장터에 올라온 입찰 중인 공고 <b>{total:,}건</b> · 마감이 가까운 순 · {md(upd)} 기준</p>
<p class="who" style="margin:12px 0 0;padding-top:12px;border-top:1px solid rgba(255,255,255,.14);color:#d9cfc4;font-size:15px">입찰공고와 낙찰현장을 모아 보여 드리는 정보 서비스예요. 낙찰된 현장 영업은 일감마켓에서.</p>
{nca}<div id="bnav">{nav}</div><div id="bdm">{dmh}</div>{DMJ}
<section class="card" id="bl"><h2>마감 임박</h2><table><tbody>{trs}</tbody></table><script>window.BDS={json.dumps(det, ensure_ascii=False).replace('</','<\\/')};</script>{JSB}{'<p class="note">마감이 가까운 ' + str(ROWS) + '건만 보여 드려요. 공고 제목을 누르면 자세한 내용이 열려요.</p>' if total > ROWS else '<p class="note">공고 제목을 누르면 자세한 내용이 열려요.</p>'}</section>
<p class="more"><a class="btn" href="/#win">일감마켓에서 낙찰 현장 보기</a></p>
{JSX if nav else ''}
<p class="note">※ 조달청 나라장터 공공데이터를 가공한 정보이며, 일감마켓은 입찰을 주관⁠·⁠대행하지 않는 정보서비스입니다. 입찰 참가 전 나라장터의 공고문을 꼭 확인하세요. 정확성과 완전성을 보장하지 않습니다.</p></main>'''
        pages[path] = (title, desc, body)

    # 분야별 모아 보기: 품목·공종 키워드로 공사+물품을 함께 모읍니다(행마다 공사/물품 표시)
    def kw(p):
        rx = re.compile(p)
        return lambda r: bool(rx.search((r.get("nm") or "") + " " + (r.get("kind") or "")))
    TOP = [("조명", "조명", kw(r"조명|LED|엘이디|가로등|보안등|경관등|투광등|등기구|전등|터널등|조명탑")),
           ("분전반", "분전반", kw(r"분전반|배전반|수배전|MCC|전동기제어반|제어반|큐비클|계량기함|단자함")),
           ("수전설비", "변압기·수전", kw(r"변압기|수전설비|수변전|특고압|고압반|차단기|개폐기|전력량계")),
           ("태양광", "태양광", kw(r"태양광|태양전지|ESS|에너지저장|인버터")),
           ("CCTV", "CCTV", kw(r"CCTV|cctv|방범|영상감시|폐쇄회로")),
           ("물품", "물품 전체", lambda r: r.get("ct") == "물품")]
    nowk = dt.datetime.now(dt.timezone(dt.timedelta(hours=9))).strftime("%Y-%m-%d %H:%M")
    live_items = [r for r in items if r["cl"][:16].replace("T", " ") >= nowk]
    regs = [(re.sub(r"[·ㆍ\s/]+", "-", k), ("전국 단위" if k == "기타" else k), k) for k, _ in sorted(by.items(), key=lambda kv: (kv[0] == "기타", -len(kv[1])))]
    tops = [(slug, lab, f) for slug, lab, f in TOP]
    def href(ts, rs):
        return "/b/" + (quote(ts) + "/" if ts else "") + (quote(rs) + "/" if rs else "")
    def nav(ts, rk):
        # 분야 타일: 지금 고른 지역 안에서의 건수
        base = [r for r in live_items if (rk is None or (r["_k"] or "기타") == rk)]
        rs = next((x[0] for x in regs if x[2] == rk), None)
        tiles = [("", "전체 분야", len(base))] + [(sl, lb, sum(1 for r in base if f(r))) for sl, lb, f in tops]
        th = "".join(f'<a class="tpt{" cur" if (sl or None) == ts else ""}" href="{href(sl, rs)}"><span class="ic">{ICONS.get(lb, ICONS.get("전체 분야", ""))}</span><span class="tx"><b>{e(lb)}</b><i>{n:,}건</i></span></a>' for sl, lb, n in tiles if n or (sl or None) == ts)
        # 지역 칩: 지금 고른 분야 안에서의 건수
        tf = next((f for sl, lb, f in tops if sl == ts), None)
        base2 = [r for r in live_items if (tf is None or tf(r))]
        cnt = {}
        for r in base2:
            k = r["_k"] or "기타"
            cnt[k] = cnt.get(k, 0) + 1
        ch = f'<a class="chip{" on" if rk is None else ""}" href="{href(ts, None)}">전체 <i>{len(base2):,}</i></a>' + "".join(
            f'<a class="chip{" on" if k == rk else ""}" href="{href(ts, sl)}">{e(lb)} <i>{cnt[k]:,}</i></a>' for sl, lb, k in regs if cnt.get(k))
        return ('<section class="card"><h2>분야별로 보기</h2><div class="tpg">' + th + '</div></section>'
                '<section class="card"><h2>지역별로 보기</h2><p class="chips">' + ch + '</p></section>')
    CR = '<a href="/">홈</a> › <a href="/b/">입찰공고</a>'
    for ts, tl, tf in [(None, None, None)] + tops:
        trows = items if tf is None else [r for r in items if tf(r)]
        if not trows:
            continue
        for rs, rl, rk in [(None, None, None)] + regs:
            rows = trows if rk is None else [r for r in trows if (r["_k"] or "기타") == rk]
            if not rows:
                continue
            label = (rl or "") + (" " if rl and tl else "") + (tl or "") or "전국"
            path = "/".join(x for x in (ts, rs) if x)
            small = ts is not None
            add(path, label, rows, '<a href="/">홈</a> › 입찰공고' if not path else CR, nav(ts, rk), cap=(400 if small else ROWS), orgs=small)

    urls = []
    for path, (title, desc, body) in pages.items():
        url = f"{site}/b/" + (quote(path) + "/" if path else "")
        page = f'''<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{e(title)}</title>
<meta name="description" content="{e(desc)}">
<link rel="canonical" href="{url}">
<meta property="og:type" content="website"><meta property="og:site_name" content="일감마켓"><meta property="og:title" content="{e(title)}"><meta property="og:description" content="{e(desc)}"><meta property="og:url" content="{url}"><meta property="og:image" content="https://ilgammarket.co.kr/og-3.png"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" type="image/svg+xml" href="/img/icon.svg">
<meta name="theme-color" content="#2d3134"><link rel="stylesheet" href="/page.css"><link rel="stylesheet" href="/btn3d.css?v=245"><link rel="stylesheet" href="/ws.css?v=36"><style>{css}</style>
<link rel="stylesheet" href="/fonts/pretendard/pretendard.css"><link rel="preload" href="/fonts/pretendard/woff2-dynamic-subset/PretendardVariable.subset.91.woff2" as="font" type="font/woff2" crossorigin><link rel="preload" href="/fonts/pretendard/woff2-dynamic-subset/PretendardVariable.subset.90.woff2" as="font" type="font/woff2" crossorigin><link rel="preload" href="/fonts/pretendard/woff2-dynamic-subset/PretendardVariable.subset.89.woff2" as="font" type="font/woff2" crossorigin><link rel="preload" href="/fonts/pretendard/woff2-dynamic-subset/PretendardVariable.subset.87.woff2" as="font" type="font/woff2" crossorigin><link rel="preload" href="/fonts/pretendard/woff2-dynamic-subset/PretendardVariable.subset.88.woff2" as="font" type="font/woff2" crossorigin><link rel="preload" href="/fonts/pretendard/woff2-dynamic-subset/PretendardVariable.subset.86.woff2" as="font" type="font/woff2" crossorigin><link rel="preload" href="/fonts/pretendard/woff2-dynamic-subset/PretendardVariable.subset.85.woff2" as="font" type="font/woff2" crossorigin><link rel="preload" href="/fonts/pretendard/woff2-dynamic-subset/PretendardVariable.subset.84.woff2" as="font" type="font/woff2" crossorigin></head>
<body>{HEADER}
{band(body)}
{POP}{FOOTER}{SCRIPTS}</body></html>
'''
        d_ = os.path.join(bdir, path) if path else bdir
        os.makedirs(d_, exist_ok=True)
        open(os.path.join(d_, "index.html"), "w", encoding="utf-8").write(page)
        urls.append(f"  <url><loc>{url}</loc><lastmod>{upd}</lastmod></url>")
    return urls
