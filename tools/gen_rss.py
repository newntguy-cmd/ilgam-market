"""네이버 서치어드바이저 RSS 제출용: 최근 낙찰 현장 100건을 rss.xml로 만듭니다.
네이버는 새 사이트의 페이지를 사이트맵만으로는 아주 천천히 가져가므로, 매일 바뀌는 RSS로 새 업체 페이지를 알립니다."""
import json, os
from datetime import datetime, timezone, timedelta
from email.utils import format_datetime
from xml.sax.saxutils import escape

HOST = "https://ilgammarket.co.kr"
KST = timezone(timedelta(hours=9))
r = json.load(open("data/recent.json", encoding="utf-8"))
items = [x for x in r.get("items", []) if x.get("b") and x.get("co") and x.get("nm") and os.path.exists("c/%s/index.html" % x["b"])]
items.sort(key=lambda x: (x.get("d") or "", x.get("amt") or 0), reverse=True)
seen, rows = set(), []
for x in items:
    if x["b"] in seen:
        continue
    seen.add(x["b"]); rows.append(x)
    if len(rows) >= 100:
        break


def won(a):
    a = int(a or 0)
    if a >= 100000000:
        return "%.1f억" % (a / 100000000)
    return "%d만" % (a // 10000)


out = []
for x in rows:
    d = datetime.strptime(x["d"], "%Y-%m-%d").replace(hour=7, tzinfo=KST)
    link = "%s/c/%s/" % (HOST, x["b"])
    title = "%s 낙찰 · %s (%s %s)" % (x["co"], x["nm"], x.get("rg") or "", won(x.get("amt")))
    desc = "%s 발주 %s. 낙찰 업체 %s, 낙찰 금액 %s. 이 업체의 다른 낙찰 현장도 일감마켓에서 확인해요." % (
        x.get("dm") or "", x["nm"], x["co"], won(x.get("amt")))
    out.append("<item><title>%s</title><link>%s</link><guid isPermaLink=\"false\">%s</guid><description>%s</description><pubDate>%s</pubDate></item>" % (
        escape(title), link, escape(x["id"]), escape(desc), format_datetime(d)))

now = format_datetime(datetime.now(KST))
xml = ('<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel>'
       "<title>일감마켓 · 오늘의 공공공사 낙찰</title><link>%s/</link>"
       "<description>조달청 나라장터 공공공사 낙찰 현장과 낙찰 업체를 매일 아침 모아요.</description>"
       "<language>ko</language><lastBuildDate>%s</lastBuildDate>%s</channel></rss>\n") % (HOST, now, "".join(out))
open("rss.xml", "w", encoding="utf-8").write(xml)
print("RSS", len(out), "건")
