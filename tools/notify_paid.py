"""새 일감 마스터 결제 회원이 생기면 형님 메일로 바로 알립니다. 1시간마다 실행되고, 새 결제가 있을 때만 보냅니다.

서버의 '이용 중인 결제 회원' 목록을 지난번 목록(소금 친 해시만 캐시에 보관)과 비교합니다.
처음 실행이면 지금 결제 회원 전체를 한 번 보내 기준점을 잡습니다. 공개 로그에는 이메일을 남기지 않습니다.
"""
import hashlib
import json
import os
import smtplib
import sys
import urllib.request
from datetime import datetime, timedelta, timezone
from email.header import Header
from email.mime.text import MIMEText
from email.utils import formataddr

WORKER = os.environ.get("WORKER_URL", "https://ilgam-pay.newntguy.workers.dev")
SECRET = os.environ.get("ADMIN_SECRET", "").strip()
FROM = "help@ilgammarket.co.kr"
TO = os.environ.get("PAID_TO", "").strip() or FROM
SEEN = os.environ.get("SEEN_FILE", ".paid-seen/seen.txt")

if not (SECRET and os.environ.get("SMTP_USER") and os.environ.get("SMTP_PASS")):
    print("ADMIN_SECRET / SMTP 값이 없어 건너뜁니다."); sys.exit(0)

req = urllib.request.Request(WORKER + "/admin/pro", headers={"X-Admin": SECRET, "User-Agent": "ilgam-market-bot/1.0"})
with urllib.request.urlopen(req, timeout=30) as r:
    emails = sorted(set(e.strip().lower() for e in (json.loads(r.read().decode("utf-8")).get("emails") or []) if e))
h = lambda e: hashlib.sha256((SECRET + ":" + e).encode()).hexdigest()
first = not os.path.exists(SEEN)
seen = set() if first else set(open(SEEN).read().split())
OWNER = os.path.join(os.path.dirname(SEEN), "owner.txt")   # 형님 본인 시험 결제 계정(2026-12-05 기준 3명)은 손님 수에서 뺍니다
new_owner = not os.path.exists(OWNER)
if new_owner:
    os.makedirs(os.path.dirname(SEEN), exist_ok=True); open(OWNER, "w").write("\n".join(sorted(seen)))
owner = set(open(OWNER).read().split())
real = [e for e in emails if h(e) not in owner]
new = [e for e in emails if h(e) not in seen]
print(f"이용 중인 결제 회원 {len(emails)}명(실제 손님 {len(real)}명), 새로 생긴 {len(new) if not first else 0}명{' (첫 실행)' if first else ''}")
os.makedirs(os.path.dirname(SEEN), exist_ok=True)
open(SEEN, "w").write("\n".join(h(e) for e in emails))
gh = os.environ.get("GITHUB_OUTPUT")
if gh:
    open(gh, "a").write(f"changed={'true' if (first or new_owner or new or len(seen) != len(emails)) else 'false'}\n")
if not first and not new:
    sys.exit(0)

now = datetime.now(timezone(timedelta(hours=9))).strftime("%m월 %d일 %H:%M")
if first:
    subj = f"[일감마켓] 결제 알림 시작 · 지금 이용 중인 결제 회원 {len(emails)}명"
    body = "이제부터 새 결제가 있으면 1시간마다 결제 리스트를 이 메일로 보내 드려요.\n\n지금 이용 중인 결제 회원:\n" + ("\n".join(" · " + e for e in emails) or " (없음)")
else:
    nr = [e for e in new if h(e) not in owner]
    subj = f"[일감마켓] 지난 1시간 새 결제 {len(new)}건" + ("" if nr else " (형님 계정)")
    body = ("지난 1시간 새로 결제한 회원:\n" + "\n".join(" · " + e + ("" if h(e) not in owner else " (형님 계정)") for e in new)
            + f"\n\n지금 이용 중인 실제 손님 결제 회원 {len(real)}명 (형님 시험 계정 제외):\n" + ("\n".join(" · " + e for e in real) or " (없음)"))
body += f"\n\n{now} 기준 · 일감마켓 결제 알림"
m = MIMEText(body, "plain", "utf-8")
m["Subject"] = Header(subj, "utf-8"); m["From"] = formataddr(("일감마켓 결제 알림", FROM)); m["To"] = TO
smtp = smtplib.SMTP("smtp.gmail.com", 587, timeout=30); smtp.starttls()
smtp.login(os.environ["SMTP_USER"], os.environ["SMTP_PASS"]); smtp.sendmail(FROM, [TO], m.as_string()); smtp.quit()
print("알림 메일을 보냈어요.")
