"""오픈 프로모션 안내 메일 (광고성 정보: '혜택·새 기능 소식 받기'에 동의한 회원에게만, 08~21시에만).
사용: SEND=1 python3 tools/promo_mail.py  → 동의 회원에게 발송 / 그 외 → 견본 1통만 help 메일로
"""
import html, json, os, smtplib, sys, urllib.request
from datetime import datetime, timedelta, timezone
from email.header import Header
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from email.utils import formataddr

WORKER = "https://ilgam-pay.newntguy.workers.dev"; FROM = "help@ilgammarket.co.kr"; SITE = "https://ilgammarket.co.kr"
KST = timezone(timedelta(hours=9)); now = datetime.now(KST)
END = datetime(2026, 12, 31, 23, 59, tzinfo=KST)
own = lambda e: e.startswith("newntguy") or e.endswith("@ilgammarket.co.kr") or __import__("hashlib").sha256(e.encode()).hexdigest()[:16] == "f51083fd757de8db"

SUBJ = "(광고) 12월 한정, 일감 마스터 30일 49,900원"


def body(nm):
    who = f"{html.escape(nm)}님" if nm else "안녕하세요"
    li = lambda t: f'<tr><td style="padding:5px 0;font-size:16px;color:#3b3f44">· {t}</td></tr>'
    return f"""<div style="background:#eef0f3;padding:24px 12px;font-family:'Malgun Gothic',Apple SD Gothic Neo,sans-serif;word-break:keep-all">
<table role="presentation" width="100%" style="max-width:560px;margin:0 auto;background:#fff;border-radius:6px;overflow:hidden;border-collapse:collapse">
<tr><td style="background:#1f3a2e;padding:18px 20px;color:#fff;font-size:18px;font-weight:700">일감마켓</td></tr>
<tr><td style="padding:26px 20px 4px;font-size:15px;color:#8a6d2f;font-weight:700">오픈 프로모션 · 12월 31일까지</td></tr>
<tr><td style="padding:4px 20px 0;font-size:26px;font-weight:800;color:#1f3a2e;line-height:1.4">일감 마스터 30일<br>49,900원 <span style="font-size:18px;color:#8b9096;text-decoration:line-through;font-weight:600">79,000원</span></td></tr>
<tr><td style="padding:14px 20px 4px;font-size:16px;color:#3b3f44;line-height:1.75">{who}, 일감마켓을 찾아 주셔서 감사합니다.<br>12월 한 달, 30일 이용권을 계정당 한 번 49,900원에 드립니다.</td></tr>
<tr><td style="padding:12px 20px 0"><table role="presentation" style="border-collapse:collapse">
{li("내 지역 새 낙찰 현장, 매일 아침 7:30 메일")}{li("관심 업체 새 낙찰 알림")}{li("영업 리스트 엑셀 저장")}</table></td></tr>
<tr><td style="padding:24px 20px 8px;text-align:center"><a href="{SITE}/pro.html#buy" style="display:inline-block;padding:15px 34px;background:#1f3a2e;color:#fff;font-weight:700;font-size:17px;text-decoration:none;border-radius:8px">오픈 프로모션 보러 가기</a></td></tr>
<tr><td style="padding:10px 20px 24px;font-size:13px;color:#6b788e;text-align:center">12월 31일 결제분까지 · 계정당 1회 · 자동 재결제 없음</td></tr>
<tr><td style="padding:16px 20px;background:#f8f9fb;font-size:12px;color:#6b788e;line-height:1.7">혜택·새 기능 소식 받기에 동의하신 분께 보내는 광고 메일입니다.<br>
더 받지 않으시려면 이 메일에 "수신거부"라고 답장해 주세요.<br>보낸 곳: 일감마켓(겟잇타운) · help@ilgammarket.co.kr<br>
일감마켓은 공공데이터를 모아 보여 드리는 정보 서비스이며 거래 당사자가 아닙니다.</td></tr></table></div>"""


def send(s, em, nm):
    m = MIMEMultipart("alternative"); m["Subject"] = Header(SUBJ, "utf-8")
    m["From"] = formataddr(("일감마켓", FROM)); m["To"] = em; m["Reply-To"] = FROM
    m.attach(MIMEText(body(nm), "html", "utf-8")); s.sendmail(FROM, [em], m.as_string())


if __name__ == "__main__":
    if not (8 <= now.hour < 21): print("광고 메일은 08~21시에만 보냅니다. 건너뜀."); sys.exit(0)
    if now > END: print("프로모션 기간이 끝났습니다."); sys.exit(0)
    live = os.environ.get("SEND") in ("1", "2"); dry = os.environ.get("SEND") == "2"
    targets = []
    if live:
        r = urllib.request.Request(WORKER + "/admin/mkt", headers={"X-Admin": os.environ["ADMIN_SECRET"].strip(), "User-Agent": "ilgam-market-bot/1.0"})
        ms = json.loads(urllib.request.urlopen(r, timeout=30).read())["members"]
        nowms = now.timestamp() * 1000
        targets = [(m["email"], m["name"]) for m in ms if not own(m["email"]) and not m["p30"] and m["until"] < nowms]
        print("동의 회원", len(ms), "명 중 보낼 대상", len(targets), "명")
        if dry: print("미리보기만, 발송 안 함"); sys.exit(0)
    with smtplib.SMTP("smtp.gmail.com", 587, timeout=30) as s:
        s.starttls(); s.login(os.environ["SMTP_USER"], os.environ["SMTP_PASS"])
        if not live: send(s, FROM, "홍길동"); print("견본 1통 → help 메일"); sys.exit(0)
        n = 0
        for em, nm in targets:
            try: send(s, em, nm); n += 1
            except Exception as x: print("실패 1건:", type(x).__name__)
        print("발송", n, "통")
