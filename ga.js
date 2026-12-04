/* 방문 통계(클라우드플레어 웹 분석): 쿠키 없이 페이지 조회수만 집계합니다. 업체 팝업(embed)은 제외합니다. */
(function () {
  if (/[?&]embed=1/.test(location.search)) return;
  function go() {
  var s = document.createElement('script');
  s.type = 'module';
  s.src = 'https://static.cloudflareinsights.com/beacon.min.js';
  s.setAttribute('data-cf-beacon', '{"token": "1595215f092c4996a991dc57f4e2cbee"}');
  document.head.appendChild(s);
  }
  // 미리 불러 둔 페이지는 실제로 열릴 때 한 번만 집계
  if (document.prerendering) document.addEventListener('prerenderingchange', go, { once: true }); else go();
})();
/* 광고 유입 측정: 첫 유입 경로를 기억하고, 가입·결제 때 네이버 광고 전환으로 알립니다.
   NAVER_WA: 네이버 검색광고 > 도구 > 프리미엄로그분석의 '공통 인증키'(계정 생기면 채움) */
(function () {
  var NAVER_WA = '';
  try {
    var q = new URLSearchParams(location.search), src = q.get('utm_source') || (q.get('NaPm') ? 'naver' : '') || (q.get('gclid') ? 'google' : '');
    if (src && !localStorage.getItem('ig_src')) localStorage.setItem('ig_src', JSON.stringify({ s: src, c: q.get('utm_campaign') || '', k: q.get('utm_term') || q.get('n_keyword') || '', lp: location.pathname, t: Date.now() }));
  } catch (e) {}
  function wcs(cb) {
    if (!NAVER_WA) return;
    if (window.wcs) return cb();
    var s = document.createElement('script'); s.src = 'https://wcs.naver.net/wcslog.js'; s.async = true;
    s.onload = function () { window.wcs_add = window.wcs_add || {}; wcs_add.wa = NAVER_WA; cb(); }; document.head.appendChild(s);
  }
  wcs(function () { if (window.wcs_do) wcs_do(); });
  window.igConv = function (type, value) {
    wcs(function () { try { var _nasa = { cnv: wcs.cnv(type === 'purchase' ? '1' : '2', String(value || 1)) }; window._nasa = _nasa; wcs_do(_nasa); } catch (e) {} });
  };
})();

