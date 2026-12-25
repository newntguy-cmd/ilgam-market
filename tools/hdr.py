"""전 페이지 공통 머리글(메뉴) 생성기. 메뉴 6개·가입/로그인 자리를 모든 페이지에서 똑같이 정적으로 넣어
페이지를 옮겨도 메뉴 위치·크기가 바뀌지 않고, 스크립트가 뒤늦게 끼워 넣지 않게 합니다."""
import re

SVG = {
 '회사소개': '<rect x="5" y="3" width="14" height="18" rx="1.5"/><path d="M9 8h2M13 8h2M9 12h2M13 12h2M10 21v-4h4v4"/>',
 '낙찰정보': '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18"/>',
 '직거래장터': '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.2"/>',
 '관심업체': '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z"/>',
 '중고매입': '<path d="M3 8l9-5 9 5v8l-9 5-9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
 '건설뉴스': '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 9h8M8 12.5h8M8 16h5"/>',
 '고객센터': '<path d="M4 13v-1a8 8 0 0 1 16 0v1"/><rect x="3" y="13" width="4" height="6" rx="1.5"/><rect x="17" y="13" width="4" height="6" rx="1.5"/><path d="M19 19c0 1.5-2 2.5-5 2.5"/>',
}
TITLE = {
 '회사소개': '일감마켓이 시작된 이야기', '낙찰정보': '방금 낙찰된 현장과 업체', '직거래장터': '물건 팔아요 · 견적 받아요 · 같이 입찰해요',
 '건설뉴스': '국토교통부 보도자료·입찰안내 중 건설 소식',
 '관심업체': '담아 둔 업체의 새 낙찰 알림', '중고매입': '냉난방기·에어컨·사무집기 매입을 일감마켓에서 검토합니다', '고객센터': '문의와 자주 묻는 질문',
}
ORDER = ['낙찰정보', '직거래장터', '관심업체', '중고매입', '건설뉴스', '고객센터']

NAV = [  # (이름, 해시/주소, 아이콘, 설명, 왼쪽 메뉴에만)
 ('홈', '', '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>', '일감마켓 첫 화면', True),
 ('AI 매니저', '?ai=1', '<path d="M12 3l1.8 4.2L18 9l-4.2 1.8L12 15l-1.8-4.2L6 9l4.2-1.8z"/><path d="M18 15l.9 2.1L21 18l-2.1.9L18 21l-.9-2.1L15 18l2.1-.9z"/>', '묻는 말에 실제 낙찰 기록으로 답해요', False),
 ('#낙찰',),
 ('낙찰정보', '#win', '<path d="M4 20h16M7 16l4-4 3 3 6-7"/>', '방금 낙찰된 현장과 업체', False),
 ('착공 일정', '#sch', '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>', '착공을 앞둔 현장, 착공일 빠른 순', True),
 ('내역서 품목 찾기', '#itm', '<path d="M9 4h6l1 3h4v13H4V7h4zM9 12h6M9 16h4"/>', '내가 파는 품목이 들어간 현장', True),
 ('낙찰 업체', '#co', '<path d="M4 21V8l8-5 8 5v13M9 21v-6h6v6"/>', '조건에 맞는 낙찰 업체', True),
 ('#내 영업',),
 ('관심업체', '#wl', '<path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z"/>', '담아 둔 업체의 새 낙찰 알림', False),
 ('영업 목록', '#lst', '<path d="M5 4h14v17l-7-4-7 4z"/>', '체크해 담아 둔 현장', True),
 ('알림 설정', '#nt', '<path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10 20a2 2 0 0 0 4 0"/>', '지역·업체 새 낙찰 아침 메일', True),
 ('#거래 · 소식',),
 ('직거래장터', 'market/', '<path d="M3 7h18l-2 13H5zM8 7a4 4 0 0 1 8 0"/>', '물건 팔아요 · 견적 받아요 · 같이 입찰해요', False),
 ('중고매입', 'buy.html', '<path d="M3 12h13M12 7l5 5-5 5M21 4v16"/>', '냉난방기·에어컨·사무집기 매입을 일감마켓에서 검토합니다', False),
 ('건설뉴스', 'news/', '<path d="M5 4h11v16H5zM16 8h3v10a2 2 0 0 1-2 2M8 8h5M8 12h5M8 16h3"/>', '국토교통부 보도자료·입찰안내 중 건설 소식', False),
 ('고객센터', 'help.html', SVG['고객센터'], '문의와 자주 묻는 질문', None),
]

def header(active='', base='/'):
    """base: 사이트 루트까지의 경로('/' 또는 시장 페이지용 '../'). PC는 왼쪽 세로 메뉴, 폰은 위 메뉴."""
    out = []
    for it in NAV:
        if len(it) == 1:
            out.append('<span class="grp">%s</span>' % it[0][1:]); continue
        n, h, ic, ttl, sx = it
        href = (base + h) if not (n == '직거래장터' and base != '/') else './'
        if n == '홈': href = base
        extra = ' data-buy="buy"' if n == '중고매입' else (' data-cs="1"' if n == '고객센터' else '')
        cls = ' class="sx"' if sx else (' class="mo"' if sx is None else '')
        cur = ' aria-current="true"' if n == active else ''
        if n == 'AI 매니저': extra = ' data-ai="1"'
        out.append('<a href="%s"%s%s%s title="%s"><span class="em" aria-hidden="true"><svg viewBox="0 0 24 24" aria-hidden="true">%s</svg></span>%s%s</a>'
                   % (href, cls, cur, extra, ttl, ic, n, '<i class="new">NEW</i>' if n == 'AI 매니저' else ''))
    acc = ('<i class="wft" aria-hidden="true"></i><a id="tcta" class="tcta" href="/pro.html#buy"><span class="n">일감 마스터</span><span class="m">마스터</span></a>'
           '<div class="acc" id="acc"><button type="button" id="tjn" class="jn">가입하기</button><button type="button" id="tme">로그인</button></div>'
           "<script>document.getElementById('acc').classList.add('ok');var _tc=document.getElementById('tcta');if(_tc)_tc.classList.add('ok');try{var m=localStorage.getItem('ig_me');if(m){var tc=document.getElementById('tcta');if(tc)tc.hidden=true;var j=document.getElementById('tjn');document.getElementById('tme').textContent='내 계정 ▾';if((JSON.parse(m)||{}).tier==='pro'){j.hidden=true}else{j.textContent='결제하기';j.className='jn pay'}}}catch(e){}</script>"
           '<button type="button" class="wcs" data-cs="1">고객센터 · 톡톡 문의</button>')
    return ('<header class="top"><div class="wrap"><a class="brand" href="%s" aria-label="일감마켓"><span class="logo"><i></i><i></i><i></i><i></i></span></a>'
            '<span class="slg">관급공사 낙찰, 다음 영업처를 찾는 곳</span><nav class="gnb" aria-label="메뉴">%s</nav>%s</div></header>' % (base, ''.join(out), acc))

def patch(path, active, base='/'):
    s = open(path, encoding='utf-8').read()
    new, n = re.subn(r'<header class="top">.*?</header>', lambda m: header(active, base), s, count=1, flags=re.S)
    assert n == 1, path
    open(path, 'w', encoding='utf-8').write(new)

if __name__ == '__main__':
    patch('buy.html', '중고매입'); patch('help.html', '고객센터'); patch('pro.html', '')
    patch('receipt.html', ''); patch('pay-result.html', '')
    patch('market/index.html', '직거래장터', '../')
    patch('market/policy.html', '', '../')
    print('ok')
