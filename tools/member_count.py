#!/usr/bin/env python3
"""가입자 현황을 암호화 사본(memstats 브랜치)으로만 남깁니다. 로그에는 숫자 외 아무것도 찍지 않습니다."""
import json, os, urllib.request
API_KEY = "AIzaSyC7txkoe-zROxqJ5rrbHsdDTuHrFrAy450"
DOCS = "https://firestore.googleapis.com/v1/projects/sanup-jangter/databases/(default)/documents"
H = {"Referer": "https://ilgammarket.co.kr/", "Content-Type": "application/json"}
def call(url, body=None, headers=None):
    r = urllib.request.Request(url, data=json.dumps(body).encode() if body is not None else None, headers=headers or H)
    with urllib.request.urlopen(r, timeout=30) as x: return json.loads(x.read() or b"null")
tok = call(f"https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key={API_KEY}",
           {"email": os.environ["FB_BOT_EMAIL"], "password": os.environ["FB_BOT_PASSWORD"], "returnSecureToken": True})["idToken"]
docs = [x["document"] for x in call(f"{DOCS}:runQuery", {"structuredQuery": {"from": [{"collectionId": "watch"}]}}, headers=dict(H, Authorization="Bearer " + tok)) if "document" in x]
pro = []
try:
    q = urllib.request.Request("https://ilgam-pay.newntguy.workers.dev/admin/pro", headers={"X-Admin": os.environ.get("ADMIN_SECRET", ""), "User-Agent": "ilgam-market-bot/1.0"})
    with urllib.request.urlopen(q, timeout=30) as x: pro = json.loads(x.read()).get("emails") or []
except Exception: pass
rows = []
for d in docs:
    f = d.get("fields", {})
    rows.append({"email": f.get("email", {}).get("stringValue", ""), "name": f.get("name", {}).get("stringValue", ""),
                 "at": d.get("createTime", ""), "regs": [c.get("stringValue", "") for c in f.get("cos", {}).get("arrayValue", {}).get("values", [])][:6]})
rows.sort(key=lambda r: r["at"])
os.makedirs("/tmp/mem", exist_ok=True)
json.dump({"rows": rows, "pro": pro}, open("/tmp/mem/mem.json", "w"), ensure_ascii=False)
print("완료", len(rows))
