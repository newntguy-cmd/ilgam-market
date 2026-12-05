"""매일 밤 결제 보고서를 형님 메일로 보냅니다.

아이디(이메일)별로 언제 무엇을 얼마에 결제했는지, 이용 만료일까지 한 표로 정리하고 엑셀도 붙입니다.
형님 시험 계정(.paid-seen/owner.txt 해시)은 '형님 계정'으로 따로 표시하고 매출 합계에서 뺍니다.
결제 서버에 주문 목록(/admin/orders)이 없으면 회원 수 중심의 요약만 보냅니다.
"""
import hashlib
import html
import io
import json
import os
import smtplib
import sys
import urllib.request
from datetime import datetime, timedelta, timezone
from email.header import Header
from email.mime.application import MIMEApplication
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from email.utils import formataddr

WORKER = os.environ.get("WORKER_URL", "https://ilgam-pay.newntguy.workers.dev")
SECRET = os.environ.get("ADMIN_SECRET", "").strip()
FROM = "help@ilgammarket.co.kr"
TO = os.environ.get("PAID_TO", "").strip() or FROM
KST = timezone(timedelta(hours=9))
GOAL = int(os.environ.get("MONTH_GOAL", "500000"))
PN = {"30": "30일권", "90": "90일권", "180": "180일권", "365": "12개월권"}

if not (SECRET and os.environ.get("SMTP_USER") and os.environ.get("SMTP_PASS")):
    print("ADMIN_SECRET / SMTP 값이 없어 건너뜁니다."); sys.exit(0)


def get(path):
    q = urllib.request.Request(WORKER + path, headers={"X-Admin": SECRET, "User-Agent": "ilgam-market-bot/1.0"})
    try:
        with urllib.request.urlopen(q, timeout=30) as r:
            return json.loads(r.read().decode("utf-8"))
    except Exception:
        return {}


OWN = lambda e: (e or "").lower().startswith("newntguy") or (e or "").lower().endswith("@ilgammarket.co.kr")   # 형님 시험·심사용 계정
h = lambda e: hashlib.sha256((SECRET + ":" + (e or "").lower()).encode()).hexdigest()
of = ".paid-seen/owner.txt"
owner = set(open(of).read().split()) if os.path.exists(of) else set()
cnt = get("/admin/count"); od = get("/admin/orders")
now = datetime.now(KST); mstart = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
d = lambda ms: datetime.fromtimestamp(ms / 1000, KST)
users = cnt.get("users", "-")

rows = []; acc = {}
if od.get("ok"):
    until = od.get("until") or {}
    for o in od.get("orders") or []:
        em = (o.get("email") or "").lower(); mine = h(em) in owner or OWN(em)
        a = acc.setdefault(em, {"mine": mine, "pays": [], "sum": 0, "until": int(until.get(o.get("uid"), 0) or 0)})
        a["pays"].append(o); a["sum"] += int(o.get("amount") or 0)
    real = {k: v for k, v in acc.items() if not v["mine"]}
    month = sum(int(o["amount"]) for v in real.values() for o in v["pays"] if d(o["at"]) >= mstart)
    total = sum(v["sum"] for v in real.values())
    active = sum(1 for v in real.values() if v["until"] > now.timestamp() * 1000)
    mode = "orders"
else:
    pro = get("/admin/pro").get("emails") or []
    real = {}; month = total = 0; active = sum(1 for e in pro if h(e) not in owner and not OWN(e)); mode = "basic"

pct = min(100, round(month * 100 / GOAL)) if GOAL else 0
td = lambda s, st="": f'<td style="padding:10px 12px;border-bottom:1px solid #eee7da;font-size:14px;{st}">{s}</td>'
th = lambda s: f'<th style="padding:10px 12px;background:#2b2e32;color:#f0d99b;font-size:13.5px;text-align:left;white-space:nowrap">{s}</th>'
table = ""
if mode == "orders":
    blocks = ""
    for em, v in sorted(acc.items(), key=lambda kv: (kv[1]["mine"], -max(o["at"] for o in kv[1]["pays"]))):
        live = v["until"] > now.timestamp() * 1000
        pill = (f'<span style="display:inline-block;padding:3px 10px;border-radius:999px;font-size:12.5px;font-weight:700;'
                + ('background:#e3f1ec;color:#126352">이용 중' if live else 'background:#eef0f3;color:#6b788e">만료') + '</span>')
        tag = ' <span style="font-size:12px;color:#a8792a">형님 계정</span>' if v["mine"] else ""
        pays = "".join(f'<tr><td style="padding:6px 0;font-size:14px;color:#4b5157;white-space:nowrap">{d(o["at"]).strftime("%Y.%m.%d %H:%M")}</td>'
                       f'<td style="padding:6px 8px;font-size:14px;color:#2b2e32">{PN.get(str(o["plan"]), o["plan"])}</td>'
                       f'<td style="padding:6px 0;font-size:14px;font-weight:700;color:#2b2e32;text-align:right;white-space:nowrap">{int(o["amount"]):,}원</td></tr>'
                       for o in sorted(v["pays"], key=lambda x: x["at"], reverse=True))
        blocks += (f'<div style="border:1px solid #ebe3d9;border-radius:10px;padding:14px 16px;margin:10px 0">'
                   f'<table style="width:100%;border-collapse:collapse"><tr><td style="font-size:15.5px;font-weight:700;color:#2b2e32;word-break:break-all">{html.escape(em)}{tag}</td><td style="text-align:right;white-space:nowrap;vertical-align:top">{pill}</td></tr></table>'
                   f'<div style="font-size:13.5px;color:#596067;margin:6px 0 8px">누적 <b style="color:#2b2e32">{v["sum"]:,}원</b> · {len(v["pays"])}회 결제 · 만료 {d(v["until"]).strftime("%Y.%m.%d") if v["until"] else "-"}</div>'
                   f'<table style="width:100%;border-collapse:collapse;border-top:1px dashed #e3dccf">{pays}</table></div>')
    table = blocks or '<p style="font-size:14px;color:#596067">아직 결제가 없어요.</p>'
