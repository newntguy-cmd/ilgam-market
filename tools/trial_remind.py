#!/usr/bin/env python3
"""일감 마스터 체험이 끝나기 이틀 전, 체험 회원에게 안내 메일을 한 번 보냅니다.

- 회원 명단: 회원마다 하나씩 생기는 'watch' 문서(가입 시각 = 문서 생성 시각)
- 체험 종료: max(가입 시각, 체험 시작 시각) + 7일 (결제 서버 worker.js 의 TRIAL_* 와 같은 계산)
- 결제 회원(/admin/pro)과 형님 계정은 보내지 않습니다.
- 한 번 보낸 사람은 .paid-seen/trial.txt 에 해시로 남겨 다시 보내지 않습니다.
환경변수: FB_BOT_EMAIL, FB_BOT_PASSWORD, SMTP_USER, SMTP_PASS, ADMIN_SECRET
"""
import hashlib, html, json, os, smtplib, sys, urllib.request
from datetime import datetime, timedelta, timezone
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from email.utils import formataddr

API_KEY = "AIzaSyC7txkoe-zROxqJ5rrbHsdDTuHrFrAy450"
DOCS = "https://firestore.googleapis.com/v1/projects/sanup-jangter/databases/(default)/documents"
H = {"Referer": "https://ilgammarket.co.kr/", "Content-Type": "application/json"}
WORKER = "https://ilgam-pay.newntguy.workers.dev"
SITE = "https://ilgammarket.co.kr"
FROM = "help@ilgammarket.co.kr"
KST = timezone(timedelta(hours=9))
TRIAL_START = datetime(2026, 12, 8, 8, 40, tzinfo=timezone.utc)
TRIAL_DAYS = 7
LEFT = 2   # 체험 종료 이틀 전에 보냄
SEEN = ".paid-seen/trial.txt"
SECRET = os.environ.get("ADMIN_SECRET", "").strip()
TEST = os.environ.get("TRIAL_TEST", "").strip().lower()   # 시험 발송 받을 주소(이 주소로만 보냄)

if not all(os.environ.get(k) for k in ("FB_BOT_EMAIL", "FB_BOT_PASSWORD", "SMTP_USER", "SMTP_PASS")):
    print("비밀값이 없어 건너뜁니다."); sys.exit(0)


def call(url, body=None, headers=None):
    r = urllib.request.Request(url, data=json.dumps(body).encode() if body is not None else None, headers=headers or H)
    with urllib.request.urlopen(r, timeout=30) as x:
        return json.loads(x.read() or b"null")


def money(n):
    if not n: return "-"
    e = n / 1e8
    return ((f"{e:.0f}" if e >= 100 else f"{e:.1f}") + "억") if e >= 1 else f"{round(n / 1e4):,}만"


tok = call(f"https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key={API_KEY}",
           {"email": os.environ["FB_BOT_EMAIL"], "password": os.environ["FB_BOT_PASSWORD"], "returnSecureToken": True})["idToken"]
auth = dict(H, Authorization="Bearer " + tok)
docs = [x["document"] for x in call(f"{DOCS}:runQuery", {"structuredQuery": {"from": [{"collectionId": "watch"}]}}, headers=auth) if "document" in x]

pro = set()
if SECRET:
    try:
        q = urllib.request.Request(WORKER + "/admin/pro", headers={"X-Admin": SECRET, "User-Agent": "ilgam-market-bot/1.0"})
        with urllib.request.urlopen(q, timeout=30) as x:
            pro = {e.lower() for e in json.loads(x.read()).get("emails") or []}
    except Exception as e:
        print("결제 회원 확인 실패, 이번엔 보내지 않습니다:", e); sys.exit(0)

hsh = lambda e: hashlib.sha256((SECRET + ":trial:" + e).encode()).hexdigest()
seen = set(open(SEEN).read().split()) if os.path.exists(SEEN) else set()
owner = set(open(".paid-seen/owner.txt").read().split()) if os.path.exists(".paid-seen/owner.txt") else set()
own_h = lambda e: hashlib.sha256((SECRET + ":" + e).encode()).hexdigest()
OWN = lambda e: e.startswith("newntguy") or e.endswith("@ilgammarket.co.kr") or __import__("hashlib").sha256(e.encode()).hexdigest()[:16] == "f51083fd757de8db" or own_h(e) in owner

items = json.load(open("data/recent.json", encoding="utf-8")).get("items", [])
today = datetime.now(KST).date()
week_ago = (today - timedelta(days=7)).isoformat()

targets = []
for d in docs:
    f = d.get("fields", {})
    em = (f.get("email", {}).get("stringValue", "") or "").strip().lower()
    if not em: continue
    try: made = datetime.fromisoformat(d.get("createTime", "")[:19]).replace(tzinfo=timezone.utc)
    except Exception: continue
    end = max(made, TRIAL_START) + timedelta(days=TRIAL_DAYS)
    left = (end.astimezone(KST).date() - today).days
    regs = [c.get("stringValue", "")[4:] for c in f.get("cos", {}).get("arrayValue", {}).get("values", []) if c.get("stringValue", "").startswith("@지역:")]
    nm = (f.get("name", {}).get("stringValue", "") or "").strip()
    if TEST:
        if em == TEST: targets.append((em, nm, regs, end))
        continue
    if left != LEFT or em in pro or OWN(em) or hsh(em) in seen: continue
    targets.append((em, nm, regs, end))

