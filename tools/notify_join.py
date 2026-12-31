"""새 가입자가 생기면 형님 메일로 한 명당 한 번 알립니다(공개 기록에는 이메일을 남기지 않음).

회원마다 하나씩 생기는 'watch' 문서를 지난번 목록(해시만 캐시에 보관)과 비교합니다. 처음 실행이면 기준만 잡고 보내지 않습니다.
"""
import hashlib, json, os, sys, smtplib, urllib.request
from datetime import datetime, timedelta, timezone
from email.header import Header
from email.mime.text import MIMEText
from email.utils import formataddr

API_KEY = "AIzaSyC7txkoe-zROxqJ5rrbHsdDTuHrFrAy450"
DOCS = "https://firestore.googleapis.com/v1/projects/sanup-jangter/databases/(default)/documents"
H = {"Referer": "https://ilgammarket.co.kr/", "Content-Type": "application/json"}
FROM = "help@ilgammarket.co.kr"; TO = os.environ.get("PAID_TO", "").strip() or FROM
SEEN = ".join-seen/seen.txt"; KST = timezone(timedelta(hours=9))
SALT = os.environ.get("ADMIN_SECRET", "ilgam")
if not all(os.environ.get(k) for k in ("FB_BOT_EMAIL", "FB_BOT_PASSWORD", "SMTP_USER", "SMTP_PASS")):
    print("비밀값이 없어 건너뜁니다."); sys.exit(0)


def call(url, body=None, headers=None):
    r = urllib.request.Request(url, data=json.dumps(body).encode() if body is not None else None, headers=headers or H)
    with urllib.request.urlopen(r, timeout=30) as x:
        return json.loads(x.read() or b"null")


tok = call(f"https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key={API_KEY}",
           {"email": os.environ["FB_BOT_EMAIL"], "password": os.environ["FB_BOT_PASSWORD"], "returnSecureToken": True})["idToken"]
docs = [x["document"] for x in call(f"{DOCS}:runQuery", {"structuredQuery": {"from": [{"collectionId": "watch"}]}}, headers=dict(H, Authorization="Bearer " + tok)) if "document" in x]
mem = {}
for d in docs:
    f = d.get("fields", {}); em = (f.get("email", {}).get("stringValue", "") or "").lower()
    if not em: continue
    allc = [v.get("stringValue", "") for v in f.get("cos", {}).get("arrayValue", {}).get("values", [])]
    sv = lambda k: (f.get(k, {}).get("stringValue", "") or "")
    mem[em] = {"nm": sv("name"), "co": sv("company"), "job": sv("job"), "tel": sv("phone"), "made": d.get("createTime", "")[:19], "regs": [c[4:] for c in allc if c.startswith("@지역:")]}
h = lambda e: hashlib.sha256((SALT + ":" + e).encode()).hexdigest()
first = not os.path.exists(SEEN)
seen = set() if first else set(open(SEEN).read().split())
new = [e for e in mem if h(e) not in seen]
os.makedirs(os.path.dirname(SEEN), exist_ok=True)
open(SEEN, "w").write("\n".join(sorted(seen | {h(e) for e in mem})))
gh = os.environ.get("GITHUB_OUTPUT")
if gh: open(gh, "a").write(f"changed={'true' if (first or new) else 'false'}\n")
print(f"명단 {len(mem)}명, 새 가입 {0 if first else len(new)}명{' (기준 잡기)' if first else ''}")
# 새로 가입한 분께 감사 메일(한 명당 한 번, 운영자 계정 제외)
if not first and new:
    try:
        sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import welcome_mail
        own = lambda e: e.startswith("newntguy") or e.endswith("@ilgammarket.co.kr") or __import__("hashlib").sha256(e.encode()).hexdigest()[:16] == "f51083fd757de8db"
        with smtplib.SMTP("smtp.gmail.com", 587, timeout=30) as ws:
            ws.starttls(); ws.login(os.environ["SMTP_USER"], os.environ["SMTP_PASS"]); n = 0
            for e in new:
                if own(e): continue
                try: welcome_mail.send(ws, e, mem[e]["nm"]); n += 1
                except Exception as x: print("감사 메일 실패 1건:", type(x).__name__)
        print("감사 메일", n, "통")
    except Exception as x: print("감사 메일 건너뜀:", type(x).__name__)
# 이름·휴대폰까지 넣고 가입한 분은 가입 화면이 이미 '새 가입 정보' 메일(유입 경로 포함)을 보냈으니 겹쳐 보내지 않습니다.
new = [e for e in new if not mem[e]["tel"]]
if first or not new: sys.exit(0)
s = smtplib.SMTP("smtp.gmail.com", 587, timeout=30); s.starttls(); s.login(os.environ["SMTP_USER"], os.environ["SMTP_PASS"])
for e in new:   # 새 가입자 한 명당 메일 한 통
    v = mem[e]
    try: t = datetime.fromisoformat(v["made"]).replace(tzinfo=timezone.utc).astimezone(KST).strftime("%m월 %d일 %H:%M")
    except Exception: t = "-"
    body = (f"새로 가입한 분이 있어요.\n\n이름: {v['nm'] or '-'}\n휴대폰: {v['tel'] or '-'}\n아이디: {e}\n가입 시각: {t}\n알림 지역: {', '.join(v['regs']) or '아직 안 정함'}\n\n"
            f"지금 명단은 모두 {len(mem)}명이에요. 매일 밤 가입자 명단 메일에서 전체를 볼 수 있어요.\n\n일감마켓 가입 알림")
    m = MIMEText(body, "plain", "utf-8"); m["Subject"] = Header(f"[일감마켓] 새 가입 · {e}", "utf-8")
    m["From"] = formataddr(("일감마켓 가입 알림", FROM)); m["To"] = TO
    s.sendmail(FROM, [TO], m.as_string())
s.quit(); print("가입 알림", len(new), "통")