else:
    table = '<p style="font-size:14px;color:#596067">아이디별 결제 날짜 장부는 결제 서버 반영 후부터 이 자리에 나와요. 지금은 회원 수 요약만 보내 드려요.</p>'

card = lambda k, v: f'<td style="padding:12px 14px;background:#faf6ea;border:1px solid #eadfbf;border-radius:8px;width:50%"><div style="font-size:12.5px;color:#6b6250">{k}</div><div style="font-size:20px;font-weight:800;color:#2b2e32;margin-top:4px;white-space:nowrap">{v}</div></td>'
html_body = f"""<div style="background:#eef0f3;padding:20px 10px;font-family:'Malgun Gothic',Apple SD Gothic Neo,sans-serif">
<div style="max-width:600px;margin:0 auto;background:#fff;border-radius:6px;overflow:hidden">
<div style="background:#2b2e32;padding:18px;border-bottom:3px solid #c9a45c;color:#fff;font-size:18px;font-weight:700">일감마켓 결제 보고서<br><span style="font-size:13px;font-weight:400;color:#c9c2b4">{now.strftime('%Y.%m.%d %H:%M')} 기준</span></div>
<div style="padding:16px 18px">
<table style="width:100%;border-collapse:separate;border-spacing:8px 8px;margin:0 -8px"><tr>{card('이번 달 매출 (손님)', f'{month:,}원')}{card(f'목표 {GOAL // 10000:,}만 원 대비', f'{pct}%')}</tr><tr>{card('이용 중인 손님', f'{active}명')}{card('가입자', f'{users}명')}</tr></table>
<div style="height:10px;background:#efe9dc;border-radius:6px;margin:8px 0 4px;overflow:hidden"><div style="width:{pct}%;height:10px;background:#c9a45c"></div></div>
<h3 style="font-size:16px;margin:22px 0 4px;color:#2b2e32">아이디별 결제 장부</h3>
{table}
<p style="font-size:12.5px;color:#8a8f96;margin-top:16px">누적 매출(손님, 전체 기간) {total:,}원 · 형님 시험 계정은 매출 합계에서 뺐어요. 매일 밤 11시 53분에 보내 드려요.</p>
</div></div></div>"""

m = MIMEMultipart()
m["Subject"] = Header(f"[일감마켓] 결제 보고서 {now.strftime('%m.%d')} · 이번 달 {month:,}원 ({pct}%)", "utf-8")
m["From"] = formataddr(("일감마켓 보고서", FROM)); m["To"] = TO
m.attach(MIMEText(html_body, "html", "utf-8"))
if mode == "orders":
    try:
        from openpyxl import Workbook
        from openpyxl.styles import Font, PatternFill
        wb = Workbook(); ws = wb.active; ws.title = "결제 장부"
        ws.append(["아이디", "결제 일시", "이용권", "금액", "결제 수단", "주문번호", "만료일", "구분"])
        for c in ws[1]: c.font = Font(bold=True, color="F0D99B"); c.fill = PatternFill("solid", fgColor="2B2E32")
        for em, v in acc.items():
            for o in sorted(v["pays"], key=lambda x: x["at"]):
                ws.append([em, d(o["at"]).strftime("%Y-%m-%d %H:%M"), PN.get(str(o["plan"]), o["plan"]), int(o["amount"]), o.get("method", ""), o.get("orderId", ""), d(v["until"]).strftime("%Y-%m-%d") if v["until"] else "", "형님 계정" if v["mine"] else "손님"])
        for col, w in zip("ABCDEFGH", (30, 18, 10, 12, 10, 34, 12, 10)): ws.column_dimensions[col].width = w
        for r in ws.iter_rows(min_row=2, min_col=4, max_col=4):
            for c in r: c.number_format = "#,##0"
        buf = io.BytesIO(); wb.save(buf)
        part = MIMEApplication(buf.getvalue(), Name=f"일감마켓_결제장부_{now.strftime('%Y%m%d')}.xlsx")
        part.add_header("Content-Disposition", "attachment", filename=("utf-8", "", f"일감마켓_결제장부_{now.strftime('%Y%m%d')}.xlsx"))
        m.attach(part)
    except Exception as e:
        print("엑셀 첨부 생략", type(e).__name__)
s = smtplib.SMTP("smtp.gmail.com", 587, timeout=30); s.starttls(); s.login(os.environ["SMTP_USER"], os.environ["SMTP_PASS"]); s.sendmail(FROM, [TO], m.as_string()); s.quit()
print(f"보고서 발송 ({mode}) 이번 달 {month}원, 이용 중 손님 {active}명")