if TEST and not targets:   # 시험 주소가 회원이 아니어도 견본은 받게
    targets.append((TEST, "", [], datetime.now(timezone.utc) + timedelta(days=LEFT)))
print("보낼 대상", len(targets), "명")
if not targets: sys.exit(0)


def body(nm, regs, end):
    rows = [r for r in items if (r.get("d") or "") > week_ago and (not regs or r.get("rg") in regs)]
    where = ", ".join(regs) if regs else "전국"
    top = sorted(rows, key=lambda r: -(r.get("amt") or 0))[:3]
    end_s = f"{end.astimezone(KST).month}월 {end.astimezone(KST).day}일"
    cards = "".join(
        f'<tr><td style="padding:12px 20px;border-bottom:1px solid #e3e7ed">'
        f'<div style="font-size:15px;font-weight:700;color:#1f3a2e">{html.escape(r.get("nm") or "")}</div>'
        f'<div style="font-size:13px;color:#5d6670;margin-top:4px">{html.escape(r.get("rg") or "")} · {html.escape(r.get("d") or "")} · '
        f'<b style="color:#1f3a2e">{money(r.get("amt"))}</b></div></td></tr>' for r in top)
    hi = f"{html.escape(nm)}님, " if nm else ""
    return f"""<div style="background:#eef0f3;padding:24px 12px;font-family:'Malgun Gothic',Apple SD Gothic Neo,sans-serif">
<table role="presentation" width="100%" style="max-width:560px;margin:0 auto;background:#fff;border-radius:6px;overflow:hidden;border-collapse:collapse">
<tr><td style="background:#1f3a2e;padding:18px 20px;color:#fff;font-size:18px;font-weight:700">일감마켓 <span style="font-weight:400;font-size:13px;color:#b9d3c6">일감 마스터 체험</span></td></tr>
<tr><td style="padding:22px 20px 6px">
<div style="font-size:21px;font-weight:800;color:#1f3a2e;line-height:1.45">{hi}체험이 {end_s}에 끝나요</div>
<div style="font-size:15px;color:#3b3f44;margin-top:10px;line-height:1.7">지난 7일, {html.escape(where)}에서 새로 낙찰된 현장 <b style="color:#1f3a2e">{len(rows):,}건</b>.<br>일감마켓이 매일 아침 정리해 드린 숫자예요.</div>
</td></tr>
<tr><td style="padding:14px 20px 4px;font-size:13px;font-weight:700;color:#5d6670">이번 주 큰 현장</td></tr>
{cards}
<tr><td style="padding:20px 20px 6px;font-size:15px;color:#3b3f44;line-height:1.7">체험이 끝나도 내일 아침은 그대로.<br>새 현장, 영업 리스트, 아침 메일까지 이어서 받아 보세요.</td></tr>
<tr><td style="padding:16px 20px 6px;text-align:center"><a href="{SITE}/pro.html?utm_source=mail&utm_medium=email&utm_campaign=trial_d2" style="display:inline-block;padding:14px 28px;background:#1f3a2e;color:#fff;font-weight:700;font-size:16px;text-decoration:none;border-radius:8px">일감 마스터 이어서 쓰기</a></td></tr>
<tr><td style="padding:6px 20px 20px;text-align:center;font-size:13px;color:#6b7480">12개월 이용권 기준 하루 약 1,890원 · 자동 결제 없음</td></tr>
<tr><td style="padding:16px 20px;background:#f8f9fb;font-size:12px;color:#6b788e;line-height:1.6">일감마켓에 가입하셔서 체험 안내를 한 번 보내 드렸어요. 받고 싶지 않으시면 {FROM} 으로 알려 주세요.<br>겟잇타운 · 통신판매업 신고 완료</td></tr>
</table></div>"""


sent = []
with smtplib.SMTP("smtp.gmail.com", 587, timeout=30) as s:
    s.starttls(); s.login(os.environ["SMTP_USER"], os.environ["SMTP_PASS"])
    for em, nm, regs, end in targets:
        m = MIMEMultipart("alternative")
        m["Subject"] = "일감 마스터 체험, 이틀 남았어요"
        m["From"] = formataddr(("일감마켓", FROM)); m["To"] = em; m["Reply-To"] = FROM
        m.attach(MIMEText(body(nm, regs, end), "html", "utf-8"))
        try:
            s.sendmail(FROM, [em], m.as_string()); sent.append(em)
        except Exception as e:
            print("발송 실패 1건:", type(e).__name__)
print("발송", len(sent), "건")
if sent and not TEST:
    os.makedirs(".paid-seen", exist_ok=True)
    with open(SEEN, "a") as f:
        for em in sent: f.write(hsh(em) + "\n")
