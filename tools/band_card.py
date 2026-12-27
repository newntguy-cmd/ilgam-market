"""밴드 「일감마켓 · 오늘의 낙찰」 사진 한 장(하루 전국 낙찰 TOP 6)을 사이트 첫 화면 색감(먹색 + 금색 + 초록 점)으로 만듭니다.
사용: python3 tools/band_card.py [YYYY-MM-DD] [한줄요약] [출력.png]   (playwright 필요, 나라장터 공개 자료만 씀)"""
import html
import json
import os
import re
import sys
import threading
import http.server

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
items = json.load(open(os.path.join(ROOT, 'data', 'public.json'), encoding='utf-8'))['items']
won = [x for x in items if x.get('s') == '낙찰' and x.get('amt') and x.get('d')]
DAY = sys.argv[1] if len(sys.argv) > 1 and sys.argv[1] else max(x['d'] for x in won)
SUB = sys.argv[2] if len(sys.argv) > 2 else ''
OUT = sys.argv[3] if len(sys.argv) > 3 else os.path.join(ROOT, f'band_{DAY}.png')
day = [x for x in won if x['d'] == DAY]
top = sorted(day, key=lambda x: -x['amt'])[:6]
tot = sum(x['amt'] for x in day)
m, d = int(DAY[5:7]), int(DAY[8:10])


def clean(n):
    return re.sub(r'\s*(제한경쟁|일반경쟁|지역제한|긴급)?\s*입찰\s*공고\s*$', '', n).strip()


rows = ''
for i, x in enumerate(top):
    rows += (f'<li class="{"on" if i == 0 else ""}"><b class="n">{i + 1}</b><div class="t"><strong>{html.escape(clean(x["nm"]))}</strong>'
             f'<span>{html.escape(x["rg"])} · {html.escape(x["dm"])}</span></div><div class="a"><em>{x["amt"] / 1e8:,.1f}억</em>'
             f'<span>낙찰률 {float(x.get("rate") or 0):.3f}%</span></div></li>')

H = f'''<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="/fonts/pretendard/pretendard.css"><style>
*{{box-sizing:border-box;margin:0;padding:0}}body{{width:1000px;font-family:'Pretendard Variable',Pretendard,sans-serif;background:#f7f4ee;-webkit-font-smoothing:antialiased}}
.top{{position:relative;padding:86px 76px 64px;background:radial-gradient(640px 420px at 88% -4%,rgba(255,210,87,.16),transparent 62%),radial-gradient(520px 380px at 0 100%,rgba(16,185,129,.10),transparent 60%),linear-gradient(165deg,#1d222b 0%,#14171c 46%,#0b0d11 100%);color:#fff}}
.top::after{{content:"";position:absolute;left:0;right:0;bottom:0;height:3px;background:linear-gradient(90deg,#b8862b,#ffd257 50%,#b8862b)}}
.pill{{display:inline-flex;align-items:center;gap:14px;padding:15px 34px;border:2px solid rgba(255,210,87,.75);border-radius:999px;color:#ffd257;font-size:34px;font-weight:700}}
.pill i{{width:14px;height:14px;border-radius:50%;background:#22c55e;box-shadow:0 0 0 7px rgba(34,197,94,.18)}}
h1{{margin-top:54px;font-size:96px;line-height:1.14;font-weight:800;letter-spacing:-.045em}}h1 i{{font-style:normal;color:#ffd257}}
.sub{{margin-top:24px;font-size:32px;color:#c9ced8;font-weight:500}}
.k{{display:grid;grid-template-columns:1fr 1fr;gap:26px;margin-top:50px}}.k div{{padding:34px 36px;border-radius:20px;background:rgba(255,255,255,.05);border:1.5px solid rgba(255,210,87,.32)}}.k span{{font-size:28px;color:#c9ced8}}.k b{{display:block;margin-top:20px;font-size:78px;font-weight:800;color:#ffd257;letter-spacing:-.03em}}
.ft{{display:flex;justify-content:space-between;align-items:center;margin-top:46px;padding-top:30px;border-top:1px solid rgba(255,255,255,.14)}}.ft b{{font-size:40px;font-weight:800}}.ft span{{font-size:34px;color:#e6e8ec}}
.bt{{padding:70px 56px 56px}}h2{{font-size:52px;font-weight:800;color:#14171c;letter-spacing:-.03em}}h2 i{{font-style:normal;color:#b8862b}}.bt>p{{margin-top:14px;font-size:26px;color:#6b6457}}
ul{{list-style:none;margin-top:30px;display:grid;gap:18px}}li{{display:flex;align-items:center;gap:22px;padding:30px;border-radius:22px;background:#fff;border:1.5px solid #efe6d2;box-shadow:0 4px 14px rgba(20,23,28,.05)}}
li.on{{background:linear-gradient(165deg,#1d222b,#0b0d11);border-color:rgba(255,210,87,.55);color:#fff}}
.n{{flex:none;width:58px;height:58px;border-radius:50%;display:grid;place-items:center;background:linear-gradient(180deg,#ffd257,#f5a20a);color:#3a2a06;font-size:30px;font-weight:800}}
.t{{flex:1;min-width:0}}.t strong{{display:block;font-size:31px;font-weight:800;line-height:1.3;color:#14171c;word-break:keep-all}}li.on .t strong{{color:#fff}}.t span{{display:block;margin-top:6px;font-size:23px;color:#6b6457}}li.on .t span{{color:#c9ced8}}
.a{{flex:none;text-align:right}}.a em{{display:block;font-style:normal;font-size:44px;font-weight:800;color:#b8862b;letter-spacing:-.02em}}li.on .a em{{color:#ffd257}}.a span{{display:block;margin-top:4px;font-size:22px;color:#6b6457}}li.on .a span{{color:#c9ced8}}
.end{{margin-top:44px;text-align:center}}.end b{{font-size:30px;color:#14171c}}.end p{{margin-top:10px;font-size:22px;color:#8a8273}}
</style></head><body>
<div class="top"><span class="pill"><i></i>{m}월 {d}일</span><h1>전국 관급공사<br><i>낙찰 현황</i></h1>{f'<p class="sub">{html.escape(SUB)}</p>' if SUB else ''}
<div class="k"><div><span>낙찰</span><b>{len(day)}건</b></div><div><span>합계</span><b>{tot / 1e8:,.0f}억</b></div></div>
<div class="ft"><b>일감마켓</b><span>ilgammarket.co.kr</span></div></div>
<div class="bt"><h2>금액이 큰 현장 <i>TOP 6</i></h2><p>전국 · {m}/{d} 낙찰</p><ul>{rows}</ul>
<div class="end"><b>일감마켓 · ilgammarket.co.kr</b><p>출처: 조달청 나라장터 공공데이터 · 일감마켓은 거래 당사자가 아닙니다</p></div></div>
</body></html>'''

tmp = os.path.join(ROOT, '_band_tmp.html')
open(tmp, 'w', encoding='utf-8').write(H)
os.chdir(ROOT)


class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), Q)
threading.Thread(target=srv.serve_forever, daemon=True).start()
try:
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page(viewport={'width': 1000, 'height': 1000})
        pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/_band_tmp.html')
        pg.wait_for_timeout(1500)
        pg.screenshot(path=OUT, full_page=True)
finally:
    srv.shutdown()
    os.remove(tmp)
print(OUT, len(day), '건')
