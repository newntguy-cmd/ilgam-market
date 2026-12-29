"""블로그·밴드 공통 TOP 6 카드(12/27 고정 틀: 먹색+금색+초록 점, 위 표지 + 아래 TOP 6)를 JSON 사양으로 만듭니다.
사용: python3 tools/top6_card.py 사양.json 출력.png
사양: {pill, h1, h1g, sub, k1:[이름,값], k2:[이름,값], h2, h2g, p, rows:[[제목,작은줄,큰값,작은값],...]}"""
import html, json, os, sys, threading, http.server
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
S = json.load(open(sys.argv[1], encoding='utf-8')); OUT = os.path.abspath(sys.argv[2])
E = html.escape
css = open(os.path.join(ROOT, 'tools', 'top6_card.css'), encoding='utf-8').read()
rows = ''.join(f'<li class="{"on" if i == 0 else ""}"><b class="n">{i + 1}</b><div class="t"><strong>{E(a)}</strong><span>{E(b)}</span></div><div class="a"><em>{E(c)}</em><span>{E(d)}</span></div></li>' for i, (a, b, c, d) in enumerate(S['rows']))
H = f'''<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="/fonts/pretendard/pretendard.css"><style>{css}</style></head><body>
<div class="top"><span class="pill"><i></i>{E(S['pill'])}</span><h1>{E(S['h1'])}<br><i>{E(S['h1g'])}</i></h1><p class="sub">{E(S['sub'])}</p>
<div class="k"><div><span>{E(S['k1'][0])}</span><b>{E(S['k1'][1])}</b></div><div><span>{E(S['k2'][0])}</span><b>{E(S['k2'][1])}</b></div></div>
<div class="ft"><b>일감마켓</b><span>ilgammarket.co.kr</span></div></div>
<div class="bt"><h2>{E(S['h2'])} <i>{E(S['h2g'])}</i></h2><p>{E(S['p'])}</p><ul>{rows}</ul>
<div class="end"><b>일감마켓 · ilgammarket.co.kr</b><p>출처: 조달청 나라장터 공공데이터 · 일감마켓은 거래 당사자가 아닙니다</p></div></div>
</body></html>'''
tmp = os.path.join(ROOT, '_top6_tmp.html'); open(tmp, 'w', encoding='utf-8').write(H); os.chdir(ROOT)
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), Q); threading.Thread(target=srv.serve_forever, daemon=True).start()
try:
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        b = p.chromium.launch(); pg = b.new_page(viewport={'width': 1000, 'height': 1000})
        pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/_top6_tmp.html'); pg.wait_for_timeout(1500); pg.screenshot(path=OUT, full_page=True)
finally:
    srv.shutdown(); os.remove(tmp)
print(OUT)
