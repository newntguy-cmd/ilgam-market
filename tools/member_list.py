"""가입자 명단을 형님 메일로 보냅니다(공개 기록에는 이메일을 남기지 않음).

명단은 회원마다 하나씩 생기는 'watch' 문서(관심업체·지역 알림 설정)에서 읽고,
결제 회원 여부는 결제 서버(/admin/pro), 형님 시험 계정은 .paid-seen/owner.txt 해시로 표시합니다.
"""
import hashlib, html, io, json, os, smtplib, sys, urllib.request
from datetime import datetime, timedelta, timezone
from email.header import Header
from email.mime.application import MIMEApplication
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from email.utils import formataddr

API_KEY = "AIzaSyC7txkoe-zROxqJ5rrbHsdDTuHrFrAy450"
DOCS = "https://firestore.googleapis.com/v1/projects/sanup-jangter/databases/(default)/documents"
H = {"Referer": "https://ilgammarket.co.kr/", "Content-Type": "application/json"}
WORKER = "https://ilgam-pay.newntguy.workers.dev"
SECRET = os.environ.get("ADMIN_SECRET", "").strip()
FROM = "help@ilgammarket.co.kr"; TO = os.environ.get("PAID_TO", "").strip() or FROM
KST = timezone(timedelta(hours=9))
if not all(os.environ.get(k) for k in ("FB_BOT_EMAIL", "FB_BOT_PASSWORD", "SMTP_USER", "SMTP_PASS")):
    print("비밀값이 없어 건너뜁니다."); sys.exit(0)


def call(url, body=None, headers=None):
    r = urllib.request.Request(url, data=json.dumps(body).encode() if body is not None else None, headers=headers or H)
    with urllib.request.urlopen(r, timeout=30) as x:
        return json.loads(x.read() or b"null")


tok = call(f"https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key={API_KEY}",
           {"email": os.environ["FB_BOT_EMAIL"], "password": os.environ["FB_BOT_PASSWORD"], "returnSecureToken": True})["idToken"]
auth = dict(H, Authorization="Bearer " + tok)
docs = [x["document"] for x in call(f"{DOCS}:runQuery", {"structuredQuery": {"from": [{"collectionId": "watch"}]}}, headers=auth) if "document" in x]
pro = set()
cnt = "-"
if SECRET:
    for path in ("/admin/pro", "/admin/count"):
        try:
            q = urllib.request.Request(WORKER + path, headers={"X-Admin": SECRET, "User-Agent": "ilgam-market-bot/1.0"})
            with urllib.request.urlopen(q, timeout=30) as x:
                d = json.loads(x.read())
            if path == "/admin/pro": pro = {e.lower() for e in d.get("emails") or []}
            else: cnt = d.get("users", "-")
        except Exception:
            pass
of = ".paid-seen/owner.txt"
owner = set(open(of).read().split()) if os.path.exists(of) else set()
OWN = lambda e: (e or "").lower().startswith("newntguy") or (e or "").lower().endswith("@ilgammarket.co.kr")   # 형님 시험·심사용 계정
h = lambda e: hashlib.sha256((SECRET + ":" + e).encode()).hexdigest()

rows = []
for d in docs:
    f = d.get("fields", {})
    em = (f.get("email", {}).get("stringValue", "") or "").lower()
    if not em: continue
    allc = [v.get("stringValue", "") for v in f.get("cos", {}).get("arrayValue", {}).get("values", [])]
    regs = [c[4:] for c in allc if c.startswith("@지역:")]
    cos = [c for c in allc if not c.startswith("@지역:")]
    made = d.get("createTime", "")[:19]
    try: made_k = datetime.fromisoformat(made).replace(tzinfo=timezone.utc).astimezone(KST)
    except Exception: made_k = None
    sv = lambda k: (f.get(k, {}).get("stringValue", "") or "")
    rows.append({"nm": sv("name"), "co": sv("company"), "job": sv("job"), "tel": sv("phone"), "em": em, "made": made_k, "regs": regs, "cos": len(cos), "notify": f.get("notify", {}).get("booleanValue", False),
                 "pro": em in pro, "mine": h(em) in owner or OWN(em)})
rows.sort(key=lambda r: r["made"] or datetime.min.replace(tzinfo=KST), reverse=True)
now = datetime.now(KST)
guests = [r for r in rows if not r["mine"]]

