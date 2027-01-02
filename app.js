(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var TABS = [
    { id: 'home', label: '홈', desc: '일감마켓 첫 화면', ready: true, sx: true },
    { id: 'ai', label: 'AI 매니저', desc: '묻는 말에 실제 낙찰 기록으로 답해요', ai: true },
    { grp: '낙찰' },
    { id: 'win', label: '낙찰정보', desc: '방금 낙찰된 현장과 업체', ready: true },
    { id: 'sch', label: '착공 일정', desc: '착공을 앞둔 현장, 착공일 빠른 순', ready: true, sx: true },
    { id: 'itm', label: '내역서 품목 찾기', desc: '내가 파는 품목이 들어간 현장', ready: true, sx: true },
    { id: 'co', label: '낙찰 업체', desc: '조건에 맞는 낙찰 업체', ready: true, sx: true },
    { grp: '내 영업' },
    { id: 'wl', label: '관심업체', desc: '담아 둔 업체의 새 낙찰 알림', ready: true },
    { id: 'lst', label: '영업 목록', desc: '체크해 담아 둔 현장', ready: true, sx: true },
    { id: 'nt', label: '알림 설정', desc: '지역·업체 새 낙찰 아침 메일', ready: true, sx: true },
    { grp: '거래 · 소식' },
    { id: 'sell', label: '직거래장터', desc: '물건 팔아요 · 견적 받아요 · 같이 입찰해요', href: 'market/' },
    { id: 'buy', label: '중고매입', desc: '냉난방기·에어컨·사무집기 매입을 일감마켓에서 검토합니다', buy: 'buy' },
    { id: 'news', label: '건설뉴스', desc: '국토교통부 보도자료·입찰안내 중 건설 소식', href: 'news/' },
    { id: 'cs', label: '고객센터', desc: '문의와 자주 묻는 질문', cs: true, mo: true },
    { id: 'st', label: '입찰 통계', ready: true, hidden: true },
    { id: 'bid', label: '입찰', ready: false, hidden: true },
    { id: 'con', label: '계약', ready: false, hidden: true },
  ];
  var PAGE = 30;
  var S = { cs: '', corp: {}, openCo: '', openWin: '', band: 0, tab: 'home', regions: [], kind: '전체', kinds: [], amts: [], q: '', sort: 'd', period: 'd3', mode: 'q', qi: [], csr: [], kpi: '', sk: 'd', sd: -1, shown: PAGE, items: [], sample: false, maxD: '' };

  var HT = (location.hash || '').slice(1);
  if (['home', 'win', 'co', 'wl', 'sch', 'itm', 'lst', 'nt', 'bid', 'con'].indexOf(HT) > -1) S.tab = HT;
  if (S.tab === 'itm') S.mode = 'it'; if (S.tab === 'sch') { S.sk = 'cs'; S.sd = 1; } if (S.tab === 'co' || S.tab === 'wl') { S.sk = 'amt'; S.sd = -1; }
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
  var IT = (function () { try { return JSON.parse(localStorage.getItem('ig_it') || '[]') || []; } catch (e) { return []; } })();   // 내 품목 아침 알림
  function itSave() { try { localStorage.setItem('ig_it', JSON.stringify(IT)); } catch (e) {} }
  function cloudList() { return Object.keys(WL).concat(RG.map(function (r) { return '@지역:' + r; })).concat(BD.map(function (b) { return '@공고:' + b; })).concat(IT.map(function (w) { return '@품목:' + w; })); }
  var NOTIFY = (function () { try { return localStorage.getItem('ig_nt') !== '0'; } catch (e) { return true; } })();            // 이메일 알림 켜짐 여부(로그인 시 클라우드와 동기화)
  var syncT = 0;
  function cloudPush() {
    if (!window.IGAUTH || !window.IGAUTH.user) return;
    clearTimeout(syncT);
    syncT = setTimeout(function () { window.IGAUTH.push(cloudList(), NOTIFY, ME && ME.tier === 'trial' ? ME.trialUntil : 0).catch(function () {}); }, 400);
  }
  function cloudSync() {
    var A = window.IGAUTH; if (!A || !A.user) return;
    A.pull().then(function (r) {
      if (r) {
        (r.cos || []).forEach(function (k) {
          if (k.indexOf('@지역:') === 0) { var g = k.slice(4); if (RG.indexOf(g) < 0) RG.push(g); }
          else if (k.indexOf('@공고:') === 0) { var bi = k.slice(4); if (BD.indexOf(bi) < 0) BD.push(bi); }
          else if (k.indexOf('@품목:') === 0) { var iw = k.slice(4); if (IT.indexOf(iw) < 0) IT.push(iw); }
          else if (!WL[k]) WL[k] = { b: bizOf(k), seen: S.maxD };
        });
        NOTIFY = r.notify !== false; try { localStorage.setItem('ig_nt', NOTIFY ? '1' : '0'); } catch (e) {}
      }
      wlSave(); rgSave(); bdSave(); itSave(); render(); rgAsk(); return A.push(cloudList(), NOTIFY, ME && ME.tier === 'trial' ? ME.trialUntil : 0);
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
  var BIZM = null, BIZN = -1, BIZA = null;
  function bizOf(name) { if (!BIZM || BIZA !== S.items || BIZN !== S.items.length) { BIZM = {}; BIZA = S.items; BIZN = S.items.length; for (var i = 0; i < S.items.length; i++) { var r = S.items[i]; if (r.b && !BIZM[r.co]) BIZM[r.co] = r.b; } } return BIZM[name] || ''; }
  var joinShown = false;
  (function () { var j = document.getElementById('hjoin'); if (!j) return; j.addEventListener('click', function () { openLogin('signup'); }); var it = document.getElementById('intro'), ij = document.getElementById('introjoin'); if (ij) ij.addEventListener('click', function () { openLogin('signup'); }); function sync() { var m = !!(window.IGAUTH && window.IGAUTH.user); j.hidden = m; if (it) it.hidden = m; } window.addEventListener('ig-auth', sync); sync(); })();
  // 로그인 확인 전에도 지난번 로그인 상태로 먼저 그려서, 손님 화면이 잠깐 보였다 바뀌지 않게 합니다
  function emC() { try { return localStorage.getItem('ig_em') || ''; } catch (e) { return ''; } }
  function curEmail() { var A = window.IGAUTH; if (A && A.user) return A.user.email; if (A && A.ready) return ''; return emC(); }
  window.addEventListener('ig-auth', function () {
    itmP = null; ITM = null; NXC = {}; if (S.tab === 'itm' || S.qi.length) loadITM();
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
  var PIT0 = null; function openLogin(m, row) { if (window.IGAUTH && window.IGAUTH.user) { location.href = 'pro.html#buy'; return; } setMode(m === 'signup' ? 'signup' : 'login'); if (m === 'signup') ev('open'); var pt = document.querySelector('#lg .pitch'); if (pt) { if (PIT0 === null) PIT0 = pt.innerHTML; if (row) { pt.innerHTML = ''; pt.appendChild(el('b', null, '이 현장은 가입하면 바로 보입니다')); pt.appendChild(el('span', null, '가입 후 7일, 내역서 품목 · 착공 D-day · 아침 7:30 메일까지')); } else pt.innerHTML = PIT0; } $('lgErr').textContent = ''; var d = $('lg'); if (d.showModal) d.showModal(); else d.setAttribute('open', ''); $('lgEm').focus(); }
  function telOk(v) { var n = String(v || '').replace(/[^0-9]/g, ''); if (!/^010[2-9]\d{7}$/.test(n) && !/^01[16789][1-9]\d{6,7}$/.test(n)) return false; var r = n.slice(3), m = r.slice(0, r.length - 4), l = r.slice(-4); if (/^(\d)\1+$/.test(r)) return false; if (/^(\d)\1+$/.test(m) && /^(\d)\1+$/.test(l)) return false; if ('0123456789012345678'.indexOf(r) >= 0 || '9876543210987654321'.indexOf(r) >= 0) return false; if (m === l && /^(\d\d)\1$/.test(l)) return false; return true; }
  var SN2 = '남궁 황보 제갈 선우 독고 사공 서문 동방 어금 망절 무본'.split(' '), SN1 = '김이박최정강조윤장임한오서신권황안송전홍유고문양손배백허남심노하곽성차주우구민류나진지엄채원천방공현함변염여추도소석선설마길연위표명기반왕금옥육인맹제모탁국어은편용예경봉사부가복태목형피두감음빈동온호범좌팽승간상갈시화견당묵백봉'.split('');
  var NM_BAD = /^(홍길동|김철수|이영희|아무개|테스트|관리자|운영자|회원|고객|이름|사장|대표|실장|과장|부장|대리|팀장|담당자|직원|사용자|일감마켓|일감|익명|비공개|무명|성명|본인|나|저|모름|없음)$/;
  function nameOk(v) { var s = String(v || '').replace(/\s+/g, ''); if (/^[A-Za-z][A-Za-z .'-]{1,29}$/.test(String(v || '').trim())) return !/^(test|admin|user|name|abc|asdf|qwer)/i.test(s); if (!/^[가-힣]{2,5}$/.test(s)) return false; if (NM_BAD.test(s) || /님$/.test(s)) return false; if (/^(.)\1+$/.test(s) || /(.)\1\1/.test(s)) return false; if (/[ㄱ-ㅎㅏ-ㅣ]/.test(s)) return false; if (/^[가나다라마바사아자차카타파하]{3,}$/.test(s) && '가나다라마바사아자차카타파하'.indexOf(s) >= 0) return false; return SN2.indexOf(s.slice(0, 2)) >= 0 || SN1.indexOf(s[0]) >= 0; }
  var SMS_ON = true; // 문자 인증: Firebase 결제(Blaze) 켜지면 true
  var SMS_TEL = '', SMS_OFF = !SMS_ON;
  function smsReset() { SMS_TEL = ''; var cd = $('lgCd'); if (cd) cd.hidden = !(SMS_ON && mode === 'signup'); var c = $('lgCode'); if (c) c.value = ''; var n = $('lgCdN'); if (n) n.textContent = ''; var re = $('lgRe'); if (re) { re.textContent = '인증번호 받기'; re.disabled = false; } }
  window.igJoinRow = function () { ev('blur'); openLogin('signup', 1); };
  window.igSignup = function () { openLogin('signup'); };
  function setMode(m) {
    mode = m; smsReset();
    $('lgTitle').textContent = m === 'login' ? '로그인' : '가입하기';
    $('lgGo').textContent = m === 'login' ? '로그인' : '가입하기';
    $('lgSwap').textContent = m === 'login' ? '처음이세요? 가입하기' : '이미 계정이 있어요';
    $('lgPw').autocomplete = m === 'login' ? 'current-password' : 'new-password';
    $('lgReset').hidden = m !== 'login';
    var su = $('lgSu'); if (su) { su.hidden = m === 'login'; ['lgNm', 'lgTel'].forEach(function (k) { var x = $(k); if (x) x.required = m !== 'login'; }); }
  }
  document.querySelectorAll('#lg .wsc button').forEach(function (c) { c.addEventListener('click', function () { document.querySelectorAll('#lg .wsc button').forEach(function (o) { o.setAttribute('aria-pressed', String(o === c)); }); }); });
  (function () { var re = $('lgRe'); if (!re) return; re.addEventListener('click', function () { var A = window.IGAUTH, tel = $('lgTel').value.replace(/[^0-9]/g, ''); if (!A || !A.sendCode) return; if (!telOk(tel)) { $('lgErr').textContent = '휴대폰 번호를 확인해 주세요.'; return; } re.disabled = true; A.sendCode(tel).then(function () { SMS_TEL = tel; $('lgErr').textContent = ''; $('lgCdN').textContent = (re.textContent === '다시 받기' ? '다시 보냈습니다 · ' : '문자를 보냈습니다 · ') + $('lgTel').value; re.textContent = '다시 받기'; setTimeout(function () { re.disabled = false; }, 20000); }, function (er) { re.disabled = false; if (er && er.off) { SMS_OFF = true; $('lgCd').hidden = true; return; } $('lgErr').textContent = er.message; }); }); var t = $('lgTel'); if (t) t.addEventListener('input', function () { if (SMS_TEL && t.value.replace(/[^0-9]/g, '') !== SMS_TEL) { smsReset(); $('lgGo').textContent = '가입하기'; } }); })();
  $('lgSwap').addEventListener('click', function () { setMode(mode === 'login' ? 'signup' : 'login'); $('lgErr').textContent = ''; });
  $('lgClose').addEventListener('click', function () { $('lg').close(); });
  $('lgReset').addEventListener('click', function () {
    var em = $('lgEm').value.trim(); if (!em) { $('lgErr').textContent = '위에 이메일을 먼저 적어 주세요.'; return; }
    window.IGAUTH.reset(em).then(function () { $('lgErr').textContent = '재설정 메일을 보냈어요. 메일함을 확인해 주세요.'; }, function (e) { $('lgErr').textContent = e.message; });
  });
  // 카카오·네이버 간편 로그인 (켜 둔 것만 버튼이 보입니다)
  (function () {
    var SOC = { kakao: { on: true, url: function (st) { return 'https://kauth.kakao.com/oauth/authorize?response_type=code&client_id=83ea2c39f2a79d023633734464da481f&redirect_uri=' + encodeURIComponent('https://ilgammarket.co.kr/login-callback.html') + '&state=' + st; } },
                naver: { on: true, id: 'WuacDqEjR2mKy_YNWP5P', url: function (st) { return 'https://nid.naver.com/oauth2.0/authorize?response_type=code&client_id=' + SOC.naver.id + '&redirect_uri=' + encodeURIComponent('https://ilgammarket.co.kr/login-callback.html') + '&state=' + st; } } };
    function go(pv, pre) { var r = ''; try { var a = new Uint8Array(12); crypto.getRandomValues(a); r = Array.prototype.map.call(a, function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); } catch (e) { r = String(Math.random()).slice(2); } var st = pre + r; try { sessionStorage.setItem('ig_soc', st); sessionStorage.setItem('ig_soc_back', location.pathname + location.search.replace(/[?&]joined=[^&]*/, '')); } catch (e) {} ev(pv); location.href = SOC[pv].url(st); }
    var k = $('lgK'), n = $('lgN');
    if (k && SOC.kakao.on) { k.hidden = false; k.addEventListener('click', function () { go('kakao', 'k.'); }); }
    if (n && SOC.naver.on && SOC.naver.id) { n.hidden = false; n.addEventListener('click', function () { go('naver', 'n.'); }); }
    var jm = /[?&]joined=(kakao|naver)/.exec(location.search);
    if (jm) { try { history.replaceState(null, '', location.pathname + location.search.replace(/[?&]joined=[^&]*/, '').replace(/^&/, '?') + location.hash); } catch (e) {} if (window.igConv) window.igConv('signup'); ev('join'); setTimeout(function () { igWelcome(''); }, 800); }
  })();
  (function () { var g = $('lgG'); if (!g) return; g.addEventListener('click', function () {
    var A = window.IGAUTH; if (!A || !A.google) { $('lgErr').textContent = '잠시 뒤 다시 시도해 주세요.'; return; }
    g.disabled = true; $('lgErr').textContent = ''; ev('google');
    A.google().then(function (r) {
      $('lg').close(); $('lgPw').value = '';
      if (r && r.isNew) { try { sessionStorage.setItem('ig_soc_pf', JSON.stringify({ name: (window.IGAUTH.user && window.IGAUTH.user.displayName) || '', phone: '', isNew: true, via: 'google' })); } catch (e) {} if (window.igConv) window.igConv('signup'); ev('join'); setTimeout(function () { igWelcome(''); socPf(); }, 250); }
    }, function (er) { if (!er.quiet) $('lgErr').textContent = er.message; }).then(function () { g.disabled = false; });
  }); })();
  $('lgForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var A = window.IGAUTH; if (!A) { $('lgErr').textContent = '잠시 뒤 다시 시도해 주세요.'; return; }
    var btn = $('lgGo'); btn.disabled = true; $('lgErr').textContent = '';
    var _ws = document.querySelector('#lg .wsc button[aria-pressed="true"]'), _m = mode, _pf = mode === 'signup' && $('lgNm') ? { name: $('lgNm').value, phone: $('lgTel').value, mkt: !!($('agM') && $('agM').checked), how: _ws ? _ws.getAttribute('data-w') : '' } : null;
    if (_pf && !_pf.name.trim()) { $('lgErr').textContent = '이름을 적어 주세요.'; btn.disabled = false; return; }
    if (_pf && !nameOk(_pf.name)) { $('lgErr').textContent = '실명을 적어 주세요.'; btn.disabled = false; return; }
    if (_pf && !telOk(_pf.phone)) { $('lgErr').textContent = '휴대폰 번호를 확인해 주세요.'; btn.disabled = false; return; }
    if (_pf && document.querySelector('#lg .wsc') && !_pf.how) { $('lgErr').textContent = '어디서 알고 오셨는지 하나만 골라 주세요.'; btn.disabled = false; return; }
    if (_pf && !($('agT').checked && $('agP').checked)) { $('lgErr').textContent = '필수 약관에 동의해 주세요.'; btn.disabled = false; return; }
    var pr;
    if (_pf) {
      var tel = _pf.phone.replace(/[^0-9]/g, ''), cd = $('lgCd');
      if ($('lgPw').value.length < 6) { $('lgErr').textContent = '비밀번호는 6자 이상으로 해 주세요.'; btn.disabled = false; return; }
      if (!A.sendCode) { $('lgErr').textContent = '잠시 뒤 다시 시도해 주세요.'; btn.disabled = false; return; }
      if (SMS_OFF) pr = A.signup($('lgEm').value.trim(), $('lgPw').value);
      else if (SMS_TEL !== tel) {
        A.sendCode(tel).then(function () { ev('sms'); btn.disabled = false; SMS_TEL = tel; cd.hidden = false; btn.textContent = '인증하고 가입하기'; $('lgErr').textContent = ''; $('lgCdN').textContent = '문자를 보냈습니다 · ' + _pf.phone; $('lgRe').textContent = '다시 받기'; try { $('lgCode').focus({ preventScroll: true }); } catch (x) {} }, function (er) { ev('smsfail'); if (er && er.off) { SMS_OFF = true; fin(A.signup($('lgEm').value.trim(), $('lgPw').value)); return; } $('lgErr').textContent = er.message; btn.disabled = false; });
        return;
      }
      else {
      var code = $('lgCode').value.replace(/[^0-9]/g, '');
      if (code.length !== 6) { $('lgErr').textContent = '문자로 받은 인증번호 6자리를 적어 주세요.'; btn.disabled = false; return; }
      pr = A.signupPhone($('lgEm').value.trim(), $('lgPw').value, code);
      }
    } else pr = A.login($('lgEm').value.trim(), $('lgPw').value);
    fin(pr);
    function fin(pr) {
    pr.then(function () {
      if (_pf) { window.__pfDone = true; try { localStorage.setItem('ig_pf', '1'); } catch (e) {} if (A.profile) A.profile(_pf).catch(function () {}); sendJoin(_pf, $('lgEm').value.trim()); _pf.src = srcCode(_pf.how); setTimeout(function () { srv('/profile', _pf).catch(function () {}); }, 1200); }
      $('lg').close(); $('lgPw').value = ''; if (_m === 'signup' && window.igConv) window.igConv('signup'); if (_m === 'signup') { ev('join'); setTimeout(function () { igWelcome(_pf && _pf.name); }, 250); }
    }, function (er) { $('lgErr').textContent = er.message; }).then(function () { btn.disabled = false; });
    }
  });


  // ---- 가입 직후 환영 카드: 처음 할 일 세 가지를 바로 고르게 ----
  function igWelcome(name) {
    var old = document.getElementById('igWel'); if (old) old.remove();
    var cs = '', it = '';
    try { [].forEach.call(document.querySelectorAll('.wkpi button'), function (b) { var k = b.getAttribute('data-k'); var n = (b.querySelector('b') || {}).textContent || ''; if (k === 'cs7') cs = n.replace(/\s+/g, ''); if (k === 'doc') it = n.replace(/\s+/g, ''); }); } catch (e) {}
    var W = document.createElement('div'); W.id = 'igWel'; W.setAttribute('role', 'dialog'); W.setAttribute('aria-modal', 'true');
    var nm = (name || '').replace(/[<>&"]/g, '');
    W.innerHTML = '<style>#igWel{position:fixed;inset:0;z-index:2147483002;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(6,8,12,.74)}#igWel .p{width:min(460px,100%);background:#fbf8f2;border-top:4px solid #c9a45c;border-radius:16px;padding:30px 24px 18px;box-shadow:0 30px 70px rgba(0,0,0,.55);color:#14171c}#igWel .ok{display:inline-flex;align-items:center;gap:8px;font-size:15px;font-weight:700;color:#1f7a4d}#igWel .ok i{width:10px;height:10px;border-radius:50%;background:#22c55e;box-shadow:0 0 0 5px rgba(34,197,94,.18)}#igWel h2{margin:12px 0 6px;font-size:25px;line-height:1.35;font-weight:800;letter-spacing:-.03em;word-break:keep-all}#igWel h2 em{font-style:normal;color:#b8862b}#igWel .s{margin:0 0 18px;font-size:16px;color:#4a4f57;word-break:keep-all}#igWel .a{display:flex;align-items:center;gap:14px;width:100%;margin:0 0 10px;padding:16px 16px;border:1px solid #e8dfcc;border-radius:12px;background:#fff;text-align:left;font-family:inherit;cursor:pointer;color:#14171c;min-height:0}#igWel .a:hover{border-color:#c9a45c}#igWel .a b{display:block;font-size:18px;font-weight:800;letter-spacing:-.02em}#igWel .a span{display:block;margin-top:2px;font-size:14px;color:#6b6f76}#igWel .a em{flex:none;margin-left:auto;font-style:normal;font-size:22px;color:#b8862b}#igWel .a i.n{font-style:normal;flex:none;width:34px;height:34px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:linear-gradient(180deg,#ffd257,#f5a20a);color:#3a2a06;font-weight:800;font-size:16px}#igWel .x{display:block;margin:6px auto 0;padding:10px 16px;background:none;border:0;color:#6b6f76;font:inherit;font-size:15px;cursor:pointer;min-height:0}</style>'
      + '<div class="p"><span class="ok"><i></i>가입 완료</span><h2>' + (nm ? nm + '님, ' : '') + '오늘부터 <em>7일 동안</em><br>일감 마스터 전 기능이 열렸습니다</h2><p class="s">어디부터 볼지 고르세요.</p>'
      + '<button type="button" class="a" data-go="sch"><i class="n">1</i><div><b>곧 착공하는 현장</b><span>' + (cs ? '이번 주 착공 ' + cs + ' · ' : '') + '착공일 빠른 순</span></div><em>›</em></button>'
      + '<button type="button" class="a" data-go="itm"><i class="n">2</i><div><b>내가 파는 품목이 들어간 현장</b><span>' + (it ? it + ' · ' : '') + '내역서 품목으로 찾기</span></div><em>›</em></button>'
      + '<button type="button" class="a" data-go="nt"><i class="n">3</i><div><b>아침 7:30 메일 받을 지역 정하기</b><span>내 지역 새 낙찰을 매일 아침 메일로</span></div><em>›</em></button>'
      + '<button type="button" class="x">먼저 둘러볼게요</button></div>';
    document.body.appendChild(W);
    function close() { W.remove(); }
    W.addEventListener('click', function (e) {
      if (e.target === W || e.target.closest('.x')) return close();
      var g = e.target.closest('[data-go]'); if (!g) return; ev('wel'); close();
      var t = document.querySelector('.gnb [data-tab="' + g.getAttribute('data-go') + '"]'); if (t) t.click();
    });
    document.addEventListener('keydown', function k(e) { if (e.key === 'Escape') { close(); document.removeEventListener('keydown', k); } });
    try { W.querySelector('.a').focus({ preventScroll: true }); } catch (e) {}
  }
  window.igWelcome = igWelcome;
  function ev(n) { try { window.igEv && window.igEv(n); } catch (e) {} }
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
  // ---- 간편 로그인(카카오·네이버·구글)으로 새로 가입한 분: 이름·휴대폰을 회원 정보에 저장 ----
  function socPf() {
    var o = null; try { o = JSON.parse(sessionStorage.getItem('ig_soc_pf') || 'null'); } catch (e) {}
    var A = window.IGAUTH; if (!A || !A.user) return;
    if (!o) {   // 예전에 간편 로그인으로 가입해 이름·휴대폰이 빈 분: 세션당 한 번 입력 창
      var u = A.user, pd = (u.providerData || []).map(function (x) { return x.providerId; });
      var social = pd.indexOf('password') < 0 && (pd.length === 0 || pd.indexOf('google.com') >= 0);
      if (!social || !ME || ME.hasProfile !== false) return;
      try { if (sessionStorage.getItem('ig_pf_ask')) return; sessionStorage.setItem('ig_pf_ask', '1'); } catch (e) {}
      o = { name: u.displayName || '', phone: '', isNew: true, via: 'social', old: true };
    }
    try { sessionStorage.setItem('ig_pf_ask', '1'); } catch (e) {}
    var ph = String(o.phone || '').replace(/[^0-9]/g, ''); if (ph.length === 11) ph = ph.slice(0, 3) + '-' + ph.slice(3, 7) + '-' + ph.slice(7); else if (ph.length === 10) ph = ph.slice(0, 3) + '-' + ph.slice(3, 6) + '-' + ph.slice(6);
    var pf = { name: String(o.name || '').trim(), phone: ph, mkt: false, how: o.via || '' };
    if (pf.name && telOk(pf.phone)) {
      try { sessionStorage.removeItem('ig_soc_pf'); localStorage.setItem('ig_pf', '1'); } catch (e) {}
      if (A.profile) A.profile(pf).catch(function () {}); pf.src = srcCode(pf.how); srv('/profile', pf).catch(function () {});
      if (o.isNew) sendJoin(pf, A.user.email);
      return;
    }
    if (!o.isNew) { try { sessionStorage.removeItem('ig_soc_pf'); } catch (e) {} return; }
    var d = $('pf'); if (!d) return;
    if ($('pfNm') && pf.name) $('pfNm').value = pf.name; if ($('pfTel') && pf.phone) $('pfTel').value = pf.phone;
    window.__socNew = true;
    setTimeout(function () { if (document.querySelector('dialog[open]')) { setTimeout(socPf, 1500); return; } if (d.showModal) d.showModal(); else d.setAttribute('open', ''); }, 1200);
  }
  window.addEventListener('ig-auth', function () { setTimeout(socPf, 1500); setTimeout(socPf, 4500); });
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
      if (!telOk(pf.phone)) { $('pfErr').textContent = '휴대폰 번호를 확인해 주세요.'; return; }
      sendJoin(pf, A.user && A.user.email); try { sessionStorage.setItem('ig_pf', '1'); localStorage.setItem('ig_pf', '1'); sessionStorage.removeItem('ig_soc_pf'); } catch (e) {} pf.src = srcCode(window.__socNew ? 'social' : ''); 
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
    return srv('/me' + rq).then(function (r) { MEDONE = true; ME = r && r.ok ? r : null; if (ME && ME.admin) { window.__igAdmin = true; try { document.dispatchEvent(new Event('ig-admin')); } catch (e) {} } if (ME && typeof askProfile === 'function') setTimeout(askProfile, 300); if (ME && ME.refRes && window.igRefDone) window.igRefDone(ME); try { if (ME) localStorage.setItem('ig_me', JSON.stringify(ME)); else localStorage.removeItem('ig_me'); } catch (e) {} document.documentElement.classList.toggle('iggate', !ME || !!(window.IGAUTH && window.IGAUTH.user && window.IGAUTH.user.nv)); paintTier(); renderAcc(); return ME; }, function () { MEDONE = true; ME = null; paintTier(); renderAcc(); return null; });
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
      lockLine(box, '주소', '일감 마스터에서 확인해요', null, null, '••• ••••• ••• ••••'); lockLine(box, '대표 전화', '가입 선물 ' + (ME && ME.limit || 10) + '곳을 모두 열람했어요' + (/IlgamApp/.test(navigator.userAgent) ? '' : ' · 30일 49,900원'), '전화번호 보기', function () { location.href = 'pro.html'; }); return;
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
      ? '지역을 고른 뒤 로그인하면 그 지역의 새 낙찰을 메일로 받아요.'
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

  function itAdd(ws) { var n = 0; ws.forEach(function (w) { w = String(w || '').trim().slice(0, 20); if (w && IT.indexOf(w) < 0 && IT.length < 20) { IT.push(w); n++; } }); if (n) { itSave(); cloudPush(); } return n; }
  function itemCard() {
    var logged = !!curEmail(), master = !!(ME && (ME.tier === 'pro' || ME.tier === 'trial'));
    var box = el('div', 'acct itc');
    var l = el('div', 'at'); l.appendChild(el('b', null, '내 품목 아침 알림 · 일감마켓만'));
    l.appendChild(el('span', null, !logged ? '파는 품목을 적어 두고 로그인하면, 그 품목이 내역서에 들어간 새 낙찰을 매일 아침 메일로 받습니다.'
      : master ? '적어 둔 품목이 내역서에 들어간 새 낙찰 현장을 매일 아침 7:30 메일로 보내드립니다. 착공 D-day와 품목 수량까지.'
               : '적어 둔 품목이 들어간 새 낙찰이 몇 곳인지 아침 메일로 알려 드립니다. 현장 · 수량 · 대표 전화까지는 일감 마스터에서.'));
    box.appendChild(l);
    var f = el('form', 'itf'), i = el('input'); i.type = 'text'; i.placeholder = '예: 흡음판, 전선, 시스템비계 (쉼표로 여러 개)'; i.setAttribute('aria-label', '알림 받을 품목');
    var b = el('button', 'wbtn pri', '추가'); b.type = 'submit'; f.appendChild(i); f.appendChild(b);
    f.addEventListener('submit', function (e) { e.preventDefault(); if (itAdd(i.value.split(/[,，]/))) render(); i.value = ''; });
    box.appendChild(f);
    var ch = el('div', 'itchips');
    if (!IT.length) ch.appendChild(el('span', 'itnone', '아직 적은 품목이 없습니다'));
    IT.forEach(function (w) { var c = el('button', 'itchip', w + ' ×'); c.type = 'button'; c.title = '빼기'; c.addEventListener('click', function () { IT = IT.filter(function (x) { return x !== w; }); itSave(); cloudPush(); render(); }); ch.appendChild(c); });
    box.appendChild(ch);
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
  var CSR = [['이미 착공', -9999, 0], ['이번 주', 0, 7], ['다음 주', 7, 14], ['이번 달 안', 0, 31], ['1~3개월 뒤', 31, 92]];
  var DDC = {}, DDB = null;
  function dday(x) { if (DDB !== S.maxD) { DDC = {}; DDB = S.maxD; } var v = DDC[x]; if (v === undefined) v = DDC[x] = Math.round((Date.parse(x) - Date.parse(S.maxD)) / 864e5); return v; }
  var FULLD = '';
  function fromD() { var p = S.period; return p === 'last' ? S.maxD : p === 'd3' ? ago(2) : p === 'week' ? ago(6) : p === 'm1' ? ago(29) : ''; }
  function filtered(skip) {
    var q = S.q.trim().toLowerCase(), t = S.tab;
    var from = (t === 'win' || t === 'itm' || t === 'co') && S.maxD && S.kpi !== 'today' ? fromD() : '';
    return S.items.filter(function (r) {
      if (from && (r.d || '') < from) return false;
      if (S.kpi === 'today' && t === 'win' && r.d !== FULLD) return false;
      if (t === 'sch' && (!r.cs || dday(r.cs) < 0 || dday(r.cs) > 92)) return false;
      if (t === 'itm' && !itN(r)) return false;
      if (skip === 'all') return true;
      if (skip !== 'region' && S.regions.length && S.regions.indexOf(r.rg || '미분류') < 0) return false;
      if (skip !== 'kind' && S.kinds.length && S.kinds.indexOf(r.cat) < 0) return false;
      if (skip !== 'amt' && S.amts.length && !S.amts.some(function (i) { return (r.amt || 0) >= AMTR[i][1] && (r.amt || 0) < AMTR[i][2]; })) return false;
      if (skip !== 'csr' && S.csr.length && !(r.cs && S.csr.some(function (i) { var x = dday(r.cs); return x >= CSR[i][1] && x < CSR[i][2]; }))) return false;
      if (q && (r.nm + ' ' + r.co + ' ' + r.dm).toLowerCase().indexOf(q) < 0) return false;
      if (S.qi.length && !itHits(r)) return false;
      return true;
    });
  }

  var IC = { ask: '<rect x="3" y="9" width="18" height="4" rx="1"/><path d="M5 13v7M19 13v7M7 9V5h10v4"/>', buy: '<path d="M3 8l9-5 9 5v8l-9 5-9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>', news: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 9h8M8 12.5h8M8 16h5"/>', home: '<rect x="5" y="3" width="14" height="18" rx="1.5"/><path d="M9 8h2M13 8h2M9 12h2M13 12h2M10 21v-4h4v4"/>', cs: '<path d="M4 13v-1a8 8 0 0 1 16 0v1"/><rect x="3" y="13" width="4" height="6" rx="1.5"/><rect x="17" y="13" width="4" height="6" rx="1.5"/><path d="M19 19c0 1.5-2 2.5-5 2.5"/>', win: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18"/>', st: '<path d="M5 20v-7M12 20V5M19 20V10"/>', wl: '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z"/>', sell: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.2"/>', need: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l5 5"/>', about: '<rect x="5" y="3" width="14" height="18" rx="1.5"/><path d="M9 8h2M13 8h2M9 12h2M13 12h2M10 21v-4h4v4"/>' };
  IC.home = '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>';
  IC.win = '<path d="M4 20h16M7 16l4-4 3 3 6-7"/>';
  IC.sch = '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>';
  IC.itm = '<path d="M9 4h6l1 3h4v13H4V7h4zM9 12h6M9 16h4"/>';
  IC.co = '<path d="M4 21V8l8-5 8 5v13M9 21v-6h6v6"/>';
  IC.wl = '<path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z"/>';
  IC.lst = '<path d="M5 4h14v17l-7-4-7 4z"/>';
  IC.nt = '<path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10 20a2 2 0 0 0 4 0"/>';
  IC.sell = '<path d="M3 7h18l-2 13H5zM8 7a4 4 0 0 1 8 0"/>';
  IC.buy = '<path d="M3 12h13M12 7l5 5-5 5M21 4v16"/>';
  IC.ai = '<path d="M12 3l1.8 4.2L18 9l-4.2 1.8L12 15l-1.8-4.2L6 9l4.2-1.8z"/><path d="M18 15l.9 2.1L21 18l-2.1.9L18 21l-.9-2.1L15 18l2.1-.9z"/>';
  IC.news = '<path d="M5 4h11v16H5zM16 8h3v10a2 2 0 0 1-2 2M8 8h5M8 12h5M8 16h3"/>';
  function renderGnb() {
    var g = $('gnb'); g.textContent = '';
    TABS.forEach(function (t) {
      var b, ic = IC[t.id] || '';
      if (t.grp) { g.appendChild(el('span', 'grp', t.grp)); return; }
      if (t.hidden) return;
      if (t.ai) { b = el('button', null, t.label); b.type = 'button'; b.setAttribute('data-ai', '1'); b.appendChild(el('i', 'new', 'NEW')); }
      else if (t.cs) { b = el('button', null, t.label); b.type = 'button'; b.setAttribute('data-cs', '1'); }
      else if (t.buy) { b = el('button', null, t.label); b.type = 'button'; b.setAttribute('data-buy', t.buy); }
      else if (t.href) { b = el('a', 'tablink', t.label); b.href = t.href; }
      else {
        b = el('button', null, t.label);
        if (t.id === 'wl' || t.id === 'lst') { var n0 = t.id === 'wl' ? wlCount() : lstCount(); if (n0) b.appendChild(el('i', 'cnt', String(n0))); ['pointerenter', 'focus'].forEach(function (ev) { b.addEventListener(ev, function () { if (S.partial) loadFull(); }, { passive: true }); }); }
        b.type = 'button';
        b.setAttribute('aria-current', String(S.tab === t.id));
        b.addEventListener('click', function () { var was = S.tab; wsGo(t.id); if (was === 'home' || t.id === 'home') window.scrollTo(0, 0); });
      }
      if (t.sx) b.classList.add('sx'); if (t.mo) b.classList.add('mo');
      b.setAttribute('data-tab', t.id);
      if (t.desc) b.title = t.desc;
      if (ic) { var sp = el('span', 'em'); sp.setAttribute('aria-hidden', 'true'); sp.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + ic + '</svg>'; b.insertBefore(sp, b.firstChild); }
      g.appendChild(b);
    });
  }

  // 메뉴는 처음에 한 번만 만들고, 이후에는 현재 위치 표시만 바꿉니다 (탭을 옮길 때 메뉴가 깜빡이지 않게)
  function syncGnb() {
    var g = $('gnb');
    if (g.getAttribute('data-ok') !== '1' || !g.querySelector('.grp')) { renderGnb(); g.setAttribute('data-ok', '1'); return; }
    var kids = g.children;
    for (var i = 0; i < kids.length; i++) {
      var k = kids[i], id = k.getAttribute('data-tab');
      if (!id) continue;
      if (k.hasAttribute('aria-current')) k.setAttribute('aria-current', String(S.tab === id));
      if (id === 'wl' || id === 'lst') { var n = id === 'wl' ? wlCount() : lstCount(), c = k.querySelector('.cnt'); if (n) { if (!c) { c = el('i', 'cnt'); k.appendChild(c); } c.textContent = String(n); } else if (c) c.remove(); }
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

  function syncSel() {}
  // ---- 조건 고르기(드롭다운 · 체크) ----
  var FOPEN = '';
  document.addEventListener('click', function (e) { if (FOPEN && e.target.isConnected && !e.target.closest('.dd')) { FOPEN = ''; renderChips(); } });
  document.addEventListener('keydown', function (e) { if (FOPEN && e.key === 'Escape') { FOPEN = ''; renderChips(); } });
  function toggle(arr, v) { if (v === '' || v === -1) return []; var i = arr.indexOf(v); return i >= 0 ? arr.filter(function (x) { return x !== v; }) : arr.concat([v]); }
  function count(list, fn) { var m = {}; list.forEach(function (r) { var k = fn(r); m[k] = (m[k] || 0) + 1; }); return m; }
  function ddBox(box, key, label, items, onPick) {
    var w = el('div', 'dd' + (FOPEN === key ? ' open' : '')), sel = items.filter(function (it) { return it.on; });
    if (sel.length) w.classList.add('has');
    var b = el('button'); b.type = 'button'; b.setAttribute('aria-expanded', String(FOPEN === key));
    b.appendChild(document.createTextNode(label + ' ')); b.appendChild(el('b', null, sel.length ? sel[0].t + (sel.length > 1 ? ' 외 ' + (sel.length - 1) : '') : '전체'));
    b.addEventListener('click', function (e) { e.stopPropagation(); FOPEN = FOPEN === key ? '' : key; renderChips(); });
    w.appendChild(b);
    var pop = el('div', 'pop');
    items.forEach(function (it) {
      var l = el('label'), c = el('input'); c.type = key === 'pd' ? 'radio' : 'checkbox'; if (key === 'pd') c.name = 'igpd'; c.checked = !!it.on;
      c.addEventListener('change', function () { S.shown = PAGE; S.kpi = ''; onPick(it); render(); });
      l.appendChild(c); l.appendChild(document.createTextNode(it.t)); if (it.n !== null) l.appendChild(el('i', null, (it.n || 0).toLocaleString('ko-KR'))); pop.appendChild(l);
    });
    w.appendChild(pop); box.appendChild(w);
  }
  var RO = ['서울', '경기', '인천', '강원', '충북', '충남', '대전', '세종', '전북', '광주·전남', '경북', '대구', '경남', '부산', '울산', '제주'];
  var CHK = '';
  var PDO = [['last', '최근 하루'], ['d3', '최근 3일'], ['week', '최근 7일'], ['m1', '최근 한 달'], ['all', '최근 두 달']];
  function renderChips() {
    var box = $('regionChips'); if (!box) return;
    if (S.tab !== 'win' && S.tab !== 'sch' && S.tab !== 'itm' && S.tab !== 'co') return;
    var ck = [S.items.length, S.maxD, S.tab, S.period, S.kpi, S.q, S.qi.join(','), S.regions.join(','), S.kinds.join(','), S.amts.join(','), S.csr.join(','), FOPEN].join('|');
    if (ck === CHK && box.firstChild) return; CHK = ck;
    box.textContent = '';
    var ok = S.items.length > 0;
    // 낙찰일: 언제 낙찰된 현장을 볼지 (지역·공종과 같은 모양의 칸)
    if (S.tab !== 'sch') ddBox(box, 'pd', '낙찰일', PDO.map(function (x) { return { t: x[1], v: x[0], n: null, on: S.kpi !== 'today' && S.period === x[0] }; }), function (it) { S.period = it.v; FOPEN = ''; if (it.v === 'm1' || it.v === 'all') loadFull(); });
    var rb = ok ? filtered('region') : [], rc = count(rb, function (r) { return r.rg || '미분류'; });
    ddBox(box, 'rg', '지역', RO.map(function (g) { return { t: g, v: g, n: rc[g], on: S.regions.indexOf(g) >= 0 }; }), function (it) { S.regions = toggle(S.regions, it.v); });
    var kb = ok ? filtered('kind') : [], kc = count(kb, function (r) { return r.cat; });
    ddBox(box, 'kd', '공종', CATORDER.map(function (c) { return { t: c, v: c, n: kc[c], on: S.kinds.indexOf(c) >= 0 }; }), function (it) { S.kinds = toggle(S.kinds, it.v); });
    var ab = ok ? filtered('amt') : [];
    ddBox(box, 'am', '금액', AMTR.map(function (x, i) { return { t: x[0], v: i, n: ab.filter(function (r) { return (r.amt || 0) >= x[1] && (r.amt || 0) < x[2]; }).length, on: S.amts.indexOf(i) >= 0 }; }), function (it) { S.amts = toggle(S.amts, it.v); });
    var cb = ok ? filtered('csr') : [];
    ddBox(box, 'cs', '착공', CSR.map(function (x, i) { return { t: x[0], v: i, n: cb.filter(function (r) { if (!r.cs) return false; var d = dday(r.cs); return d >= x[1] && d < x[2]; }).length, on: S.csr.indexOf(i) >= 0 }; }), function (it) { S.csr = toggle(S.csr, it.v); if (S.csr.length && S.tab === 'win') { S.sk = 'cs'; S.sd = 1; } });
    // 자리는 항상 잡아 두고 보이기만 바꿉니다 (조건을 고를 때 옆 칸이 밀리지 않게)
    var on = !!(S.regions.length || S.kinds.length || S.amts.length || S.csr.length || S.q || S.qi.length || S.kpi);
    var rs = el('button', 'wclr', '조건 모두 지우기'); rs.type = 'button';
    if (!on) { rs.style.visibility = 'hidden'; rs.tabIndex = -1; rs.setAttribute('aria-hidden', 'true'); }
    rs.addEventListener('click', function () { S.regions = []; S.kinds = []; S.amts = []; S.csr = []; S.q = ''; S.qi = []; S.kpi = ''; $('fQ').value = ''; S.shown = PAGE; render(); });
    box.appendChild(rs);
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
  // ===== 작업 화면(안채) v1: 숫자 카드 · 탭 · 찾기 · 조건 · 표 =====
  var WINFO = {
    win: ['낙찰정보', '낙찰 업체 · 내역서 품목 · 착공 시기, 다음 영업처를 한곳에서'],
    sch: ['착공 일정', '착공일 빠른 순 · 공사 시작 전에 먼저 연락할 현장'],
    itm: ['내역서 품목 찾기', '내가 파는 품목이 들어간 현장, 내역서에서 바로'],
    co: ['낙찰 업체', '조건에 맞는 낙찰 업체, 낙찰 금액 순 · 누르면 업체 정보'],
    wl: ['관심업체', '담아 둔 업체의 새 낙찰을 한곳에 · 새 낙찰은 아침 메일로'],
    lst: ['영업 목록', '체크해 담아 둔 현장 · 엑셀로 받아 바로 영업'],
    nt: ['알림 설정', '내 품목 · 지역 · 관심업체의 새 낙찰, 매일 아침 7:30 메일로']
  };
  var WSV = ['win', 'sch', 'itm', 'co', 'wl', 'lst', 'nt'];
  var HINT = { q: ['청사 신축', '내진보강', '하수관로', 'LH'], it: ['흡음판', '전선', '시스템비계', '스프링클러헤드', '레미콘', 'LED'] };
  var SEL = {}, LST = {};
  try { LST = JSON.parse(localStorage.getItem('ig_lst') || '{}') || {}; } catch (e) { LST = {}; }
  function lstSave() { try { localStorage.setItem('ig_lst', JSON.stringify(LST)); } catch (e) {} }
  function lstCount() { return Object.keys(LST).length; }
  var KPIV = { n: null, cs7: null, n7: null };
  var ITX = null, ITM = null, itxP = null, itmP = null;
  function idk(r) { return String(r.id || '').split('-')[0].replace(/^T/, ''); }
  function itN(r) { return (ITX && ITX[idk(r)]) || 0; }
  function itHits(r) { if (!S.qi.length || !ITM) return null; var L = ITM[idk(r)]; if (!L) return null; var h = L.filter(function (x) { return S.qi.some(function (w) { return x[0].indexOf(w) >= 0; }); }); return h.length ? h : null; }
  function loadITX() { if (!itxP) itxP = fetch(DATA_URL.replace('public.json', 'itx.json')).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (d) { ITX = d.k || {}; KPIV.n7 = d.n7; return ITX; }, function () { itxP = null; ITX = ITX || {}; return ITX; }); return itxP; }
  function memData(path, pub) {  // 내역서 품목 원본: 회원은 서버에서 받고(로그인 확인), 비회원·실패 시에는 맛보기 공개 파일
    var A = window.IGAUTH, pubGet = function () { return fetch(pub).then(function (r) { if (!r.ok) throw 0; return r.json(); }); };
    if (isGuest() || !A || !A.user || !A.token) return pubGet();
    return A.token().then(function (tk) { if (!tk) throw 0; return fetch(API + '/d/' + path, { headers: { 'Authorization': 'Bearer ' + tk } }); }).then(function (r) { if (!r.ok) throw 0; return r.json(); }).catch(pubGet);
  }
  function loadITM() { if (!itmP) itmP = memData('itm', '/data/itm_g.json').then(function (d) { ITM = {}; (d.items || []).forEach(function (x) { if (x[6]) ITM[x[6]] = x[5]; }); render(); return ITM; }, function () { itmP = null; }); return itmP; }
  function nf(n) { return (n || 0).toLocaleString('ko-KR'); }
  function md(x) { return x ? (+x.slice(5, 7)) + '.' + (+x.slice(8, 10)) : ''; }
  function bzOf(r) { var bz = r.b || ''; if (!bz) bz = bizOf(r.co); return bz; }
  function openRow(r) { var bz = bzOf(r); if (bz && !gateCo(bz)) return; openSite(r, bz, function (bk) { if (bz && gateCo(bz)) openShare({ co: r.co, biz: bz }, null, bk); }); }
  function wsGo(t) { S.tab = t; S.shown = PAGE; S.kpi = ''; SEL = {}; if (t === 'itm') { S.mode = 'it'; loadITM(); } else if (t !== 'itm' && S.mode === 'it' && !S.qi.length) S.mode = 'q';
    if (t === 'sch') { S.sk = 'cs'; S.sd = 1; } else if (t === 'co' || t === 'wl') { S.sk = 'amt'; S.sd = -1; } else if (S.sk === 'cs' && !S.csr.length) { S.sk = 'd'; S.sd = -1; }
    goHist(t); render(); }
  window.igWsGo = wsGo;
  window.addEventListener('hashchange', function () { var h = (location.hash || '').slice(1); if (WSV.indexOf(h) > -1 && h !== S.tab) wsGo(h); else if ((h === '' || h === 'home') && S.tab !== 'home') { S.tab = 'home'; render(); } });
  function sortL(L) {
    var k = S.sk, d = S.sd;
    return L.sort(function (a, b) {
      var x = a[k], y = b[k];
      if (k === 'rate' || k === 'np' || k === 'amt') { x = +x || 0; y = +y || 0; }
      if (k === 'cs') { x = x || '9999'; y = y || '9999'; }
      if (k === 'd') { x = x || ''; y = y || ''; }
      return x < y ? -d : x > y ? d : ((b.amt || 0) - (a.amt || 0));
    });
  }
  function thS(tr, label, key, cls) {
    var h = el('th', cls || '', label);
    if (key) { h.classList.add('s'); if (S.sk === key) h.classList.add(S.sd > 0 ? 'up' : 'dn'); h.addEventListener('click', function () { S.sd = S.sk === key ? -S.sd : (key === 'cs' ? 1 : -1); S.sk = key; render(); }); }
    tr.appendChild(h); return h;
  }
  function cbx(on, fn) { var c = el('input', 'cb'); c.type = 'checkbox'; c.checked = !!on; c.addEventListener('click', function (e) { e.stopPropagation(); fn(c.checked); }); return c; }
  function gateRow(cols, n) {
    var tr = el('tr', 'igcard gate'), td = el('td'); td.colSpan = cols;
    var w = el('div', 'gw'); w.appendChild(el('b', null, '남은 현장 ' + nf(n) + '곳, 한눈에')); w.appendChild(el('span', null, '가입하면 7일, 내역서 품목 · 착공 D-day · 아침 7:30 메일까지'));
    var b = el('button', 'wbtn pri', '가입하기'); b.type = 'button'; b.addEventListener('click', function () { openLogin('signup'); }); w.appendChild(b);
    td.appendChild(w); tr.appendChild(td); return tr;
  }
  function renderWin(list) {
    var board = $('board'); board.textContent = '';
    if (!list.length) {
      var e0 = el('div', 'wempty');
      if (S.tab === 'lst') { e0.appendChild(el('b', null, '아직 담은 현장이 없습니다')); e0.appendChild(document.createTextNode('낙찰정보에서 체크한 뒤 「영업 목록에 담기」를 누르면 여기에 모입니다.')); }
      else { e0.appendChild(el('b', null, '조건에 맞는 현장이 없습니다')); e0.appendChild(document.createTextNode('기간을 늘리거나 조건을 지워 보세요.')); }
      board.appendChild(e0); return;
    }
    var gated = document.documentElement.classList.contains('iggate'), PV = 10, cs = S.tab === 'sch';
    var pg = list.slice(0, S.shown), t = el('table', 'wt'), th = el('thead'), hr = el('tr');
    var h0 = el('th'); var all = cbx(pg.length && pg.every(function (r) { return SEL[r.id]; }), function (on) { pg.forEach(function (r) { if (on) SEL[r.id] = 1; else delete SEL[r.id]; }); render(); }); all.title = '이 화면 전부 선택'; h0.appendChild(all); hr.appendChild(h0);
    t.className = cs ? 'wt wt-cs' : 'wt wt-aw';
    if (cs) { thS(hr, '착공', 'cs'); thS(hr, '공종'); thS(hr, '현장명 · 발주처'); thS(hr, '지역'); thS(hr, '낙찰 금액', 'amt', 'tn'); thS(hr, '낙찰 업체'); thS(hr, '낙찰일', 'd'); }
    else { thS(hr, '낙찰일', 'd'); thS(hr, '공종'); thS(hr, '현장명 · 발주처'); thS(hr, '지역'); thS(hr, '낙찰 금액', 'amt', 'tn'); thS(hr, '투찰률', 'rate', 'tn'); thS(hr, '참여', 'np', 'tn'); thS(hr, '낙찰 업체'); thS(hr, '착공', 'cs'); }
    th.appendChild(hr); t.appendChild(th);
    var tb = el('tbody'), ncol = hr.children.length;
    var itLock = !!(S.qi.length && curEmail() && ME && ME.tier === 'free');   // 가입만: 품목 찾기 결과 10곳까지
    if (itLock) pg = pg.slice(0, PV + 1);
    pg.forEach(function (r, ri) {
      if (itLock && ri === PV) { var gt = el('tr', 'gate'), gd = el('td'); gd.colSpan = ncol; var gw = el('div', 'gw'); gw.appendChild(el('b', null, '「' + S.qi.join(', ') + '」 들어간 현장 ' + nf(list.length - PV) + '곳 더')); gw.appendChild(el('span', null, '일감 마스터는 찾은 현장 전부와 품목 수량, 매일 아침 알림까지')); var gb = el('button', 'wbtn pri', '일감 마스터 보기'); gb.type = 'button'; gb.addEventListener('click', function () { location.href = 'pro.html#buy'; }); gw.appendChild(gb); gd.appendChild(gw); gt.appendChild(gd); tb.appendChild(gt); return; }
      if (gated && ri === PV) tb.appendChild(gateRow(ncol, list.length - PV));
      var tr = el('tr', (SEL[r.id] ? 'ck' : '') + (ri < PV ? ' igpv' : '')), mem = !!curEmail() || ri < PV;
      var c0 = el('td', 'tc0'); c0.appendChild(cbx(SEL[r.id], function (on) { if (on) SEL[r.id] = 1; else delete SEL[r.id]; render(); })); tr.appendChild(c0);
      var dt = el('td', 'tdd', md(r.d));
      var kd = el('td', 'tkd'); kd.appendChild(el('span', 'tkp', r.cat || '기타'));
      var nm = el('td', 'tnm'), nb = el('b'); if (mem) nb.textContent = r.nm; else nb.appendChild(lockSplit(r.nm)); nm.appendChild(nb);
      var ds = el('span'); if (mem) ds.textContent = r.dm || ''; else ds.appendChild(lockSplit(r.dm)); nm.appendChild(ds);
      var h = itHits(r), ic = itN(r);
      if (h) nm.appendChild(el('span', 'thit', '내역서 · ' + h[0][0] + (h[0][1] ? ' ' + nf(h[0][1]) + (h[0][2] ? ' ' + h[0][2] : '') : '') + (h.length > 1 ? ' 외 ' + (h.length - 1) + '개' : '')));
      else if (ic && !cs) nm.appendChild(el('span', 'tdoc', '내역서 품목 ' + ic + '개'));
      var rg = el('td', 'trg tnp', r.rg || '-');
      var am = el('td', 'tam tn', money(r.amt));
      var co = el('td', 'tco'), cw = el('span', 'tcw'); cw.appendChild(el('span', null, r.co)); cw.appendChild(starBtn(r.co, bzOf(r))); co.appendChild(cw);
      var cc = el('td', 'tcs');
      if (r.cs) { var w = el('span', 'tcsw'), x = dday(r.cs); w.appendChild(el('b', null, md(r.cs))); w.appendChild(el('i', x > 31 || x < 0 ? 'tfar' : x === 0 ? 'tnow' : x <= 7 ? 'thot' : '', x < 0 ? '착공함' : x === 0 ? '오늘 착공' : 'D-' + x)); cc.appendChild(w); } else cc.appendChild(el('span', 'tcsw none', '-'));
      if (cs) { [cc, kd, nm, rg, am, co].forEach(function (x) { tr.appendChild(x); });  tr.appendChild(dt); }
      else {
        var rt = el('td', 'trt tn', r.rate ? (+r.rate).toFixed(2) + '%' : '-'), np = el('td', 'tnpc tn tnp', r.np ? nf(+r.np) + '곳' : '-');
        [dt, kd, nm, rg, am, rt, np, co, cc].forEach(function (x) { tr.appendChild(x); });
      }
      tr.tabIndex = 0;
      tr.addEventListener('click', function (e) { if (e.target.closest('button,a,input')) return; openRow(r); });
      tr.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && e.target === tr) { e.preventDefault(); openRow(r); } });
      tb.appendChild(tr);
    });
    t.appendChild(tb); board.appendChild(t);
    if (list.length > S.shown && !itLock) board.appendChild(moreBtn(list.length));
  }
  function moreBtn(n) { var m = el('div', 'wmore'), b = el('button', 'wbtn', '더 보기 (' + nf(n - S.shown) + ' 남음)'); b.type = 'button'; b.addEventListener('click', function () { S.shown += PAGE; render(); }); m.appendChild(b); return m; }
  function coAgg(list, wl) {
    var m = {};
    list.forEach(function (r) { var x = m[r.co] || (m[r.co] = { co: r.co, n: 0, amt: 0, rg: {}, last: '', cs: 0, biz: '', fresh: 0 }); x.n++; x.amt += r.amt || 0; x.rg[r.rg] = (x.rg[r.rg] || 0) + 1; if ((r.d || '') > x.last) x.last = r.d; if (r.cs && dday(r.cs) >= 0) x.cs++; if (r.b) x.biz = r.b; if (WL[r.co] && r.d > (WL[r.co].seen || '')) x.fresh++; });
    if (wl) Object.keys(WL).forEach(function (k) { if (!m[k]) m[k] = { co: k, n: 0, amt: 0, rg: {}, last: '', cs: 0, biz: WL[k].b || '', fresh: 0 }; });
    return Object.keys(m).map(function (k) { var x = m[k]; x.rgs = Object.keys(x.rg).sort(function (a, b) { return x.rg[b] - x.rg[a]; }).slice(0, 2).join(' · ') || '-'; if (!x.biz) x.biz = bizOf(k); return x; });
  }
  function renderCoT(list, wl) {
    var board = $('board'); board.textContent = '';
    var A = coAgg(list, wl);
    var k = { n: 1, amt: 1, last: 1, cs: 1, fresh: 1 }[S.sk] ? S.sk : 'amt';
    A.sort(function (a, b) { var x = a[k], y = b[k]; return (x < y ? 1 : x > y ? -1 : (b.amt - a.amt)) * (S.sd < 0 ? 1 : -1); });
    if (wl) A.sort(function (a, b) { return (b.fresh > 0) - (a.fresh > 0); });
    if (!A.length) {
      var e0 = el('div', 'wempty');
      if (wl) { e0.appendChild(el('b', null, '아직 담은 업체가 없습니다')); e0.appendChild(document.createTextNode('업체 이름 옆 ☆를 누르면 여기에 모이고, 새 낙찰이 나면 NEW로 표시됩니다.')); var g = el('button', 'wbtn pri', '낙찰 업체 보기'); g.type = 'button'; g.addEventListener('click', function () { wsGo('tcw'); }); e0.appendChild(el('br')); e0.appendChild(g); }
      else { e0.appendChild(el('b', null, '조건에 맞는 업체가 없습니다')); e0.appendChild(document.createTextNode('기간을 늘리거나 조건을 지워 보세요.')); }
      board.appendChild(e0); return 0;
    }
    var gated = !wl && document.documentElement.classList.contains('iggate'), PV = 10;
    var t = el('table', 'wt wt-co'), th = el('thead'), hr = el('tr');
    hr.appendChild(el('th')); thS(hr, '낙찰 업체'); thS(hr, '주요 지역'); if (wl) thS(hr, '새 낙찰', 'fresh', 'tn'); thS(hr, '낙찰 건수', 'n', 'tn'); thS(hr, '낙찰 합계', 'amt', 'tn'); thS(hr, '착공 앞둔 현장', 'cs', 'tn'); thS(hr, '최근 낙찰', 'last');
    th.appendChild(hr); t.appendChild(th);
    var tb = el('tbody'), ncol = hr.children.length;
    A.slice(0, S.shown).forEach(function (x, ri) {
      if (gated && ri === PV) tb.appendChild(gateRow(ncol, A.length - PV));
      var tr = el('tr', ri < PV ? 'igpv' : '');
      var c0 = el('td', 'tc0'), cw = el('span', 'tcw'); c0.appendChild(cw); cw.appendChild(starBtn(x.co, x.biz)); tr.appendChild(c0);
      var nm = el('td', 'tco'), nw = el('span', 'tcw'); nw.appendChild(el('span', null, x.co)); if (x.fresh && wl) nw.appendChild(el('span', 'tnew', 'NEW')); nm.appendChild(nw); tr.appendChild(nm);
      tr.appendChild(el('td', 'trg tnp', x.rgs));
      if (wl) tr.appendChild(el('td', 'tn tnp', x.fresh ? x.fresh + '건' : '-'));
      tr.appendChild(el('td', 'tn tnp', x.n ? nf(x.n) + '건' : '-'));
      tr.appendChild(el('td', 'tn tam', x.amt ? money(x.amt) : '-'));
      var c5 = el('td', 'tn'); if (x.cs) { var w = el('span', 'tcsw'); w.appendChild(el('i', null, x.cs + '곳')); c5.appendChild(w); } else c5.appendChild(el('span', 'tcsw none', '-')); tr.appendChild(c5);
      tr.appendChild(el('td', 'tdd', md(x.last) || '-'));
      tr.tabIndex = 0;
      var go = function () { if (x.biz) { if (gateCo(x.biz)) openShare({ co: x.co, biz: x.biz }); } else { S.q = x.co; $('fQ').value = x.co; S.period = 'all'; wsGo('win'); } };
      tr.addEventListener('click', function (e) { if (e.target.closest('button,a,input')) return; go(); });
      tr.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && e.target === tr) { e.preventDefault(); go(); } });
      tb.appendChild(tr);
    });
    t.appendChild(tb); board.appendChild(t);
    if (A.length > S.shown) board.appendChild(moreBtn(A.length));
    return A.length;
  }
  function paintKpi() {
    var box = $('wkpi'); if (!box) return;
    var day = FULLD ? S.items.filter(function (r) { return r.d === FULLD; }) : [], sum = 0; day.forEach(function (r) { sum += r.amt || 0; });
    var V = {
      today: [(FULLD ? md(FULLD) + ' ' : '최근 ') + '낙찰된 공사', FULLD ? day.length : null, '건', FULLD ? '합계 ' + money(sum) + ' · 업체·금액 보기' : '\u00a0'],
      cs7: ['이번 주 착공하는 현장', KPIV.cs7, '곳', '착공 날짜순 보기'],
      doc: ['품목까지 보이는 현장', KPIV.n7, '곳', '내 품목으로 찾기'],
      all: ['두 달간 관급공사 낙찰', KPIV.n, '건', '지역·공종으로 찾기']
    };
    var ON = { today: S.kpi === 'today' && S.tab === 'win', cs7: S.tab === 'sch' && S.csr.length === 1 && S.csr[0] === 1, doc: S.tab === 'itm' && S.period === 'week' && !S.qi.length, all: S.tab === 'win' && S.period === 'all' && !S.kpi };
    Array.prototype.forEach.call(box.children, function (b) {
      var k = b.getAttribute('data-k'), v = V[k]; if (!v) return;
      b.children[0].textContent = v[0];
      var bb = b.children[1]; bb.textContent = v[1] == null ? '\u00a0' : nf(v[1]); if (v[1] != null) bb.appendChild(el('i', null, v[2]));
      b.children[2].textContent = v[3];
      b.classList.toggle('on', !!ON[k]);
    });
  }
  (function () {
    var box = $('wkpi'); if (box) box.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-k]'); if (!b) return; var k = b.getAttribute('data-k'), on = b.classList.contains('on');
      S.kpi = ''; S.csr = []; S.qi = []; if (S.mode === 'it') S.mode = 'q';
      if (on) { S.period = 'd3'; wsGo('win'); return; }
      if (k === 'today') { S.tab = 'win'; S.kpi = 'today'; S.shown = PAGE; S.sk = 'd'; S.sd = -1; goHist('win'); render(); }
      else if (k === 'cs7') { S.csr = [1]; wsGo('sch'); }
      else if (k === 'doc') { S.period = 'week'; wsGo('itm'); }
      else { S.period = 'all'; wsGo('win'); }
    });
    var tb = $('wtabs'); if (tb) tb.addEventListener('click', function (e) { var b = e.target.closest('button[data-t]'); if (b) wsGo(b.getAttribute('data-t')); });
    var mo = $('wmode'); if (mo) mo.addEventListener('click', function (e) { var b = e.target.closest('button[data-m]'); if (!b) return; S.mode = b.getAttribute('data-m'); if (S.mode === 'it') loadITM(); paintFind(); $('fQ').focus(); });
    var pe = $('wper'); if (pe) pe.addEventListener('click', function (e) { var b = e.target.closest('button[data-v]'); if (!b) return; S.period = b.getAttribute('data-v'); S.kpi = ''; S.shown = PAGE; if (S.tab === 'sch' || S.tab === 'wl' || S.tab === 'lst' || S.tab === 'nt') { S.tab = 'win'; goHist('win'); } render(); });
    var ad = $('waddL'); if (ad) ad.addEventListener('click', function () {
      var ks = Object.keys(SEL); if (!ks.length) return;
      if (S.tab === 'lst') { ks.forEach(function (k) { delete LST[k]; }); SEL = {}; lstSave(); render(); say(ks.length + '건을 영업 목록에서 뺐습니다'); return; }
      ks.forEach(function (k) { LST[k] = 1; }); SEL = {}; lstSave(); render(); say(ks.length + '건을 영업 목록에 담았습니다');
    });
  })();
  var lastMode = '';
  function paintFind() {
    var it = S.mode === 'it', mo = $('wmode');
    if (mo) Array.prototype.forEach.call(mo.children, function (b) { b.classList.toggle('on', b.getAttribute('data-m') === S.mode); });
    var q = $('fQ'); q.placeholder = it ? '내가 파는 품목을 쉼표로 (예: 흡음판, 전선, 시스템비계)' : '현장명 · 업체명 · 발주처로 찾기';
    if (lastMode !== S.mode) { lastMode = S.mode; var h = $('whint'); h.textContent = ''; h.appendChild(document.createTextNode(it ? '내역서 품목 예시' : '자주 찾는 말'));
      HINT[S.mode].forEach(function (w) { var b = el('button', null, w); b.type = 'button'; b.addEventListener('click', function () { $('fQ').value = w; doFind(); }); h.appendChild(b); }); }
  }
  function doFind() {
    var v = $('fQ').value.trim();
    if (S.mode === 'it') { S.q = ''; S.qi = v ? v.split(/[,，]/).map(function (x) { return x.trim(); }).filter(Boolean) : []; if (S.qi.length) { loadITM(); if (S.period === 'last' || S.period === 'd3' || S.period === 'week') S.period = 'm1'; if (S.tab !== 'win' && S.tab !== 'itm') S.tab = 'win'; } }
    else { S.qi = []; S.q = v; if (S.tab === 'wl' || S.tab === 'lst' || S.tab === 'nt') S.tab = 'win'; }
    S.kpi = ''; S.shown = PAGE; goHist(S.tab); render();
  }
  function paintFrame(t) {
    var inf = WINFO[t] || WINFO.win;
    if ($('title').textContent !== inf[0]) $('title').textContent = inf[0];
    if ($('wdesc').textContent !== inf[1]) $('wdesc').textContent = inf[1];
    var tb = $('wtabs'); if (tb) Array.prototype.forEach.call(tb.children, function (b) { b.classList.toggle('on', b.getAttribute('data-t') === t); });
    var pe = $('wper'); if (pe) Array.prototype.forEach.call(pe.children, function (b) { b.classList.toggle('on', (t === 'win' || t === 'itm' || t === 'co') && S.kpi !== 'today' && b.getAttribute('data-v') === S.period); });
    $('wq').hidden = t === 'wl' || t === 'lst' || t === 'nt';
    var n = Object.keys(SEL).length, sn = $('wselN'); sn.textContent = ''; sn.appendChild(document.createTextNode('선택 ')); sn.appendChild(el('b', null, n)); sn.appendChild(document.createTextNode('건'));
    var ad = $('waddL'); ad.disabled = !n; ad.textContent = t === 'lst' ? '목록에서 빼기' : '영업 목록에 담기';
    var rows = !(t === 'co' || t === 'wl' || t === 'nt');
    sn.style.visibility = rows ? '' : 'hidden'; ad.style.visibility = rows ? '' : 'hidden'; $('dl').style.visibility = t === 'nt' ? 'hidden' : '';
    paintFind(); paintKpi();
  }
  /* 첫 화면 '오늘 전화할 곳': 지역을 고르면 그 자리에서 착공 가까운 낙찰 현장 3곳 */
  function recentLo() { if (!S.maxD) return ''; var d = new Date(S.maxD + 'T00:00:00'); d.setDate(d.getDate() - 7); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function callPick(rg) {
    var lo = recentLo(); var pool = S.items.filter(function (r) { if (!r.cs || !r.co || (rg && r.rg !== rg) || r.d < lo) return false; var x = dday(r.cs); return x >= 0 && x <= 10; });
    var byAmt = function (a, b) { return (b.amt || 0) - (a.amt || 0); }, top = [];
    [[0, 1], [2, 5], [6, 10]].forEach(function (g) { top = top.concat(pool.filter(function (r) { var x = dday(r.cs); return x >= g[0] && x <= g[1]; }).sort(byAmt).slice(0, 1)); });
    if (top.length < 3) top = top.concat(pool.filter(function (r) { return top.indexOf(r) < 0; }).sort(byAmt).slice(0, 3 - top.length));
    top.sort(function (a, b) { return (dday(a.cs) - dday(b.cs)) || byAmt(a, b); });
    return { pool: pool, top: top };
  }
  /* 자료가 오기 전에 미리 채워 둔 줄을 눌러도, 자료가 오면 바로 그 업체 창을 엽니다 */
  var PEND = '';
  document.addEventListener('click', function (e) {
    var li = e.target && e.target.closest && e.target.closest('#lpCallL li[data-id], #lpLive tr[data-id]'); if (!li) return;
    var box = li.parentNode; if (box.dataset.b === '1') return;
    PEND = li.getAttribute('data-id');
  }, true);
  document.addEventListener('change', function (e) { if (e.target && e.target.id === 'lpRg') { try { if (e.target.value) localStorage.setItem('ig_crg', e.target.value); else localStorage.removeItem('ig_crg'); } catch (x) {} paintCall(); } });
  function paintCall() {
    var ol = $('lpCallL'), sel = $('lpRg'); if (!ol || !sel || !S.items.length) return;
    var rg = sel.value, P = callPick(rg);
    var now = new Date(), tdy = now.getFullYear() + '-' + ('0' + (now.getMonth() + 1)).slice(-2) + '-' + ('0' + now.getDate()).slice(-2);
    var bind = function (li, r) { li.addEventListener('click', function () { openRow(r); }); li.addEventListener('keydown', function (e) { if (e.key === 'Enter') openRow(r); }); };
    if (ol.dataset.d === tdy && (ol.dataset.rg || '') === rg && !ol.dataset.b) {
      var byId = {}; S.items.forEach(function (r) { byId[r.id] = r; });
      ol.dataset.b = '1'; [].forEach.call(ol.children, function (li) { var r = byId[li.getAttribute('data-id')]; if (r) bind(li, r); });
      if (PEND && byId[PEND]) { var pr = byId[PEND]; PEND = ''; openRow(pr); } return;
    }
    ol.textContent = ''; ol.dataset.d = ''; ol.dataset.b = '1'; ol.dataset.rg = rg;
    if (!P.top.length) { ol.appendChild(el('li', 'emp', (rg || '전국') + '은 10일 안에 착공하는 낙찰 현장이 아직 없습니다')); }
    P.top.forEach(function (r) {
      var x = dday(r.cs), li = el('li', 'igpv'); li.tabIndex = 0;
      li.appendChild(el('i', x <= 3 ? 'hot' : null, x === 0 ? '오늘 착공' : 'D-' + x));
      var c = el('div', 'cn'); c.appendChild(el('b', null, r.nm)); c.appendChild(el('span', null, (r.rg || '') + ' · ' + r.co)); li.appendChild(c);
      li.appendChild(el('strong', null, money(r.amt))); li.appendChild(el('em', null, '업체 보기'));
      bind(li, r); ol.appendChild(li);
    });
    $('lpCallS').textContent = (rg || '전국') + ' · 착공 10일 안 낙찰 현장 ' + nf(P.pool.length) + '곳 중 가까운 순';
  }
  function paintTicker() {
    var tk = $('lpTk'); if (!tk || tk.childNodes.length || !S.items.length) return;
    var rows = S.items.filter(function (r) { return r.d >= ago(2); }).sort(function (a, b) { return (b.amt || 0) - (a.amt || 0); }).slice(0, 14);
    var mk = function () { var f = document.createDocumentFragment(); rows.forEach(function (r) { var it = el('span', 'lp-tki'); it.appendChild(el('em', null, md(r.d) + ' · ' + (r.rg || ''))); it.appendChild(el('b', null, r.nm.length > 26 ? r.nm.slice(0, 26) + '…' : r.nm)); it.appendChild(el('strong', null, money(r.amt))); it.appendChild(el('span', null, r.co)); f.appendChild(it); }); return f; };
    tk.appendChild(mk()); tk.appendChild(mk());
  }
  function paintLive() {
    var tb = $('lpLive'); if (!tb || !S.items.length || !FULLD) return;
    var lo = recentLo(); var pool = S.items.filter(function (r) { if (!r.cs || !r.co || r.d < lo) return false; var x = dday(r.cs); return x >= 0 && x <= 10; });
    var byAmt = function (a, b) { return (b.amt || 0) - (a.amt || 0); }, top = [];
    [[0, 1], [2, 5], [6, 10]].forEach(function (g) { top = top.concat(pool.filter(function (r) { var x = dday(r.cs); return x >= g[0] && x <= g[1]; }).sort(byAmt).slice(0, 2)); });
    if (top.length < 6) top = top.concat(pool.filter(function (r) { return top.indexOf(r) < 0; }).sort(byAmt).slice(0, 6 - top.length));
    top.sort(function (a, b) { return (dday(a.cs) - dday(b.cs)) || byAmt(a, b); });
    var now = new Date(), tdy = now.getFullYear() + '-' + ('0' + (now.getMonth() + 1)).slice(-2) + '-' + ('0' + now.getDate()).slice(-2);
    var bind = function (tr, r) { tr.addEventListener('click', function () { openRow(r); }); tr.addEventListener('keydown', function (e) { if (e.key === 'Enter') openRow(r); }); };
    if (tb.dataset.d === tdy && !tb.dataset.b) {
      var byId = {}; S.items.forEach(function (r) { byId[r.id] = r; }); tb.dataset.b = '1';
      [].forEach.call(tb.rows, function (tr, i) { var r = byId[tr.getAttribute('data-id')] || top[i]; if (r) bind(tr, r); });
      if (PEND && byId[PEND]) { var pr = byId[PEND]; PEND = ''; openRow(pr); } return;
    }
    tb.dataset.b = '1';
    tb.textContent = '';
    top.forEach(function (r) {
      var tr = el('tr', 'igpv'); tr.tabIndex = 0; var x = dday(r.cs);
      var c = el('td', 'lcs'); c.appendChild(el('i', x <= 3 ? 'hot' : null, x === 0 ? '오늘 착공' : 'D-' + x)); c.appendChild(el('b', null, md(r.cs))); tr.appendChild(c);
      var n = el('td', 'lnm'); n.appendChild(el('b', null, r.nm)); n.appendChild(el('span', null, r.dm || '')); tr.appendChild(n);
      tr.appendChild(el('td', 'lrg', r.rg || '-')); tr.appendChild(el('td', 'lco', r.co)); tr.appendChild(el('td', 'ln lam', money(r.amt)));
      var t = el('td', 'ltd'); t.appendChild(el('span', x <= 3 ? 'now' : null, x <= 3 ? '지금' : x <= 7 ? '이번 주' : '미리 준비')); tr.appendChild(t);
      tr.addEventListener('click', function () { openRow(r); });
      tr.addEventListener('keydown', function (e) { if (e.key === 'Enter') openRow(r); });
      tb.appendChild(tr);
    });
    $('lpLiveN').textContent = '착공 10일 안 낙찰 현장 ' + nf(pool.length) + '곳 중 착공 가까운 순';
  }
  function sumLine(n, unit, extra) { var m = $('meta'); m.textContent = ''; m.appendChild(el('b', null, nf(n))); m.appendChild(document.createTextNode(unit + ' ')); if (extra) m.appendChild(el('span', null, '· ' + extra)); }

  function fmtBiz(b) { b = (b || '').replace(/\D/g, ''); return b.length === 10 ? b.slice(0, 3) + '-' + b.slice(3, 5) + '-' + b.slice(5) : b; }
  function srcOf(r) {
    var u = r.u;
    if (!u && /^[A-Z0-9]+-\d{3}$/.test(r.id || '')) { var p = r.id.split('-'); u = 'https://www.g2b.go.kr/link/PNPE027_01/single/?bidPbancNo=' + p[0] + '&bidPbancOrd=' + p[1]; }
    return u && /^https:\/\/([a-z0-9.-]+\.)?g2b\.go\.kr\//.test(u) ? u : '';
  }
  window.igOpenSite = function (r) { openSite(r); };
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
      else { var oc = function () { d.close(); openCo(function () { d.showModal(); }); }; put(vT, lockBtn('업체 정보 창에서 보기', oc)); put(vA, lockBtn('업체 정보 창에서 보기', oc)); }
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
    if (bz) { var mo = el('button', 'more', '이 업체 낙찰 이력 보기'); mo.type = 'button'; mo.addEventListener('click', function () { d.close(); openCo(function () { d.showModal(); }); }); cc.appendChild(mo); }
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
        if (sr) { var mxp = P + (sr - x0) * 10 * bw; svg += '<line x1="' + mxp.toFixed(1) + '" x2="' + mxp.toFixed(1) + '" y1="0" y2="' + H + '" stroke="#14171c" stroke-width="3"/><text x="' + Math.min(W - 70, Math.max(4, mxp + 6)).toFixed(1) + '" y="14" font-size="14" font-weight="800" fill="#14171c">이 현장 ' + sr.toFixed(2) + '%</text>'; }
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
      var q = el('input', 'nxq'); q.type = 'search'; q.placeholder = '품목 이름 (예: 컨테이너, 비계, 사무)'; q.setAttribute('enterkeyhint', 'search'); var qb = el('button', 'nxb', '찾기'); qb.type = 'button'; var qr = el('div', 'nxr'); qr.appendChild(q); qr.appendChild(qb); if (!guest) nxc.appendChild(qr); var qw = '';
      var tb = el('table', 'nxt'), sk = 'a', sd = -1, cols = [['품명 · 규격', 'n'], ['수량', 'q'], ['금액', 'a']];
      var fmtQ = function (x) { return (Math.round(x[3] * 100) / 100).toLocaleString('ko-KR') + (x[2] ? ' ' + x[2] : ''); };
      var fmtA = function (n) { return n ? (n >= 1e8 ? (Math.round(n / 1e7) / 10) + '억' : n >= 1e4 ? Math.round(n / 1e4).toLocaleString('ko-KR') + '만' : n.toLocaleString('ko-KR')) : '-'; };
      var draw = function () {
        tb.textContent = ''; var hr = el('tr');
        cols.forEach(function (c) { var th = el('th', c[1] === sk ? 'on' : null, c[0] + (c[1] === sk ? (sd < 0 ? ' ▼' : ' ▲') : '')); th.addEventListener('click', function () { if (sk === c[1]) sd = -sd; else { sk = c[1]; sd = c[1] === 'n' ? 1 : -1; } draw(); }); hr.appendChild(th); });
        tb.appendChild(hr);
        var w = qw;
        var list = rows.filter(function (x) { return !w || (x[0] + x[1]).replace(/\s/g, '').indexOf(w) > -1; });
        list.sort(function (a, b) { var A = sk === 'n' ? a[0] : sk === 'q' ? a[3] : a[4], B = sk === 'n' ? b[0] : sk === 'q' ? b[3] : b[4]; return (A < B ? -1 : A > B ? 1 : 0) * sd; });
        list.forEach(function (x, i) {
          var tr = el('tr', guest && i >= 3 ? 'lk3' : null), t1 = el('td', 'n');
          t1.appendChild(el('b', null, x[0])); if (x[1]) t1.appendChild(el('small', null, x[1]));
          tr.appendChild(t1); tr.appendChild(el('td', 'q', fmtQ(x))); tr.appendChild(el('td', 'a', fmtA(x[4]))); tb.appendChild(tr);
        });
        if (!list.length) { var er = el('tr'), et = el('td', 'na', '찾는 품목이 없습니다.'); et.colSpan = 3; er.appendChild(et); tb.appendChild(er); }
      };
      var tw = el('div', 'nxw'); tw.appendChild(tb); var go = function () { qw = (q.value || '').replace(/\s/g, ''); draw(); tw.scrollTop = 0; }; qb.addEventListener('click', go); q.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); go(); } }); q.addEventListener('input', function () { if (!q.value && qw) go(); }); draw(); nxc.appendChild(tw);
      requestAnimationFrame(function () { var h0 = Math.min(tw.scrollHeight, 560); if (h0 > 0) tw.style.height = h0 + 'px'; });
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
    var pNx = NXC[dg] ? Promise.resolve(NXC[dg]) : memData('nx/' + dg, '/data/nxg/' + dg + '.json').catch(function () { return {}; }).then(function (m) { NXC[dg] = m; return m; });
    pNx.then(showNx);
    var shown = false, go = function () { if (shown) return; shown = true; if (!d.open) d.show(); };
    Promise.all([pCt, pBf, pNx, pAn]).then(go, go); setTimeout(go, 1500);
  }
  function openShare(c, src, back) {
    var d = $('sh');
    if (!d) {
      d = document.createElement('dialog'); d.id = 'sh';
      d.innerHTML = '<div class="lh"><button type="button" class="bk" id="shBack" hidden>‹ 현장 정보</button><h3 id="shName"></h3><button type="button" class="cp" id="shCopy">링크 복사</button><button type="button" class="x" aria-label="닫기">×</button></div><iframe id="shFrame" title="업체 페이지"></iframe>';
      document.body.appendChild(d);
      d.querySelector('.x').addEventListener('click', function () { d.close(); });
      d.addEventListener('click', function (e) { if (e.target === d) d.close(); });
      $('shBack').addEventListener('click', function () { var f = d._back; d.close(); if (f) f(); });
      $('shFrame').addEventListener('load', function () { var b = d.getAttribute('data-biz'), w = this.contentWindow; if (!b || !w) return; var q = CTC[b], ct = q && q.contacts && q.contacts[b]; try { w.postMessage({ ig: 'ctx', biz: b, mem: !isGuest(), ct: ct || null }, location.origin); } catch (x) {} });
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
    d._back = back || null; $('shBack').hidden = !back; d.setAttribute('data-biz', c.biz || '');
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
    if (WSV.indexOf(S.tab) < 0 && S.tab !== 'home' && S.tab !== 'st') S.tab = 'win';
    syncGnb(); renderAcc();
    document.body.classList.toggle('ph', S.tab === 'home'); document.body.setAttribute('data-tab', S.tab);
    if (S.tab === 'home') { paintLive(); paintTicker(); paintCall(); markReady(); return; }
    var t = S.tab;
    paintFrame(t); renderChips(); markReady();
    var board = $('board');
    if (t === 'nt') {
      board.textContent = ''; var cw = el('div', 'wcards'); cw.appendChild(itemCard()); cw.appendChild(regionCard()); cw.appendChild(accountCard()); board.appendChild(cw);
      var mm = $('meta'); mm.textContent = ''; mm.appendChild(document.createTextNode('관심업체 ')); mm.appendChild(el('b', null, nf(wlCount()))); mm.appendChild(document.createTextNode('곳 · 알림 지역 ')); mm.appendChild(el('b', null, nf(RG.length))); mm.appendChild(document.createTextNode('곳 · 내 품목 ')); mm.appendChild(el('b', null, nf(IT.length))); mm.appendChild(document.createTextNode('개')); markReady(); return;
    }
    var wlc = t === 'wl' && S.partial ? wlCached() : null;
    var needFull = t === 'sch' || t === 'wl' || t === 'lst' || S.period === 'm1' || S.period === 'all' || !!S.q.trim() || S.csr.length;
    if (S.partial && !wlc && needFull) {   // 최근 8일치로는 부족한 화면: 전체가 올 때까지 같은 자리에서 기다립니다
      pendingRender = true; loadFull();
      if (!board.querySelector('.wload')) { board.textContent = ''; board.appendChild(el('div', 'wload', '낙찰 자료를 불러오는 중입니다')); }
      return;
    }
    if (!S.items.length && !wlc) { if (!board.querySelector('.wload')) { board.textContent = ''; board.appendChild(el('div', 'wload', '낙찰 자료를 불러오는 중입니다')); } return; }
    if ((t === 'itm' || S.qi.length) && !ITM) { loadITM(); if (S.qi.length) { if (!board.querySelector('.wload')) { board.textContent = ''; board.appendChild(el('div', 'wload', '내역서 품목을 찾는 중입니다')); } return; } }
    markReady();
    if (t === 'wl') {
      var wlist = S.items.filter(function (r) { return WL[r.co]; });
      if (wlc) { pendingRender = true; loadFull(); var seenId = {}; wlist.forEach(function (r) { seenId[r.id] = 1; }); wlc.forEach(function (r) { if (WL[r.co] && !seenId[r.id]) wlist.push(r); }); }
      else if (!S.partial) { try { localStorage.setItem('ig_wlrows', JSON.stringify(wlist.slice(0, 400))); } catch (e) {} }
      var seenBefore = JSON.stringify(WL), fr = 0;
      var cn = renderCoT(wlist, true); coAgg(wlist, true).forEach(function (x) { fr += x.fresh ? 1 : 0; });
      sumLine(cn, '곳', fr ? '새 낙찰이 난 업체 ' + fr + '곳' : (curEmail() ? '담은 업체 · 새 낙찰은 아침 메일로' : '이 기기에 저장 · 로그인하면 폰과 PC에서 같이'));
      if (!S.partial && S.maxD) { Object.keys(WL).forEach(function (k) { WL[k].seen = S.maxD; }); if (JSON.stringify(WL) !== seenBefore) wlSave(); }
      return;
    }
    var list = t === 'lst' ? S.items.filter(function (r) { return LST[r.id]; }) : filtered().slice();
    if (t === 'co') { var n = renderCoT(list); sumLine(n || 0, '곳', '조건에 맞는 낙찰 업체 · 누르면 업체 정보'); return; }
    sortL(list); renderWin(list);
    var sm = 0; list.forEach(function (r) { sm += r.amt || 0; });
    sumLine(list.length, '건', '합계 ' + money(sm) + (S.qi.length ? ' · 내역서에 「' + S.qi.join(', ') + '」' : '') + (S.kpi === 'today' ? ' · ' + md(FULLD) + ' 하루' : ''));
    if (S.qi.length) {
      var have = S.qi.every(function (w) { return IT.indexOf(w) > -1; }), ab = el('button', 'wbtn sm walert' + (have ? ' on' : ''), have ? '아침 알림 받는 중' : '「' + S.qi.join(', ') + '」 새 낙찰, 아침 알림 받기'); ab.type = 'button';
      ab.addEventListener('click', function () { if (have) { wsGo('nt'); return; } itAdd(S.qi); say('「' + S.qi.join(', ') + '」 새 낙찰을 매일 아침 메일로 보내드립니다' + (curEmail() ? '' : ' · 로그인하면 시작')); if (!curEmail()) openLogin('signup'); render(); });
      $('meta').appendChild(ab);
    }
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
  function setDay() { var dc = {}; S.items.forEach(function (r) { if (r.d) dc[r.d] = (dc[r.d] || 0) + 1; }); FULLD = Object.keys(dc).sort().reverse().filter(function (k) { return dc[k] >= 50; })[0] || S.maxD; }
  function boot(data) {
    S.items = data.items || []; S.items.forEach(function (r) { r.cat = catOf(r); if (r.ck && !r.cc) r.cc = r.co; }); S.corp = data.corp || {}; S.sample = !!data.sample; S.partial = !!data.partial;
    S.maxD = S.items.reduce(function (m, r) { return r.d && r.d > m ? r.d : m; }, ''); setDay();
    if (data.n) KPIV.n = data.n; if (data.cs7 != null) KPIV.cs7 = data.cs7;
    if (data.updated) { $('upd').textContent = data.updated.replace('T', ' ').replace(/(\d{2}:\d{2}).*$/, '$1') + ' 갱신'; $('wupd').textContent = md(data.updated.slice(0, 10)) + ' 아침 기준 · 매일 갱신'; }
    if (S.sample) { var b = el('div', 'banner', '지금 보이는 데이터는 화면 확인용 예시입니다. 실제 낙찰정보가 아닙니다.'); $('banner').appendChild(b); }
    Object.keys(WL).forEach(function (k) { if (!WL[k].b) WL[k].b = bizOf(k); });
    renderStat(); render(); cloudSync();
  }

  $('form').addEventListener('submit', function (e) { e.preventDefault(); doFind(); });

  // 지금 화면 조건 그대로 엑셀(CSV, 한글 깨짐 방지 BOM)로 저장
  function csvCell(v) { v = v == null ? '' : String(v); return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
  function say(msg) { var tt = $('toast'); tt.textContent = msg; tt.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(function () { tt.classList.remove('on'); }, 2600); }
  function downloadList() {
    var A = window.IGAUTH;
    if (!A || !A.user) { openLogin('signup'); return; }
    if (!ME) { say('잠시 뒤 다시 눌러 주세요'); loadMe(); return; }
    if (ME.tier === 'free') { location.href = 'pro.html'; return; }
    var sk = Object.keys(SEL), list = sk.length ? S.items.filter(function (r) { return SEL[r.id]; }) : S.tab === 'lst' ? S.items.filter(function (r) { return LST[r.id]; }) : S.tab === 'wl' ? S.items.filter(function (r) { return WL[r.co]; }) : filtered().slice();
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
  function csOpts() { var f = $('fCs'); if (!f) return; var m = {}; S.items.forEach(function (r) { if (r.cs) m[r.cs.slice(0, 7)] = (m[r.cs.slice(0, 7)] || 0) + 1; });
    var ks = Object.keys(m).sort().filter(function (k) { return k >= new Date(Date.now() - 62 * 864e5).toISOString().slice(0, 7); }).slice(0, 8), v = S.cs || '';
    f.innerHTML = '<option value="">착공 전체</option><option value="has">착공일 나온 현장</option>' + ks.map(function (k) { return '<option value="' + k + '">착공 ' + k.slice(0, 4) + '년 ' + (+k.slice(5)) + '월 (' + m[k] + ')</option>'; }).join(''); f.value = v; f.hidden = !ks.length; }
  window.igCsOpts = csOpts;

  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-act]'); if (!t) return;
    var act = t.getAttribute('data-act');
    if (t.tagName === 'A') e.preventDefault();
    if (act === 'free') act = (window.IGAUTH && window.IGAUTH.user) || document.documentElement.classList.contains('ig-in') ? 'tab:win' : 'join';
    if (act === 'join') { openLogin('signup'); return; }
    if (act === 'login') { openLogin('login'); return; }
    if (act.indexOf('rg:') === 0) { var rg = act.slice(3); S.regions = rg ? [rg] : []; S.kinds = []; S.amts = []; S.tab = 'win'; S.shown = PAGE; if (rg && window.igSetRg) window.igSetRg(rg); goHist(S.tab); syncSel(); render(); window.scrollTo(0, 0); return; }
    if (act.indexOf('tab:') === 0) { wsGo(act.slice(4)); window.scrollTo(0, 0); }
  });
  document.querySelector('.brand').addEventListener('click', function (e) {
    e.preventDefault();
    S.tab = 'home'; S.regions = []; S.kinds = []; S.amts = []; S.csr = []; S.q = ''; S.qi = []; S.kpi = ''; S.sk = 'd'; S.sd = -1; S.period = 'd3'; S.shown = PAGE;
    $('fQ').value = '';
    goHist('home');
    render(); window.scrollTo(0, 0);
  });

  // 앱(안드로이드)에서는 파일이 기기 안에 들어 있으므로 데이터만 홈페이지에서 받아 옵니다.
  var DATA_URL = (location.hostname === 'localhost' || location.protocol === 'capacitor:') ? 'https://ilgammarket.co.kr/data/public.json' : 'data/public.json';
  renderGnb(); $('gnb').setAttribute('data-ok', '1');
  if (!joinShown && /[?&]join=1/.test(location.search)) { var hasMe = false; try { hasMe = !!localStorage.getItem('ig_me'); } catch (e) {} if (!hasMe) { joinShown = true; openLogin('signup'); } }
  if (HT === 'join' || HT === 'login') { try { history.replaceState(null, '', location.pathname); } catch (e) {} openLogin(HT === 'join' ? 'signup' : 'login'); }
  var RECENT_URL = DATA_URL.replace('public.json', 'recent.json'), fullP = null, pendingRender = false;
  function loadFull() {
    if (fullP) return fullP;
    fullP = fetch(DATA_URL, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (data) {
      S.items = data.items || []; S.items.forEach(function (r) { r.cat = catOf(r); if (r.ck && !r.cc) r.cc = r.co; }); window.igCsOpts && window.igCsOpts(); S.partial = false;
      S.maxD = S.items.reduce(function (m, r) { return r.d && r.d > m ? r.d : m; }, S.maxD); setDay();
      Object.keys(WL).forEach(function (k) { if (!WL[k].b) WL[k].b = bizOf(k); });
      if (pendingRender) { pendingRender = false; render(); }
    }).catch(function () { fullP = null; if (pendingRender) { var b = $('board'); b.textContent = ''; b.appendChild(el('div', 'err', '데이터를 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.')); } });
    return fullP;
  }
  function startData() {
    if (S.tab === 'wl' && wlCached()) { S.partial = true; render(); }
    else if (S.tab !== 'home') render();   // 자료가 오기 전에 틀(제목·숫자 칸·찾기)부터 바로
    // 먼저 최근 8일치(가벼운 파일)로 바로 보여 줍니다.
    Promise.all([fetch(RECENT_URL, { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error(r.status); return r.json();
    }), loadITX()]).then(function (dd) {
      var d = dd[0];
      boot(d);
      // 60일 전체는 필요한 화면(기간 '전체 60일'·검색·관심업체 등)을 열 때 받습니다. 손가락이 닿기 시작하면 미리 받아 둡니다.
      ['wper', 'fQ', 'wtabs', 'wkpi', 'regionChips'].forEach(function (id) { var e = $(id); if (e) ['pointerdown', 'focus'].forEach(function (ev) { e.addEventListener(ev, loadFull, { once: true, passive: true }); }); });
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
