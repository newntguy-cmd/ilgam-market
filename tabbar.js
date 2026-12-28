/* 일감마켓 앱(구글 플레이) 안에서는 구글 결제 정책상 결제·요금 안내를 숨김: 결제는 웹사이트에서 */
try{if(/IlgamApp/.test(navigator.userAgent))document.documentElement.classList.add('inapp');}catch(e){}
/* 글씨를 끌어서 고르는(복사하려는) 중에는 팝업이 뜨지 않게: 그냥 누를 때만 열립니다 */
try{var igDn=null;document.addEventListener('mousedown',function(e){igDn=[e.clientX,e.clientY];},true);document.addEventListener('click',function(e){var t=e.target;if(t&&t.closest&&t.closest('input,textarea,select,option,button,a,label'))return;var mv=igDn&&(Math.abs(e.clientX-igDn[0])>4||Math.abs(e.clientY-igDn[1])>4);if(!mv&&e.detail<2)return;var s=window.getSelection&&window.getSelection();if(!s||s.isCollapsed||!String(s).trim())return;e.stopImmediatePropagation();e.preventDefault();},true);}catch(e){}
/* 가입 전에는 지역·업체·발주처·입찰공고 페이지의 목록을 흐리게 가리고, 누르면 가입 창으로 갑니다.
   이 파일은 본문보다 먼저 읽히므로 가린 상태로 처음부터 그려져 깜빡임이 없습니다. */
