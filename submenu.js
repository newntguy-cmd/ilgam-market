/* 상단 메뉴 세부메뉴: 메뉴 글자 위에 마우스를 올리면 바로 아래에 펼쳐지는 안내판입니다.
   메뉴 자체의 크기·위치는 건드리지 않고(겹쳐서 표시), 터치 화면에서는 나타나지 않습니다. */
(function () {
  if (!window.matchMedia || !matchMedia('(hover:hover) and (min-width:900px)').matches) return;
  var REG = ['서울', '경기', '인천', '부산', '대구', '대전', '광주-전남', '울산', '세종', '강원', '충북', '충남', '전북', '경북', '경남', '제주'];
  var SUB = {
    '낙찰정보': [
      { t: '낙찰정보', l: [['최신 낙찰 현장', '/#win', '방금 낙찰된 현장과 업체', 'win'], ['입찰공고', '/b/', '입찰 중인 공사·물품, 마감이 가까운 순', 'bid'], ['분야별 낙찰', '/a/전국/', '전기·통신·소방·토목 등 공종으로 찾기', 'cat'], ['발주처별 낙찰', '/o/', '공사를 낸 발주처로 찾기', 'org']] },
      { t: '분야별 입찰', tp: 1, l: [['조명', '/b/조명/', '', 'bulb'], ['분전반', '/b/분전반/', '', 'panel'], ['변압기·수전', '/b/수전설비/', '', 'bolt'], ['태양광', '/b/태양광/', '', 'sun'], ['CCTV', '/b/CCTV/', '', 'cam'], ['물품 전체', '/b/물품/', '', 'box']] },
      { t: '지역별 낙찰', cols: 4, l: REG.map(function (r) { return [r.replace('-', '·'), '/a/' + r + '/']; }) }
    ],
    '직거래장터': [
      { t: '직거래장터', l: [['물건 팔아요', '/market/?c=sell', '사진 한 장으로 올려요'], ['견적 받아요', '/market/?c=need', '필요한 물품을 적으면 판매자가 견적을 보내요'], ['같이 입찰해요', '/market/?c=team', '공고 하나, 함께 들어갈 업체를 찾아요']] }
    ],
    '고객센터': [
      { t: '고객센터', l: [['자주 묻는 질문', '/help.html'], ['일감 마스터 이용권', '/pro.html', '30일부터 12개월까지 요금과 영수증'], ['팀 이용권', '/pro.html#team', '영업팀 5인·10인·11인 이상'], ['약관·환불규정', '/market/policy.html'], ['이메일 문의', 'mailto:help@ilgammarket.co.kr']] }
    ]
  };
  var IC = {
    win: '<path d="M4 20h16M6 16l4-4 3 3 5-6"/><path d="M15 9h3v3"/>', bid: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/>',
    cat: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    org: '<path d="M3 21h18M5 21V9l7-5 7 5v12M9 21v-6h6v6"/>', bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.6.5 1.1 1.3 1.1 2.2h5c0-.9.5-1.7 1.1-2.2A6 6 0 0 0 12 3z"/>',
    panel: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 7v3M12 7v3M15 7v3M8 14h8M8 17h5"/>', bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    cam: '<path d="M3 7l13 5-2 4-11-4zM16 12l4 1.5M6 13v6M3 19h6"/>', box: '<path d="M21 8l-9-5-9 5 9 5 9-5zM3 8v8l9 5 9-5V8M12 13v8"/>'
  };
  function ic(k) { return k && IC[k] ? '<span class="ico"><svg viewBox="0 0 24 24" aria-hidden="true">' + IC[k] + '</svg></span>' : ''; }
  var box, cur, tm;
  function css() {
    var s = document.createElement('style');
    s.textContent = '#igsub{position:fixed;border-radius:0 0 10px 10px;border:1px solid #e2d9c6;border-top:2px solid #c9a45c;z-index:2147482000;display:none;background:#fffdf7;box-shadow:0 18px 34px rgba(29,31,33,.28)}'
      + '#igsub .in{padding:22px 28px 26px;display:flex;gap:44px;width:max-content;max-width:calc(100vw - 32px)}#igsub .c h4{margin:0 0 10px;font-size:15px;font-weight:800;color:#8a6a28;letter-spacing:-.01em}'
      + '#igsub .c ul{margin:0;padding:0;list-style:none}#igsub .g ul{display:grid;grid-auto-flow:column;grid-template-rows:repeat(4,auto);grid-template-columns:repeat(4,104px);column-gap:14px}'
      + '#igsub a{display:block;padding:7px 0;color:#25272a;font-size:17px;font-weight:600;text-decoration:none;white-space:nowrap}#igsub a small{display:block;margin-top:2px;font-size:13.5px;font-weight:500;color:#5b5f64}'
      + '#igsub a.hi{display:flex;align-items:center;gap:12px;padding:9px 12px 9px 9px;margin:0 -12px 2px -9px;border-radius:12px;transition:background .12s}#igsub a.hi:hover{background:#f3ecdc}'
      + '#igsub .ico{flex:none;width:38px;height:38px;border-radius:11px;display:flex;align-items:center;justify-content:center;background:radial-gradient(120% 140% at 50% -20%,#3fae94 0,#1a7762 40%,#0e4f40 100%);box-shadow:0 2px 0 #0b3f33}#igsub .ico svg{width:20px;height:20px;fill:none;stroke:#fff;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}'
      + '#igsub .tp ul{display:grid;grid-template-columns:repeat(2,146px);gap:8px}#igsub .tp a.hi{margin:0;padding:8px 10px;border:1.5px solid #e6dcc6;background:#fffdf8;box-shadow:0 2px 0 #e6dcc6;font-size:15.5px;font-weight:700}#igsub .tp a.hi:hover{border-color:#c9a45c;background:#fff}#igsub .tp .ico{width:30px;height:30px;border-radius:9px}#igsub .tp .ico svg{width:17px;height:17px}'
      + '#igsub .g a{padding:8px 12px;margin:2px 0;border-radius:999px;border:1px solid #ece3cf;background:#fff;text-align:center;font-size:16px}#igsub .g a:hover{border-color:#c9a45c;background:#fbf6ea}#igsub .g ul{row-gap:4px}'
      + '.gnb .igh{color:#2d3134!important;background:#fff!important;box-shadow:inset 0 -3px 0 #c9a45c!important}.igopen [aria-current=true]:not(.igh),.igopen [aria-current=page]:not(.igh){background:transparent!important;box-shadow:none!important}'
      + '#igsub a:hover,#igsub a:focus-visible{color:#8a6a28;outline:0}#igsub .in{gap:36px}';
    document.head.appendChild(s);
  }
  function build() {
    css(); box = document.createElement('div'); box.id = 'igsub'; box.setAttribute('role', 'menu'); document.body.appendChild(box);
    box.addEventListener('mouseenter', function () { clearTimeout(tm); });
    box.addEventListener('mouseleave', hide);
    box.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a'); if (!a) return;
      var h = a.getAttribute('href') || '';
      if (location.pathname === '/' && h === '/#win') { var n = nav().querySelector('[data-tab="win"]'); if (n) { e.preventDefault(); n.click(); hideNow(); } }
    });
  }
  function nav() { return document.querySelector('nav.gnb'); }
  function label(el) { return (el.textContent || '').replace(/\d+$/, '').trim(); }
  function show(el) {
    var k = label(el), d = SUB[k]; if (!d) { hideNow(); return; }
    if (el.title) el.removeAttribute('title');
    clearTimeout(tm); if (!box) build();
    if (cur === k) return; cur = k;
    var h = document.querySelector('header.top'); box.style.top = Math.round(h.getBoundingClientRect().bottom) + 'px';
    box.innerHTML = '<div class="in">' + d.map(function (c) {
      return '<div class="c' + (c.cols ? ' g' : '') + (c.tp ? ' tp' : '') + '"><h4>' + c.t + '</h4><ul>' + c.l.map(function (x) {
        return '<li><a role="menuitem" href="' + x[1] + '"' + (x[3] ? ' class="hi"' : '') + '>' + ic(x[3]) + '<span class="tx">' + x[0] + (x[2] ? '<small>' + x[2] + '</small>' : '') + '</span></a></li>';
      }).join('') + '</ul></div>';
    }).join('') + '</div>';
    box.style.display = 'block';
    var inn = box.firstChild, L = el.getBoundingClientRect().left - 28, mx = window.innerWidth - inn.offsetWidth - 16;
    box.style.left = Math.max(16, Math.min(L, mx)) + 'px'; box.style.right = 'auto';
    var nv = nav(); nv.classList.add('igopen'); [].forEach.call(nv.querySelectorAll('.igh'), function (x) { x.classList.remove('igh'); }); el.classList.add('igh');
  }
  function hideNow() { if (box) box.style.display = 'none'; cur = null; var nv = nav(); if (nv) { nv.classList.remove('igopen'); [].forEach.call(nv.querySelectorAll('.igh'), function (x) { x.classList.remove('igh'); }); } }
  function hide() { clearTimeout(tm); tm = setTimeout(hideNow, 140); }
  function init() {
    var g = nav(); if (!g) return;
    g.addEventListener('mouseover', function (e) { var t = e.target.closest && e.target.closest('a,button'); if (t && g.contains(t)) show(t); });
    g.addEventListener('mouseleave', hide);
    g.addEventListener('focusin', function (e) { var t = e.target.closest && e.target.closest('a,button'); if (t) show(t); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') hideNow(); });
    window.addEventListener('scroll', hideNow, { passive: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
