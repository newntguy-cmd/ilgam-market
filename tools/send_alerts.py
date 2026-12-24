#!/usr/bin/env python3
"""관심 업체 새 낙찰 이메일 알림.
매일 아침 데이터 갱신 뒤 실행합니다. 필요한 비밀값이 없으면 조용히 건너뜁니다.
환경변수: FB_BOT_EMAIL, FB_BOT_PASSWORD (알림 발송 계정), SMTP_USER, SMTP_PASS (Gmail 앱 비밀번호)
"""
import json, os, sys, smtplib, html, urllib.request, urllib.error, datetime
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from email.utils import formataddr

API_KEY = "AIzaSyC7txkoe-zROxqJ5rrbHsdDTuHrFrAy450"
PROJECT = "sanup-jangter"
SITE = "https://ilgammarket.co.kr"
FROM = "help@ilgammarket.co.kr"
DOCS = f"https://firestore.googleapis.com/v1/projects/{PROJECT}/databases/(default)/documents"
H = {"Referer": SITE + "/", "Content-Type": "application/json"}

def need(*k):
    return all(os.environ.get(x) for x in k)

def call(url, body=None, method=None, headers=None):
    req = urllib.request.Request(url, data=json.dumps(body).encode() if body is not None else None,
                                 headers=headers or H, method=method)
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read() or b"null")

def money(n):
    if not n: return "-"
    e = n / 1e8
    return (f"{e:.0f}" if e >= 100 else f"{e:.1f}") + "억" if e >= 1 else f"{round(n/1e4):,}만"

def by_rg_new(items, regs, last, test):
    return [r for r in items if r.get("rg") in regs and (test or (r.get("d") or "") > last)]

def build(rows, total=None, first=False, corp=None, words=None, tease=0):
    total = total or len(rows)
    cards = ""
    for r in rows:
        cards += (f'<tr><td style="padding:14px 20px;border-bottom:1px solid #e3e7ed">'
                  f'<div style="font-size:16px;font-weight:700;color:#2b2e32">{html.escape(r["co"])}</div>'
                  f'<div style="font-size:14px;color:#4b5157;margin-top:4px">{html.escape(r["nm"])}</div>'
                  f'<div style="font-size:13px;color:#6b788e;margin-top:4px">{html.escape(r.get("rg") or "")} · {html.escape(r.get("d") or "")} · '
                  f'<b style="color:#2b2e32">{money(r.get("amt"))}</b>{cs_txt(r)}</div>{hit_line(r)}{tel_line(r, corp)}</td></tr>')
    return f"""<div style="background:#eef0f3;padding:24px 12px;font-family:'Malgun Gothic',Apple SD Gothic Neo,sans-serif">
<table role="presentation" width="100%" style="max-width:560px;margin:0 auto;background:#fff;border-radius:4px;overflow:hidden;border-collapse:collapse">
<tr><td style="background:#2b2e32;padding:18px 20px;border-bottom:3px solid #c9a45c;color:#fff;font-size:18px;font-weight:700">일감마켓 <span style="font-weight:400;font-size:13px;color:#aebbd1">새 낙찰 알림</span></td></tr>
<tr><td style="padding:18px 20px 6px;font-size:15px;color:#2b2e32">{'알림이 켜졌어요. 담아 두신 업체와 지역의 <b>최근 낙찰 '+str(total)+'건</b>을 먼저 보여 드려요. 다음부터는 새 낙찰이 나올 때만 보내요.' if first else '담아 두신 업체와 지역에 새 낙찰 <b>'+str(total)+'건</b>이 있어요.'}{f' 금액이 큰 순서로 {len(rows)}건만 보여 드려요.' if total > len(rows) else ''}</td></tr>
{cards}
{tease_box(tease) if tease else ''}
{'' if corp else up_box(total)}
<tr><td style="padding:20px;text-align:center"><a href="{SITE}/#wl" style="display:inline-block;padding:12px 22px;background:#c9a45c;color:#2b2e32;font-weight:700;text-decoration:none;border-radius:4px">일감마켓에서 보기</a></td></tr>
<tr><td style="padding:16px 20px;background:#f8f9fb;font-size:12px;color:#6b788e;line-height:1.6">이 메일은 일감마켓에서 알림을 켜 두셔서 보내드렸어요. 받고 싶지 않으시면 {SITE}/#wl 에서 로그인 후 알림을 끄시거나 {FROM} 으로 알려 주세요.<br>겟잇타운 · 통신판매업 신고 완료</td></tr>
</table></div>"""

