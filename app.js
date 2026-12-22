(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var TABS = [
    { id: 'home', label: '회사소개', desc: '일감마켓이 시작된 이야기', ready: true, hidden: true },
    { id: 'win', label: '낙찰정보', desc: '방금 낙찰된 현장과 업체', ready: true },
    { id: 'co', label: '업체', ready: true, hidden: true },
    { id: 'sell', label: '직거래장터', desc: '물건 팔아요 · 견적 받아요 · 같이 입찰해요', href: 'market/' },
    { id: 'wl', label: '관심', desc: '담아 둔 업체의 새 낙찰 알림', ready: true },
    { id: 'buy', label: '중고매입', desc: '냉난방기·에어컨·사무집기 매입을 일감마켓에서 검토합니다', buy: 'buy' },
    { id: 'news', label: '건설뉴스', desc: '국토교통부 보도자료·입찰안내 중 건설 소식', href: 'news/' },
    { id: 'cs', label: '고객센터', desc: '문의와 자주 묻는 질문', cs: true },
    { id: 'bid', label: '입찰', ready: false, hidden: true },
    { id: 'con', label: '계약', ready: false, hidden: true },
  ];
  var PAGE = 30;
  var S = { cs: '', corp: {}, openCo: '', openWin: '', band: 0, tab: 'home', regions: [], kind: '전체', kinds: [], amts: [], q: '', sort: 'd', period: 'd3', shown: PAGE, items: [], sample: false, maxD: '' };

  var HT = (location.hash || '').slice(1);
  if (['home', 'win', 'co', 'wl', 'bid', 'con'].indexOf(HT) > -1) S.tab = HT;
  // 메뉴를 옮길 때마다 기록을 남겨, 브라우저 '뒤로'가 사이트를 떠나지 않고 직전 화면(스크롤 위치 포함)으로 돌아가게 합니다.
  try { history.scrollRestoration = 'manual'; history.replaceState({ tab: S.tab, y: 0 }, ''); } catch (e) {}
  function goHist(tab) {
    try {
      var st = history.state || {};
      if (st.tab === tab) return;
      history.replaceState({ tab: st.tab || 'home', y: window.scrollY }, '');
      history.pushState({ tab: tab, y: 0 }, '', tab === 'home' ? location.pathname : '#' + tab);
    } catch (e) {}
  }
  window.addEventListener('popstate', function (e) {
    var st = e.state; if (!st || !st.tab) return;
    if (st.tab === S.tab) return;
    S.tab = st.tab; S.shown = PAGE;
    if (typeof render === 'function') render();
    var y = st.y || 0; [0, 60, 250].forEach(function (t) { setTimeout(function () { window.scrollTo(0, y); }, t); });
  });

  // 관심업체: 이 기기에 저장합니다. { 업체명: { b: 사업자번호, seen: 마지막으로 확인한 낙찰일 } }
  var WL = {};
  try { WL = JSON.parse(localStorage.getItem('ilgam_wl') || '{}') || {}; } catch (e) { WL = {}; }
  function wlSave() { try { localStorage.setItem('ilgam_wl', JSON.stringify(WL)); } catch (e) {} }
  var RG = [];                  // 지역 알림: 고른 지역 이름들
  try { RG = JSON.parse(localStorage.getItem('ilgam_rg') || '[]') || []; } catch (e) { RG = []; }
  function rgSave() { try { localStorage.setItem('ilgam_rg', JSON.stringify(RG)); } catch (e) {} }
  // 지역 페이지(/a/…)의 '알림 받아보기'로 들어오면 그 지역을 알림 지역으로 미리 담아 둡니다(이미 고른 지역이 있으면 그대로 둠).
  (function () {
    var m = /[?&]rg=([^&]+)/.exec(location.search); if (!m || RG.length) return;
    var g; try { g = decodeURIComponent(m[1]); } catch (e) { return; }
    if (['서울', '경기', '인천', '강원', '충북', '충남', '대전', '세종', '전북', '광주·전남', '경북', '대구', '경남', '부산', '울산', '제주'].indexOf(g) < 0) return;
    RG.push(g); rgSave();
  })();
  var BD = [];                  // 마감 알림: 입찰공고 번호들(입찰공고 화면의 '마감 전날 알림 받기')
  try { BD = JSON.parse(localStorage.getItem('ilgam_bd') || '[]') || []; } catch (e) { BD = []; }
  function bdSave() { try { localStorage.setItem('ilgam_bd', JSON.stringify(BD.slice(-100))); } catch (e) {} }
  (function () {
    var m = /[?&]bid=([^&]+)/.exec(location.search); if (!m) return;
    var id; try { id = decodeURIComponent(m[1]); } catch (e) { return; }
    if (/^[A-Za-z0-9-]{6,40}$/.test(id) && BD.indexOf(id) < 0) { BD.push(id); bdSave(); }
  })();
  function cloudList() { return Object.keys(WL).concat(RG.map(function (r) { return '@지역:' + r; })).concat(BD.map(function (b) { return '@공고:' + b; })); }
  var NOTIFY = (function () { try { return localStorage.getItem('ig_nt') !== '0'; } catch (e) { return true; } })();            // 이메일 알림 켜짐 여부(로그인 시 클라우드와 동기화)
  var syncT = 0;
  function cloudPush() {
    if (!window.IGAUTH || !window.IGAUTH.user) return;
    clearTimeout(syncT);
    syncT = setTimeout(function () { window.IGAUTH.push(cloudList(), NOTIFY).catch(function () {}); }, 400);
  }
  function cloudSync() {
    var A = window.IGAUTH; if (!A || !A.user) return;
    A.pull().then(function (r) {
      if (r) {
        (r.cos || []).forEach(function (k) {
          if (k.indexOf('@지역:') === 0) { var g = k.slice(4); if (RG.indexOf(g) < 0) RG.push(g); }
          else if (k.indexOf('@공고:') === 0) { var bi = k.slice(4); if (BD.indexOf(bi) < 0) BD.push(bi); }
          else if (!WL[k]) WL[k] = { b: bizOf(k), seen: S.maxD };
        });
        NOTIFY = r.notify !== false; try { localStorage.setItem('ig_nt', NOTIFY ? '1' : '0'); } catch (e) {}
      }
      wlSave(); rgSave(); bdSave(); render(); rgAsk(); return A.push(cloudList(), NOTIFY);
    }).catch(function () {});
  }
  // 가입 직후 한 번: 어느 지역 영업하는지 물어 그 자리에서 지역 알림을 켭니다.
  function rgAsk() {
    var A = window.IGAUTH; if (!A || !A.user || RG.length) return;
    var key = 'ilgam_rgask_' + (A.user.uid || ''); try { if (localStorage.getItem(key)) return; localStorage.setItem(key, '1'); } catch (e) {}
    if (!document.getElementById('rgask-css')) {
      var st = document.createElement('style'); st.id = 'rgask-css';
      st.textContent = '#rgask{border:0;border-radius:18px;padding:26px 24px;max-width:min(520px,92vw);box-shadow:0 20px 60px rgba(45,49,52,.35)}#rgask::backdrop{background:rgba(10,22,44,.62)}#rgask h3{margin:0 0 6px;font-size:22px;color:#2d3134}#rgask p{margin:0 0 16px;font-size:16px;line-height:1.6;color:#3b3f44}#rgask .rgo{display:flex;flex-wrap:wrap;gap:8px}#rgask .rgo button{font:inherit;font-size:17px;font-weight:700;padding:11px 16px;border-radius:999px;border:1px solid #e3d8cd;background:#fff;color:#2d3134;cursor:pointer}#rgask .rgo button:hover{background:#3f4349;color:#fff}#rgask .rgh{background:#faf6ea;border:1px solid #eadfbf;border-radius:12px;padding:14px 16px;margin:0 0 16px}#rgask .rgh b{display:block;font-size:16px;color:#2d3134;margin-bottom:6px}#rgask .rgh span{display:block;font-size:15.5px;line-height:1.6;color:#3b3f44;margin-top:3px}#rgask .rgg{font:inherit;font-size:17px;font-weight:700;padding:12px 18px;border-radius:12px;border:0;background:#3f4349;color:#e6c883;cursor:pointer}#rgask .rgx{margin-top:16px;background:none;border:0;font:inherit;font-size:15px;color:#42474c;cursor:pointer;text-decoration:underline}';
      document.head.appendChild(st);
    }
    var d = document.createElement('dialog'); d.id = 'rgask'; d.setAttribute('aria-labelledby', 'rgaskt');
    var h = el('h3', null, '어느 지역 영업하세요?'); h.id = 'rgaskt'; d.appendChild(h);
    d.appendChild(el('p', null, '고르신 지역에 새 낙찰이 나오면 아침마다 메일로 보내 드려요.'));
    var o = el('div', 'rgo');
    ['서울', '경기', '인천', '강원', '충북', '충남', '대전', '세종', '전북', '광주·전남', '경북', '대구', '경남', '부산', '울산', '제주'].forEach(function (g) {
      var b = el('button', null, g); b.type = 'button';
      b.addEventListener('click', function () {
        RG = [g]; rgSave(); cloudPush(); render();
        d.textContent = '';
        d.appendChild(el('h3', null, g + ' 알림이 켜졌어요'));
        d.appendChild(el('p', null, '새 낙찰이 나오면 아침에 메일로 보내 드려요. 첫 메일에는 최근 ' + g + ' 낙찰 몇 건도 함께 보내 드려요.'));
        var hw = el('div', 'rgh');
        hw.appendChild(el('b', null, '지역을 바꾸거나 더 추가하려면'));
        hw.appendChild(el('span', null, '위 메뉴 \'관심업체\'를 누르면 맨 위에 지역 알림이 있어요. 지역을 눌러 켜고 끌 수 있어요.'));
        hw.appendChild(el('span', null, (ME && ME.tier === 'pro') ? '일감 마스터는 여러 지역을 함께 받을 수 있어요.' : '가입만 했을 때는 1곳, 일감 마스터는 여러 지역을 함께 받을 수 있어요.'));
        d.appendChild(hw);
        var go = el('button', 'rgg', '관심업체에서 지역 보기'); go.type = 'button';
        go.addEventListener('click', function () { d.close(); var t = null; Array.prototype.forEach.call(document.querySelectorAll('#gnb > *'), function (x) { if (x.textContent.indexOf('관심업체') > -1) t = x; }); if (t) t.click(); else location.href = '/#wl'; });
        d.appendChild(go);
        var c = el('button', 'rgx', '닫기'); c.type = 'button'; c.addEventListener('click', function () { d.close(); }); d.appendChild(c);
      });
      o.appendChild(b);
    });
    d.appendChild(o);
    var x = el('button', 'rgx', '나중에'); x.type = 'button'; x.addEventListener('click', function () { d.close(); }); d.appendChild(x);
    d.addEventListener('close', function () { d.remove(); });
    document.body.appendChild(d); if (d.showModal) d.showModal(); else d.setAttribute('open', '');
    // 홈에서 '내 지역'을 이미 골라 두셨으면 다시 묻지 않고 그 지역으로 바로 켭니다.
    var pre = ''; try { pre = localStorage.getItem('ig_rg') || ''; } catch (e) {}
    if (pre) Array.prototype.forEach.call(o.children, function (bt) { if (bt.textContent === pre) bt.click(); });
  }
  function bizOf(name) { for (var i = 0; i < S.items.length; i++) if (S.items[i].co === name && S.items[i].b) return S.items[i].b; return ''; }
  var joinShown = false;
  (function () { var j = document.getElementById('hjoin'); if (!j) return; j.addEventListener('click', function () { openLogin('signup'); }); var it = document.getElementById('intro'), ij = document.getElementById('introjoin'); if (ij) ij.addEventListener('click', function () { openLogin('signup'); }); function sync() { var m = !!(window.IGAUTH && window.IGAUTH.user); j.hidden = m; if (it) it.hidden = m; } window.addEventListener('ig-auth', sync); sync(); })();
  // 로그인 확인 전에도 지난번 로그인 상태로 먼저 그려서, 손님 화면이 잠깐 보였다 바뀌지 않게 합니다
  function emC() { try { return localStorage.getItem('ig_em') || ''; } catch (e) { return ''; } }
  function curEmail() { var A = window.IGAUTH; if (A && A.user) return A.user.email; if (A && A.ready) return ''; return emC(); }
  window.addEventListener('ig-auth', function () {
    try { var A0 = window.IGAUTH; if (A0 && A0.user) localStorage.setItem('ig_em', A0.user.email || ''); else if (A0 && A0.ready) localStorage.removeItem('ig_em'); } catch (e) {}
    if (window.IGAUTH.user) loadMe(); else { try { localStorage.removeItem('ig_me'); } catch (e) {} document.documentElement.classList.add('iggate'); ME = null; CT = {}; CTLOCK = {}; CTNONE = {}; paintTier(); }
    render(); if (window.IGAUTH.user && S.items.length) cloudSync();
    if (!window.IGAUTH.user && !joinShown && /[?&]join=1/.test(location.search)) { joinShown = true; openLogin('signup'); }
  });
  function wlCount() { return Object.keys(WL).length; }
  function starBtn(name, biz, cls) {
    var b = el('button', 'star' + (cls ? ' ' + cls : ''), WL[name] ? '★' : '☆');
    b.type = 'button';
    b.setAttribute('aria-pressed', String(!!WL[name]));
    b.setAttribute('aria-label', name + (WL[name] ? ' 관심업체에서 빼기' : ' 관심업체에 담기'));
    b.title = WL[name] ? '관심업체에서 빼기' : '관심업체에 담기';
    b.addEventListener('click', function (e) {
      e.stopPropagation();
      if (WL[name]) delete WL[name]; else WL[name] = { b: biz || '', seen: S.maxD };
      wlSave(); cloudPush(); render();
      if (WL[name] && !(window.IGAUTH && window.IGAUTH.user)) hint();
    });
    return b;
  }

  var toastT = 0;
  function hint() {
    if (sessionStorage.getItem('ig_hint')) return;
    try { sessionStorage.setItem('ig_hint', '1'); } catch (e) {}
    var t = $('toast'); t.textContent = '';
    t.appendChild(el('span', null, '담았어요. 로그인하면 새 낙찰을 메일로 받아요.'));
    var b = el('button', null, '로그인'); b.type = 'button'; b.addEventListener('click', function () { t.classList.remove('on'); openLogin(); });
    t.appendChild(b); t.classList.add('on');
    clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove('on'); }, 6000);
  }
  var mode = 'login';
  function openLogin(m) { if (window.IGAUTH && window.IGAUTH.user) { location.href = 'pro.html#buy'; return; } setMode(m === 'signup' ? 'signup' : 'login'); $('lgErr').textContent = ''; var d = $('lg'); if (d.showModal) d.showModal(); else d.setAttribute('open', ''); $('lgEm').focus(); }
  function setMode(m) {
    mode = m;
    $('lgTitle').textContent = m === 'login' ? '로그인' : '가입하기';
    $('lgGo').textContent = m === 'login' ? '로그인' : '가입하기';
    $('lgSwap').textContent = m === 'login' ? '처음이세요? 가입하기' : '이미 계정이 있어요';
    $('lgPw').autocomplete = m === 'login' ? 'current-password' : 'new-password';
    $('lgReset').hidden = m !== 'login';
    var su = $('lgSu'); if (su) { su.hidden = m === 'login'; ['lgNm', 'lgTel'].forEach(function (k) { var x = $(k); if (x) x.required = m !== 'login'; }); }
  }
  document.querySelectorAll('#lg .wsc button').forEach(function (c) { c.addEventListener('click', function () { document.querySelectorAll('#lg .wsc button').forEach(function (o) { o.setAttribute('aria-pressed', String(o === c)); }); }); });
  $('lgSwap').addEventListener('click', function () { setMode(mode === 'login' ? 'signup' : 'login'); $('lgErr').textContent = ''; });
  $('lgClose').addEventListener('click', function () { $('lg').close(); });
  $('lgReset').addEventListener('click', function () {
    var em = $('lgEm').value.trim(); if (!em) { $('lgErr').textContent = '위에 이메일을 먼저 적어 주세요.'; return; }
    window.IGAUTH.reset(em).then(function () { $('lgErr').textContent = '재설정 메일을 보냈어요. 메일함을 확인해 주세요.'; }, function (e) { $('lgErr').textContent = e.message; });
  });
  $('lgForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var A = window.IGAUTH; if (!A) { $('lgErr').textContent = '잠시 뒤 다시 시도해 주세요.'; return; }
    var btn = $('lgGo'); btn.disabled = true; $('lgErr').textContent = '';
    var _ws = document.querySelector('#lg .wsc button[aria-pressed="true"]'), _m = mode, _pf = mode === 'signup' && $('lgNm') ? { name: $('lgNm').value, phone: $('lgTel').value, mkt: !!($('agM') && $('agM').checked), how: _ws ? _ws.getAttribute('data-w') : '' } : null;
    if (_pf && !_pf.name.trim()) { $('lgErr').textContent = '이름을 적어 주세요.'; btn.disabled = false; return; }
    if (_pf && !/^01[016789]\d{7,8}$/.test(_pf.phone.replace(/[^0-9]/g, ''))) { $('lgErr').textContent = '휴대폰 번호를 확인해 주세요.'; btn.disabled = false; return; }
    if (_pf && document.querySelector('#lg .wsc') && !_pf.how) { $('lgErr').textContent = '어디서 알고 오셨는지 하나만 골라 주세요.'; btn.disabled = false; return; }
    if (_pf && !($('agT').checked && $('agP').checked)) { $('lgErr').textContent = '필수 약관에 동의해 주세요.'; btn.disabled = false; return; }
    A[mode === 'login' ? 'login' : 'signup']($('lgEm').value.trim(), $('lgPw').value).then(function () {
      if (_pf) { window.__pfDone = true; try { localStorage.setItem('ig_pf', '1'); } catch (e) {} if (A.profile) A.profile(_pf).catch(function () {}); sendJoin(_pf, $('lgEm').value.trim()); _pf.src = srcCode(_pf.how); setTimeout(function () { srv('/profile', _pf).catch(function () {}); }, 1200); }
      $('lg').close(); $('lgPw').value = ''; if (_m === 'signup' && window.igConv) window.igConv('signup');
    }, function (er) { $('lgErr').textContent = er.message; }).then(function () { btn.disabled = false; });
  });

  function srcName() { try { var o = JSON.parse(localStorage.getItem('ig_src') || 'null'); if (!o) return '알 수 없음'; var m = { naver: '네이버 광고', google: '구글 광고' }; var lp = o.lp ? decodeURIComponent(o.lp) : ''; var pg = lp === '/' ? '첫 화면' : /^\/b\//.test(lp) ? '입찰공고 ' + lp : /^\/a\//.test(lp) ? '지역 낙찰 ' + lp : /^\/c\//.test(lp) ? '업체 페이지' : lp; var d = o.t ? new Date(o.t) : null; return (m[o.s] || o.s) + (o.k ? ' (검색어: ' + o.k + ')' : '') + (o.c ? ' · 광고 묶음: ' + o.c : '') + (pg ? ' · 처음 본 화면: ' + pg : '') + (d ? ' · 첫 방문 ' + (d.getMonth() + 1) + '/' + d.getDate() + ' ' + d.getHours() + ':' + ('0' + d.getMinutes()).slice(-2) : ''); } catch (e) { return '알 수 없음'; } }
  function srcCode(how) {   // 관리자 화면용 짧은 기록(서버 칸 80자): v2|유입|검색어|광고묶음|처음 본 화면|첫 방문(분)|본인 선택
    var o = null; try { o = JSON.parse(localStorage.getItem('ig_src') || 'null'); } catch (e) {}
    var c = function (v, n) { return String(v || '').replace(/\|/g, ' ').slice(0, n); }, lp = '';
    try { lp = o && o.lp ? decodeURIComponent(o.lp) : ''; } catch (e) { lp = o.lp || ''; }
    return ['v2', c(o ? o.s : '', 10), c(o ? o.k : '', 14), c(o ? o.c : '', 14), c(lp, 24), o && o.t ? Math.round(o.t / 6e4).toString(36) : '', c(how, 8)].join('|').slice(0, 80);
  }
  function sendJoin(pf, em) {   // 새 가입 정보를 형님 메일로(공개되지 않음)
    try { fetch('https://ilgam-pay.newntguy.workers.dev/buy', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: 'ask', cat: '가입 정보', item: '새 가입 · ' + (em || ''), name: pf.name || '-', tel: pf.phone || '', memo: '이메일: ' + (em || '') + ' / 알고 온 곳(본인 선택): ' + (pf.how || '-') + ' / 어디서 왔나: ' + srcName() + ' / 혜택 소식 수신: ' + (pf.mkt ? '동의' : '안 함') }) }); } catch (e) {}
  }
  (function () {   // 약관 모두 동의 · 자세히 · 휴대폰 번호 자동 하이픈
    var all = $('agAll'), ags = document.querySelectorAll('#lg .ag');
    if (all) {
      all.addEventListener('change', function () { [].forEach.call(ags, function (c) { c.checked = all.checked; }); });
      [].forEach.call(ags, function (c) { c.addEventListener('change', function () { all.checked = [].every.call(ags, function (x) { return x.checked; }); }); });
      var mo = document.querySelector('#lg .more'); if (mo) mo.addEventListener('click', function () { var d = $('agPd'); d.hidden = !d.hidden; mo.setAttribute('aria-expanded', String(!d.hidden)); mo.textContent = d.hidden ? '자세히' : '접기'; });
    }
    function hy(el) { if (!el) return; el.addEventListener('input', function () { var d = el.value.replace(/[^0-9]/g, '').slice(0, 11); el.value = d.length < 4 ? d : d.length < 8 ? d.slice(0, 3) + '-' + d.slice(3) : d.slice(0, 3) + '-' + d.slice(3, d.length === 10 ? 6 : 7) + '-' + d.slice(d.length === 10 ? 6 : 7); }); }
    hy($('lgTel')); hy($('pfTel'));
  })();
  // ---- 기존 회원 정보 채우기: 이름이 비어 있으면 세션당 한 번만 묻습니다 ----
  function askProfile() {
    return;   // 기존 회원에게는 묻지 않습니다(형님 지시). 새 가입자만 가입 화면에서 받습니다.
    var A = window.IGAUTH, d = $('pf'); if (!A || !A.user || !A.profile || !d || window.__pfDone) return;
    try { if (sessionStorage.getItem('ig_pf') || localStorage.getItem('ig_pf')) return; } catch (e) {}
    window.__pfDone = true;
    var known = ME && typeof ME.hasProfile === 'boolean' ? Promise.resolve(ME.hasProfile ? { name: 1 } : null) : A.pull();
    known.then(function (w) {
      if (w && w.name) return;
      try { sessionStorage.setItem('ig_pf', '1'); } catch (e) {}
      setTimeout(function () { if (document.querySelector('dialog[open]')) return; if (d.showModal) d.showModal(); else d.setAttribute('open', ''); }, 1500);
    }).catch(function () {});
  }
  if ($('pf')) {
    $('pfX').addEventListener('click', function () { $('pf').close(); });
    $('pfLater').addEventListener('click', function () { $('pf').close(); });
    $('pfForm').addEventListener('submit', function (e) {
      e.preventDefault(); var A = window.IGAUTH; if (!A || !A.profile) return;
      var pf = { name: $('pfNm').value.trim(), phone: $('pfTel').value.trim(), mkt: !!($('pfM') && $('pfM').checked) };
      if (!pf.name) { $('pfErr').textContent = '이름을 적어 주세요.'; return; }
      if (!/^01[016789]\d{7,8}$/.test(pf.phone.replace(/[^0-9]/g, ''))) { $('pfErr').textContent = '휴대폰 번호를 확인해 주세요.'; return; }
      sendJoin(pf, A.user && A.user.email); try { sessionStorage.setItem('ig_pf', '1'); localStorage.setItem('ig_pf', '1'); } catch (e) {}
      A.profile(pf).catch(function () {}); srv('/profile', pf).catch(function () {}); $('pf').close();
    });
    window.addEventListener('ig-auth', function () { setTimeout(askProfile, 3000); });
  }

  // ---- 이용 상태·연락처: 번호는 서버가 가입 상태를 확인한 뒤에만 내려 줍니다 ----
  var API = 'https://ilgam-pay.newntguy.workers.dev';
  var MEDONE = false, ME = null, CT = {}, CTLOCK = {}, CTNONE = {};
  function srv(path, body) {
    var A = window.IGAUTH;
    if (!A || !A.user) return Promise.reject(new Error('login'));
    return A.token().then(function (t) {
      var dv = (function(){try{var d=localStorage.getItem('ig_dev');if(!d||d.length<16){d=(window.crypto&&crypto.randomUUID)?crypto.randomUUID():(Date.now().toString(36)+Math.random().toString(36).slice(2)+Math.random().toString(36).slice(2));localStorage.setItem('ig_dev',d)}return d}catch(e){return ''}})(); if (body) body.dev = dv; else path += (path.indexOf('?') < 0 ? '?' : '&') + 'd=' + encodeURIComponent(dv);
      return fetch(API + path, { method: body ? 'POST' : 'GET', headers: { 'Authorization': 'Bearer ' + t, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined }).then(function (r) { return r.json(); });
    });
  }
  function loadMe() {
    if (!MEDONE) setTimeout(function () { if (!MEDONE) { MEDONE = true; renderAcc(); } }, 4000); // 서버가 늦어도 새로 온 분께는 결제하기를 보여 줍니다
    var rq = ''; try { var rf = localStorage.getItem('ig_ref'); if (rf) rq = '?r=' + encodeURIComponent(rf); } catch (e) {}
    return srv('/me' + rq).then(function (r) { MEDONE = true; ME = r && r.ok ? r : null; if (ME && typeof askProfile === 'function') setTimeout(askProfile, 300); if (ME && ME.refRes && window.igRefDone) window.igRefDone(ME); try { if (ME) localStorage.setItem('ig_me', JSON.stringify(ME)); else localStorage.removeItem('ig_me'); } catch (e) {} document.documentElement.classList.toggle('iggate', !ME || !!(window.IGAUTH && window.IGAUTH.user && window.IGAUTH.user.nv)); paintTier(); renderAcc(); return ME; }, function () { MEDONE = true; ME = null; paintTier(); renderAcc(); return null; });
  }
  // 업체 번호를 요청합니다. 무료 회원에게는 서버가 번호를 내주지 않고 잠금으로 돌려줍니다.
  function getContacts(bizs, open) {
    var need = bizs.filter(function (b) { return !CT[b] && !CTLOCK[b] && !CTNONE[b]; });
    if (!need.length) return Promise.resolve();
    return srv('/contacts', { bizs: need, open: !!open }).then(function (r) {
      if (!r || !r.ok) throw new Error('fail');
      need.forEach(function (b) {
        if (r.contacts && r.contacts[b]) CT[b] = r.contacts[b];
        else if ((r.locked || []).indexOf(b) >= 0) CTLOCK[b] = true;
        else CTNONE[b] = true;
      });
      if (ME) { ME.tier = r.tier; ME.used = r.used; ME.limit = r.limit; } paintTier();
    });
  }
  function daysLeft(ms) { return Math.max(0, Math.ceil((ms - Date.now()) / 86400000)); }
  // 이전에 확인한 내 이용 상태를 먼저 보여 줘서 '일감 마스터 · N월 N일까지'가 늦게 뜨지 않게 합니다. 로그인 확인이 끝나면 정확한 값으로 바뀝니다.
  (function () {
    try {
      var c = JSON.parse(localStorage.getItem('ig_me') || 'null'), t = $('tier');
      if (!c || !t) return;
      if (c.tier === 'pro') { var d = new Date(c.until); t.textContent = '일감 마스터 · ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일까지'; }
      else return;
      t.className = 'tier ' + c.tier; t.hidden = false;
    } catch (e) {}
  })();
  function paintTier() {
    var t = $('tier'), dl = $('dl'), A = window.IGAUTH;
    if (dl) { var locked = !!(curEmail() && ME && ME.tier === 'free'); dl.textContent = locked ? '엑셀로 받기 · 일감 마스터' : '엑셀로 받기'; dl.classList.toggle('locked', locked); }
    if (!t) return;
    if (!A || !A.user || !ME) { t.hidden = true; return; }
    t.hidden = false; t.className = 'tier ' + ME.tier;
    if (ME.tier === 'pro') { var d = new Date(ME.until); t.textContent = '일감 마스터 · ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일까지'; }
    else if (ME.tier === 'trial' && ME.trialUntil) { var e = new Date(ME.trialUntil - 1); t.textContent = '일감 마스터 체험 · ' + (e.getMonth() + 1) + '월 ' + e.getDate() + '일까지'; }
    else t.textContent = '영업 리스트 보기 · 일감 마스터';
  }
  var LOCK_SVG = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
  function lockLine(box, label, why, btnText, onBtn, dots) {
    var l = el('div', 'cl lockline'); l.appendChild(el('span', 'k', label));
    var v = el('span', 'v lockv'); v.innerHTML = LOCK_SVG; v.appendChild(el('span', 'dots', dots || '0••-•••-••••')); l.appendChild(v);
    l.appendChild(el('span', 'why', why));
    if (btnText) { var b = el('button', 'cp unlock', btnText); b.type = 'button'; b.addEventListener('click', function (e) { e.stopPropagation(); onBtn(); }); l.appendChild(b); }
    box.appendChild(l);
  }
  function paintContact(box, biz) {
    box.textContent = '';
    function row(k, v, extra) {
      var l = el('div', 'cl'); l.appendChild(el('span', 'k', k));
      var sp = el('span', 'v'); if (typeof v === 'string') sp.textContent = v; else sp.appendChild(v);
      l.appendChild(sp); if (extra) l.appendChild(extra); box.appendChild(l);
    }
    var A = window.IGAUTH;
    if (!A || !A.user) { lockLine(box, '주소', '가입하기', null, null, '••• ••••• ••• ••••'); lockLine(box, '대표 전화', '가입하기', '가입하기', function () { openLogin('signup'); }); return; }
    var ct = CT[biz];
    if (ct) {
      if (ct.a) { var ad = ct.a.replace(/\s*\(\s*\)\s*/g, ' ').replace(/-0(?=\s|\(|$)/g, '').replace(/\s+/g, ' ').trim(); row('주소', ad, copyBtn(ad)); }
      if (ct.t) { var ta = el('a', null, ct.t); ta.href = 'tel:' + ct.t.replace(/[^0-9+]/g, ''); row('대표 전화', ta, copyBtn(ct.t)); }
      if (!ct.a && !ct.t) row('연락처', '등록된 정보가 없어요');
      return;
    }
    if (CTNONE[biz]) { row('연락처', '등록된 정보가 없어요'); return; }
    if (CTLOCK[biz] && ME && ME.tier === 'trial') {
      lockLine(box, '주소', '체험은 하루 ' + (ME.limit || 20) + '곳까지 열려요', null, null, '••• ••••• ••• ••••');
      lockLine(box, '대표 전화', '오늘 체험 열람을 모두 썼어요 · 내일 다시 열려요', '전화번호 보기', function () { location.href = 'pro.html'; }); return;
    }
    if (CTLOCK[biz] || (ME && ME.tier === 'free')) {
      var left = ME && ME.limit ? Math.max(0, ME.limit - (ME.used || 0)) : 0;
      if (left > 0) {
        lockLine(box, '주소', '가입 선물 ' + ME.limit + '곳 중 ' + left + '곳 남음', null, null, '••• ••••• ••• ••••');
        lockLine(box, '대표 전화', '한 번 열면 다시 열어도 차감되지 않아요', '전화·주소 보기', function () { delete CTLOCK[biz]; box.textContent = ''; row('연락처', '불러오는 중…'); getContacts([biz], true).then(function () { paintContact(box, biz); }, function () { box.textContent = ''; row('연락처', '불러오지 못했어요. 잠시 뒤 다시 눌러 주세요.'); }); });
        return;
      }
      lockLine(box, '주소', '일감 마스터에서 확인해요', null, null, '••• ••••• ••• ••••'); lockLine(box, '대표 전화', '가입 선물 ' + (ME && ME.limit || 10) + '곳을 모두 열람했어요' + (/IlgamApp/.test(navigator.userAgent) ? '' : ' · 30일 79,000원'), '전화번호 보기', function () { location.href = 'pro.html'; }); return;
    }
    row('연락처', '불러오는 중…');
    getContacts([biz], true).then(function () { paintContact(box, biz); }, function () { box.textContent = ''; row('연락처', '불러오지 못했어요. 잠시 뒤 다시 열어 주세요.'); });
  }
  function payBtn(pro) { var p = el('button', 'jn pay', pro ? '기간 연장' : '결제하기'); p.type = 'button'; p.addEventListener('click', function () { location.href = 'pro.html#buy'; }); return p; }
  // 메뉴가 화면 밖으로 잘리지 않게: 버튼이 화면 왼쪽(폰)이면 왼쪽 맞춤, 오른쪽(PC)이면 오른쪽 맞춤
  function accFit(m) {
    var bx = m.parentNode.getBoundingClientRect(), vw = document.documentElement.clientWidth;
    m.style.left = ''; m.style.right = ''; m.style.maxWidth = (vw - 16) + 'px';
    var r = m.getBoundingClientRect();
    if (r.left < 8) { m.style.right = 'auto'; m.style.left = Math.max(8 - bx.left, 0) + 'px'; r = m.getBoundingClientRect(); }
    if (r.right > vw - 8) { m.style.left = 'auto'; m.style.right = '0'; }
  }
  function renderAcc() {
    var A = window.IGAUTH, box = $('acc');
    if (A && A.user && !MEDONE && !window.__medt) window.__medt = setTimeout(function () { if (!MEDONE) { MEDONE = true; renderAcc(); } }, 4000); // 등급 확인이 늦어도 새로 온 분께는 결제하기를 보여 줍니다
    var ck = '0'; try { ck = localStorage.getItem('ig_me') ? '1' : '0'; } catch (e) {}
    var key = [A && A.user ? A.user.email : '', ME && ME.tier, ME && ME.until, ME && ME.admin ? 'A' : '', ck, MEDONE ? 1 : 0, window.igKnown && window.igKnown() ? 1 : 0].join('|');
    if (box.getAttribute('data-k') === key && box.firstChild) return; // 같은 상태면 다시 그리지 않아 메뉴를 옮겨도 깜빡이지 않게
    box.setAttribute('data-k', key); box.textContent = '';
    document.documentElement.classList.toggle('ig-in', !!(A && A.user) || (ck === '1' && !(window.igKnown && window.igKnown())));
    var fc = $('fcta'); if (fc) { fc.hidden = !!curEmail(); if (!fc.getAttribute('data-b')) { fc.setAttribute('data-b', '1'); $('fctab').addEventListener('click', function () { openLogin('signup'); }); } }
    if (!A || !A.user) {
      var cached = false; try { cached = !!localStorage.getItem('ig_me'); } catch (e) {}
      if (cached && !(window.igKnown && window.igKnown())) { var cp = null; try { cp = (JSON.parse(localStorage.getItem('ig_me')) || {}).tier !== 'pro'; } catch (e) {} if (cp !== null) box.appendChild(payBtn(cp === false)); var bc = el('button', null, '내 계정 ▾'); bc.type = 'button'; box.appendChild(bc); return; }
      var b0 = el('button', 'jn', '가입하기'); b0.type = 'button'; b0.addEventListener('click', function () { openLogin('signup'); }); box.appendChild(b0); var b = el('button', null, '로그인'); b.type = 'button'; b.addEventListener('click', function () { openLogin(); }); box.appendChild(b); return;
    }
    var b2 = el('button', null, '내 계정 ▾'); b2.type = 'button'; b2.setAttribute('aria-haspopup', 'true');
    var m = el('div', 'menu'); m.hidden = true;
    m.appendChild(el('div', 'em', A.user.email));
    var w = el('button', null, '★ 내 관심업체'); w.type = 'button';
    w.addEventListener('click', function () { m.hidden = true; S.tab = 'wl'; goHist('wl'); render(); });
    var o = el('button', null, '로그아웃'); o.type = 'button'; o.addEventListener('click', function () { m.hidden = true; A.logout(); });
    var pl = '일감 마스터 이용권 · 결제 내역'; try { if (ME && ME.tier === 'pro' && ME.until) { var ud = new Date(ME.until); pl = '일감 마스터 · ' + (ud.getMonth() + 1) + '월 ' + ud.getDate() + '일까지'; } } catch (e) {}
    var pr = el('button', null, pl); pr.type = 'button'; pr.addEventListener('click', function () { location.href = 'pro.html'; });
    m.appendChild(w); m.appendChild(pr);
    if (ME && ME.ref) { var iv = el('button', null, '동료 초대 · 둘 다 7일'); iv.type = 'button'; iv.addEventListener('click', function () { m.hidden = true; if (window.igInvite) window.igInvite(ME.ref); }); m.appendChild(iv); }
    if (ME && ME.admin) { var ad = el('button', null, '관리자 통계'); ad.type = 'button'; ad.addEventListener('click', function () { location.href = 'admin.html'; }); m.appendChild(ad); }
    m.appendChild(o);
    b2.setAttribute('aria-expanded', 'false'); b2.addEventListener('click', function (e) { e.stopPropagation(); m.hidden = !m.hidden; b2.setAttribute('aria-expanded', m.hidden ? 'false' : 'true'); if (!m.hidden) accFit(m); });
    var tk = ME ? ME.tier : null; if (!tk) { try { tk = (JSON.parse(localStorage.getItem('ig_me')) || {}).tier || null; } catch (e) {} }
    if (!tk && MEDONE) tk = 'free'; // 등급 확인이 끝났는데 알 수 없으면 결제 전 손님으로 봅니다
    if (tk) box.appendChild(payBtn(tk === 'pro')); // 등급을 알기 전에는 결제하기를 띄웠다 지우지 않습니다
    box.appendChild(b2); box.appendChild(m);
  }
  try { renderAcc(); } catch (e) {} // 로그인 확인 전에도 자리를 먼저 채워 둬서, 나중에 나타나며 깜빡이지 않게 함
  document.addEventListener('click', function (e) { var m = document.querySelector('#acc .menu'); if (m && !m.contains(e.target)) { m.hidden = true; var tb = document.querySelector('#acc>button[aria-expanded]'); if (tb) tb.setAttribute('aria-expanded', 'false'); } });
  function accountCard() {
    var A = window.IGAUTH, box = el('div', 'acct'), em = curEmail();
    if (!em) {
      var l = el('div', 'at'); l.appendChild(el('b', null, '로그인하면 새 낙찰을 메일로 보내드려요'));
      l.appendChild(el('span', null, '담은 업체에 새 낙찰이 생기면 아침에 한 통으로 보내고, 폰과 PC에서 같은 목록을 봐요.'));
      box.appendChild(l);
      var b = el('button', 'btn', '로그인 · 가입'); b.type = 'button'; b.addEventListener('click', openLogin); box.appendChild(b);
      return box;
    }
    var l2 = el('div', 'at'); l2.appendChild(el('b', null, '새 낙찰 이메일 알림'));
    l2.appendChild(el('span', null, em + ' 로 매일 아침, 담은 업체에 새 낙찰이 있을 때만 보냅니다.'));
    box.appendChild(l2);
    var sw = el('button', 'sw'); sw.type = 'button'; sw.setAttribute('role', 'switch'); sw.setAttribute('aria-checked', String(NOTIFY));
    sw.setAttribute('aria-label', '새 낙찰 이메일 알림'); sw.appendChild(el('i'));
    sw.addEventListener('click', function () { NOTIFY = !NOTIFY; try { localStorage.setItem('ig_nt', NOTIFY ? '1' : '0'); } catch (e) {} sw.setAttribute('aria-checked', String(NOTIFY)); cloudPush(); });
    box.appendChild(sw);
    var lo = el('button', 'lo', '로그아웃'); lo.type = 'button'; lo.addEventListener('click', function () { try { localStorage.removeItem('ig_em'); } catch (e) {} if (window.IGAUTH && window.IGAUTH.logout) window.IGAUTH.logout(); }); box.appendChild(lo);
    return box;
  }

  function regionCard() {
    var A = window.IGAUTH, logged = !!curEmail();
    var box = el('div', 'acct rgc');
    var free = !!(logged && ME && ME.tier === 'free'), cap = free ? 1 : 20;
    var l = el('div', 'at'); l.appendChild(el('b', null, '지역 알림 · 업체를 고르지 않아도 돼요'));
    l.appendChild(el('span', null, !logged
      ? '지역을 고른 뒤 위에서 로그인하면 그 지역의 새 낙찰을 메일로 받아요.'
      : free ? '1개 지역의 새 낙찰을 매일 아침 메일로 보내드려요. 여러 지역은 일감 마스터에서 받을 수 있어요.'
             : '고른 지역의 새 낙찰을 매일 아침 한 통으로 보내드려요. 여러 지역을 고를 수 있어요.'));
    box.appendChild(l);
    var chips = el('div', 'chips rgchips'); chips.setAttribute('role', 'group'); chips.setAttribute('aria-label', '알림 받을 지역');
    ['서울', '경기', '인천', '강원', '충북', '충남', '대전', '세종', '전북', '광주·전남', '경북', '대구', '경남', '부산', '울산', '제주'].forEach(function (g) {
      var b = el('button', 'chip', g); b.type = 'button';
      b.setAttribute('aria-pressed', String(RG.indexOf(g) > -1));
      b.addEventListener('click', function () {
        var i = RG.indexOf(g);
        if (i > -1) RG.splice(i, 1);
        else if (RG.length >= cap) {
          if (free) { var m = box.querySelector('.rgfull'); if (!m) { m = el('div', 'rgfull'); box.appendChild(m); }
            m.textContent = ''; m.appendChild(document.createTextNode('지역은 1곳까지 받을 수 있어요. ')); var pb = el('button', 'lo', '일감 마스터 보기'); pb.type = 'button'; pb.addEventListener('click', function () { location.href = 'pro.html'; }); m.appendChild(pb); }
          return;
        } else RG.push(g);
        rgSave(); cloudPush(); render();
      });
      chips.appendChild(b);
    });
    box.appendChild(chips);
    return box;
  }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function money(n) {
    if (!n) return '-';
    var eok = n / 1e8;
    if (eok >= 10000) return (eok / 1e4).toFixed(1) + '조';
    if (eok >= 1) return (eok >= 100 ? Math.round(eok).toLocaleString('ko-KR') : eok.toFixed(1)) + '억';
    return Math.round(n / 1e4).toLocaleString('ko-KR') + '만';
  }
  function dshort(d) { return d ? d.slice(5).replace('-', '.') : ''; }

  function ago(days) {
    var d = new Date(S.maxD + 'T00:00:00'); d.setDate(d.getDate() - days);
    return d.toISOString().slice(0, 10);
  }
  var AMTR = [['1천만 원 미만', 0, 1e7], ['1천만~5천만', 1e7, 5e7], ['5천만~1억', 5e7, 1e8], ['1억~5억', 1e8, 5e8], ['5억~10억', 5e8, 1e9], ['10억 이상', 1e9, 1e18]];
  function filtered(skip) {
    var q = S.q.trim().toLowerCase();
    var from = '';
    if (S.tab === 'win' && S.maxD && !S.cs && skip !== 'cs') from = S.period === 'last' ? S.maxD : S.period === 'd3' ? ago(2) : S.period === 'week' ? ago(6) : '';
    return S.items.filter(function (r) {
      if (from && (r.d || '') < from) return false;
      if (skip === 'all') return true;
      if (skip !== 'cs' && S.cs && (S.cs === 'has' ? !r.cs : (r.cs || '').slice(0, 7) !== S.cs)) return false;
      if (skip !== 'region' && S.regions.length && S.regions.indexOf(r.rg || '미분류') < 0) return false;
      if (skip !== 'kind' && S.kinds.length && S.kinds.indexOf(r.cat) < 0) return false;
      if (skip !== 'amt' && S.amts.length && !S.amts.some(function (i) { return (r.amt || 0) >= AMTR[i][1] && (r.amt || 0) < AMTR[i][2]; })) return false;
      if (q && (r.nm + ' ' + r.co + ' ' + r.dm).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
  }

  var IC = { ask: '<rect x="3" y="9" width="18" height="4" rx="1"/><path d="M5 13v7M19 13v7M7 9V5h10v4"/>', buy: '<path d="M3 8l9-5 9 5v8l-9 5-9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>', news: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 9h8M8 12.5h8M8 16h5"/>', home: '<rect x="5" y="3" width="14" height="18" rx="1.5"/><path d="M9 8h2M13 8h2M9 12h2M13 12h2M10 21v-4h4v4"/>', cs: '<path d="M4 13v-1a8 8 0 0 1 16 0v1"/><rect x="3" y="13" width="4" height="6" rx="1.5"/><rect x="17" y="13" width="4" height="6" rx="1.5"/><path d="M19 19c0 1.5-2 2.5-5 2.5"/>', win: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18"/>', st: '<path d="M5 20v-7M12 20V5M19 20V10"/>', wl: '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z"/>', sell: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.2"/>', need: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l5 5"/>', about: '<rect x="5" y="3" width="14" height="18" rx="1.5"/><path d="M9 8h2M13 8h2M9 12h2M13 12h2M10 21v-4h4v4"/>' };
  function renderGnb() {
    var g = $('gnb'); g.textContent = '';
    TABS.forEach(function (t) {
      var b, ic = IC[t.id] || '';
      if (t.hidden) return;
      if (t.cs) { b = el('button', null, t.label); b.type = 'button'; b.setAttribute('data-cs', '1'); }
      else if (t.buy) { b = el('button', null, t.label); b.type = 'button'; b.setAttribute('data-buy', t.buy); }
      else if (t.href) { b = el('a', 'tablink', t.label); b.href = t.href; }
      else {
        b = el('button', t.ready ? null : 'soonTab', t.label);
        if (t.id === 'wl') { b.textContent = '관심업체'; if (wlCount()) b.appendChild(el('i', 'cnt', String(wlCount()))); ['pointerenter', 'focus'].forEach(function (ev) { b.addEventListener(ev, function () { if (S.partial) loadFull(); }, { passive: true }); }); }
        b.type = 'button';
        b.setAttribute('aria-current', String(S.tab === t.id || (t.id === 'win' && S.tab === 'co')));
        b.addEventListener('click', function () { var was = S.tab; S.tab = t.id; S.shown = PAGE; goHist(t.id); render(); if (was === 'home' || t.id === 'home') window.scrollTo(0, 0); });
      }
      
      b.setAttribute('data-tab', t.id);
      if (t.desc) b.title = t.desc;
      if (ic) { var sp = el('span', 'em'); sp.setAttribute('aria-hidden', 'true'); sp.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + ic + '</svg>'; b.insertBefore(sp, b.firstChild); }
      g.appendChild(b);
    });
  }

  // 메뉴는 처음에 한 번만 만들고, 이후에는 현재 위치 표시만 바꿉니다 (탭을 옮길 때 메뉴가 깜빡이지 않게)
  function syncGnb() {
    var g = $('gnb');
    if (g.getAttribute('data-ok') !== '1') { renderGnb(); g.setAttribute('data-ok', '1'); return; }
    var kids = g.children;
    for (var i = 0; i < kids.length; i++) {
      var k = kids[i], id = k.getAttribute('data-tab');
      if (!id) continue;
      if (k.hasAttribute('aria-current')) k.setAttribute('aria-current', String(S.tab === id || (id === 'win' && S.tab === 'co')));
      if (id === 'wl') { var n = wlCount(), c = k.querySelector('.cnt'); if (n) { if (!c) { c = el('i', 'cnt'); k.appendChild(c); } c.textContent = String(n); } else if (c) c.remove(); }
    }
  }

  function fillSelect(sel, values, cur) {
    sel.textContent = '';
    values.forEach(function (v) {
      var o = el('option', null, v); o.value = v; if (v === cur) o.selected = true; sel.appendChild(o);
    });
  }

  var CATMAP = [['조경','조경'],['전기','전기'],['토목','토목'],['건축','건축'],['정보통신','정보통신'],['소방','소방'],['기계설비','기계설비'],['산림','산림'],['국유림','산림'],['국가유산','건축'],['실내건축','건축'],['도장','건축'],['금속창호','건축'],['철근','건축'],['지반조성','토목'],['상ㆍ하수도','토목'],['구조물해체','건축'],['석면','건축'],['승강기','기계설비']];
  var CATRULE = [['조경',/조경|식재|수목|공원|녹지|정원|놀이시설|화단|가로수|생태/],['소방',/소방|스프링클러|화재/],['전기',/전기|수배전|변전|조명|가로등|배전|태양광|발전/],['정보통신',/통신|CCTV|방송|전산|네트워크|정보화|관제|무선/],['기계설비',/기계설비|냉난방|보일러|가스|공조|급배수|환기|배관|에어컨|냉동|승강기/],['산림',/산림|숲|임도|산불|조림|사방|산지/],['토목',/도로|교량|하천|포장|토목|배수|하수|상수|옹벽|제방|준설|정비|급수|관로|농로|수로|터널|항만|매립|보도|도시계획|구거|저수|우수/],['건축',/건축|신축|증축|리모델링|개축|보수|지붕|방수|도장|외벽|창호|인테리어|실내|해체|철거|내진|어린이집|학교|청사|회관|체육관|경로당|화장실|주택|건물|시설/]];
  var CATORDER = ['건축','토목','조경','전기','조명','분전반','소방','정보통신','기계설비','산림','기타'];
  function catOf(r) {
    var k = r.kind || '', i, nm0 = r.nm || '';
    if (/분전반|배전반|수배전|MCC|제어반|큐비클/.test(nm0)) return '분전반';
    if (/조명|LED|엘이디|가로등|보안등|투광등|등기구/.test(nm0)) return '조명';
    for (i = 0; i < CATMAP.length; i++) if (k.indexOf(CATMAP[i][0]) >= 0) return CATMAP[i][1];
    var t = r.nm || '';
    for (i = 0; i < CATRULE.length; i++) if (CATRULE[i][1].test(t)) return CATRULE[i][0];
    return '기타';
  }

  function uniq(key) {
    var m = {};
    S.items.forEach(function (r) { if (r[key]) m[r[key]] = (m[r[key]] || 0) + 1; });
    if (key === 'rg') { var RO = ['서울', '경기', '인천', '강원', '충북', '충남', '대전', '세종', '전북', '광주·전남', '경북', '대구', '경남', '부산', '울산', '제주', '미분류']; return RO.filter(function (g) { return m[g]; }).concat(Object.keys(m).filter(function (g) { return RO.indexOf(g) < 0; })); }
    return Object.keys(m).sort(function (a, b) { return m[b] - m[a]; });
  }

  function syncSel() {
    $('fRegion').value = S.regions.length === 1 ? S.regions[0] : '전체';
    $('fKind').value = S.kinds.length === 1 ? S.kinds[0] : '전체';
  }
  var FOPEN = '';
  document.addEventListener('click', function (e) { if (FOPEN && e.target.isConnected && !e.target.closest('#regionChips')) { FOPEN = ''; renderChips(); } });
  document.addEventListener('keydown', function (e) { if (FOPEN && e.key === 'Escape') { FOPEN = ''; renderChips(); } });
  function chipRow(box, label, items, onPick) {
    var row = el('div', 'frow' + (FOPEN === label ? ' open' : ''));
    var sel = items.filter(function (it) { return it.on && it.v !== '' && it.v !== -1; });
    if (sel.length) row.classList.add('has');
    var fb = el('button', 'fl'); fb.type = 'button'; fb.setAttribute('aria-expanded', String(FOPEN === label));
    fb.appendChild(el('span', 'fk', label));
    fb.appendChild(el('b', null, sel.length ? sel[0].t + (sel.length > 1 ? ' 외 ' + (sel.length - 1) : '') : '전체'));
    fb.addEventListener('click', function () { FOPEN = FOPEN === label ? '' : label; renderChips(); });
    row.appendChild(fb);
    var cs = el('div', 'chips');
    items.forEach(function (it) {
      var b = el('button', 'chip'); b.type = 'button';
      b.appendChild(document.createTextNode(it.t));
      if (it.n != null) { var nn = el('i', 'n', it.n.toLocaleString('ko-KR')); if (it.m != null) nn.style.minWidth = Math.max(String(it.m.toLocaleString('ko-KR')).length, String(it.n.toLocaleString('ko-KR')).length) + 'ch'; b.appendChild(nn); }
      b.setAttribute('aria-pressed', String(!!it.on));
      b.addEventListener('click', function () { S.shown = PAGE; onPick(it); syncSel(); render(); });
      cs.appendChild(b);
    });
    row.appendChild(cs); box.appendChild(row);
  }
  function toggle(arr, v) { if (v === '' || v === -1) return []; var i = arr.indexOf(v); return i >= 0 ? arr.filter(function (x) { return x !== v; }) : arr.concat([v]); }
  function count(list, fn) { var m = {}; list.forEach(function (r) { var k = fn(r); m[k] = (m[k] || 0) + 1; }); return m; }
  function renderChips() {
    var box = $('regionChips'); box.textContent = '';
    var base = S.items.length ? filtered('region') : [];
    var rc = count(base, function (r) { return r.rg || '미분류'; });
    var all = S.items.length ? filtered('all') : [], rcA = count(all, function (r) { return r.rg || '미분류'; });
    var RO = ['서울', '경기', '인천', '강원', '충북', '충남', '대전', '세종', '전북', '광주·전남', '경북', '대구', '경남', '부산', '울산', '제주', '미분류'];
    var regs = RO.filter(function (g) { return g !== '미분류' || rcA[g] != null; }).concat(Object.keys(rcA).filter(function (g) { return RO.indexOf(g) < 0; }));
    var rgItem = function (g) { return { t: g, n: rc[g] || 0, m: rcA[g], on: S.regions.indexOf(g) >= 0, v: g }; };
    chipRow(box, '지역', [{ t: '전체', n: base.length, m: all.length, on: !S.regions.length, v: '' }].concat(regs.filter(function (g) { return g === '서울'; }).map(rgItem), regs.filter(function (g) { return g !== '서울'; }).map(rgItem)), function (it) { S.regions = toggle(S.regions, it.v); });
    if (S.tab === 'st') return;
    var kb = filtered('kind'), kc = count(kb, function (r) { return r.cat; }), kcA = count(all, function (r) { return r.cat; });
    chipRow(box, '공종', [{ t: '전체', n: kb.length, m: all.length, on: !S.kinds.length, v: '' }].concat(CATORDER.map(function (c) { return { t: c, n: kc[c] || 0, m: kcA[c] || 0, on: S.kinds.indexOf(c) >= 0, v: c }; })), function (it) {
      if (!it.v) { S.kinds = []; return; }
      S.kinds = toggle(S.kinds, it.v);
    });
    var ab = filtered('amt');
    chipRow(box, '금액대', [{ t: '전체', n: ab.length, m: all.length, on: !S.amts.length, v: -1 }].concat(AMTR.map(function (x, i) { return { t: x[0], m: all.filter(function (r) { return (r.amt || 0) >= x[1] && (r.amt || 0) < x[2]; }).length, n: ab.filter(function (r) { return (r.amt || 0) >= x[1] && (r.amt || 0) < x[2]; }).length, on: S.amts.indexOf(i) >= 0, v: i }; })), function (it) { S.amts = toggle(S.amts, it.v); });
    if (S.tab === 'win') {
      // 착공 월: 이번 달부터 6개월, 고르면 착공 빠른 순
      var cb = filtered('cs'), cm = count(cb.filter(function (r) { return r.cs; }), function (r) { return r.cs.slice(0, 7); });
      var now = new Date(Date.now() + 9 * 36e5), yy = now.getUTCFullYear(), mm = now.getUTCMonth(), ms = [];
      for (var k = 0; k < 6; k++) { var dt = new Date(Date.UTC(yy, mm + k, 1)), key = dt.toISOString().slice(0, 7); ms.push({ t: (dt.getUTCFullYear() !== yy ? String(dt.getUTCFullYear()).slice(2) + '년 ' : '') + (dt.getUTCMonth() + 1) + '월', n: cm[key] || 0, on: S.cs === key, v: key }); }
      chipRow(box, '착공', [{ t: '전체', n: null, on: !S.cs, v: '' }].concat(ms.filter(function (x, i) { return i === 0 || x.n > 0 || x.on; })), function (it) {
        S.cs = (it.v && S.cs !== it.v) ? it.v : '';
        if (S.cs) { S.sort = 'cs'; } else if (S.sort === 'cs') S.sort = 'd';
        if ($('fSort')) $('fSort').value = S.sort;
      });
    }
    {
      // 자리는 항상 잡아 두고 보이기만 바꿉니다 (조건을 고를 때 아래 칸이 밀리지 않게)
      var on = !!(S.regions.length || S.kinds.length || S.amts.length || S.cs);
      var rs = el('button', 'frs', '조건 모두 지우기'); rs.type = 'button';
      if (!on) { rs.style.visibility = 'hidden'; rs.tabIndex = -1; rs.setAttribute('aria-hidden', 'true'); }
      rs.addEventListener('click', function () { S.regions = []; S.kinds = []; S.amts = []; if (S.cs) { S.cs = ''; if (S.sort === 'cs') { S.sort = 'd'; if ($('fSort')) $('fSort').value = 'd'; } } S.shown = PAGE; syncSel(); render(); });
      box.appendChild(rs);
    }
  }

  function act(r) {
    var body = '현장: ' + r.nm + '\n지역: ' + (r.rg || '') + (r.kind ? ' · ' + r.kind : '') + '\n';
    var a = el('a', 'act', '이 현장으로 글쓰기');
    a.href = 'market/?type=sell&title=' + encodeURIComponent(r.nm.slice(0, 70)) + '&body=' + encodeURIComponent(body);
    return a;
  }

  // 가입 유도용 열람 제한(비회원). 토스 승인 전에는 GATE.on = false 로 꺼 둡니다. 숫자는 반응을 보고 조절합니다.
  var GATE = { on: false, guestList: 20, guestCo: 3 };
  function isGuest() { return !curEmail(); }
  function gateCo(biz) {
    if (!GATE.on || !isGuest()) return true;
    var k = 'ig_co_' + new Date().toISOString().slice(0, 10), a = [];
    try { a = JSON.parse(localStorage.getItem(k) || '[]'); } catch (e) {}
    if (a.indexOf(biz) > -1) return true;
    if (a.length >= GATE.guestCo) { openLogin('signup'); return false; }
    a.push(biz); try { localStorage.setItem(k, JSON.stringify(a)); } catch (e) {}
    return true;
  }
  function renderWin(list) {
    var board = $('board'); board.textContent = '';
    if (!list.length) { board.appendChild(el('div', 'empty', '조건에 맞는 낙찰이 없어요. 지역이나 검색어를 바꿔 보세요.')); return; }
    var hd = el('div', 'hd');
    ['지역', '분야', '현장명 · 낙찰 업체 · 발주처 (누르면 연락처 · 내역서)', '낙찰 금액'].forEach(function (t, i) {
      var s = el('span', null, t); if (i === 3) s.style.textAlign = 'right'; hd.appendChild(s);
    });
    board.appendChild(hd);
    var gated = document.documentElement.classList.contains('iggate'), PV = 10;
    var cap = (GATE.on && isGuest()) ? Math.min(S.shown, GATE.guestList) : S.shown;
    list.slice(0, cap).forEach(function (r, ri) {
      if (gated && ri === PV) { var gk = el('div', 'iggt'); gk.innerHTML = '<button type="button"><b></b><span>가입하면 7일, 연락처·내역서까지 일감 마스터 그대로</span><i>가입하기</i></button>'; gk.querySelector('b').textContent = '남은 현장 ' + Math.max(0, list.length - PV).toLocaleString('ko-KR') + '곳, 한눈에'; board.appendChild(gk); }
      var row = el('div', 'row' + (gated && ri < PV ? ' pv' : ''));
      row.appendChild(el('span', 'rg', r.rg || '-'));
      row.appendChild(el('span', 'kd', r.cat || ''));
      var nm = el('div', 'nm'), mem = !!curEmail() || ri < PV;
      var tt = el('div', 'tt'); tt.appendChild(mem ? document.createTextNode(r.nm) : lockSplit(r.nm)); nm.appendChild(tt);
      var sub = el('div', 'sub');
      var sm2 = el('small', 'dm'); if (mem) sm2.textContent = r.dm; else sm2.appendChild(lockSplit(r.dm));
      var src = r.u;
      if (!src && /^[A-Z0-9]+-\d{3}$/.test(r.id || '')) {
        var pr = r.id.split('-');
        src = 'https://www.g2b.go.kr/link/PNPE027_01/single/?bidPbancNo=' + pr[0] + '&bidPbancOrd=' + pr[1];
      }
      var wn = el('div', 'wn');
      wn.appendChild(el('span', 'wlab', r.s === '낙찰예정' ? '낙찰 예정' : '낙찰'));
      wn.appendChild(el('b', null, r.co));
      wn.appendChild(starBtn(r.co, r.b));
      sub.appendChild(wn); sub.appendChild(sm2); nm.appendChild(sub);
      if (r.cs || r.cc) { var ct = el('small', 'ctr'); var yy = String(new Date().getFullYear()), md = function (s) { return s ? (s.slice(0, 4) !== yy ? s.slice(2, 4) + '년 ' : '') + (+s.slice(5, 7)) + '월 ' + (+s.slice(8, 10)) + '일' : ''; };
        ct.textContent = (r.cs ? '착공 ' + md(r.cs) + (r.ce ? ' · 준공 ' + md(r.ce) : '') : '') + (r.cc ? (r.cs ? ' · ' : '') + (r.cc !== r.co ? '계약 ' + r.cc : '계약 체결') : ''); sub.appendChild(ct); }
      row.appendChild(nm);
      var am = el('div', 'am', money(r.amt));
      am.appendChild(el('small', null, dshort(r.d) + (r.np ? ' · ' + r.np + '개사 참여' : '')));
      row.appendChild(am);
      var hasBz = !!r.b; if (!hasBz) S.items.forEach(function (x) { if (x.co === r.co && x.b) hasBz = true; });
      if (hasBz) { row.classList.add('click'); row.tabIndex = 0; row.setAttribute('role', 'button'); row.setAttribute('aria-label', r.co + ' 업체 정보 보기'); }
      var openCo = function () {
        var bz = r.b || ''; if (!bz) S.items.forEach(function (x) { if (x.co === r.co && x.b) bz = x.b; });
        if (bz && gateCo(bz)) openShare({ co: r.co, biz: bz });
      };
      row.classList.add('click'); row.tabIndex = 0; row.setAttribute('role', 'button'); row.setAttribute('aria-label', r.nm + ' 현장 정보 보기');
      var openHj = function () { var bz = r.b || ''; if (!bz) S.items.forEach(function (x) { if (x.co === r.co && x.b) bz = x.b; }); if (bz && !gateCo(bz)) return; openSite(r, bz, openCo); };
      row.addEventListener('click', function (e) { if (e.target.closest('button,a')) return; openHj(); });
      row.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && e.target === row) { e.preventDefault(); openHj(); } });
      board.appendChild(row);
      if (ri === 5 && isGuest()) {
        var gr = S.regions.length === 1 ? S.regions[0] : '';
        var mk = el('div', 'nca');
        var tx = el('div', 'nct'); tx.appendChild(el('b', null, (gr || '내 지역') + '에 새 낙찰이 나면, 아침마다 메일로'));
        tx.appendChild(el('span', null, '지역을 정해 두면 그 지역 소식만 보내 드려요.'));
        var mb = el('button', null, '알림 받아보기'); mb.type = 'button';
        mb.addEventListener('click', function () { if (gr && !RG.length) { RG.push(gr); rgSave(); } openLogin('signup'); });
        mk.appendChild(tx); mk.appendChild(mb); board.appendChild(mk);
      }
    });
    if (GATE.on && isGuest() && list.length > cap) {
      var lk = el('div', 'more'); lk.appendChild(el('span', 'mt', (list.length - cap).toLocaleString('ko-KR') + '건이 더 있어요')); var lb = el('button', null, '가입하기'); lb.type = 'button';
      lb.addEventListener('click', function () { openLogin('signup'); }); lk.appendChild(lb); board.appendChild(lk);
    } else if (list.length > S.shown) {
      var m = el('div', 'more'); var b = el('button', null, '더 보기 (' + (list.length - S.shown) + '건 남음)'); b.type = 'button';
      b.addEventListener('click', function () { S.shown += PAGE; render(); });
      m.appendChild(b); board.appendChild(m);
    }
  }

  function fmtBiz(b) { b = (b || '').replace(/\D/g, ''); return b.length === 10 ? b.slice(0, 3) + '-' + b.slice(3, 5) + '-' + b.slice(5) : b; }
  function srcOf(r) {
    var u = r.u;
    if (!u && /^[A-Z0-9]+-\d{3}$/.test(r.id || '')) { var p = r.id.split('-'); u = 'https://www.g2b.go.kr/link/PNPE027_01/single/?bidPbancNo=' + p[0] + '&bidPbancOrd=' + p[1]; }
    return u && /^https:\/\/([a-z0-9.-]+\.)?g2b\.go\.kr\//.test(u) ? u : '';
  }
  window.IGOpenCo = function (c) { if (gateCo(c.biz)) openShare(c); };
  /* 낙찰 현장을 누르면: 현장 요약 · 낙찰 업체(이름·전화·주소) · 입찰공고 첨부파일(내역서 먼저)을 떠 있는 창으로 */
  var BFC = {}, CTC = {}, NXC = {}, SJC = {}, SJS = null;
  function bfKind(n) { return /내역/.test(n) ? '내역서' : /공고/.test(n) ? '공고서' : /시방/.test(n) ? '시방서' : /도면/.test(n) ? '도면' : /자재/.test(n) ? '자재' : /현장설명|현설/.test(n) ? '현장설명' : '기타'; }
  function openSite(r, bz, openCo) {
    var d = $('hj');
    if (!d) {
      d = document.createElement('dialog'); d.id = 'hj'; d.setAttribute('aria-label', '현장 정보');
      d.innerHTML = '<div class="lh"><h3></h3><button type="button" class="x" aria-label="닫기">×</button></div><div class="bd"></div>';
      document.body.appendChild(d);
      d.querySelector('.x').addEventListener('click', function () { d.close(); });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && d.open) d.close(); });
      var lh = d.querySelector('.lh'), sx, sy, ox, oy, mv = false;
      lh.addEventListener('pointerdown', function (e) { if (e.target.closest('button')) return; var q = d.getBoundingClientRect(); d.style.transform = 'none'; d.style.left = q.left + 'px'; d.style.top = q.top + 'px'; sx = e.clientX; sy = e.clientY; ox = q.left; oy = q.top; mv = true; lh.setPointerCapture(e.pointerId); });
      lh.addEventListener('pointermove', function (e) { if (!mv) return; d.style.left = Math.min(Math.max(ox + e.clientX - sx, 60 - d.offsetWidth), innerWidth - 60) + 'px'; d.style.top = Math.min(Math.max(oy + e.clientY - sy, 0), innerHeight - 56) + 'px'; });
      lh.addEventListener('pointerup', function () { mv = false; });
    }
    var bd = d.querySelector('.bd'); bd.textContent = ''; d.querySelector('h3').textContent = r.nm || '';
    var md = function (s) { return s ? s.slice(0, 4) + '년 ' + (+s.slice(5, 7)) + '월 ' + (+s.slice(8, 10)) + '일' : ''; };
    var sm = el('div', 'hjs');
    [['발주처', r.dm], ['지역 · 분야', [r.rg, r.cat || r.kind].filter(Boolean).join(' · ')], ['낙찰 금액', money(r.amt) + (r.rate ? ' (' + r.rate + '%)' : '')], ['낙찰일', md(r.d)], ['착공', md(r.cs)], ['준공', md(r.ce)]].forEach(function (x) {
      if (!x[1]) return; var l = el('div', 'l'); l.appendChild(el('span', null, x[0])); l.appendChild(el('b', null, x[1])); sm.appendChild(l); });
    var cc = el('section', 'hjc'); cc.appendChild(el('h4', null, '낙찰 업체'));
    var guest = isGuest();
    var nl = el('div', 'l'); nl.appendChild(el('span', null, '업체명')); nl.appendChild(el('b', null, r.co || '')); cc.appendChild(nl);
    if (r.cc && r.cc !== r.co) { var kl = el('div', 'l'); kl.appendChild(el('span', null, '계약 업체')); kl.appendChild(el('b', null, r.cc)); cc.appendChild(kl); }
    /* 전화·주소 두 줄은 처음부터 자리를 잡아 두고 안의 내용만 바꿉니다(늦게 떠도 화면이 밀리지 않게) */
    var mkRow = function (k) { var l = el('div', 'l'); l.appendChild(el('span', null, k)); var v = el('div', 'v'); l.appendChild(v); cc.appendChild(l); return v; };
    var vT = mkRow('대표 전화'), vA = mkRow('주소');
    var put = function (v, node, cp) { v.textContent = ''; v.appendChild(node); if (cp) v.appendChild(copyBtn(cp)); };
    var lockBtn = function (label, fn) { var g = el('button', 'lk', label); g.type = 'button'; g.addEventListener('click', fn); return g; };
    var none = function () { return el('b', 'na', '조달청 등록 정보 없음'); };
    var paintQ = function (q) {
      var ct = q && q.contacts && q.contacts[bz];
      if (ct) {
        if (ct.t) { var a2 = el('a', null, ct.t); a2.href = 'tel:' + ct.t.replace(/[^0-9+]/g, ''); put(vT, a2, ct.t); } else put(vT, none());
        var ad = (ct.a || '').replace(/\s*\(\s*\)\s*/g, ' ').replace(/-0(?=\s|\(|$)/g, '').replace(/\s+/g, ' ').trim();
        if (ad) put(vA, el('b', null, ad), ad); else put(vA, none());
      } else if (q && (q.locked || []).indexOf(bz) >= 0) {
        var left = q.tier === 'free' && q.limit ? Math.max(0, q.limit - (q.used || 0)) : 0;
        if (left > 0) { var op = function () { loadCt(true).then(paintQ); }; put(vT, lockBtn('전화 보기 · 가입 선물 ' + left + '곳 남음', op)); put(vA, lockBtn('주소 보기 · 가입 선물 ' + left + '곳 남음', op)); }
        else { var gp = function () { location.href = 'pro.html'; }; put(vT, lockBtn('일감 마스터에서 확인해요', gp)); put(vA, lockBtn('일감 마스터에서 확인해요', gp)); }
      } else if (q) { put(vT, none()); put(vA, none()); }
      else { var oc = function () { d.close(); openCo(); }; put(vT, lockBtn('업체 정보 창에서 보기', oc)); put(vA, lockBtn('업체 정보 창에서 보기', oc)); }
    };
    var loadCt = function (want) {
      if (!want && CTC[bz]) return Promise.resolve(CTC[bz]);
      var A = window.IGAUTH, dev = ''; try { dev = localStorage.getItem('ig_dev') || ''; } catch (x) {}
      return (A && A.token ? A.token() : Promise.reject()).then(function (tk) {
        return fetch('https://ilgam-pay.newntguy.workers.dev/contacts', { method: 'POST', headers: { 'Authorization': 'Bearer ' + tk, 'Content-Type': 'application/json' }, body: JSON.stringify({ bizs: [bz], open: !!want, dev: dev }) }).then(function (x) { return x.json(); });
      }).then(function (q) { if (!q || !q.ok) throw 0; if (q.contacts && q.contacts[bz]) CTC[bz] = q; return q; }).catch(function () { return null; });
    };
    var pCt;
    if (guest) { var jn = function () { d.close(); openLogin('signup'); }; put(vT, lockBtn('가입하면 7일 동안 바로', jn)); put(vA, lockBtn('가입하면 7일 동안 바로', jn)); pCt = Promise.resolve(); }
    else if (!bz) { put(vT, none()); put(vA, none()); pCt = Promise.resolve(); }
    else { put(vT, el('b', 'sk', '000-0000-0000')); put(vA, el('b', 'sk', '주소를 불러오고 있습니다')); pCt = loadCt(false).then(paintQ); }
    if (bz) { var mo = el('button', 'more', '이 업체 낙찰 이력 · 등록 품목 보기'); mo.type = 'button'; mo.addEventListener('click', function () { d.close(); openCo(); }); cc.appendChild(mo); }
    bd.appendChild(cc);
    /* 낙찰 분석: 이 현장의 사정률·1순위 투찰률·참여 업체 수 + 같은 발주처 흐름 + 전국 사정률 분포 */
    var an = el('section', 'hja'); an.appendChild(el('h4', null, '낙찰 분석')); bd.appendChild(an);
    var anBody = el('div', 'anb'); an.appendChild(anBody);
    if (guest) { an.classList.add('lock'); var aj = el('button', 'more', '가입하면 7일 동안 사정률·투찰률 분석까지'); aj.type = 'button'; aj.addEventListener('click', function () { d.close(); openLogin('signup'); }); an.appendChild(aj); }
    var num = function (v) { var x = parseFloat(v); return isFinite(x) ? x : null; };
    var med = function (a) { if (!a.length) return null; var s = a.slice().sort(function (x, y) { return x - y; }); return s[Math.floor(s.length / 2)]; };
    var pct = function (a, q) { var s = a.slice().sort(function (x, y) { return x - y; }); return s[Math.min(s.length - 1, Math.floor(q * s.length))]; };
    var kv = function (k, v, sub) { var l = el('div', 'l'); l.appendChild(el('span', null, k)); var b = el('b', null, v); l.appendChild(b); if (sub) l.appendChild(el('small', null, sub)); return l; };
    var paintAn = function (sj, st) {
      anBody.textContent = '';
      var me = el('div', 'ang'); anBody.appendChild(me);
      var rt = num(r.rate), np = num(r.np), sr = null;
      if (sj) { sr = sj[1] / sj[0] * 100; me.appendChild(kv('사정률', sr.toFixed(3) + '%', '기초금액 ' + money(sj[0]) + ' → 예정가격 ' + money(sj[1]))); }
      if (rt) me.appendChild(kv('1순위 투찰률', rt.toFixed(3) + '%', '예정가격 대비 낙찰 금액'));
      if (np) me.appendChild(kv('참여 업체', np.toLocaleString('ko-KR') + '곳', '이 공고에 투찰한 업체 수'));
      if (sj && sj[2] && sj[2].length) me.appendChild(kv('추첨된 예비가격', sj[2].join(' · ') + '번', '복수예비가격 15개 중'));
      // 같은 발주처 흐름 (지금 보고 있는 60일 자료 기준)
      var same = S.items.filter(function (x) { return x.dm && x.dm === r.dm && x.id !== r.id; });
      var rr = same.map(function (x) { return num(x.rate); }).filter(function (x) { return x && x > 70 && x < 105; });
      var nn = same.map(function (x) { return num(x.np); }).filter(function (x) { return x && x > 0; });
      var dmB = el('div', 'and'); anBody.appendChild(dmB);
      dmB.appendChild(el('b', 'ht', '같은 발주처 최근 낙찰 ' + same.length.toLocaleString('ko-KR') + '건'));
      if (rr.length >= 5) {
        dmB.appendChild(el('p', null, '1순위 투찰률은 ' + pct(rr, .1).toFixed(2) + '% ~ ' + pct(rr, .9).toFixed(2) + '% 사이, 가운데 값 ' + med(rr).toFixed(3) + '%'));
        if (nn.length >= 5) dmB.appendChild(el('p', null, '참여 업체는 보통 ' + Math.round(med(nn)).toLocaleString('ko-KR') + '곳 (' + Math.round(pct(nn, .1)) + '~' + Math.round(pct(nn, .9)) + '곳)'));
      } else dmB.appendChild(el('p', 'na', '이 발주처의 최근 낙찰이 ' + rr.length + '건이라 통계로 보기엔 적습니다.'));
      // 전국 사정률 분포
      if (st && st.bins && st.bins.length) {
        var W = 600, H = 120, P = 6, xs = st.bins.map(function (b) { return b[0]; }), mx = Math.max.apply(null, st.bins.map(function (b) { return b[1]; }));
        var x0 = 97, x1 = 103, bw = (W - P * 2) / ((x1 - x0) * 10);
        var svg = '<svg viewBox="0 0 ' + W + ' ' + (H + 22) + '" role="img" aria-label="전국 사정률 분포">';
        st.bins.forEach(function (b) { if (b[0] < x0 || b[0] > x1) return; var h = Math.max(1, b[1] / mx * H), x = P + (b[0] - x0) * 10 * bw; svg += '<rect x="' + x.toFixed(1) + '" y="' + (H - h).toFixed(1) + '" width="' + (bw - 1).toFixed(1) + '" height="' + h.toFixed(1) + '" fill="#cfe1d8"/>'; });
        if (sr) { var mxp = P + (sr - x0) * 10 * bw; svg += '<line x1="' + mxp.toFixed(1) + '" x2="' + mxp.toFixed(1) + '" y1="0" y2="' + H + '" stroke="#126352" stroke-width="3"/><text x="' + Math.min(W - 70, Math.max(4, mxp + 6)).toFixed(1) + '" y="14" font-size="14" font-weight="800" fill="#126352">이 현장 ' + sr.toFixed(2) + '%</text>'; }
        [97, 98, 99, 100, 101, 102, 103].forEach(function (v) { svg += '<text x="' + (P + (v - x0) * 10 * bw).toFixed(1) + '" y="' + (H + 18) + '" font-size="13" fill="#6b6f72" text-anchor="middle">' + v + '%</text>'; });
        svg += '</svg>';
        var dist = el('div', 'ans'); dist.appendChild(el('b', 'ht', '전국 사정률 분포 · 최근 6개월 ' + st.n.toLocaleString('ko-KR') + '건'));
        var box = el('div', 'svgw'); box.innerHTML = svg; dist.appendChild(box);
        dist.appendChild(el('p', 'note2', '사정률은 복수예비가격 추첨으로 정해져 미리 알 수 없습니다. 지난 자료의 분포일 뿐, 낙찰을 보장하지 않습니다.'));
        anBody.appendChild(dist);
      }
    };
    var sjKey = (r.id || '').split('-')[0], sjDg = (sjKey.replace(/\D/g, '') || '00').slice(-2);
    if (sjDg.length < 2) sjDg = ('0' + sjDg).slice(-2);
    var pSj = (SJC[sjDg] ? Promise.resolve(SJC[sjDg]) : fetch('/data/sj/' + sjDg + '.json').then(function (x) { return x.ok ? x.json() : {}; }).catch(function () { return {}; }).then(function (m) { SJC[sjDg] = m; return m; }));
    var pSs = (SJS ? Promise.resolve(SJS) : fetch('/data/sjstat.json').then(function (x) { return x.ok ? x.json() : null; }).catch(function () { return null; }).then(function (m) { SJS = m; return m; }));
    var pAn = Promise.all([pSj, pSs]).then(function (a) { paintAn(a[0] && a[0][sjKey], a[1]); });
    var fc = el('section', 'hjf'); var fh = el('h4', null, '입찰공고 첨부파일'); fc.appendChild(fh);
    var fb = el('div', 'fl'); fc.appendChild(fb); bd.appendChild(fc);
    sm.insertBefore(el('h4', null, '현장 정보'), sm.firstChild); bd.appendChild(sm);
    bd.appendChild(el('p', 'note', '※ 조달청(나라장터) 공개 자료입니다. 일감마켓은 거래 당사자가 아닙니다.'));
    var nxc = el('section', 'hjn'); nxc.hidden = true; bd.insertBefore(nxc, fc.nextSibling);
    var showNx = function (m) {
      var v = m && (m[key] || m['T' + key]); if (!v || !v.r || !v.r.length) return;
      var rows = v.r.filter(function (x) { return x[2] !== '인'; }); if (!rows.length) return;
      nxc.hidden = false; nxc.textContent = '';
      var h = el('h4', null, '내역서 주요 품목'); nxc.appendChild(h);
      nxc.appendChild(el('p', 'sub', '내역서 전체 ' + v.n + '개 품목 중 금액이 큰 ' + rows.length + '개입니다.'));
      var q = el('input', 'nxq'); q.type = 'search'; q.placeholder = '품목 찾기 (예: 컨테이너, 비계, 사무)'; if (!guest) nxc.appendChild(q);
      var tb = el('table', 'nxt'), sk = 'a', sd = -1, cols = [['품명 · 규격', 'n'], ['수량', 'q'], ['금액', 'a']];
      var fmtQ = function (x) { return (Math.round(x[3] * 100) / 100).toLocaleString('ko-KR') + (x[2] ? ' ' + x[2] : ''); };
      var fmtA = function (n) { return n ? (n >= 1e8 ? (Math.round(n / 1e7) / 10) + '억' : n >= 1e4 ? Math.round(n / 1e4).toLocaleString('ko-KR') + '만' : n.toLocaleString('ko-KR')) : '-'; };
      var draw = function () {
        tb.textContent = ''; var hr = el('tr');
        cols.forEach(function (c) { var th = el('th', c[1] === sk ? 'on' : null, c[0] + (c[1] === sk ? (sd < 0 ? ' ▼' : ' ▲') : '')); th.addEventListener('click', function () { if (sk === c[1]) sd = -sd; else { sk = c[1]; sd = c[1] === 'n' ? 1 : -1; } draw(); }); hr.appendChild(th); });
        tb.appendChild(hr);
        var w = (q.value || '').replace(/\s/g, '');
        var list = rows.filter(function (x) { return !w || (x[0] + x[1]).replace(/\s/g, '').indexOf(w) > -1; });
        list.sort(function (a, b) { var A = sk === 'n' ? a[0] : sk === 'q' ? a[3] : a[4], B = sk === 'n' ? b[0] : sk === 'q' ? b[3] : b[4]; return (A < B ? -1 : A > B ? 1 : 0) * sd; });
        list.forEach(function (x, i) {
          var tr = el('tr', guest && i >= 3 ? 'lk3' : null), t1 = el('td', 'n');
          t1.appendChild(el('b', null, x[0])); if (x[1]) t1.appendChild(el('small', null, x[1]));
          tr.appendChild(t1); tr.appendChild(el('td', 'q', fmtQ(x))); tr.appendChild(el('td', 'a', fmtA(x[4]))); tb.appendChild(tr);
        });
        if (!list.length) { var er = el('tr'), et = el('td', 'na', '찾는 품목이 없습니다.'); et.colSpan = 3; er.appendChild(et); tb.appendChild(er); }
      };
      q.addEventListener('input', draw); draw(); nxc.appendChild(tb);
      if (guest && rows.length > 3) { var gb = el('button', 'more', '가입하면 7일 동안 품목 ' + rows.length + '개 전부'); gb.type = 'button'; gb.addEventListener('click', function () { d.close(); openLogin('signup'); }); nxc.appendChild(gb); }
    };
    var key = r.id || '', dg = (key.split('-')[0].replace(/\D/g, '') || '00').slice(-2);
    if (dg.length < 2) dg = ('0' + dg).slice(-2);
    var show = function (m) {
      fb.textContent = ''; var fl = (m && (m[key] || m['T' + key])) || [];
      if (!fl.length) { fb.appendChild(el('p', 'na', '이 공고에 올라온 첨부파일이 없습니다.')); return; }
      fl = fl.slice().sort(function (a, b) { return (/내역/.test(a[0]) ? 0 : 1) - (/내역/.test(b[0]) ? 0 : 1); });
      fh.textContent = '입찰공고 첨부파일 ' + fl.length + '건';
      var tb = el('table'), th = el('tr'); ['문서구분', '파일명', ''].forEach(function (h) { th.appendChild(el('th', null, h)); }); tb.appendChild(th);
      fl.forEach(function (f) {
        var tr = el('tr', /내역/.test(f[0]) ? 'hl' : null), k = bfKind(f[0]);
        tr.appendChild(el('td', 'k', k)); var tn = el('td', 'n'); tn.appendChild(el('span', null, f[0])); tr.appendChild(tn);
        var td = el('td', 'g'), a3 = el('a', null, '받기');
        if (guest) { a3.href = '#'; a3.addEventListener('click', function (e) { e.preventDefault(); d.close(); openLogin('signup'); }); }
        else { a3.href = f[1]; a3.rel = 'noopener'; a3.setAttribute('download', ''); }
        td.appendChild(a3); tr.appendChild(td); tb.appendChild(tr); });
      fb.appendChild(tb);
    };
    var pBf = BFC[dg] ? Promise.resolve(BFC[dg]) : fetch('/data/bf/' + dg + '.json').then(function (x) { return x.ok ? x.json() : {}; }).catch(function () { return {}; }).then(function (m) { BFC[dg] = m; return m; });
    pBf.then(show);
    var pNx = NXC[dg] ? Promise.resolve(NXC[dg]) : fetch('/data/nx/' + dg + '.json').then(function (x) { return x.ok ? x.json() : {}; }).catch(function () { return {}; }).then(function (m) { NXC[dg] = m; return m; });
    pNx.then(showNx);
    var shown = false, go = function () { if (shown) return; shown = true; if (!d.open) d.show(); };
    Promise.all([pCt, pBf, pNx, pAn]).then(go, go); setTimeout(go, 1500);
  }
  function openShare(c, src) {
    var d = $('sh');
    if (!d) {
      d = document.createElement('dialog'); d.id = 'sh';
      d.innerHTML = '<div class="lh"><h3 id="shName"></h3><button type="button" class="cp" id="shCopy">링크 복사</button><button type="button" class="x" aria-label="닫기">×</button></div><iframe id="shFrame" title="업체 페이지"></iframe>';
      document.body.appendChild(d);
      d.querySelector('.x').addEventListener('click', function () { d.close(); });
      d.addEventListener('click', function (e) { if (e.target === d) d.close(); });
      $('shCopy').addEventListener('click', function () {
        var b = this, u = d.getAttribute('data-url');
        try { navigator.clipboard.writeText(u).then(function () { b.textContent = '복사됨'; setTimeout(function () { b.textContent = '링크 복사'; }, 1500); }); } catch (x) { b.textContent = '복사 실패'; }
      });
      window.addEventListener('message', function (e) {
        if (e.origin !== location.origin || !e.data || !e.data.ig) return;
        if (e.data.ig === 'join') { d.close(); openLogin('signup'); }
        else if (e.data.ig === 'pro') location.href = 'pro.html';
      });
    }
    var url = location.origin + '/c/' + c.biz + '/';
    d.setAttribute('data-url', url); $('shName').textContent = c.co || ''; $('shCopy').textContent = '링크 복사';
    $('shFrame').src = src || ('/c/' + c.biz + '/?embed=1'); $('shCopy').hidden = !!src; d.classList.toggle('doc', !!src);
    if (d.showModal) d.showModal(); else d.setAttribute('open', '');
  }
  function openDoc(title, href) {
    openShare({ biz: '', co: title }, href);
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href*="policy.html"]');
    if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey) return;
    e.preventDefault();
    var h = a.getAttribute('href'), t = /#refund/.test(h) ? '환불규정' : /#privacy/.test(h) ? '개인정보 처리방침' : '이용약관';
    openDoc(t, h);
  });
  function copyBtn(text) {
    var b = el('button', 'cp', '복사'); b.type = 'button';
    b.addEventListener('click', function (e) {
      e.stopPropagation();
      try { navigator.clipboard.writeText(text).then(function () { b.textContent = '복사됨'; setTimeout(function () { b.textContent = '복사'; }, 1500); }); } catch (x) { b.textContent = '복사 실패'; }
    });
    return b;
  }
  function lockSplit(t, wrap) {
    var f = document.createDocumentFragment(), w = String(t || '').trim().split(/\s+/);
    if (w.length < 2) { f.appendChild(el('span', 'mx', maskText(t))); return f; }
    var last = w.pop();
    f.appendChild(el('span', 'mx', maskText(w.join(' ')))); f.appendChild(document.createTextNode(' ' + last));
    return f;
  }
  function maskText(t) {
    return String(t || '').split(/\s+/).filter(Boolean).map(function (w) {
      var core = w.replace(/[()（）\[\],]/g, '');
      return core.length <= 1 ? '•' : core.charAt(0) + new Array(Math.min(core.length - 1, 5) + 1).join('•');
    }).join(' ');
  }
  function coDetail(c) {
    var A = window.IGAUTH, member = !!curEmail();
    var d = el('div', 'cdet');
    var tot = 0; c.rows.forEach(function (r) { tot += r.amt || 0; });
    var top = el('div', 'dtop');
    var sm = el('div', 'dsum');
    sm.appendChild(el('b', null, '낙찰 ' + c.rows.length + '건 · 합계 ' + money(tot)));
    top.appendChild(sm);
    if (c.biz) {
      var pg = el('button', 'sbtn', '업체 정보 보기'); pg.type = 'button';
      pg.addEventListener('click', function () { openShare(c); }); top.appendChild(pg);
    }
    d.appendChild(top);
    var tb = el('div', 'wlist');
    c.rows.slice(0, 8).forEach(function (r) {
      var w = el('div', 'wi');
      var l = el('div', 'wl');
      var site = el('div', 'wsite'); if (member) site.textContent = r.nm; else site.appendChild(lockSplit(r.nm)); l.appendChild(site);
      var sub = [r.dm, (r.rg || '') + (r.kind ? ' · ' + r.kind : '')].filter(Boolean);
      var ds = el('div', 'wsub'); var dm = el('span', null); if (member) dm.textContent = r.dm || ''; else dm.appendChild(lockSplit(r.dm)); if (r.dm) ds.appendChild(dm);
      ds.appendChild(document.createTextNode((r.dm ? '  ' : '') + (r.rg || '') + (r.kind ? ' · ' + r.kind : '')));
      l.appendChild(ds);
      w.appendChild(l);
      var rt = el('div', 'wr2'); rt.appendChild(el('b', null, money(r.amt))); rt.appendChild(el('small', null, dshort(r.d) + ' 낙찰')); w.appendChild(rt);
      tb.appendChild(w);
    });
    d.appendChild(tb);
    if (!member) {
      var cta = el('div', 'wcta');
      var t = el('span', null); t.innerHTML = LOCK_SVG; t.appendChild(document.createTextNode(' 가입하면 현장명과 발주처, 낙찰 업체를 볼 수 있어요'));
      cta.appendChild(t);
      var jb = el('button', 'go', '가입하기'); jb.type = 'button'; jb.addEventListener('click', function () { openLogin('signup'); });
      cta.appendChild(jb); d.appendChild(cta);
    }
    return d;
  }

  function renderCo(list, wl) {
    var board = $('board'); board.textContent = '';
    var by = {};
    list.forEach(function (r) {
      var c = by[r.co] || (by[r.co] = { co: r.co, n: 0, sum: 0, rg: {}, biz: '', rows: [] });
      c.n++; c.sum += r.amt || 0; c.rg[r.rg] = (c.rg[r.rg] || 0) + 1; c.rows.push(r);
      if (r.b) c.biz = r.b;
    });
    if (wl) Object.keys(WL).forEach(function (k) { if (!by[k]) by[k] = { co: k, n: 0, sum: 0, rg: {}, biz: WL[k].b || '', rows: [] }; });
    Object.keys(by).forEach(function (k) {
      var c = by[k]; var seen = (WL[k] && WL[k].seen) || '';
      c.fresh = WL[k] ? c.rows.filter(function (r) { return r.d > seen; }).length : 0;
    });
    var arr = Object.keys(by).map(function (k) {
      var c = by[k]; c.top = Object.keys(c.rg).sort(function (a, b) { return c.rg[b] - c.rg[a]; })[0] || '-'; return c;
    }).sort(function (a, b) { return wl ? (b.fresh - a.fresh || b.sum - a.sum) : (b.sum - a.sum); });
    if (!arr.length) {
      var em = el('div', 'soon');
      if (wl) {
        em.appendChild(el('b', null, '아직 담은 업체가 없어요.'));
        em.appendChild(el('p', null, '업체 이름 옆의 ☆를 누르면 여기에 모여요. 새 낙찰이 생기면 NEW로 알려 드려요.'));
        var go = el('button', 'btn', '낙찰 업체 둘러보기'); go.type = 'button';
        go.addEventListener('click', function () { S.tab = 'co'; S.shown = PAGE; goHist('co'); render(); });
        em.appendChild(go);
      } else em.appendChild(el('b', null, '조건에 맞는 업체가 없어요.'));
      board.appendChild(em); return 0;
    }
    var hd = el('div', 'chd');
    ['업체명', '주요 지역', '낙찰 건수', '낙찰 합계'].forEach(function (t, i) { var s = el('span', null, t); if (i === 3) s.style.textAlign = 'right'; hd.appendChild(s); });
    board.appendChild(hd);
    if (!wl && document.documentElement.classList.contains('iggate')) { var gk = el('div', 'iggt'); gk.innerHTML = '<button type="button"><b>가입하면 전부 보여요</b><span>현장명·발주처·낙찰 금액·낙찰 업체까지</span><i>가입하기</i></button>'; board.appendChild(gk); }
    arr.slice(0, S.shown).forEach(function (c) {
      var wrap = el('div', 'cwrap');
      var row = el('button', 'crow'); row.type = 'button';
      var open = S.openCo === c.co;
      row.setAttribute('aria-expanded', String(open));
      var nmc = el('span', 'nm', c.co);
      if (c.fresh) nmc.appendChild(el('span', 'new', 'NEW ' + c.fresh));
      row.appendChild(nmc);
      row.appendChild(el('span', 'kd c2', c.top));
      row.appendChild(el('span', 'co c3', c.n ? c.n + '건' : '낙찰 없음'));
      row.appendChild(el('span', 'am c4', money(c.sum)));
      row.addEventListener('click', function () { S.openCo = open ? '' : c.co; render(); });
      wrap.appendChild(row);
      wrap.appendChild(starBtn(c.co, c.biz, 'abs'));
      if (open) wrap.appendChild(coDetail(c));
      board.appendChild(wrap);
    });
    if (arr.length > S.shown) {
      var m = el('div', 'more'); var b = el('button', null, '더 보기 (' + (arr.length - S.shown) + '곳 남음)'); b.type = 'button';
      b.addEventListener('click', function () { S.shown += PAGE; render(); });
      m.appendChild(b); board.appendChild(m);
    }
    return arr.length;
  }


  // ---- 통계 ----
  var BANDS = [['전체 금액', 0, 1e18], ['1억 미만', 0, 1e8], ['1억~3억', 1e8, 3e8], ['3억~10억', 3e8, 1e9], ['10억~50억', 1e9, 5e9], ['50억 이상', 5e9, 1e18]];
  function quant(a, p) { if (!a.length) return 0; var i = (a.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i); return a[lo] + (a[hi] - a[lo]) * (i - lo); }
  function pct(n) { return n.toFixed(2) + '%'; }
  function scard(title, sub, wide) { var c = el('section', 'scard' + (wide ? ' wide' : '')); c.appendChild(el('h3', null, title)); if (sub) c.appendChild(el('p', 'ssub', sub)); return c; }
  function hbars(rows, fmt, onClick) {
    var box = el('div', 'hbars'), mx = rows.reduce(function (m, r) { return Math.max(m, r.v); }, 0) || 1;
    rows.forEach(function (r, i) {
      var row = el(onClick ? 'button' : 'div', 'hb'); if (onClick) { row.type = 'button'; row.addEventListener('click', function () { onClick(r); }); }
      row.appendChild(el('span', 'hn', (r.rank ? (i + 1) + '  ' : '') + r.k));
      var tr = el('span', 'tr'), f = el('i'); f.style.width = Math.max(2, r.v / mx * 100) + '%'; tr.appendChild(f); row.appendChild(tr);
      row.appendChild(el('span', 'hv', fmt(r))); box.appendChild(row);
    });
    return box;
  }
  function renderStats(list) {
    var board = $('board'); board.textContent = '';
    var b = BANDS[S.band];
    var inBand = list.filter(function (r) { return (r.amt || 0) >= b[1] && (r.amt || 0) < b[2]; });
    if (!inBand.length) { board.appendChild(el('div', 'empty', '조건에 맞는 낙찰이 없어요. 지역이나 금액대를 바꿔 보세요.')); return; }
    var rates = inBand.map(function (r) { return parseFloat(r.rate); }).filter(function (x) { return x >= 50 && x <= 110; }).sort(function (a, b2) { return a - b2; });
    var npA = inBand.map(function (r) { return parseInt(r.np, 10) || 0; }).filter(Boolean);
    var sum = inBand.reduce(function (a, r) { return a + (r.amt || 0); }, 0);
    var wrap = el('div', 'stats');

    // 금액대 선택
    var bar = el('div', 'bandbar'); bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', '금액대');
    BANDS.forEach(function (x, i) { var c = el('button', 'chip', x[0]); c.type = 'button'; c.setAttribute('aria-pressed', String(S.band === i)); c.addEventListener('click', function () { S.band = i; render(); }); bar.appendChild(c); });
    wrap.appendChild(bar);

    // 핵심 숫자
    var kp = el('div', 'kpis');
    [[inBand.length.toLocaleString('ko-KR') + '건', '낙찰'], [rates.length ? pct(quant(rates, .5)) : '-', '낙찰률 중앙값'], [npA.length ? Math.round(npA.reduce(function (a, x) { return a + x; }, 0) / npA.length).toLocaleString('ko-KR') + '개사' : '-', '평균 참여 업체'], [money(sum), '낙찰 금액 합계']].forEach(function (k) {
      var d = el('div', 'kpi'); d.appendChild(el('b', null, k[0])); d.appendChild(el('span', null, k[1])); kp.appendChild(d);
    });
    wrap.appendChild(kp);

    var grid = el('div', 'sgrid'); wrap.appendChild(grid);
    var colL = el('div', 'scol'), colR = el('div', 'scol');

    // 낙찰률 분포
    var h = scard('낙찰률 분포', rates.length ? '낙찰된 업체 중 절반이 ' + pct(quant(rates, .25)) + ' ~ ' + pct(quant(rates, .75)) + ' 사이에 썼어요.' : '낙찰률 자료가 없어요.', true);
    if (rates.length) {
      var LO = 86, HI = 96, STEP = .5, N = (HI - LO) / STEP, bins = []; for (var i = 0; i < N; i++) bins.push(0);
      var out = 0; rates.forEach(function (x) { if (x < LO || x >= HI) out++; else bins[Math.floor((x - LO) / STEP)]++; });
      var mx = Math.max.apply(null, bins) || 1, med = quant(rates, .5), p25 = quant(rates, .25), p75 = quant(rates, .75);
      var hist = el('div', 'hist');
      bins.forEach(function (c, i) {
        var from = LO + i * STEP, col = el('div', 'col'); var f = el('i'); f.style.height = Math.max(c ? 3 : 0, Math.sqrt(c / mx) * 100) + '%';
        if (from + STEP > p25 && from <= p75) f.className = 'mid';
        col.title = from.toFixed(1) + '~' + (from + STEP).toFixed(1) + '% · ' + c + '건'; col.appendChild(f); hist.appendChild(col);
      });
      h.appendChild(hist);
      var ax = el('div', 'axis'); [86, 88, 90, 92, 94, 96].forEach(function (v) { ax.appendChild(el('span', null, v + '%')); }); h.appendChild(ax);
      h.appendChild(el('p', 'snote', '진한 막대에 낙찰 절반이 몰려 있어요. 중앙값 ' + pct(med) + ' · ' + LO + '~' + HI + '% 밖 ' + out + '건은 그래프에서 뺐어요. 낙찰률은 예정가격 대비 낙찰 금액 비율이에요.'));
    }
    grid.appendChild(h);

    // 금액대별 경쟁 강도 (금액대 선택과 무관하게 비교)
    var cp = scard('금액대별 경쟁 강도', '평균 몇 개 업체가 참여했는지 비교합니다.');
    var crow = BANDS.slice(1).map(function (x) {
      var ps = list.filter(function (r) { return (r.amt || 0) >= x[1] && (r.amt || 0) < x[2]; }).map(function (r) { return parseInt(r.np, 10) || 0; }).filter(Boolean);
      return { k: x[0], v: ps.length ? ps.reduce(function (a, y) { return a + y; }, 0) / ps.length : 0, n: ps.length };
    });
    cp.appendChild(hbars(crow, function (r) { return r.n ? Math.round(r.v).toLocaleString('ko-KR') + '개사' : '-'; }));
    colL.appendChild(cp);

    // 업체 TOP
    function agg(key, keyFn) {
      var m = {}; inBand.forEach(function (r) { var k = keyFn(r); if (!k) return; var o = m[k] || (m[k] = { k: k, v: 0, n: 0 }); o.v += r.amt || 0; o.n++; });
      return Object.keys(m).map(function (k) { m[k].rank = true; return m[k]; }).sort(function (a, b2) { return b2.v - a.v; }).slice(0, 10);
    }
    var tc = scard('낙찰 업체 TOP 10', '낙찰 금액 합계 기준입니다. 눌러서 업체 정보를 봅니다.');
    tc.appendChild(hbars(agg('co', function (r) { return r.co; }), function (r) { return money(r.v) + ' · ' + r.n + '건'; }, function (r) { S.tab = 'co'; S.q = r.k; S.openCo = r.k; S.period = 'all'; S.shown = PAGE; $('fQ').value = r.k; goHist('co'); render(); }));
    colR.appendChild(tc);
    var td = scard('공사를 많이 내는 발주처 TOP 10', '낙찰 금액 합계 기준입니다.');
    td.appendChild(hbars(agg('dm', function (r) { return r.dm; }), function (r) { return money(r.v) + ' · ' + r.n + '건'; }));
    colL.appendChild(td);

    // 일별 추이
    var days = {}; inBand.forEach(function (r) { if (r.d) days[r.d] = (days[r.d] || 0) + 1; });
    var dk = Object.keys(days).sort(), dm = Math.max.apply(null, dk.map(function (k) { return days[k]; })) || 1;
    var dc = scard('일별 낙찰 건수', dk.length ? dshort(dk[0]) + ' ~ ' + dshort(dk[dk.length - 1]) + ' · 하루 최대 ' + dm + '건' : '');
    var dh = el('div', 'hist days'); dk.forEach(function (k) { var col = el('div', 'col'); var f = el('i'); f.style.height = Math.max(3, days[k] / dm * 100) + '%'; col.title = dshort(k) + ' · ' + days[k] + '건'; col.appendChild(f); dh.appendChild(col); });
    dc.appendChild(dh); colR.appendChild(dc); grid.appendChild(colL); grid.appendChild(colR);
    wrap.appendChild(el('p', 'snote', '조달청 나라장터 공공데이터 기준이고, 위의 지역·분야·검색 조건이 함께 적용돼요. 분야는 공종 정보나 공사명 단어로 나눈 것이라 틀릴 수 있어요.'));
    board.appendChild(wrap);
  }

  var lastTab = S.tab;
  function wlCached() { try { var a = JSON.parse(localStorage.getItem('ig_wlrows') || 'null'); return a && a.length ? a : (wlCount() ? null : []); } catch (e) { return null; } }
  function markReady() { if (document.body.classList.contains('rd')) return; requestAnimationFrame(function () { document.body.classList.add('rd'); }); }
  function render() {
    if (lastTab === 'home' && S.tab !== 'home') { document.documentElement.classList.add('ig-seen'); try { sessionStorage.setItem('ig_intro', '1'); } catch (e) {} }
    lastTab = S.tab;
    syncGnb(); renderChips(); renderAcc();
    document.body.classList.toggle('ph', S.tab === 'home'); document.body.setAttribute('data-tab', S.tab);
    if (S.tab === 'home') { markReady(); return; }
    var wlc = S.tab === 'wl' && S.partial ? wlCached() : null;
    if (S.partial && !wlc && (['win'].indexOf(S.tab) < 0 || S.period === 'all' || S.q.trim())) {   // 최근 7일치로는 부족한 화면: 전체가 올 때까지 잠깐 기다립니다
      pendingRender = true; loadFull();
      var bd = $('board'); if (!bd.querySelector('.ld')) { bd.textContent = ''; bd.appendChild(el('div', 'soon ld', '낙찰 데이터를 불러오는 중이에요')); } return;
    }
    if (S.items.length || wlc) markReady();
    var tab = TABS.filter(function (t) { return t.id === S.tab; })[0];
    var board = $('board');
    $('title').textContent = tab.id === 'win' || tab.id === 'co' ? '낙찰정보' : tab.label;
    $('fPeriod').hidden = tab.id !== 'win'; $('fSort').hidden = false; $('dl').hidden = true;
    if (!tab.ready) {
      board.textContent = '';
      var s = el('div', 'soon'); s.appendChild(el('b', null, tab.label + ' 데이터는 준비 중입니다.'));
      s.appendChild(el('p', null, '지금은 낙찰과 업체를 먼저 열었습니다.')); board.appendChild(s);
      $('meta').textContent = ''; return;
    }
    if (S.tab === 'st') {
      $('regionChips').hidden = false; $('fSort').hidden = true; $('fPeriod').hidden = true;
      var sl = filtered(); renderStats(sl); $('title').textContent = '입찰 통계';
      $('meta').textContent = '최근 60일 · ' + sl.length.toLocaleString('ko-KR') + '건 기준';
      return;
    }
    if (S.tab === 'wl') {
      $('fPeriod').hidden = true;
      $('regionChips').hidden = true; $('fSort').hidden = true;
      var wlist = S.items.filter(function (r) { return WL[r.co]; });
      if (wlc) { pendingRender = true; loadFull(); var seenId = {}; wlist.forEach(function (r) { seenId[r.id] = 1; }); wlc.forEach(function (r) { if (WL[r.co] && !seenId[r.id]) wlist.push(r); }); }
      else if (!S.partial) { try { localStorage.setItem('ig_wlrows', JSON.stringify(wlist.slice(0, 400))); } catch (e) {} }
      wlist.sort(function (a, b) { return b.d < a.d ? -1 : b.d > a.d ? 1 : 0; });
      var seenBefore = JSON.stringify(WL);
      var cn = renderCo(wlist, true);
      $('board').insertBefore(regionCard(), $('board').firstChild);
      $('board').insertBefore(accountCard(), $('board').firstChild);
      $('meta').textContent = wlCount() ? '관심업체 ' + wlCount() + '곳' + (curEmail() ? '' : ' · 이 기기에 저장돼요') : '';
      $('title').textContent = '관심업체';
      // 이번에 보여 준 낙찰은 확인한 것으로 기록합니다 (다음 방문부터 NEW가 사라집니다)
      if (!S.partial && S.maxD) { Object.keys(WL).forEach(function (k) { WL[k].seen = S.maxD; }); if (JSON.stringify(WL) !== seenBefore) wlSave(); }
      return;
    }
    $('regionChips').hidden = false; $('fSort').hidden = false; $('dl').hidden = false;
    var list = filtered().slice();
    list.sort(function (a, b) { if (S.sort === 'cs') { var td = new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10), x = a.cs || '', y = b.cs || '', gx = !x ? 2 : x >= td ? 0 : 1, gy = !y ? 2 : y >= td ? 0 : 1; if (gx !== gy) return gx - gy; if (x !== y) return (gx === 0 ? x < y : x > y) ? -1 : 1; return b.amt - a.amt; } return S.sort === 'amt' ? (b.amt - a.amt) : S.sort === 'amt0' ? ((a.amt || 0) - (b.amt || 0)) : (b.d < a.d ? -1 : b.d > a.d ? 1 : b.amt - a.amt); });
    if (S.tab === 'win') { renderWin(list); var sm = 0, cm = {}; list.forEach(function (r) { sm += r.amt || 0; cm[r.co] = 1; }); $('meta').textContent = '총 ' + list.length.toLocaleString('ko-KR') + '건' + (list.length ? ' · 낙찰 금액 합계 ' + money(sm) + ' · 업체 ' + Object.keys(cm).length.toLocaleString('ko-KR') + '곳' : '') + (S.maxD ? ' · ' + ((+S.maxD.slice(5,7))+'월 '+(+S.maxD.slice(8,10))) + '일 기준' : ''); }
    else { var n = renderCo(list); $('meta').textContent = '낙찰 업체 ' + (n || 0) + '곳 · 아래 조건 기준'; }
  }

  function renderStat() {
    var box = $('hstat'); if (!S.maxD || !S.items.length) return;
    var day = S.items.filter(function (r) { return r.d === S.maxD; });
    var sum = 0, cos = {}; day.forEach(function (r) { sum += r.amt || 0; cos[r.co] = 1; });
    var top = day.slice().sort(function (a, b) { return (b.amt || 0) - (a.amt || 0); }).slice(0, 3);
    box.textContent = '';
    box.appendChild(el('div', 'hl', ((+S.maxD.slice(5,7))+'월 '+(+S.maxD.slice(8,10))) + '일 낙찰 요약'));
    var n = el('div', 'nums');
    [[String(day.length), '건', '낙찰'], [money(sum).replace(/[억만]$/, ''), money(sum).slice(-1), '낙찰 금액'], [String(Object.keys(cos).length), '곳', '업체']].forEach(function (x) {
      var d = el('div'); var b = el('b', null, x[0]); b.appendChild(el('small', null, x[1])); d.appendChild(b); d.appendChild(el('span', null, x[2])); n.appendChild(d);
    });
    box.appendChild(n);
    var ol = el('ol');
    top.forEach(function (r) {
      var li = el('li'), b = el('div', 'it');
      b.appendChild(el('span', 't', r.nm)); b.appendChild(el('span', 'a', money(r.amt)));
      b.appendChild(el('span', 'c', (r.rg || '') + ' · ' + r.co));
      li.appendChild(b); ol.appendChild(li);
    });
    box.appendChild(ol); box.hidden = false;
  }

  try { renderGnb(); } catch (e) {}
  function boot(data) {
    S.items = data.items || []; S.items.forEach(function (r) { r.cat = catOf(r); if (r.ck && !r.cc) r.cc = r.co; }); window.igCsOpts && window.igCsOpts(); S.corp = data.corp || {}; S.sample = !!data.sample; S.partial = !!data.partial;
    S.maxD = S.items.reduce(function (m, r) { return r.d && r.d > m ? r.d : m; }, '');
    fillSelect($('fRegion'), ['전체'].concat(uniq('rg')), '전체');
    fillSelect($('fKind'), ['전체'].concat(CATORDER.filter(function (c) { return S.items.some(function (r) { return r.cat === c; }); })), S.kind);
    if (data.updated) $('upd').textContent = data.updated.replace('T', ' ').replace(/(\d{2}:\d{2}).*$/, '$1') + ' 갱신';
    if (S.sample) { var b = el('div', 'banner', '지금 보이는 데이터는 화면 확인용 예시입니다. 실제 낙찰정보가 아닙니다.'); $('banner').appendChild(b); }
    Object.keys(WL).forEach(function (k) { if (!WL[k].b) WL[k].b = bizOf(k); });
    renderStat(); render(); cloudSync();
  }

  $('form').addEventListener('submit', function (e) {
    e.preventDefault();
    S.regions = $('fRegion').value === '전체' ? [] : [$('fRegion').value]; S.kinds = $('fKind').value === '전체' ? [] : [$('fKind').value]; S.q = $('fQ').value; S.shown = PAGE;
    render();
  });
  $('fRegion').addEventListener('change', function () { S.regions = this.value === '전체' ? [] : [this.value]; S.shown = PAGE; render(); });
  $('fKind').addEventListener('change', function () { S.kinds = this.value === '전체' ? [] : [this.value]; S.shown = PAGE; render(); });

  // 지금 화면 조건 그대로 엑셀(CSV, 한글 깨짐 방지 BOM)로 저장
  function csvCell(v) { v = v == null ? '' : String(v); return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
  function say(msg) { var tt = $('toast'); tt.textContent = msg; tt.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(function () { tt.classList.remove('on'); }, 2600); }
  function downloadList() {
    var A = window.IGAUTH;
    if (!A || !A.user) { openLogin('signup'); return; }
    if (!ME) { say('잠시 뒤 다시 눌러 주세요'); loadMe(); return; }
    if (ME.tier === 'free') { location.href = 'pro.html'; return; }
    var list = filtered().slice();
    list.sort(function (a, b) { return b.d < a.d ? -1 : b.d > a.d ? 1 : b.amt - a.amt; });
    var bizs = []; list.forEach(function (r) { if (r.b && bizs.indexOf(r.b) < 0) bizs.push(r.b); });
    say('연락처를 불러오는 중입니다');
    var chain = Promise.resolve();
    for (var k = 0; k < bizs.length; k += 60) (function (part) { chain = chain.then(function () { return getContacts(part, true); }); })(bizs.slice(k, k + 60));
    chain.then(function () {
      var head = ['낙찰일', '공고명', '발주기관', '지역', '분야', '낙찰업체', '낙찰금액(원)', '낙찰률(%)', '사업자번호', '대표전화', '업체 주소', '공고 링크'];
      var out = [head.map(csvCell).join(',')];
      // 전화할 사람 입장: 번호가 있는 업체를 위에, 없는 업체는 아래로 (각 묶음 안에서는 기존 순서 유지)
      var has = function (r) { var c = r.b ? CT[r.b] : null; return c && c.t ? 1 : 0; };
      list = list.map(function (r, i) { return [r, i]; }).sort(function (a, b) { return (has(b[0]) - has(a[0])) || (a[1] - b[1]); }).map(function (x) { return x[0]; });
      var withTel = list.filter(has).length;
      list.forEach(function (r) {
        var ct = r.b ? CT[r.b] : null;
        out.push([r.d, r.nm, r.dm, r.rg, r.kind, r.co, r.amt || '', r.rate || '', r.b || '', ct && ct.t ? ct.t : '', ct && ct.a ? ct.a : '', srcOf(r)].map(csvCell).join(','));
      });
      out.push(''); out.push(csvCell('출처: 일감마켓(ilgammarket.co.kr) · 조달청 나라장터 공공데이터'));
      var blob = new Blob(['﻿' + out.join('\r\n')], { type: 'text/csv;charset=utf-8' });
      var a = document.createElement('a'); a.href = URL.createObjectURL(blob);
      a.download = '일감마켓_낙찰_' + (S.maxD || 'data') + '.csv'; document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
      say(list.length.toLocaleString('ko-KR') + '건 저장 · 전화번호가 있는 ' + withTel.toLocaleString('ko-KR') + '건을 맨 위에 모았어요');
    }, function () { say('연락처를 불러오지 못했어요. 잠시 뒤 다시 눌러 주세요'); });
  }
  $('dl').addEventListener('click', downloadList);
  $('fSort').addEventListener('change', function () { S.sort = this.value; render(); });
  if ($('fCs')) $('fCs').addEventListener('change', function () { S.cs = this.value; S.shown = PAGE; if (S.cs && S.sort === 'd') { S.sort = 'cs'; $('fSort').value = 'cs'; } render(); });
  function csOpts() { var f = $('fCs'); if (!f) return; var m = {}; S.items.forEach(function (r) { if (r.cs) m[r.cs.slice(0, 7)] = (m[r.cs.slice(0, 7)] || 0) + 1; });
    var ks = Object.keys(m).sort().filter(function (k) { return k >= new Date(Date.now() - 62 * 864e5).toISOString().slice(0, 7); }).slice(0, 8), v = S.cs || '';
    f.innerHTML = '<option value="">착공 전체</option><option value="has">착공일 나온 현장</option>' + ks.map(function (k) { return '<option value="' + k + '">착공 ' + k.slice(0, 4) + '년 ' + (+k.slice(5)) + '월 (' + m[k] + ')</option>'; }).join(''); f.value = v; f.hidden = !ks.length; }
  window.igCsOpts = csOpts;
  $('fPeriod').addEventListener('change', function () { S.period = this.value; S.shown = PAGE; render(); });

  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-act]'); if (!t) return;
    var act = t.getAttribute('data-act');
    if (t.tagName === 'A') e.preventDefault();
    if (act === 'free') act = (window.IGAUTH && window.IGAUTH.user) || document.documentElement.classList.contains('ig-in') ? 'tab:win' : 'join';
    if (act === 'join') { openLogin('signup'); return; }
    if (act === 'login') { openLogin('login'); return; }
    if (act.indexOf('rg:') === 0) { var rg = act.slice(3); S.regions = rg ? [rg] : []; S.kinds = []; S.amts = []; S.tab = 'win'; S.shown = PAGE; if (rg && window.igSetRg) window.igSetRg(rg); goHist(S.tab); syncSel(); render(); window.scrollTo(0, 0); return; }
    if (act.indexOf('tab:') === 0) { S.tab = act.slice(4); S.shown = PAGE; goHist(S.tab); render(); window.scrollTo(0, 0); }
  });
  document.querySelector('.brand').addEventListener('click', function (e) {
    e.preventDefault();
    S.tab = 'home'; S.regions = []; S.kinds = []; S.amts = []; S.q = ''; S.sort = 'd'; S.period = 'd3'; S.shown = PAGE;
    $('fRegion').value = '전체'; $('fKind').value = '전체'; $('fQ').value = ''; $('fSort').value = 'd'; $('fPeriod').value = 'd3';
    goHist('home');
    render(); window.scrollTo(0, 0);
  });

  // 앱(안드로이드)에서는 파일이 기기 안에 들어 있으므로 데이터만 홈페이지에서 받아 옵니다.
  var DATA_URL = (location.hostname === 'localhost' || location.protocol === 'capacitor:') ? 'https://ilgammarket.co.kr/data/public.json' : 'data/public.json';
  renderGnb(); $('gnb').setAttribute('data-ok', '1');
  if (HT === 'join' || HT === 'login') { try { history.replaceState(null, '', location.pathname); } catch (e) {} openLogin(HT === 'join' ? 'signup' : 'login'); }
  var RECENT_URL = DATA_URL.replace('public.json', 'recent.json'), fullP = null, pendingRender = false;
  function loadFull() {
    if (fullP) return fullP;
    fullP = fetch(DATA_URL, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (data) {
      S.items = data.items || []; S.items.forEach(function (r) { r.cat = catOf(r); if (r.ck && !r.cc) r.cc = r.co; }); window.igCsOpts && window.igCsOpts(); S.partial = false;
      fillSelect($('fRegion'), ['전체'].concat(uniq('rg')), $('fRegion').value || '전체');
      fillSelect($('fKind'), ['전체'].concat(CATORDER.filter(function (c) { return S.items.some(function (r) { return r.cat === c; }); })), S.kind);
      Object.keys(WL).forEach(function (k) { if (!WL[k].b) WL[k].b = bizOf(k); });
      if (pendingRender) { pendingRender = false; render(); }
    }).catch(function () { fullP = null; if (pendingRender) { var b = $('board'); b.textContent = ''; b.appendChild(el('div', 'err', '데이터를 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.')); } });
    return fullP;
  }
  function startData() {
    if (S.tab === 'wl' && wlCached()) { S.partial = true; render(); }
    // 먼저 최근 8일치(가벼운 파일)로 바로 보여 줍니다.
    fetch(RECENT_URL, { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error(r.status); return r.json();
    }).then(function (d) {
      boot(d);
      // 60일 전체는 필요한 화면(기간 '전체 60일'·검색·관심업체 등)을 열 때 받습니다. 손가락이 닿기 시작하면 미리 받아 둡니다.
      ['fPeriod', 'fQ'].forEach(function (id) { var e = $(id); if (e) ['pointerdown', 'focus'].forEach(function (ev) { e.addEventListener(ev, loadFull, { once: true, passive: true }); }); });
      // 로그인한 분·관심업체를 담아 둔 분은 전체 자료를 미리 받아 둬서, 관심업체·검색을 눌렀을 때 기다림 없이 바로 뜨게 합니다
      if (curEmail() || wlCount()) setTimeout(loadFull, 800);
    }).catch(function () {
      loadFull().then(function () { boot({ items: S.items, updated: '' }); }, function () {});
    });
  }
  // 첫 화면(회사소개)이 먼저 뜨도록, 큰 낙찰 데이터는 첫 조작이 있거나 잠시 뒤에 받습니다.
  if (!location.hash || location.hash === '#home') {
    var started = false, go = function () { if (started) return; started = true; ['pointerdown', 'keydown', 'touchstart', 'scroll'].forEach(function (ev) { window.removeEventListener(ev, go, true); }); startData(); };
    ['pointerdown', 'keydown', 'touchstart', 'scroll'].forEach(function (ev) { window.addEventListener(ev, go, { capture: true, passive: true }); });
    setTimeout(go, 2500);
  } else { startData(); }
})();
