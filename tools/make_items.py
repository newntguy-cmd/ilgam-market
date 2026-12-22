"""첫 화면 「내가 파는 품목」 찾기용 작은 자료(data/itm.json)를 만듭니다.

내역서 품목이 정리된 낙찰 현장만 모아, 현장 정보와 금액이 큰 품목 위주로 담습니다.
품목 이름 자리에 번호(0101 등)만 있으면 규격 칸의 이름을 씁니다.
"""
import glob
import json
import re

CODE = re.compile(r'[0-9A-Za-z\-\.\s_]*')
DEMO = ['전선', '흡음판', '스프링클러헤드', '시스템비계', '레미콘', 'LED']
SKIP = re.compile(r'현장정리|준공청소|경\s*비|잡자재|공구손료|인건비|노무비|일반관리비|이윤|부가가치세|보험료')


def clean(r):
    nm = (r[0] or '').strip()
    sp = (r[1] or '').strip()
    if CODE.fullmatch(nm):
        nm = sp.split(',')[0].strip()
    nm = re.sub(r'\s+', ' ', nm)
    if not nm or len(nm) < 2 or CODE.fullmatch(nm) or SKIP.search(nm):
        return None
    return nm


def main():
    pub = json.load(open('data/public.json'))
    meta = {}
    for r in pub.get('items', []):
        if r.get('s') == '유찰':
            continue
        meta[r['id'].split('-')[0].lstrip('T')] = r
    out = []
    for f in sorted(glob.glob('data/nx/*.json')):
        for k, v in json.load(open(f)).items():
            key = k.split('-')[0].lstrip('T')
            m = meta.get(key)
            if not m:
                continue
            seen = {}
            for r in v.get('r', []):
                nm = clean(r)
                if not nm:
                    continue
                q = r[3] or 0
                u = (r[2] or '').strip()
                if nm in seen:
                    if seen[nm][2] == u:
                        seen[nm][1] += q
                    continue
                seen[nm] = [nm, q, u, r[4] or 0]
            nall = len(seen)
            its = sorted(seen.values(), key=lambda x: -(x[3] or 0))
            if not its:
                continue
            out.append([m.get('nm', ''), m.get('rg', ''), int(m.get('amt') or 0), m.get('d', ''), m.get('cs', ''),
                        [([a, round(b, 1) if b else 0, c] if i < 14 else [a]) for i, (a, b, c, _) in enumerate(its)], key, nall])
    out.sort(key=lambda x: x[3], reverse=True)
    json.dump({'n': len(out), 'items': out}, open('data/itm.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    # 작업 화면용 작은 색인: 현장 번호 → 품목 개수, 최근 7일 내역서 있는 현장 수
    mx = max((x[3] for x in out), default='')
    import datetime
    f7 = (datetime.date.fromisoformat(mx) - datetime.timedelta(days=6)).isoformat() if mx else ''
    json.dump({'n7': sum(1 for x in out if x[3] >= f7), 'k': {x[6]: x[7] for x in out}},
              open('data/itx.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    # 첫 화면이 바로 보여 줄 예시(가벼운 파일): 예시 품목마다 최근 현장 5곳과 전체 곳 수
    demo = {}
    for w in DEMO:
        hit = [x for x in out if any(w in i[0] for i in x[5])]
        demo[w] = {'n': len(hit), 'r': [x[:5] + [[i for i in x[5] if w in i[0]][:1], len(x[5])] for x in hit[:5]]}
    json.dump({'all': len(out), 'demo': demo}, open('data/itm_demo.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    print('품목 찾기 자료', len(out), '곳')


if __name__ == '__main__':
    main()
