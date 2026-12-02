"""입찰공고 첨부 문서 목록(/tmp/bf.json)을 공고번호 끝 두 자리로 나눠 data/bf/NN.json에 씁니다.
팝업을 열 때 해당 조각만 받아 오도록 해서 페이지를 가볍게 유지합니다."""
import json, os, re, sys

src = sys.argv[1] if len(sys.argv) > 1 else "/tmp/bf.json"
m = json.load(open(src, encoding="utf-8"))
out = "data/bf"
os.makedirs(out, exist_ok=True)
parts = {}
for k, v in m.items():
    d = re.sub(r"\D", "", k.split("-")[0]) or "00"
    parts.setdefault(d[-2:].rjust(2, "0"), {})[k] = v
for f in os.listdir(out):
    if f.endswith(".json") and f[:-5] not in parts:
        os.remove(os.path.join(out, f))
for k, v in parts.items():
    json.dump(v, open(os.path.join(out, k + ".json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print("첨부 문서 조각", len(parts), "개 /", sum(len(v) for v in m.values()), "파일")
