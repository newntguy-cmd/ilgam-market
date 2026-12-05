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
def orders():
    """결제 서버에 주문별 목록이 있으면 그걸 씁니다(실결제 1건당 알림 1번). 없으면 None."""
    try:
        q = urllib.request.Request(WORKER + "/admin/orders", headers={"X-Admin": SECRET, "User-Agent": "ilgam-market-bot/1.0"})
        with urllib.request.urlopen(q, timeout=30) as r:
            d = json.loads(r.read().decode("utf-8"))
        return d.get("orders") if d.get("ok") else None
    except Exception:
        return None


OWN = lambda e: (e or "").lower().startswith("newntguy") or (e or "").lower().endswith("@ilgammarket.co.kr")   # 형님 시험·심사용 계정
h = lambda e: hashlib.sha256((SECRET + ":" + e).encode()).hexdigest()
OD = os.path.join(os.path.dirname(SEEN), "orders.txt")
ods = orders()
if ods is not None:
    os.makedirs(os.path.dirname(SEEN), exist_ok=True)
    known = set(open(OD).read().split()) if os.path.exists(OD) else None
    ownerf = os.path.join(os.path.dirname(SEEN), "owner.txt")
    owner_h = set(open(ownerf).read().split()) if os.path.exists(ownerf) else set()
    hh = lambda e: hashlib.sha256((SECRET + ":" + (e or "").lower()).encode()).hexdigest()
    for o in ods: o["orderId"] = o.get("orderId") or f"{o.get('uid','')}-{o.get('at',0)}"
    ids = [o["orderId"] for o in ods]
    open(OD, "w").write("\n".join(ids))
    gh = os.environ.get("GITHUB_OUTPUT")
    newo = [] if known is None else [o for o in ods if o["orderId"] not in known and hh(o["email"]) not in owner_h and not ((o["email"] or "").lower().startswith("newntguy") or (o["email"] or "").lower().endswith("@ilgammarket.co.kr"))]
    if gh: open(gh, "a").write(f"changed={'true' if (known is None or set(ids) != known) else 'false'}\n")
    print(f"주문 {len(ods)}건, 새 실결제 {len(newo)}건{' (주문 기준 시작)' if known is None else ''}")
    if not newo: sys.exit(0)
    KST = timezone(timedelta(hours=9)); PN = {"30": "30일권", "90": "90일권", "180": "180일권", "365": "12개월권"}
    for o in newo:   # 실결제 1건당 메일 1통
        t = datetime.fromtimestamp(o["at"] / 1000, KST).strftime("%m월 %d일 %H:%M")
        mm = MIMEText(f"결제 시각: {t}\n결제자: {o['email']}\n이용권: {PN.get(str(o['plan']), o['plan'])}\n금액: {int(o['amount']):,}원\n수단: {o['method']}\n주문번호: {o['orderId']}\n\n일감마켓 결제 알림", "plain", "utf-8")
        mm["Subject"] = Header(f"[일감마켓] 실결제 {int(o['amount']):,}원 · {PN.get(str(o['plan']), o['plan'])} · {o['email']}", "utf-8")
        mm["From"] = formataddr(("일감마켓 결제 알림", FROM)); mm["To"] = TO
        sm = smtplib.SMTP("smtp.gmail.com", 587, timeout=30); sm.starttls(); sm.login(os.environ["SMTP_USER"], os.environ["SMTP_PASS"]); sm.sendmail(FROM, [TO], mm.as_string()); sm.quit()
    print("실결제 알림", len(newo), "통")
    sys.exit(0)

first = not os.path.exists(SEEN)
seen = set() if first else set(open(SEEN).read().split())
OWNER = os.path.join(os.path.dirname(SEEN), "owner.txt")   # 형님 본인 시험 결제 계정(2026-12-05 기준 3명)은 손님 수에서 뺍니다
new_owner = not os.path.exists(OWNER)
if new_owner:
    os.makedirs(os.path.dirname(SEEN), exist_ok=True); open(OWNER, "w").write("\n".join(sorted(seen)))
owner = set(open(OWNER).read().split())
real = [e for e in emails if h(e) not in owner and not OWN(e)]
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
            + f"\n\n지금 이용 중인 실제 손님 결제 회원은 모두 {len(real)}명이에요 (형님 시험 계정 제외).")
body += f"\n\n{now} 기준 · 일감마켓 결제 알림"
m = MIMEText(body, "plain", "utf-8")
m["Subject"] = Header(subj, "utf-8"); m["From"] = formataddr(("일감마켓 결제 알림", FROM)); m["To"] = TO
smtp = smtplib.SMTP("smtp.gmail.com", 587, timeout=30); smtp.starttls()
smtp.login(os.environ["SMTP_USER"], os.environ["SMTP_PASS"]); smtp.sendmail(FROM, [TO], m.as_string()); smtp.quit()
print("알림 메일을 보냈어요.")
