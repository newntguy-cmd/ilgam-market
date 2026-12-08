"""네이버 검색광고 소재(광고 문구)·확장소재를 API로 확인/추가합니다. MODE=look 이면 현재 상태만 출력."""
import json, os, sys
sys.path.insert(0, os.path.dirname(__file__))
import importlib.util
spec = importlib.util.spec_from_file_location("aa", os.path.join(os.path.dirname(__file__), "ad_apply_lib.py"))
aa = importlib.util.module_from_spec(spec); spec.loader.exec_module(aa)
call = aa.call
MODE = os.environ.get("MODE", "look")
camps = call("GET", "/ncc/campaigns") or []
c = camps[0]
g = (call("GET", "/ncc/adgroups", {"nccCampaignId": c["nccCampaignId"]}) or [])[0]
gid = g["nccAdgroupId"]
ads = call("GET", "/ncc/ads", {"nccAdgroupId": gid}) or []
ext = call("GET", "/ncc/ad-extensions", {"ownerId": gid}) or []
def show(x):
    keep = {k: x.get(k) for k in ("type", "ad", "adExtension", "status", "inspectStatus", "userLock", "nccAdId", "nccAdExtensionId")}
    print(json.dumps(keep, ensure_ascii=False)[:600])
print("광고그룹", g.get("name"), "소재", len(ads), "확장", len(ext))
for a in ads: show(a)
for e in ext: show(e)
if MODE != "apply":
    sys.exit(0)
plan = json.load(open(os.path.join(os.path.dirname(__file__), "ad_creative.json"), encoding="utf-8"))
url = plan["url"]
have = {(a.get("ad") or {}).get("headline") for a in ads}
for ad in plan["ads"]:
    if ad["headline"] in have:
        print("이미 있음", ad["headline"]); continue
    body = {"type": "TEXT_45", "nccAdgroupId": gid, "ad": {"headline": ad["headline"], "description": ad["description"], "pc": {"final": url}, "mobile": {"final": url}}}
    r = call("POST", "/ncc/ads", None, body)
    print("소재 추가", ad["headline"], "성공" if r else "실패")
types = {e.get("type") for e in ext}
for e in plan["extensions"]:
    if e["type"] in types:
        print("확장 이미 있음", e["type"]); continue
    body = {"ownerId": gid, "type": e["type"], "adExtension": e["adExtension"]}
    r = call("POST", "/ncc/ad-extensions", None, body)
    print("확장 추가", e["type"], "성공" if r else "실패")
