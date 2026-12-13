"""새로 가입한 분께 보내는 감사 메일. notify_join.py가 새 가입자를 찾으면 한 명당 한 번 부릅니다.
시험: python3 tools/welcome_mail.py 받을주소 [이름]  (SMTP_USER, SMTP_PASS 필요)
"""
import html, os, sys, smtplib
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from email.header import Header
from email.utils import formataddr

FROM = "help@ilgammarket.co.kr"; SITE = "https://ilgammarket.co.kr"


def subject(nm):
    return f"{nm}님, 일감마켓에 와 주셔서 진심으로 감사합니다" if nm else "일감마켓에 와 주셔서 진심으로 감사합니다"


def body(nm):
    who = f"{html.escape(nm)}님" if nm else "가입해 주신 분께"
    step = lambda n, t, d: (f'<tr><td style="padding:8px 20px"><table role="presentation" style="border-collapse:collapse"><tr>'
                            f'<td width="30" height="30" style="width:30px;min-width:30px;max-width:30px;height:30px;line-height:30px;padding:0;border-radius:15px;background:#1f3a2e;color:#ffe08f;font-weight:800;font-size:15px;text-align:center;vertical-align:middle">{n}</td>'
                            f'<td style="padding-left:12px"><div style="font-size:16px;font-weight:700;color:#1f3a2e">{t}</div><div style="font-size:14px;color:#5d6670;margin-top:2px">{d}</div></td></tr></table></td></tr>')
    return f"""<div style="background:#eef0f3;padding:24px 12px;font-family:'Malgun Gothic',Apple SD Gothic Neo,sans-serif;word-break:keep-all">
<table role="presentation" width="100%" style="max-width:560px;margin:0 auto;background:#fff;border-radius:6px;overflow:hidden;border-collapse:collapse">
<tr><td style="background:#1f3a2e;padding:18px 20px;color:#fff;font-size:18px;font-weight:700">일감마켓</td></tr>
<tr><td style="padding:26px 20px 6px">
<div style="font-size:22px;font-weight:800;color:#1f3a2e;line-height:1.45">{who},<br>진심으로 감사합니다.</div>
<div style="font-size:16px;color:#3b3f44;margin-top:14px;line-height:1.8">수많은 곳 가운데 일감마켓을 골라 가입해 주셔서 정말 감사드립니다.<br><br>
여기저기 흩어진 낙찰 정보를 한곳에 모아, 현장 영업하시는 분들이 하루라도 먼저 움직일 수 있도록 오랫동안 열심히 준비했습니다.
<b style="color:#1f3a2e">분명 영업에 많은 도움이 되실 거라 믿습니다.</b></div>
</td></tr>
<tr><td style="padding:22px 20px 6px;font-size:14px;font-weight:700;color:#8a6d2f">오늘부터 7일 동안 일감 마스터를 그대로 써 보세요</td></tr>
{step(1, "내 영업 지역 정하기", "일하시는 지역 한 곳만 고르시면 돼요")}
{step(2, "아침 7:30, 메일로 받기", "그 지역에 새로 낙찰된 현장이 매일 아침 와요")}
{step(3, "현장과 업체, 금액 확인", "누가 어떤 공사를 따냈는지 한 화면에서 봐요")}
<tr><td style="padding:22px 20px 8px;text-align:center"><a href="{SITE}" style="display:inline-block;padding:15px 32px;background:#1f3a2e;color:#fff;font-weight:700;font-size:17px;text-decoration:none;border-radius:8px">내 지역 낙찰 보러 가기</a></td></tr>
<tr><td style="padding:18px 20px 8px;font-size:15px;color:#3b3f44;line-height:1.8">쓰시다가 불편한 점이나 바라시는 점은 이 메일에 답장으로 편하게 말씀해 주세요. 하나하나 직접 읽고 고치겠습니다.<br><br>다시 한번 감사드립니다.</td></tr>
<tr><td style="padding:6px 20px 24px;font-size:15px;color:#1f3a2e;font-weight:700">일감마켓 대표 신상헌 드림</td></tr>
<tr><td style="padding:16px 20px;background:#f8f9fb;font-size:12px;color:#6b788e;line-height:1.6">일감마켓에 가입하셔서 한 번 보내 드리는 감사 메일이에요.<br>일감마켓은 공공데이터를 모아 보여 드리는 정보 서비스이며 거래 당사자가 아닙니다. 겟잇타운 · 통신판매업 신고 완료</td></tr>
</table></div>"""


def send(s, em, nm):
    m = MIMEMultipart("alternative")
    m["Subject"] = Header(subject(nm), "utf-8")
    m["From"] = formataddr(("일감마켓", FROM)); m["To"] = em; m["Reply-To"] = FROM
    m.attach(MIMEText(body(nm), "html", "utf-8"))
    s.sendmail(FROM, [em], m.as_string())


if __name__ == "__main__":
    if len(sys.argv) < 2: print("사용: welcome_mail.py 주소 [이름]"); sys.exit(1)
    with smtplib.SMTP("smtp.gmail.com", 587, timeout=30) as s:
        s.starttls(); s.login(os.environ["SMTP_USER"], os.environ["SMTP_PASS"])
        send(s, sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else "")
    print("시험 발송 1건")
