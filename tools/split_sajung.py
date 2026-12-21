"""사정률 원자료(/tmp/sj.json)를 공고번호 끝 두 자리로 나눠 data/sj/NN.json, 전체 분포는 data/sjstat.json 에 둡니다."""
import json, os, sys, re, collections
src = sys.argv[1] if len(sys.argv) > 1 else "/tmp/sj.json"
db = json.load(open(src, encoding="utf-8"))
os.makedirs("data/sj", exist_ok=True)
parts = collections.defaultdict(dict)
bins = collections.Counter()
n = 0
for no, v in db.items():
    d, b, p, dr, w = v
    if not b or not p:
        continue
    r = p / b * 100
    if r < 96 or r > 104:
        continue
    k = (re.sub(r"\D", "", no) or "00")[-2:].rjust(2, "0")
    parts[k][no] = [b, p, dr, d]
    bins[round(r, 1)] += 1
    n += 1
for k, m in parts.items():
    json.dump(m, open(f"data/sj/{k}.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
xs = sorted(bins)
json.dump({"n": n, "from": min(v[0] for v in db.values()), "to": max(v[0] for v in db.values()),
           "bins": [[x, bins[x]] for x in xs]}, open("data/sjstat.json", "w", encoding="utf-8"), separators=(",", ":"))
print("사정률", n, "건, 조각", len(parts))
