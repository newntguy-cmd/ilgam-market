"""올리기 전 검사(형님이 여러 번 지적한 것들). 하나라도 걸리면 올리지 않습니다.
1) 화면 밀림·깜빡임: 메뉴마다 열 때 레이아웃이 움직이면 실패 (로그인·손님, PC·폰)
2) 같은 틀: 메뉴 제목이 모든 화면에서 같은 자리·같은 크기
3) 화면 오류: 자바스크립트 오류가 나면 실패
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
        for vw in ((1366, 900), (390, 844)):
            pg = b.new_page(viewport={'width': vw[0], 'height': vw[1]})
            pg.add_init_script(init + LS)
            errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)[:120]))
            pos = {}
            for u, sel in PAGES:
                pg.goto('http://127.0.0.1:8799' + u); pg.wait_for_timeout(3000)
                cls = pg.evaluate('window.__ls')
                if cls > 0.01: bad.append(f'{who} {vw[0]} {u} 화면 밀림 {cls:.3f}')
                if sel:
                    r = pg.evaluate("s=>{const e=document.querySelector(s);if(!e)return null;const b=e.getBoundingClientRect();return [Math.round(b.left),Math.round(b.top+scrollY),getComputedStyle(e).fontSize]}", sel)
                    if r: pos[u] = tuple(r)
            if len(set(pos.values())) > 1: bad.append(f'{who} {vw[0]} 메뉴 제목 자리가 다름 {pos}')
            for e in errs: bad.append(f'{who} {vw[0]} 오류 {e}')
            pg.close()
srv.shutdown()
print('\n'.join(bad) if bad else '통과: 밀림·틀·오류 없음')
sys.exit(1 if bad else 0)