def _now_ms():
    import time
    return int(time.time() * 1000)

def cs_txt(r):
    cs = r.get("cs") or ""
    if not cs: return ""
    return f' · 착공 <b style="color:#b45309">{html.escape(cs[5:].replace("-", "."))}</b>'

def hit_line(r):
    h = r.get("_hit")
    if not h: return ""
    t = html.escape(h[0]) + (f" 외 {len(h) - 1}개" if len(h) > 1 else "")
    return (f'<div style="margin-top:8px"><span style="display:inline-block;padding:4px 10px;background:#14171c;color:#fff;font-size:13px;font-weight:700;border-radius:6px">내역서 · {t}</span></div>')

def tease_box(n):
    return (f'<tr><td style="padding:18px 20px 4px"><div style="padding:18px;border:1px solid #cfe5dc;border-radius:10px;background:#fbf6e8">'
            f'<div style="font-size:16px;font-weight:700;color:#14171c">내 품목이 들어간 새 낙찰 {n}곳</div>'
            f'<div style="font-size:14px;color:#4b5157;margin-top:6px;line-height:1.6">어느 현장인지 · 품목 수량 · 착공 D-day는 일감 마스터에서 매일 아침 이 메일에 바로 담아 드립니다.</div>'
            f'<a href="{SITE}/pro.html" style="display:inline-block;margin-top:12px;padding:11px 20px;background:#14171c;color:#fff;font-weight:700;text-decoration:none;border-radius:8px">일감 마스터 보기</a>'
            f'</div></td></tr>')

ITM = {}

WORKER = os.environ.get("WORKER_URL", "https://ilgam-pay.newntguy.workers.dev")


def up_box(total):
    """결제 전 회원에게만: 이 메일의 낙찰을 영업 리스트로 받는 길을 한 칸으로 보여 줍니다."""
    return (f'<tr><td style="padding:18px 20px 4px"><div style="padding:18px;border:1px solid #e2c98e;border-radius:10px;background:#fbf6ea">'
            f'<div style="font-size:16px;font-weight:700;color:#2b2e32">이 {total}건, 영업 리스트 엑셀 한 장으로</div>'
            f'<div style="font-size:14px;color:#4b5157;margin-top:6px;line-height:1.6">낙찰 업체 기본 정보 포함 · 여러 지역 동시 알림<br>일감 마스터 한 달 약 41,600원부터 · 자동 재결제 없음<br>영업팀이면 팀 이용권, 1인 한 달 약 33,300원부터</div>'
            f'<a href="{SITE}/pro.html?utm_source=alert&utm_medium=email&utm_campaign=upsell" style="display:inline-block;margin-top:12px;padding:11px 20px;background:#2b2e32;color:#f0d99b;font-weight:700;text-decoration:none;border-radius:6px">일감 마스터 보기</a>'
            f'</div></td></tr>')

def tel_line(r, corp):
    """일감 마스터 회원에게만: 낙찰 업체 대표 전화를 메일에 바로 담습니다(눌러서 전화)."""
    if not corp: return ""
    c = corp.get(r.get("b") or "") or {}
    t = (c.get("t") or "").strip()
    if not t or "*" in t: return ""
    num = "".join(ch for ch in t if ch.isdigit())
    return (f'<div style="margin-top:8px"><a href="tel:{num}" style="display:inline-block;padding:7px 12px;background:#2b2e32;color:#f0d99b;'
            f'font-size:15px;font-weight:700;border-radius:6px;text-decoration:none">대표 전화 {html.escape(t)}</a></div>')

