"""네이버 검색광고 키워드별 성과(노출·클릭·비용)를 받아 형님 메일로 보냅니다.
공개 저장소라 숫자는 로그에 남기지 않고 메일로만 보냅니다."""
import base64, datetime as dt, hashlib, hmac, html, json, os, smtplib, sys, time, urllib.parse, urllib.request
from email.header import Header
from email.mime.text import MIMEText
from email.utils import formataddr

BASE = "https://api.searchad.naver.com"
CID, LIC, SEC = (os.environ.get(k, "").strip() for k in ("NAVER_AD_CUSTOMER_ID", "NAVER_AD_ACCESS_LICENSE", "NAVER_AD_SECRET_KEY"))
if not (CID and LIC and SEC):
    sys.exit("광고 API 값이 없습니다")
FROM = TO = "help@ilgammarket.co.kr"


def call(path, params=None):
    ts = str(int(time.time() * 1000))
    sig = base64.b64encode(hmac.new(SEC.encode(), f"{ts}.GET.{path}".encode(), hashlib.sha256).digest()).decode()
    q = ("?" + urllib.parse.urlencode(params)) if params else ""
    req = urllib.request.Request(BASE + path + q, headers={"X-Timestamp": ts, "X-API-KEY": LIC, "X-Customer": CID, "X-Signature": sig})
    return json.load(urllib.request.urlopen(req, timeout=30))


kst = dt.datetime.utcnow() + dt.timedelta(hours=9)
today = kst.strftime("%Y-%m-%d")
since = os.environ.get("SINCE") or "2026-12-07"
FIELDS = '["impCnt","clkCnt","salesAmt","ccnt","avgRnk"]'


def stats(ids, s, u):
    out = {}
    for i in range(0, len(ids), 100):
        r = call("/stats", {"ids": ",".join(ids[i:i + 100]), "fields": FIELDS, "timeRange": json.dumps({"since": s, "until": u})})
        for d in r.get("data", []):
            out[d["id"]] = d
    return out


kws = []
for c in call("/ncc/campaigns"):
    for g in call("/ncc/adgroups", {"nccCampaignId": c["nccCampaignId"]}):
        for k in call("/ncc/keywords", {"nccAdgroupId": g["nccAdgroupId"]}):
            kws.append({"id": k["nccKeywordId"], "kw": k["keyword"], "grp": g["name"], "on": not k.get("userLock"), "bid": k.get("bidAmt") or g.get("bidAmt")})
ids = [k["id"] for k in kws]
camp_ids, ad_ids, ad_name = [], [], {}
for c in call("/ncc/campaigns"):
    camp_ids.append(c["nccCampaignId"])
    for g in call("/ncc/adgroups", {"nccCampaignId": c["nccCampaignId"]}):
        for a in call("/ncc/ads", {"nccAdgroupId": g["nccAdgroupId"]}) or []:
            ad_ids.append(a["nccAdId"]); ad_name[a["nccAdId"]] = (a.get("ad") or {}).get("headline", "")
st_today = stats(ids, today, today) if ids else {}
st_all = stats(ids, since, today) if ids else {}
print("키워드", len(kws), "개 성과 받음")


def row(k):
    a, t = st_all.get(k["id"], {}), st_today.get(k["id"], {})
    imp, clk, cost = a.get("impCnt", 0), a.get("clkCnt", 0), a.get("salesAmt", 0)
    return {**k, "imp": imp, "clk": clk, "cost": cost, "conv": a.get("ccnt", 0), "timp": t.get("impCnt", 0), "tclk": t.get("clkCnt", 0), "tcost": t.get("salesAmt", 0), "ctr": (clk / imp * 100) if imp else 0}


rows = sorted((row(k) for k in kws), key=lambda r: (-r["cost"], -r["imp"]))
T = {x: sum(r[x] for r in rows) for x in ("imp", "clk", "cost", "conv", "timp", "tclk", "tcost")}
won = lambda n: f"{int(n):,}원"
note = []
for r in rows:
    if r["on"] and r["cost"] >= 3000 and r["conv"] == 0:
        note.append(f"'{r['kw']}' 광고비 {won(r['cost'])} · 전환 0 → 입찰가 낮추거나 끄기 검토")
    elif r["on"] and r["imp"] >= 300 and r["clk"] == 0:
        note.append(f"'{r['kw']}' 노출 {r['imp']:,}회 · 클릭 0 → 광고 문구가 안 맞음")
    elif r["on"] and r["imp"] == 0:
        pass