(function () {
  var HOME = location.pathname === '/' || location.pathname === '/index.html';
  if (!HOME && !/^\/(a|b|c|o)\//.test(location.pathname)) return;
  var H = document.documentElement;
  function mem() { try { return !!localStorage.getItem('ig_me') && !localStorage.getItem('ig_nv'); } catch (e) { return false; } }
  function nv() { return !!(window.IGAUTH && window.IGAUTH.user && window.IGAUTH.user.nv); }
  var st = document.createElement('style');
  st.textContent =
    'html.iggate main table tbody tr:not(.igpv):not(.igcard){filter:blur(6px);-webkit-user-select:none;user-select:none;cursor:pointer}' +
    'html.iggate main table tbody tr:not(.igpv):not(.igcard) *{cursor:pointer}' +
    '.igcard{display:none}html.iggate tr.igcard{display:table-row}tr.igcard td{padding:18px 0!important;border:0!important;background:none!important}' +
    'tr.igcard .iggt{display:block!important;position:static!important;height:auto!important}tr.igcard .iggt b{color:#fff!important}tr.igcard td{display:table-cell!important;height:auto!important;position:static!important}tr.igcard .iggt>button{position:static;transform:none;margin:0 auto;display:block}' +
    'html.iggate #board .row,html.iggate #board .crow{filter:blur(6px);-webkit-user-select:none;user-select:none;cursor:pointer}' +
    'html.iggate #board .row *,html.iggate #board .crow *{pointer-events:none}' +
    'html.iggate #board .row.pv{filter:none;-webkit-user-select:auto;user-select:auto}html.iggate #board .row.pv *{pointer-events:auto}' +
    '.iggw{position:relative}' +
    '.iggt{display:none}' +
    'html.iggate .iggt{display:block;position:sticky;top:34vh;height:0;z-index:6}' +
    '.iggt>button{position:absolute;left:50%;top:18px;transform:translateX(-50%);width:min(440px,88vw);padding:26px 24px 22px;border:0;border-radius:18px;background:#2d3134;color:#fff;box-shadow:0 18px 44px rgba(20,24,28,.32);cursor:pointer;font:inherit;text-align:center}' +
    '.iggt b{display:block;font-size:22px;font-weight:800;line-height:1.35;word-break:keep-all}' +
    '.iggt span{display:block;margin-top:8px;font-size:16px;color:#d9d3c7;line-height:1.5;word-break:keep-all}' +
    '.iggt i{display:inline-block;margin-top:16px;padding:13px 34px;border-radius:12px;background:#e6c883;color:#2d3134;font-style:normal;font-size:18px;font-weight:800}' +
    'html.iggate .iggt.sm{position:absolute;inset:0;height:auto;display:flex;align-items:center;justify-content:center}' +
    '.iggt.sm>button{position:static;transform:none;display:flex;align-items:center;justify-content:center;gap:16px;width:auto;max-width:94%;padding:12px 14px 12px 22px}' +
    '.iggt.sm b{font-size:18px}.iggt.sm span{display:none}.iggt.sm i{margin-top:0;padding:10px 22px;font-size:16px;white-space:nowrap}';
  (document.head || H).appendChild(st);
  if (mem()) return;
  H.classList.add('iggate');
  function alertNv(m) { var b = document.querySelectorAll('.iggt span'); for (var i = 0; i < b.length; i++) b[i].textContent = m; }
  function paintNv() { if (!nv()) return; var c = document.querySelectorAll('.iggt'); for (var i = 0; i < c.length; i++) { c[i].querySelector('b').textContent = '메일 인증만 남았어요'; c[i].querySelector('span').textContent = '가입하신 메일함에서 인증 링크를 누르면 바로 열려요'; c[i].querySelector('i').textContent = '인증 메일 다시 받기'; } }
  window.addEventListener('ig-auth', function () { if (nv()) { H.classList.add('iggate'); paintNv(); } });
  setInterval(paintNv, 1500);
  function join() {
    if (window.parent !== window) { try { parent.postMessage({ ig: 'join' }, location.origin); return; } catch (e) {} }
    if (nv()) { var A = window.IGAUTH; A.recheck().then(function (ok) { if (ok) { location.reload(); return; } A.resend().then(function () { alertNv('인증 메일을 다시 보냈습니다. 메일함(스팸함 포함)에서 링크를 눌러 주세요.'); }, function (e) { alertNv(e.message); }); }); return; }
    if (window.IGAUTH && window.IGAUTH.user) { H.classList.remove('iggate'); return; }
    if (window.igSignup) { window.igSignup(); return; }
    location.href = '/?join=1';
  }
  document.addEventListener('click', function (e) {
    if (!H.classList.contains('iggate')) return;
    var t = e.target && e.target.closest && e.target.closest('main table tbody tr:not(.igpv), .iggt, #board .row:not(.pv), #board .crow');
    if (t) { e.preventDefault(); e.stopPropagation(); if (window.igJoinRow && !(window.IGAUTH && window.IGAUTH.user)) window.igJoinRow(); else join(); }
  }, true);
  function wrap() {
    if (HOME || !H.classList.contains('iggate')) return;
    var ts = document.querySelectorAll('main table');
    for (var i = 0; i < ts.length; i++) {
      var tb = ts[i]; if (tb.getAttribute('data-igw')) continue; tb.setAttribute('data-igw', '1');
      var rs = tb.querySelectorAll('tbody tr'), n = rs.length, cols = 1;
      for (var j = 0; j < n; j++) { if (j < 10) rs[j].classList.add('igpv'); cols = Math.max(cols, rs[j].children.length); }
      var ref = rs[Math.min(10, n)] || null, body = (rs[0] && rs[0].parentNode) || tb.querySelector('tbody') || tb;
      var tr = document.createElement('tr'); tr.className = 'igcard'; var td = document.createElement('td'); td.colSpan = cols;
      td.innerHTML = '<div class="iggt"><button type="button"><b></b><span>가입 후 7일, 내역서 품목 · 착공 D-day · 아침 7:30 메일까지</span><i>가입하기</i></button></div>';
      td.querySelector('b').textContent = n > 10 ? '남은 ' + (n - 10).toLocaleString('ko-KR') + '건, 한눈에' : '연락처 · 내역서까지 한눈에';
      tr.appendChild(td); body.insertBefore(tr, ref);
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wrap); else wrap();
  /* 로그인 정보가 뒤늦게 확인되면 바로 풀어 줍니다 */
  var n = 0, tm = setInterval(function () { if (mem()) { H.classList.remove('iggate'); clearInterval(tm); } else if (++n > 40) clearInterval(tm); }, 500);
})();
/* 폰 화면 하단 고정 메뉴: 모든 페이지에서 같은 자리·같은 크기로 보입니다. 데스크톱 상단 메뉴는 그대로입니다. */
(function () {
  if (!window.matchMedia || !matchMedia('(max-width:760px)').matches) return;
  if (document.getElementById('igtab')) return;
  if (/[?&]embed=1/.test(location.search) || window.parent !== window) return; // 상세창(팝업) 안에서는 하단 메뉴를 만들지 않습니다
  var P = location.pathname, H = location.hash;
  var IDX = P === '/' || P === '/index.html';
  var IC = {
    win: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18"/>',
    mk: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.2"/>',
    wl: '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z"/>',
    buy: '<path d="M3 8l9-5 9 5v8l-9 5-9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
    ms: '<path d="M12 3l8 6-8 12L4 9z"/><path d="M4 9h16"/>',
    cs: '<path d="M4 13v-1a8 8 0 0 1 16 0v1"/><rect x="3" y="13" width="4" height="6" rx="1.5"/><rect x="17" y="13" width="4" height="6" rx="1.5"/>',
    more: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>'
  };
  var T = [
    ['win', '낙찰정보', '/#win', '낙찰정보'],
    ['mk', '직거래장터', '/market/', '직거래장터'],
    ['wl', '관심업체', '/#wl', '관심업체'],
    ['buy', '중고매입', '/buy.html', '중고매입']
  ];
  var MORE = [['건설뉴스', '/news/'], ['회사소개', '/#home'], ['일감 마스터 이용권', '/pro.html'], ['팀 이용권', '/pro.html#team'], ['고객센터·자주 묻는 질문', '/help.html'], ['약관·환불규정', '/market/policy.html']];
  function activeKey() {
    if (P.indexOf('/market/policy') === 0) return 'more';
    if (P.indexOf('/market') === 0) return 'mk';
    if (P.indexOf('/buy') === 0) return 'buy';
    if (P.indexOf('/news') === 0) return 'more';
    if (P.indexOf('/pro') === 0 || P.indexOf('/help') === 0) return 'more';
    if (P.indexOf('/c/') === 0 || P.indexOf('/a/') === 0) return 'win';
    if (IDX) { var h = (location.hash || '#home').slice(1); return h === 'wl' ? 'wl' : h === 'home' ? '' : 'win'; }
    return '';
  }
  var s = document.createElement('style');
  s.textContent = 'header.top .gnb{display:none!important}'
    + 'body{padding-bottom:calc(50px + min(env(safe-area-inset-bottom),28px))!important}'
    + '#igtab{position:fixed;left:0;right:0;bottom:0;z-index:2147481000;height:calc(50px + min(env(safe-area-inset-bottom),28px));display:grid;grid-template-columns:repeat(5,1fr);align-items:stretch;background:#3f4349;border-top:1px solid #c9a45c;box-shadow:0 -4px 14px rgba(29,31,33,.25)}'
    + '#igtab a,#igtab button{all:unset;box-sizing:border-box;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;height:100%;color:#d8c8b9;font-size:13px;font-weight:600;line-height:1.1;font-family:inherit;text-align:center;cursor:pointer;-webkit-tap-highlight-color:transparent;white-space:nowrap}'
    + '#igtab svg{width:21px;height:21px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}'
    + '#igtab [aria-current=true]{color:#e6c883}#igtab [aria-current=true] svg{stroke:#e6c883}'
    + '#igtab :focus-visible{outline:2px solid #e6c883;outline-offset:-4px}'
    + '#igmore{position:fixed;inset:0;z-index:2147481500;display:none;background:#fff;overflow-y:auto;-webkit-overflow-scrolling:touch}#igmore.on{display:block}'
    + '#igmore .hd{position:sticky;top:0;z-index:2;display:flex;align-items:center;justify-content:space-between;padding:0 16px;height:60px;background:#fff;border-bottom:1px solid #e3e7ed;font-size:19px;font-weight:800;color:#2d3134}'
    + '#igmore .x{all:unset;box-sizing:border-box;width:44px;height:44px;display:flex;align-items:center;justify-content:center;border-radius:12px;background:#f1f3f7;cursor:pointer}#igmore .x svg{width:22px;height:22px;stroke:#2d3134;stroke-width:2.2;fill:none;stroke-linecap:round}'
    + '#igmore .bd{padding:16px 16px calc(150px + env(safe-area-inset-bottom))}'
    + '#igmore h4{margin:22px 4px 10px;font-size:13.5px;font-weight:700;color:#42474c}'
    + '#igmore .tl{display:grid;grid-template-columns:1fr 1fr;gap:10px}#igmore .tl a{display:flex;align-items:center;gap:10px;min-height:56px;padding:0 14px;border-radius:14px;background:#f1f3f7;color:#2d3134;font-size:16.5px;font-weight:700;text-decoration:none}'
    + '#igmore .tl svg{width:24px;height:24px;flex:none;fill:none;stroke:#a8791f;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}'
    + '#igmore .rg{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}#igmore .rg a{display:flex;align-items:center;justify-content:center;min-height:46px;border-radius:12px;border:1px solid #e3e7ed;color:#2d3134;font-size:15px;font-weight:600;text-decoration:none;text-align:center;line-height:1.2}'
    + '#igmore .ls a{display:block;padding:17px 4px;border-bottom:1px solid #e3e7ed;color:#2d3134;font-size:17px;font-weight:600;text-decoration:none}#igmore .ls a small{display:block;margin-top:3px;font-size:13.5px;font-weight:400;color:#42474c}'
    + '#igmore .ft{position:fixed;left:0;right:0;bottom:0;display:flex;gap:10px;padding:12px 16px calc(12px + env(safe-area-inset-bottom));background:#fff;border-top:1px solid #e3e7ed}#igmore .ft a{flex:1;display:flex;align-items:center;justify-content:center;height:52px;border-radius:14px;font-size:17px;font-weight:800;text-decoration:none;border:1px solid #2d3134;color:#2d3134;background:#fff}#igmore .ft a.p{background:#c9a45c;border-color:#8a6a28}';
  document.head.appendChild(s);
  var nav = document.createElement('nav'); nav.id = 'igtab'; nav.setAttribute('aria-label', '하단 메뉴');
  var ak = activeKey();
  function mk(k, label, svg) {
    return '<svg viewBox="0 0 24 24" aria-hidden="true">' + svg + '</svg><span>' + label + '</span>';
  }
  T.forEach(function (t) {
    var a = document.createElement('a'); a.href = t[2]; a.innerHTML = mk(t[0], t[1], IC[t[0]]);
    if (ak === t[0]) a.setAttribute('aria-current', 'true');
    if (IDX && (t[0] === 'win' || t[0] === 'wl')) {
      a.addEventListener('click', function (e) {
        var b = document.querySelectorAll('header.top .gnb button, header.top .gnb a');
        for (var i = 0; i < b.length; i++) if ((b[i].textContent || '').replace(/\s|\d/g, '') === t[3]) { e.preventDefault(); b[i].click(); window.scrollTo(0, 0); setTimeout(sync, 60); return; }
      });
    }
    nav.appendChild(a);
  });
  var mb = document.createElement('button'); mb.type = 'button'; mb.innerHTML = mk('more', '더보기', IC.more); mb.setAttribute('aria-haspopup', 'true');
  if (ak === 'more') mb.setAttribute('aria-current', 'true');
  nav.appendChild(mb);
  var sheet = document.createElement('div'); sheet.id = 'igmore';
  var REG = ['서울','경기','인천','부산','대구','대전','광주-전남','울산','세종','강원','충북','충남','전북','경북','경남','제주'];
  var CATS = [['전기','전기'],['통신','통신'],['소방','소방'],['기계설비','기계설비'],['토목·도로','토목-도로'],['건축','건축'],['조경','조경'],['상하수도','상하수도'],['산림','산림'],['인테리어','인테리어'],['도장·방수','도장-방수'],['철거·해체','철거-해체'],['승강기','승강기']];
  var X = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  function ti(h, ic, t, dt) { return '<a href="' + h + '"' + (dt ? ' data-go="' + dt + '"' : '') + '><svg viewBox="0 0 24 24" aria-hidden="true">' + IC[ic] + '</svg>' + t + '</a>'; }
  var logged = false; try { logged = !!localStorage.getItem('ig_me'); } catch (e) {}
  sheet.innerHTML = '<div class="hd"><span>전체메뉴</span><button type="button" class="x" aria-label="닫기">' + X + '</button></div><div class="bd">'
    + '<h4>바로가기</h4><div class="tl">' + ti('/#win', 'win', '낙찰정보', '낙찰정보') + ti('/market/', 'mk', '직거래장터') + ti('/#wl', 'wl', '관심업체', '관심업체') + ti('/buy.html', 'buy', '중고매입') + ti('/pro.html', 'ms', '일감 마스터') + ti('/help.html', 'cs', '고객센터') + '</div>'
    + '<h4>지역별 낙찰</h4><div class="rg">' + REG.map(function (r) { return '<a href="/a/' + r + '/">' + r.replace('-', '·') + '</a>'; }).join('') + '</div>'
    + '<h4>입찰공고</h4><div class="ls"><a href="/b/">입찰 중인 공사 공고<small>마감이 가까운 순, 지역별로 모았어요</small></a></div>'
    + '<h4>분야별 낙찰</h4><div class="rg">' + CATS.map(function (c) { return '<a href="/a/전국/' + c[1] + '/">' + c[0] + '</a>'; }).join('') + '</div>'
    + '<h4>발주처별 낙찰</h4><div class="ls"><a href="/o/">발주처 이름으로 찾기<small>공사를 낸 곳의 최근 낙찰 현장과 업체</small></a></div>'
    + '<h4>직거래장터</h4><div class="ls"><a href="/market/?c=sell">물건 팔아요<small>사진 한 장으로 올려요</small></a><a href="/market/?c=need">견적 받아요<small>필요한 물품을 적으면 판매자가 견적을 보내요</small></a><a href="/market/?c=team">같이 입찰해요<small>공고 하나, 함께 들어갈 업체를 찾아요</small></a></div>'
    + '<h4>더 보기</h4><div class="ls"><a href="/#home" data-go="회사소개">회사소개</a><a href="/help.html">자주 묻는 질문</a><a href="/market/policy.html">약관·환불규정</a><a href="mailto:help@ilgammarket.co.kr">이메일 문의</a></div></div>'
    + '<div class="ft">' + (logged ? '<a class="p" href="/pro.html#buy">일감 마스터 결제하기</a>' : '<a href="/#login" data-login="1">로그인</a><a class="p" href="/#join" data-join="1">가입하기</a>') + '</div>';
  function close() { sheet.classList.remove('on'); document.documentElement.style.overflow = ''; }
  function isIn() { try { if (window.IGAUTH && window.IGAUTH.user) return true; return !!localStorage.getItem('ig_me'); } catch (e) { return false; } }
  function ftSync() { var f = sheet.querySelector('.ft'), on = isIn(); if (!f || f.getAttribute('data-in') === String(on)) return; f.setAttribute('data-in', String(on)); f.innerHTML = on ? '<a class="p" href="/pro.html#buy">일감 마스터 결제하기</a>' : '<a href="/#login" data-login="1">로그인</a><a class="p" href="/#join" data-join="1">가입하기</a>'; }
  mb.addEventListener('click', function () { ftSync(); sheet.classList.add('on'); document.documentElement.style.overflow = 'hidden'; });
  sheet.querySelector('.x').addEventListener('click', close);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
  function gnbClick(label) { if (label === '회사소개') { var br = document.querySelector('.brand'); if (br && document.getElementById('gnb') && document.getElementById('gnb').getAttribute('data-ok')) { br.click(); window.scrollTo(0, 0); setTimeout(sync, 60); return true; } return false; } var b = document.querySelectorAll('header.top .gnb button, header.top .gnb a'); for (var i = 0; i < b.length; i++) if ((b[i].textContent || '').replace(/\s|\d/g, '') === label) { b[i].click(); window.scrollTo(0, 0); setTimeout(sync, 60); return true; } return false; }
  sheet.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a'); if (!a) return;
    var g = a.getAttribute('data-go');
    if (g && IDX && gnbClick(g)) { e.preventDefault(); close(); return; }
    if (a.getAttribute('data-login') || a.getAttribute('data-join')) {
      var t = document.getElementById(a.getAttribute('data-join') ? 'tjn' : 'tme') || document.querySelector(a.getAttribute('data-join') ? '.acc .jn' : '.acc button:last-child');
      if (t) { e.preventDefault(); close(); t.click(); return; }
    }
    close();
  });
  function sync() {
    var k = activeKey(), as = nav.children;
    for (var i = 0; i < as.length; i++) as[i].removeAttribute('aria-current');
    var map = { win: 0, mk: 1, wl: 2, buy: 3, more: 4 };
    if (map[k] !== undefined) as[map[k]].setAttribute('aria-current', 'true');
  }
  window.addEventListener('hashchange', sync);
  function add() { document.body.appendChild(nav); document.body.appendChild(sheet); }
  if (document.body) add(); else document.addEventListener('DOMContentLoaded', add);
})();

/* 가로로 넘겨 보는 줄: 선택된 항목이 처음부터 보이게 (페이지는 움직이지 않음) */
(function(){function fix(){if(innerWidth>640)return;document.querySelectorAll('#bnav .tpg,#bnav p.chips,#bdm p.chips,#regionChips .chips').forEach(function(r){var c=r.querySelector('.cur,.on,[aria-pressed=true]');if(!c||c===r.firstElementChild)return;var x=c.offsetLeft-r.offsetLeft-12;if(x>r.clientWidth*0.5)r.scrollLeft=x;});}
if(document.readyState!=='loading')setTimeout(fix,0);else document.addEventListener('DOMContentLoaded',fix);
try{new MutationObserver(function(){clearTimeout(fix.t);fix.t=setTimeout(fix,30);}).observe(document.body,{childList:true,subtree:true});}catch(e){}})();
