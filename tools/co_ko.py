#!/usr/bin/env python3
"""업체 이름이 한자로만 들어온 경우(예: 南陽建設 株式會社) 한글로 바꿉니다. 모르는 한자가 하나라도 있으면 원래 이름을 그대로 둡니다.
'지성전기(智成電氣 )'처럼 한글 이름 뒤에 한자를 괄호로 붙인 경우는 괄호를 뺍니다."""
import json, os, re, sys
H = dict(zip(
    "社會株式建設合綜映進大一二三四五六七八九十百千萬電氣業興世友資新工智成盛寶産産南陽參東西北中韓國土木開發林金光明和平安全信用都市海洋山川水道路技術環境美龍石鐵鋼重協同化學有限公司商事貿易通備機械器材料精密元亞洲太天地人正直高善德京仁忠義禮孝榮昌泰亨利源宇宙星月日永福壽吉祥康樂豊豐浩鎭鎮元眞眞眞",
    "사회주식건설합종영진대일이삼사오육칠팔구십백천만전기업흥세우자신공지성성보산산남양삼동서북중한국토목개발림금광명화평안전신용도시해양산천수도로기술환경미룡석철강중협동화학유한공사상사무역통비기계기재료정밀원아주태천지인정직고선덕경인충의례효영창태형리원우주성월일영복수길상강락풍풍호진진원진진진"))
HAN = re.compile(r"[\u3400-\u9fff\uf900-\ufaff]")
def ko(name):
    if not name or not HAN.search(name): return name
    n2 = re.sub(r"\s*\(\s*[\u3400-\u9fff\uf900-\ufaff\s]+\)\s*", "", name).strip()
    if n2 and not HAN.search(n2) and re.search(r"[가-힣]", n2): return n2
    if all((not HAN.match(c)) or c in H for c in name):
        out = "".join(H.get(c, c) for c in name)
        return re.sub(r"\s+", " ", out).strip()
    return name
def run(path):
    d = json.load(open(path, encoding="utf-8")); n = 0
    for r in d.get("items") or []:
        c = r.get("co")
        k = ko(c)
        if k != c: r["co"] = k; n += 1
    json.dump(d, open(path, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print(os.path.basename(path), "한자 업체 이름 한글로", n, "건")
if __name__ == "__main__":
    for p in sys.argv[1:]: run(p)
