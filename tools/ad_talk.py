"""네이버 톡톡 비즈채널을 모든 광고그룹에 톡톡 확장소재로 붙입니다."""
import json, sys, os
sys.argv = [sys.argv[0]]
src = open(os.path.join(os.path.dirname(__file__), "ad_apply.py"), encoding="utf-8").read()
exec(src[:src.index("def estimate")])
ch = call("GET", "/ncc/channels") or []
for c in ch:
    print("채널", c.get("channelTp"), c.get("name"), c.get("nccBusinessChannelId"), c.get("inspectStatus"), c.get("status"))
talk = [c for c in ch if "TALK" in (c.get("channelTp") or "").upper()]
if not talk:
    print("톡톡 채널 없음"); sys.exit()
tid = talk[0]["nccBusinessChannelId"]
camps = call("GET", "/ncc/campaigns") or []
for cp in camps:
    for g in call("GET", "/ncc/adgroups", {"nccCampaignId": cp["nccCampaignId"]}) or []:
        gid = g["nccAdgroupId"]
        ext = call("GET", "/ncc/ad-extensions", {"ownerId": gid}) or []
        have = [e for e in ext if "TALK" in (e.get("type") or "")]
        if have:
            print(g["name"], "이미 있음", have[0].get("type"), have[0].get("status"), have[0].get("inspectStatus")); continue
        ok = None
        for t in ("NAVER_TALK", "TALK"):
            r = call("POST", "/ncc/ad-extensions", None, {"ownerId": gid, "type": t, "pcChannelId": tid, "mobileChannelId": tid})
            if r:
                ok = t; print(g["name"], "톡톡 확장 추가", t, r.get("status"), r.get("inspectStatus")); break
        if not ok:
            print(g["name"], "톡톡 확장 추가 실패")