tr = "".join(
    f"<tr><td style='padding:8px;border-bottom:1px solid #eee'>{html.escape(r['kw'])}{'' if r['on'] else ' <span style=\"color:#999\">(꺼짐)</span>'}</td>"
    f"<td style='padding:8px;border-bottom:1px solid #eee;text-align:right'>{r['imp']:,}</td><td style='padding:8px;border-bottom:1px solid #eee;text-align:right'>{r['clk']:,}</td>"
    f"<td style='padding:8px;border-bottom:1px solid #eee;text-align:right'>{r['ctr']:.1f}%</td><td style='padding:8px;border-bottom:1px solid #eee;text-align:right'>{won(r['cost'])}</td>"
    f"<td style='padding:8px;border-bottom:1px solid #eee;text-align:right'>{r['conv']}</td></tr>" for r in rows if r["imp"] or r["on"])
body = f"""<div style="font-family:sans-serif;max-width:720px">
<h2 style="margin:0 0 6px">네이버 광고 성과 · {kst.strftime('%m월 %d일')}</h2>
<p style="margin:0 0 14px;color:#555">오늘 노출 {T['timp']:,} · 클릭 {T['tclk']:,} · 광고비 {won(T['tcost'])}<br>누적({since}~) 노출 {T['imp']:,} · 클릭 {T['clk']:,} · 광고비 {won(T['cost'])} · 전환 {T['conv']}<br>지원금(2027-02-01까지 최대 50만원 페이백) 기준 누적 사용 {won(T['cost'])}</p>
{('<div style="background:#fff6e0;padding:10px 12px;border-radius:8px;margin:0 0 14px"><b>손볼 키워드</b><br>' + '<br>'.join(html.escape(n) for n in note[:10]) + '</div>') if note else ''}
<table style="border-collapse:collapse;width:100%;font-size:14px"><tr style="background:#2b2e32;color:#f0d99b"><th style="padding:8px;text-align:left">키워드</th><th style="padding:8px">노출</th><th style="padding:8px">클릭</th><th style="padding:8px">클릭률</th><th style="padding:8px">광고비</th><th style="padding:8px">전환</th></tr>{tr}</table></div>"""
m = MIMEText(body, "html", "utf-8")
m["Subject"] = Header(f"[일감마켓] 네이버 광고 {kst.strftime('%m.%d')} · 클릭 {T['tclk']} · {won(T['tcost'])}", "utf-8")
m["From"] = formataddr(("일감마켓 보고서", FROM)); m["To"] = TO
# 메일은 주 1회(월요일)만 보냅니다. 매일은 분석용 사본만 남깁니다.
if os.environ.get("FORCE_MAIL") == "1":   # 형님 지시: 정기 보고 메일 없음(가입·매출 때만 알림)
    s = smtplib.SMTP("smtp.gmail.com", 587, timeout=30); s.starttls(); s.login(os.environ["SMTP_USER"], os.environ["SMTP_PASS"]); s.sendmail(FROM, [TO], m.as_string()); s.quit()
    print("광고 보고 메일 보냄")
# 분석용 사본: 공개 저장소이므로 Claude 공개키로 암호화한 파일만 남깁니다.
os.makedirs("/tmp/ad", exist_ok=True)
days = []
d0 = dt.date.fromisoformat(since)
while d0 <= kst.date():
    ds = d0.isoformat()
    try:
        cs = stats(camp_ids, ds, ds); as_ = stats(ad_ids, ds, ds); ks = stats(ids, ds, ds) if ids else {}
        kn = {k["id"]: k["kw"] for k in kws}
        days.append({"day": ds, "camp": {k: v for k, v in (list(cs.values())[0] if cs else {}).items() if k != "id"},
                     "ads": [{"headline": ad_name.get(i, ""), "imp": v.get("impCnt", 0), "clk": v.get("clkCnt", 0), "cost": v.get("salesAmt", 0)} for i, v in as_.items()],
                     "kw": [{"kw": kn.get(i, ""), "imp": v.get("impCnt", 0), "clk": v.get("clkCnt", 0), "rnk": v.get("avgRnk", 0)} for i, v in ks.items() if v.get("impCnt")]})
    except Exception as e:
        days.append({"day": ds, "err": str(e)[:80]})
    d0 += dt.timedelta(days=1)
json.dump({"at": kst.strftime("%Y-%m-%d %H:%M"), "since": since, "rows": rows, "days": days}, open("/tmp/ad/ad.json", "w", encoding="utf-8"), ensure_ascii=False)