def pro_emails():
    sec = os.environ.get("ADMIN_SECRET", "").strip()
    if not sec: return set()
    try:
        req = urllib.request.Request(WORKER + "/admin/pro", headers={"X-Admin": sec, "User-Agent": "ilgam-market-bot/1.0"})
        with urllib.request.urlopen(req, timeout=30) as r:
            return set(json.loads(r.read()).get("emails") or [])
    except Exception as e:
        print("결제 회원 목록을 받지 못해 전화번호 없이 보냅니다", type(e).__name__); return set()

def load_corp():
    for p in ("/tmp/p.json", "data/public.json"):
        try:
            c = json.load(open(p, encoding="utf-8")).get("corp")
            if c: return c
        except Exception: pass
    return {}

def _only():
    try: return open("tools/alert_only.txt", encoding="utf-8").read().strip().lower()
    except Exception: return ""
ONLY = _only()

BIDS, TMR, ONLY_SKIP_DUE = {}, "", False

def main():
    if not need("FB_BOT_EMAIL", "FB_BOT_PASSWORD", "SMTP_USER", "SMTP_PASS"):
        print("알림 비밀값이 아직 없어 건너뜁니다."); return
    data = json.load(open("data/public.json", encoding="utf-8"))
    items = data.get("items", [])
    corp = load_corp(); pros = pro_emails(); print("결제 회원", len(pros), "명, 연락처", len(corp), "곳")
    max_d = max((r.get("d") or "" for r in items), default="")
    by_co = {}
    for r in items:
        by_co.setdefault(r["co"], []).append(r)

    tok = call(f"https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key={API_KEY}",
               {"email": os.environ["FB_BOT_EMAIL"], "password": os.environ["FB_BOT_PASSWORD"], "returnSecureToken": True})["idToken"]
    auth = dict(H, Authorization="Bearer " + tok)
    res = call(f"{DOCS}:runQuery", {"structuredQuery": {"from": [{"collectionId": "watch"}],
               "where": {"fieldFilter": {"field": {"fieldPath": "notify"}, "op": "EQUAL", "value": {"booleanValue": True}}}}}, headers=auth)
    docs = [x["document"] for x in res if "document" in x]
    global BIDS, TMR
    try:
        BIDS = {b["id"]: b for b in json.load(open("data/bids.json", encoding="utf-8")).get("items", [])}
    except Exception:
        BIDS = {}
    import datetime as _dt
    TMR = (_dt.datetime.utcnow() + _dt.timedelta(hours=9) + _dt.timedelta(days=1)).date().isoformat()
    global ITM
    try:
        ITM = {x[6]: [i[0] for i in x[5]] for x in json.load(open("data/itm.json", encoding="utf-8")).get("items", []) if len(x) > 6}
    except Exception:
        ITM = {}
    print("알림 대상", len(docs), "명, 기준일", max_d, "· 내역서 품목 현장", len(ITM))

    smtp = smtplib.SMTP("smtp.gmail.com", 587, timeout=30); smtp.starttls()
    smtp.login(os.environ["SMTP_USER"], os.environ["SMTP_PASS"])
    sent = 0
    for d in docs:
        f = d["fields"]
        email = f.get("email", {}).get("stringValue", "")
        if ONLY and email.lower() != ONLY: continue   # 시험 발송: 지정한 한 사람에게만
        allc = [v.get("stringValue", "") for v in f.get("cos", {}).get("arrayValue", {}).get("values", [])]
        cos = [c for c in allc if not c.startswith("@")]
        bwatch = [c[4:] for c in allc if c.startswith("@공고:")]   # 입찰공고 화면의 '마감 전날 알림 받기'
        due = [BIDS[b] for b in bwatch if b in BIDS and (BIDS[b].get("cl") or "")[:10] == TMR]
        if email and due and not ONLY_SKIP_DUE:
            try:
                dm = MIMEMultipart("alternative")
                dm["Subject"] = f"[일감마켓] 내일 마감 공고 {len(due)}건"
                dm["From"] = formataddr(("일감마켓", FROM)); dm["To"] = email
                dm["List-Unsubscribe"] = f"<mailto:{FROM}?subject=알림해제>"
                li = "".join(f'<tr><td style="padding:14px 20px;border-bottom:1px solid #e3e7ed"><div style="font-size:15px;font-weight:700;color:#1f3a2e">{html.escape(b.get("nm") or "")}</div>'
                             f'<div style="font-size:13px;color:#5d6670;margin-top:4px">{html.escape(b.get("og") or b.get("dm") or "")} · 마감 <b style="color:#b3261e">{html.escape((b.get("cl") or "")[5:16].replace("-", "/"))}</b>'
                             f'{" · 추정 " + money(b.get("pr")) if b.get("pr") else ""}</div>'
                             f'<div style="margin-top:8px"><a href="{html.escape(b.get("u") or SITE + "/b/")}" style="font-size:13px;color:#1f3a2e">나라장터 공고문 보기</a></div></td></tr>' for b in due)
                dm.attach(MIMEText(f"내일 마감하는 공고 {len(due)}건이 있어요. {SITE}/b/", "plain", "utf-8"))
                dm.attach(MIMEText(f"""<div style="background:#eef0f3;padding:24px 12px;font-family:'Malgun Gothic',Apple SD Gothic Neo,sans-serif"><table role="presentation" width="100%" style="max-width:560px;margin:0 auto;background:#fff;border-radius:6px;overflow:hidden;border-collapse:collapse">
<tr><td style="background:#1f3a2e;padding:18px 20px;color:#fff;font-size:18px;font-weight:700">일감마켓 <span style="font-weight:400;font-size:13px;color:#b9d3c6">마감 전날 알림</span></td></tr>
<tr><td style="padding:22px 20px 10px;font-size:20px;font-weight:800;color:#1f3a2e">내일 마감, 챙겨 두신 공고 {len(due)}건</td></tr>{li}
<tr><td style="padding:16px 20px;background:#f8f9fb;font-size:12px;color:#6b788e;line-height:1.6">입찰 참가 전 나라장터의 공고문을 꼭 확인하세요. 일감마켓은 입찰을 주관·대행하지 않는 정보서비스입니다.<br>알림을 그만 받으시려면 {FROM} 으로 알려 주세요.</td></tr></table></div>""", "html", "utf-8"))
                smtp.sendmail(FROM, [email], dm.as_string()); sent += 1
            except Exception as e:
                print("마감 알림 실패", type(e).__name__)
        regs = {c[4:] for c in allc if c.startswith("@지역:")}   # 지역 알림은 같은 목록에 '@지역:이름'으로 저장됩니다
        last = f.get("lastSent", {}).get("stringValue", "")
        first = not last   # 알림을 처음 켠 경우: 가입 전 낙찰이라도 최근 것을 먼저 보내 첫 메일이 비지 않게 합니다
        if not last:
            # 처음이면 가입(수정)일 기준으로, 그 전 낙찰은 보내지 않습니다.
            last = (f.get("updatedAt", {}).get("timestampValue", "") or "")[:10]
            # UTC → KST 하루 차이를 고려해 하루 전으로 잡습니다.
            try:
                last = (datetime.date.fromisoformat(last) - datetime.timedelta(days=1)).isoformat()
            except Exception:
                last = max_d
        flag = os.path.exists("tools/alert_test.flag") or bool(ONLY); test = flag or first   # 시험용: 기준일을 무시하고 최근 낙찰 몇 건을 보냅니다
        rows = [r for c in cos for r in by_co.get(c, []) if test or (r.get("d") or "") > last]
        if regs:
            rows += [r for r in by_rg_new(items, regs, last, test)]
        words = [c[4:] for c in allc if c.startswith("@품목:")]   # 내 품목 아침 알림: 내역서에 그 품목이 들어간 새 낙찰
        # 7일 체험: 회원이 적어 보낸 체험 끝 시각(tr)은 그대로 믿지 않고, 알림 문서가 처음 만들어진 때(서버 기록)부터 8일을 넘지 못하게 막습니다
        try:
            ct = int(datetime.datetime.strptime(d["createTime"][:19], "%Y-%m-%dT%H:%M:%S").replace(tzinfo=datetime.timezone.utc).timestamp() * 1000) if d.get("createTime") else 0
        except Exception:
            ct = 0
        tr = int(f.get("tr", {}).get("integerValue") or 0)
        master = email.lower() in pros or bool(ct and tr > _now_ms() and tr <= ct + 8 * 86400000)
        it_rows = []
        if words and ITM:
            for r in items:
                if not (test or (r.get("d") or "") > last): continue
                names = ITM.get(str(r.get("id") or "").split("-")[0].lstrip("T"))
                if not names: continue
                hit = [n for n in names if any(w in n for w in words)]
                if hit: it_rows.append(dict(r, _hit=hit))
            if test: it_rows = sorted(it_rows, key=lambda r: r.get("d") or "", reverse=True)[:5]
        if it_rows and master:
            rows += it_rows
        seen_ids, uniq_rows = set(), []
        for r in rows:                       # 업체와 지역이 겹치는 낙찰은 한 번만 보냅니다
            if r["id"] in seen_ids: continue
            seen_ids.add(r["id"]); uniq_rows.append(r)
        rows = uniq_rows
        if test: rows = sorted(rows, key=lambda r: r.get("d") or "", reverse=True)[:5 if first else 3]
        rows.sort(key=lambda r: (r.get("d") or "", r.get("amt") or 0), reverse=True)
        total = len(rows)
        it_tease = len(it_rows) if (it_rows and not master) else 0
        if email and (rows or it_tease):
            m = MIMEMultipart("alternative")
            m["Subject"] = (f"[일감마켓] 알림이 켜졌어요 · 최근 낙찰 {total}건" if first else ((f"[일감마켓] 내 품목 들어간 새 낙찰 {len(it_rows)}곳" + (f" · 새 낙찰 {total}건" if total else "")) if it_rows else f"[일감마켓] 새 낙찰 {total}건"))
            m["From"] = formataddr(("일감마켓", FROM)); m["To"] = email
            m["List-Unsubscribe"] = f"<mailto:{FROM}?subject=알림해제>"
            m.attach(MIMEText(f"관심 업체·지역에 새 낙찰 {total}건이 있습니다. {SITE}/#wl", "plain", "utf-8"))
            show = rows if total <= 30 else sorted(rows, key=lambda r: r.get("amt") or 0, reverse=True)[:30]
            m.attach(MIMEText(build(show, total, first, corp if email.lower() in pros else None, words if master else None, it_tease), "html", "utf-8"))
            try:
                smtp.sendmail(FROM, [email], m.as_string()); sent += 1
            except Exception as e:
                print("발송 실패", type(e).__name__); continue
        if not flag and max_d and max_d != f.get("lastSent", {}).get("stringValue", ""):
            try:
                call(f"https://firestore.googleapis.com/v1/{d['name']}?updateMask.fieldPaths=lastSent",
                     {"fields": {"lastSent": {"stringValue": max_d}}}, method="PATCH", headers=auth)
            except Exception as e:
                print("기록 실패", type(e).__name__)
    smtp.quit()
    print("발송", sent, "통")

if __name__ == "__main__":
    try: main()
    except urllib.error.HTTPError as e:
        print("HTTP 오류", e.code, e.read()[:200]); sys.exit(0)   # 알림 실패가 데이터 갱신을 막지 않게 합니다
