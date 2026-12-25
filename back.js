// 폰 '뒤로' 버튼: 전체메뉴·팝업 창이 열려 있으면 앱을 나가지 않고 그 창부터 닫습니다.
(function () {
  if (window.__igBack) return; window.__igBack = 1;
  var mk = location.pathname.indexOf('/market/') === 0;
  function list() {
    var a = [];
    var m = document.getElementById('igmore'); if (m && m.classList.contains('on')) a.push(m);
    if (!mk) [].forEach.call(document.querySelectorAll('dialog[open]'), function (d) { if (d.id !== 'cop') a.push(d); });
    [].forEach.call(document.querySelectorAll('[role=dialog][aria-modal=true]'), function (p) { if (p.closest('dialog') || p.closest('#igmore')) return; var box = p.parentElement === document.body ? p : p.parentElement; if (!box || box.id === 'igmore' || box.hidden || !box.getClientRects().length) return; var cs = getComputedStyle(box); if (cs.visibility === 'hidden' || cs.opacity === '0' || cs.display === 'none') return; if (a.indexOf(box) < 0) a.push(box); });
    return a;
  }
  var depth = 0, popping = false, leaving = false;
  addEventListener('beforeunload', function () { leaving = true; });
  addEventListener('pagehide', function () { leaving = true; });
  function closeOne(el) {
    if (el.id === 'igmore') { var x = el.querySelector('.x'); if (x) x.click(); else el.classList.remove('on'); }
    else if (el.tagName === 'DIALOG') { try { el.close(); } catch (e) {} }
    else { var x = el.querySelector('.x,[aria-label="닫기"]'); if (x) x.click(); else el.hidden = true; }
  }
  function sync() {
    var n = list().length;
    while (n > depth) { try { history.pushState({ igov: depth + 1 }, ''); } catch (e) {} depth++; }
    if (n < depth) {
      var k = depth - n; depth = n;
      if (popping) { popping = false; return; }
      setTimeout(function () { if (!leaving && history.state && history.state.igov) { popping = true; history.go(-k); setTimeout(function () { popping = false; }, 400); } }, 0);
    }
  }
  addEventListener('popstate', function () {
    var a = list();
    if (depth > 0 && a.length) { popping = true; closeOne(a[a.length - 1]); depth--; setTimeout(function () { popping = false; sync(); }, 0); }
  }, true);
  function start() {
    try { var rq = 0, cb = function () { if (popping || rq) return; rq = requestAnimationFrame(function () { rq = 0; if (!popping) sync(); }); }; new MutationObserver(cb).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open', 'class', 'hidden', 'style'] }); new MutationObserver(cb).observe(document.body, { childList: true }); } catch (e) {}
  }
  if (document.body) start(); else addEventListener('DOMContentLoaded', start);
})();

// 앱에서 하위 화면으로 바로 들어온 경우: '뒤로'를 누르면 앱을 나가지 않고 첫 화면으로 갑니다.
(function () {
  try {
    if (location.pathname === '/' || location.pathname === '/index.html') return;
    var app = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || document.referrer.indexOf('android-app://') === 0 || navigator.standalone;
    if (!app || history.length > 1 || document.referrer.indexOf(location.origin) === 0) return;
    var here = location.href;
    history.replaceState({ igroot: 1 }, '', '/');
    history.pushState(null, '', here);
    addEventListener('popstate', function (e) { if (e.state && e.state.igroot) location.replace('/'); });
  } catch (e) {}
})();