def tag(t, bg, fg): return f'<span style="display:inline-block;padding:2px 8px;border-radius:999px;background:{bg};color:{fg};font-size:12px;font-weight:700;margin-right:4px">{t}</span>'
cards = ""
for i, r in enumerate(rows, 1):
    tags = (tag("결제 회원", "#fbf1d6", "#8a6418") if r["pro"] else "") + (tag("알림 켬", "#e3f1ec", "#126352") if r["notify"] else tag("알림 꺼짐", "#eef0f3", "#6b788e")) + (tag("형님 계정", "#f3e7e7", "#9b3d3d") if r["mine"] else "")
    reg = ", ".join(r["regs"]) or "지역 없음"
    cards += (f'<div style="border:1px solid #ebe3d9;border-radius:10px;padding:12px 14px;margin:8px 0">'
              f'<div style="font-size:15px;font-weight:700;color:#2b2e32;word-break:break-all">{i}. {html.escape(r["nm"] or "이름 미입력")}{(" · " + html.escape(r["co"])) if r["co"] else ""}</div>'
              f'<div style="font-size:13.5px;color:#2b2e32;margin-top:2px;word-break:break-all">{html.escape(r["em"])}{(" · " + html.escape(r["tel"])) if r["tel"] else ""}{(" · " + html.escape(r["job"])) if r["job"] else ""}</div>'
              f'<div style="margin:6px 0 4px">{tags}</div>'
              f'<div style="font-size:13.5px;color:#596067">가입 {r["made"].strftime("%Y.%m.%d %H:%M") if r["made"] else "-"} · 알림 지역 {html.escape(reg)} · 관심업체 {r["cos"]}곳</div></div>')
body = f"""<div style="background:#eef0f3;padding:20px 10px;font-family:'Malgun Gothic',Apple SD Gothic Neo,sans-serif"><div style="max-width:600px;margin:0 auto;background:#fff;border-radius:6px;overflow:hidden">
<div style="background:#2b2e32;padding:18px;border-bottom:3px solid #c9a45c;color:#fff;font-size:18px;font-weight:700">일감마켓 가입자 명단<br><span style="font-size:13px;font-weight:400;color:#c9c2b4">{now.strftime('%Y.%m.%d %H:%M')} 기준</span></div>
<div style="padding:16px 18px"><p style="font-size:15px;color:#2b2e32;margin:0 0 6px"><b>명단 {len(rows)}명</b> (손님 {len(guests)}명 · 형님 계정 {len(rows) - len(guests)}명) · 결제 회원 {sum(1 for r in guests if r['pro'])}명(손님)</p>
<p style="font-size:12.5px;color:#8a8f96;margin:0 0 10px">결제 서버 기준 전체 가입 {cnt}명. 알림 설정을 한 번도 열지 않은 분은 이 명단에 아직 안 나올 수 있어요.</p>
{cards or '<p>아직 명단이 없어요.</p>'}</div></div></div>"""
m = MIMEMultipart(); m["Subject"] = Header(f"[일감마켓] 가입자 명단 {len(rows)}명 · {now.strftime('%m.%d')}", "utf-8")
m["From"] = formataddr(("일감마켓 보고서", FROM)); m["To"] = TO; m.attach(MIMEText(body, "html", "utf-8"))
try:
    from openpyxl import Workbook
    from openpyxl.styles import Font, PatternFill
    wb = Workbook(); ws = wb.active; ws.title = "가입자"
    ws.append(["번호", "이름", "회사명", "하는 일", "연락처", "아이디(이메일)", "가입 일시", "결제 회원", "알림", "알림 지역", "관심업체 수", "구분"])
    for c in ws[1]: c.font = Font(bold=True, color="F0D99B"); c.fill = PatternFill("solid", fgColor="2B2E32")
    for i, r in enumerate(rows, 1):
        ws.append([i, r["nm"], r["co"], r["job"], r["tel"], r["em"], r["made"].strftime("%Y-%m-%d %H:%M") if r["made"] else "", "예" if r["pro"] else "", "켬" if r["notify"] else "꺼짐", ", ".join(r["regs"]), r["cos"], "형님 계정" if r["mine"] else "손님"])
    for col, w in zip("ABCDEFGHIJKL", (6, 10, 18, 18, 15, 30, 18, 10, 8, 24, 12, 10)): ws.column_dimensions[col].width = w
    b = io.BytesIO(); wb.save(b); fn = f"일감마켓_가입자명단_{now.strftime('%Y%m%d')}.xlsx"
    p = MIMEApplication(b.getvalue(), Name=fn); p.add_header("Content-Disposition", "attachment", filename=("utf-8", "", fn)); m.attach(p)
except Exception as e:
    print("엑셀 생략", type(e).__name__)
s = smtplib.SMTP("smtp.gmail.com", 587, timeout=30); s.starttls(); s.login(os.environ["SMTP_USER"], os.environ["SMTP_PASS"]); s.sendmail(FROM, [TO], m.as_string()); s.quit()
print(f"가입자 명단 발송: {len(rows)}명(손님 {len(guests)}명), 서버 가입 {cnt}명")
