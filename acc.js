/* 일감마켓 '내 계정' 공통 메뉴 — 첫 화면·낙찰 목록·업체·요금·고객센터·직거래장터 어디서나 똑같이 보이고 똑같이 동작합니다.
   (첫 화면은 app.js 가 같은 모양으로 그립니다. 메뉴 항목·순서·문구를 바꾸면 app.js 의 renderAcc 도 함께 바꿉니다.) */
(function () {
  'use strict';
  var box = document.getElementById('acc');
  if (!box || document.getElementById('gnb')) return;   // 첫 화면은 app.js 가 처리
  var API = 'https://ilgam-pay.newntguy.workers.dev';
  var ME = null, built = false, menu = null;

  function cached() { try { return JSON.parse(localStorage.getItem('ig_me')) || null; } catch (e) { return null; } }
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }

  function label(me) {
    if (me && me.tier === 'pro' && me.until) { var d = new Date(me.until); return '일감 마스터 · ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일까지'; }
    return '일감 마스터 이용권 · 결제 내역';
  }

  // 메뉴가 화면 밖으로 잘리지 않게: 버튼이 화면 왼쪽에 있으면(폰) 왼쪽 맞춤, 오른쪽에 있으면(PC) 오른쪽 맞춤
  function fit(m) {
    m.style.left = ''; m.style.right = ''; m.style.maxWidth = '';
    var vw = document.documentElement.clientWidth, r = m.getBoundingClientRect(), bx = box.getBoundingClientRect();
    m.style.maxWidth = (vw - 16) + 'px';
    if (r.left < 8) { m.style.right = 'auto'; m.style.left = Math.max(8 - bx.left, 0) + 'px'; }
    r = m.getBoundingClientRect();
    if (r.right > vw - 8) { m.style.left = 'auto'; m.style.right = '0'; }
  }

  function build(user) {
    var me = ME || cached() || {};
    box.textContent = '';
    var pay = el('button', 'jn pay', me.tier === 'pro' ? '기간 연장' : '결제하기'); pay.type = 'button'; pay.id = 'tjn';
    pay.addEventListener('click', function () { location.href = '/pro.html#buy'; });
    box.appendChild(pay);
    var b = el('button', null, '내 계정 ▾'); b.type = 'button'; b.id = 'tme'; b.setAttribute('aria-haspopup', 'true');
    var m = el('div', 'menu'); m.hidden = true;
    m.appendChild(el('div', 'em', user.email || ''));
    var w = el('button', null, '★ 내 관심업체'); w.type = 'button'; w.addEventListener('click', function () { location.href = '/#wl'; });
    var p = el('button', null, label(me)); p.type = 'button'; p.addEventListener('click', function () { location.href = '/pro.html'; });
    m.appendChild(w); m.appendChild(p);
    if (me.ref) { var iv = el('button', null, '동료 초대 · 둘 다 7일'); iv.type = 'button'; iv.addEventListener('click', function () { m.hidden = true; if (window.igInvite) window.igInvite(me.ref); }); m.appendChild(iv); }
    if (me.admin) { var ad = el('button', null, '관리자 통계'); ad.type = 'button'; ad.addEventListener('click', function () { location.href = '/admin.html'; }); m.appendChild(ad); }
    var o = el('button', null, '로그아웃'); o.type = 'button';
    o.addEventListener('click', function () { m.hidden = true; try { localStorage.removeItem('ig_me'); } catch (e) {} window.IGAUTH.logout().then(function () { location.reload(); }, function () { location.reload(); }); });
    m.appendChild(o);
    b.setAttribute('aria-expanded', 'false');
    b.addEventListener('click', function (e) { e.stopPropagation(); m.hidden = !m.hidden; b.setAttribute('aria-expanded', m.hidden ? 'false' : 'true'); if (!m.hidden) fit(m); });
    box.appendChild(b); box.appendChild(m);
    menu = m; built = true;
  }

  // 로그인했던 분이 '내 계정'을 누르면 로그인 확인이 끝나기 전에도 다른 화면으로 튕기지 않게, 확인될 때까지 기다립니다.
  box.addEventListener('click', function (e) {
    var t = e.target; if (!t || t.id !== 'tme') return;
    if (built) return;
    if (cached()) { e.stopPropagation(); e.preventDefault(); }
  }, true);
  document.addEventListener('click', function (e) { if (menu && !menu.contains(e.target) && e.target.id !== 'tme') { menu.hidden = true; var t = document.getElementById('tme'); if (t) t.setAttribute('aria-expanded', 'false'); } });

  function refresh() {
    var A = window.IGAUTH;
    if (!A || !A.ready) return;
    if (!A.user) { built = false; try { localStorage.removeItem('ig_me'); localStorage.removeItem('ig_em'); } catch (e) {} return; }
    try { localStorage.setItem('ig_em', A.user.email || ''); } catch (e) {}
    build(A.user);
    A.token().then(function (tk) {
      var rq = ''; try { var rf = localStorage.getItem('ig_ref'); if (rf) rq = '&r=' + encodeURIComponent(rf); } catch (e) {}
      return fetch(API + '/me?d=' + encodeURIComponent((function(){try{var d=localStorage.getItem('ig_dev');if(!d||d.length<16){d=(window.crypto&&crypto.randomUUID)?crypto.randomUUID():(Date.now().toString(36)+Math.random().toString(36).slice(2)+Math.random().toString(36).slice(2));localStorage.setItem('ig_dev',d)}return d}catch(e){return ''}})()) + rq, { headers: { 'Authorization': 'Bearer ' + tk } }).then(function (r) { return r.json(); });
    }).then(function (r) {
      if (!r || !r.ok) return;
      ME = r; try { localStorage.setItem('ig_me', JSON.stringify(r)); } catch (e) {} if (!(window.IGAUTH && window.IGAUTH.user && window.IGAUTH.user.nv)) document.documentElement.classList.remove('iggate');
      if (r.refRes && window.igRefDone) window.igRefDone(r);
      var open = menu && !menu.hidden; build(A.user); if (open && menu) { menu.hidden = false; var t2 = document.getElementById('tme'); if (t2) t2.setAttribute('aria-expanded', 'true'); }
    }, function () {});
  }

  // 지난번에 로그인했던 기기는 로그인 확인 전에도 같은 머리말(결제·내 계정)을 바로 그려서, 머리말이 뒤늦게 바뀌지 않게 합니다
  try { var c0 = cached(), em0 = localStorage.getItem('ig_em'); if (c0 && em0 && !built) build({ email: em0 }); } catch (e) {}
  window.addEventListener('ig-auth', refresh);
  if (window.IGAUTH && window.IGAUTH.ready) refresh();
  else if (!window.IGAUTH) { var s = document.createElement('script'); s.type = 'module'; s.src = '/auth.js'; document.head.appendChild(s); }
})();
