"""국토교통부 보도자료 PDF(공공누리 제1유형)에서 본문만 뽑아 '기사처럼' 읽을 수 있는 문단 목록으로 바꿉니다."""
import io
import re

L1 = "□☐■◼"
L2 = "ㅇ○◦●"
L3 = "-‐–·•∙▪"
NUM = re.compile(r"^(\(?\d{1,2}[.)]|[①-⑳]|[가-하]\.)\s*")
BIG = "❶❷❸❹❺❻❼❽❾❿➊➋➌➍➎➏➐➑➒➓"
DROP = re.compile(r"^\s*(-\s*\d+\s*-|보도(설명|참고)?자료|참고\s*자료|\d+\s*)\s*$")


BAD = re.compile(r"\(\s+\)|년\s+월\s+일|\d{4}\s\d{1,2}\s\d{1,2}\s")


def _lines(pdf, eng="pypdf"):
    if eng == "pypdf":
        from pypdf import PdfReader
        r = PdfReader(io.BytesIO(pdf))
        out = []
        for p in r.pages:
            out.extend((p.extract_text() or "").split("\n"))
        return out
    import subprocess
    t = subprocess.run(["pdftotext", "-", "-"], input=pdf, capture_output=True).stdout.decode("utf-8", "replace")
    return [x + " " for x in t.split("\n")]  # 줄 끝 정보가 없으므로 띄어 붙입니다


def parse(pdf):
    """돌려주는 값: {"sub": [부제], "p": [[종류, 글], ...], "when": 보도시점}"""
    d = _parse(_lines(pdf, "pypdf"))
    if BAD.search(" ".join(t for _, t in d["p"][:6])):
        try:
            d2 = _parse(_lines(pdf, "pdftotext"))
            if d2["p"] and not BAD.search(" ".join(t for _, t in d2["p"][:6])):
                return d2
        except Exception:
            pass
        d["bad"] = 1
    return d


CUT = re.compile(r"\s(?:국토교통부\s+\S+\s+(?:\S+\s+)?)?책임자\s")


def _parse(lines):
    when, sub, paras, started = "", [], [], False
    for raw in lines:
        s = raw.strip()
        if not s:
            continue
        if "보도시점" in s and not started:
            m = re.search(r"보도시점\s*:?\s*(.+?)(?:/|배포|$)", s)
            when = (m.group(1).strip() if m else "")
            continue
        if re.match(r"^담당\s*부서|^담당\s*기관", s) or (started and re.match(r"^(붙임|참고)\s*\d*\s", s) and len(s) < 40):
            if started:
                break
            continue
        if DROP.match(s):
            continue
        c = s[0]
        kind = None
        if c in L1:
            kind = "l1"
        elif c in L2 and (len(s) > 1 and s[1] in " 　(") :
            kind = "l2"
        elif c == "※" or c == "*":
            kind = "nt"
        elif c in L3 and started and len(s) > 2:
            kind = "l3"
        elif c in BIG and started:
            kind = "h"
        elif re.match(r"^<\s*[^<>]{2,30}\s*>$", s) or re.match(r"^【[^】]{2,30}】$", s):
            kind = "h"
        elif NUM.match(s) and started:
            kind = "l3"
        if not started:
            if kind in ("l1", "h"):
                started = True
            elif c in L3 and len(s) > 4:
                sub.append(s.lstrip(L3 + " ").strip())
                continue
            else:
                continue
        if kind:
            txt = s
            if kind in ("l1", "l2", "l3", "nt"):
                txt = s[1:].strip() if kind != "l3" or not NUM.match(s) else s
                if kind == "l3" and NUM.match(s):
                    txt = s
            if kind == "h":
                txt = s.strip("<>【】 ")
            paras.append([kind, txt, raw.endswith(" ")])
        elif paras:
            k, t, sp = paras[-1]
            paras[-1] = [k, t + (" " if sp else "") + s, raw.endswith(" ")]
        else:
            paras.append(["l1", s, raw.endswith(" ")])
    clean = []
    for k, t, _ in paras:
        t = re.sub(r"\s{2,}", " ", t).strip()
        m = CUT.search(t)
        if m:
            t = t[:m.start()].strip()
            if t:
                clean.append([k, t])
            break
        if t:
            clean.append([k, t])
    return {"sub": [re.sub(r"\s{2,}", " ", x) for x in sub[:2]], "p": clean[:80], "when": when}


def notice(pdf):
    """입찰안내 공고문: 표가 섞여 순서가 뒤엉키므로 핵심 항목만 뽑습니다."""
    try:
        ls = _lines(pdf, "pdftotext")
    except Exception:
        ls = _lines(pdf, "pypdf")
    ls = [re.sub(r"\s{2,}", " ", x).strip() for x in ls]
    ls = [x for x in ls if x]
    txt = "\n".join(ls)
    facts = []
    m = re.search(r"(국토교통부\s*공고\s*제[\d-]+호)", txt)
    if m:
        facts.append(["공고번호", m.group(1)])
    for x in ls[:6]:
        if re.search(r"(입찰|재공고|공고)$", x) and "공고 제" not in x:
            facts.append(["공고 종류", x])
            break
    m = re.search(r"(?:용\s*역\s*명|공\s*사\s*명|물\s*품\s*명|사\s*업\s*명)\s+(\S.{3,80})", txt)
    if m:
        facts.append(["사업명", m.group(1).strip()])
    m = re.search(r"금\s*([\d,]{5,})\s*원", txt)
    if m:
        facts.append(["금액", m.group(1) + "원"])
    m = re.search(r"(협상에\s*의한\s*계약|적격심사|최저가|제한경쟁|일반경쟁|지명경쟁|수의계약)", txt)
    if m:
        facts.append(["계약 방법", m.group(1)])
    ds = re.findall(r"(\d{4}\.\s*\d{1,2}\.\s*\d{1,2}\.\s*\(.\)\s*\d{1,2}:\d{2})", txt)
    if ds:
        facts.append(["입찰 일정", " ~ ".join(dict.fromkeys(re.sub(r"\s+", " ", d) for d in ds[:2]))])
    return {"sub": [], "p": [["kv", k, v] for k, v in facts], "when": ""}
