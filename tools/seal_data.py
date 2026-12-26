"""내역서 품목 원본을 잠급니다.

- 원본(data/itm.json, data/nx/NN.json)은 저장소에 올리지 않습니다.
- 회원용: 같은 내용을 암호화해 data/enc/ 에 둡니다. 서버(워커)가 로그인한 회원에게만 풀어 줍니다.
- 비회원용: 맛보기에 필요한 만큼만 공개 파일로 만듭니다.
    data/itm_g.json  : 현장 정보 + 품목 이름(수량·금액 없음)
    data/nxg/NN.json : 현장마다 금액 큰 품목 3개 + 흐리게 보일 자리
열쇠는 ADMIN_SECRET 에서 만듭니다(워커와 같은 값). 열쇠가 없으면 아무것도 바꾸지 않습니다.
"""
import glob
import gzip
import hashlib
import json
import os
import sys

from cryptography.hazmat.primitives.ciphers.aead import AESGCM

SEC = os.environ.get('ADMIN_SECRET', '')
KEY = hashlib.sha256(('ilgam-data:' + SEC).encode()).digest() if SEC else None
if not KEY:
    print('ADMIN_SECRET 없음: 비회원용 파일만 만듭니다')
J = dict(ensure_ascii=False, separators=(',', ':'))


def seal(src, dst):
    if not KEY:
        return
    raw = gzip.compress(open(src, 'rb').read(), 9)
    n = os.urandom(12)
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    open(dst, 'wb').write(n + AESGCM(KEY).encrypt(n, raw, None))


done = 0
if os.path.exists('data/itm.json'):
    seal('data/itm.json', 'data/enc/itm.bin')
    d = json.load(open('data/itm.json', encoding='utf-8'))
    for x in d.get('items', []):
        x[5] = [[i[0]] for i in x[5]]
    json.dump(d, open('data/itm_g.json', 'w', encoding='utf-8'), **J)
    done += 1

os.makedirs('data/nxg', exist_ok=True)
for f in sorted(glob.glob('data/nx/*.json')):
    name = os.path.basename(f)
    seal(f, 'data/enc/nx/' + name.replace('.json', '.bin'))
    g = {}
    for k, v in json.load(open(f, encoding='utf-8')).items():
        rows = [r for r in v.get('r', []) if len(r) > 2 and r[2] != '인']
        rows.sort(key=lambda r: -(r[4] or 0) if len(r) > 4 else 0)
        top = rows[:3]
        pad = [['가입 후 전체 품목', '', '', 0, 0] for _ in range(min(5, max(0, len(rows) - 3)))]
        g[k] = {'n': v.get('n', len(rows)), 'r': top + pad}
    json.dump(g, open('data/nxg/' + name, 'w', encoding='utf-8'), **J)
    done += 1
print('잠근 파일', done, '개')
