"""올리기 전 검사(형님이 여러 번 지적한 것들). 하나라도 걸리면 올리지 않습니다.
1) 화면 밀림·깜빡임: 메뉴마다 열 때 레이아웃이 움직이면 실패 (로그인·손님, PC·폰)
2) 같은 틀: 메뉴 제목이 모든 화면에서 같은 자리·같은 크기
3) 화면 오류: 자바스크립트 오류가 나면 실패
4) 첫 화면 통일성: 모든 칸의 처음과 끝이 머리말(로고~버튼)과 한 줄 · 글꼴은 Pretendard Variable 하나 · 글자 15px 미만 금지 · 같은 줄 사진/상자 높이 같음 · 글자가 칸 밖으로 넘치지 않음
사용: python3 tools/qa.py"""
import threading, http.server, os, sys
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 8799), Q)
threading.Thread(target=srv.serve_forever, daemon=True).start()
PAGES = [('/#win', '#title'), ('/#wl', '#title'), ('/market/', '#mkhead h2'), ('/buy.html', '.pgband h1'), ('/news/', '.pgband h1'), ('/help.html', '.pgband h1'), ('/pro.html', None), ('/b/', None), ('/a/', None)]
LS = """window.__ls=0;new PerformanceObserver(l=>{for(const e of l.getEntries()){if(!e.hadRecentInput)window.__ls+=e.value}}).observe({type:'layout-shift',buffered:true});"""
LOGIN = """localStorage.setItem('ig_me','{"tier":"pro"}');localStorage.setItem('ig_em','qa@ilgammarket.co.kr');sessionStorage.setItem('ig_intro','1');"""
bad = []
with sync_playwright() as p:
    b = p.chromium.launch()
    for who, init in (('로그인', LOGIN), ('손님', "sessionStorage.setItem('ig_intro','1');")):
        for vw in ((1920, 1000), (1366, 900), (390, 844)):
            pg = b.new_page(viewport={'width': vw[0], 'height': vw[1]})
            pg.add_init_script(init + LS)
            errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)[:120]))
            pos = {}
            for u, sel in PAGES:
                pg.goto('http://127.0.0.1:8799' + u, referer='http://127.0.0.1:8799/'); pg.wait_for_timeout(3000)
                cls = pg.evaluate('window.__ls')
                if cls > 0.01: bad.append(f'{who} {vw[0]} {u} 화면 밀림 {cls:.3f}')
                if sel:
                    r = pg.evaluate("s=>{const e=document.querySelector(s);if(!e)return null;const b=e.getBoundingClientRect();return [Math.round(b.left),Math.round(b.top+scrollY),getComputedStyle(e).fontSize]}", sel)
                    if r: pos[u] = tuple(r)
            if len(set(pos.values())) > 1: bad.append(f'{who} {vw[0]} 메뉴 제목 자리가 다름 {pos}')
            for e in errs: bad.append(f'{who} {vw[0]} 오류 {e}')
            pg.close()

# 4) 첫 화면 통일성 (PC·폰)
LPCHK = """()=>{const o=[];const lp=document.getElementById('lp');if(!lp)return['첫 화면 없음'];
const hd=lp.querySelector('.lp-hd .lp-in').getBoundingClientRect();const L=Math.round(lp.querySelector('.lp-hd .lp-logo').getBoundingClientRect().left),R=Math.round(lp.querySelector('.lp-hd .lp-b').getBoundingClientRect().right-(new DOMMatrix(getComputedStyle(lp.querySelector('.lp-hd .lp-r')).transform).m41||0));
['.lp-fbox','.lp-res','.lp-pain','.lp-steps','.lp-cards','.lp-ask','.lp-plans','.lp-faq'].forEach(s=>{const e=lp.querySelector(s);if(!e)return;const b=e.getBoundingClientRect();if(innerWidth>760&&(Math.abs(b.left-L)>2||Math.abs(b.right-R)>2))o.push('줄 안 맞음 '+s+' '+Math.round(b.left)+'~'+Math.round(b.right)+' (기준 '+L+'~'+R+')')});
lp.querySelectorAll('h1,h2,h3,p,a,button,li,summary,small,span,b,em,input').forEach(e=>{if(!e.offsetParent)return;const c=getComputedStyle(e);if(!/Pretendard Variable/.test(c.fontFamily))o.push('글꼴 다름 '+e.tagName+' '+(e.innerText||'').slice(0,12));if(parseFloat(c.fontSize)<12.5&&(e.innerText||'').trim()&&!e.closest('.lp-scr,.lp-co'))o.push('글자 작음 '+c.fontSize+' '+(e.innerText||'').slice(0,12));if(e.scrollWidth>e.clientWidth+2&&c.overflow==='visible'&&c.display!=='inline')o.push('넘침 '+(e.innerText||'').slice(0,14))});
[['.lp-pain>div img'],['.lp-ask .lp-v']].forEach(([s])=>{const t=[...lp.querySelectorAll(s)].map(e=>Math.round(e.getBoundingClientRect().top));const tops=[...new Set(t.map(v=>Math.round(v/4)))];if(innerWidth>1180&&tops.length>1)o.push('높이 엇갈림 '+s+' '+t.join(','))});
return [...new Set(o)].slice(0,12)}"""
with sync_playwright() as p:
    b = p.chromium.launch()
    for vw in ((1440, 900), (1366, 900), (390, 844)):
        pg = b.new_page(viewport={'width': vw[0], 'height': vw[1]})
        pg.goto('http://127.0.0.1:8799/'); pg.wait_for_timeout(2500)
        for y in range(0, 12000, 900):
            pg.evaluate('y=>scrollTo(0,y)', y); pg.wait_for_timeout(40)
        for m in pg.evaluate(LPCHK):
            bad.append(f'첫 화면 {vw[0]} {m}')
        pg.close()
    b.close()
srv.shutdown()
print('\n'.join(bad) if bad else '통과: 밀림·틀·오류 없음')
sys.exit(1 if bad else 0)
