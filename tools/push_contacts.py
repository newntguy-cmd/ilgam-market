"""법인 연락처를 Cloudflare D1(일감마켓 서버)에 올립니다. 매일 데이터 갱신 뒤에 실행됩니다.

환경변수 ADMIN_SECRET 이 없으면 아무것도 하지 않고 끝냅니다.
번호는 사이트 파일에 두지 않고 서버(D1)에만 두며, 가입한 사용자에게만 서버가 내려줍니다.
"""
import json
import os
import sys
import time
import urllib.error
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WORKER = os.environ.get("WORKER_URL", "https://ilgam-pay.newntguy.workers.dev")
SECRET = os.environ.get("ADMIN_SECRET", "").strip()
CHUNK = 400

if not SECRET:
    print("ADMIN_SECRET 이 없어 연락처 올리기를 건너뜁니다.")
    sys.exit(0)

d = json.load(open(os.path.join(ROOT, "data", "public.json"), encoding="utf-8"))
corp = d.get("corp") or {}
import re


def _ok(v):
    v = (v or "").strip()
    return "" if "*" in v else v   # 출처에서 가려진(***) 값은 손님에게 보여 주지 않습니다


AREA = ("02", "031", "032", "033", "041", "042", "043", "044", "051", "052", "053", "054", "055", "061", "062", "063", "064", "070")


def tel(v):
    """번호 형식을 바로잡고, 틀린 번호(000-000-0000 등)는 아예 보여 주지 않습니다."""
    v = _ok(v)
    d = re.sub(r"\D", "", v)
    if not d or len(set(d)) == 1:
        return ""
    if re.fullmatch(r"1[5-9]\d{6}", d):                      # 대표번호 1588-0000
        return d[:4] + "-" + d[4:]
    if re.fullmatch(r"050\d{8,9}", d):                       # 안심번호 0505-000-0000
        return d[:4] + "-" + d[4:-4] + "-" + d[-4:]
    if d.startswith("02") and len(d) in (9, 10):
        return "02-" + d[2:-4] + "-" + d[-4:]
    if d[:3] in AREA and len(d) in (10, 11):
        return d[:3] + "-" + d[3:-4] + "-" + d[-4:]
    if re.fullmatch(r"01[016789]\d{7,8}", d):
        return d[:3] + "-" + d[3:-4] + "-" + d[-4:]
    return ""                                                  # 지역번호가 없는 번호는 틀린 번호로 봅니다


def addr(v):
    """출처 주소의 군더더기(빈 괄호, 번지 뒤 -0)를 걷어 냅니다."""
    v = _ok(v)
    v = re.sub(r"\s*\(\s*\)\s*", " ", v)
    v = re.sub(r"(\d)-0(?=\s|\(|,|$)", r"\1", v)
    v = re.sub(r"\s+,", ",", v)
    return re.sub(r"\s+", " ", v).strip()


rows = [[b, tel(c.get("t")), addr(c.get("a"))] for b, c in sorted(corp.items()) if len(b) == 10 and b.isdigit()]
rows = [r for r in rows if r[1] or r[2]]
print(f"올릴 연락처 {len(rows)}건")


def post(path, body=None):
    data = json.dumps(body).encode("utf-8") if body is not None else None
    req = urllib.request.Request(WORKER + path, data=data, method="POST" if data else "GET",
                                 headers={"X-Admin": SECRET, "Content-Type": "application/json", "User-Agent": "ilgam-market-bot/1.0"})
    last = None
    for i in range(4):
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                return json.loads(r.read().decode("utf-8"))
        except (urllib.error.URLError, OSError, ValueError) as e:
            last = e
            time.sleep(2 * (i + 1))
    raise last


sent = 0
for i in range(0, len(rows), CHUNK):
    r = post("/admin/contacts", {"rows": rows[i:i + CHUNK]})
    if not r.get("ok"):
        sys.exit(f"서버가 거절했습니다: {r}")
    sent += r.get("n", 0)
print(f"서버에 올림 {sent}건")
c = post("/admin/count")
print(f"서버 현황: 연락처 {c.get('contacts')}건, 가입 기록 {c.get('users')}명")
