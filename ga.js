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
   NAVER_WA: 네이버 광고 > 도구 > 전환 추적 관리의 '네이버 공통키' */
(function () {
  var NAVER_WA = 's_1fb7e6596f1';
  try {
    var q = new URLSearchParams(location.search), src = q.get('utm_source') || (q.get('NaPm') ? 'naver' : '') || (q.get('gclid') ? 'google' : '');
    if (!src && document.referrer) {   // 광고 꼬리표가 없으면 어디서 왔는지(검색·블로그·밴드 등)만 기록
      var h = ''; try { h = new URL(document.referrer).hostname; } catch (e2) {}
      if (h && !/ilgammarket\.co\.kr$/.test(h)) src = /blog\.naver/.test(h) ? '네이버 블로그' : /cafe\.naver/.test(h) ? '네이버 카페' : /naver/.test(h) ? '네이버 검색' : /google/.test(h) ? '구글 검색' : /daum|kakao/.test(h) ? '다음·카카오' : /band\.us/.test(h) ? '밴드' : /bing/.test(h) ? '빙 검색' : h;
    }
    if (!src && !document.referrer) {   // 앱 안에서 링크를 누르면 출처 주소가 안 넘어와서, 어느 앱 안의 화면인지로 판별
      var ua = navigator.userAgent || '';
      src = /KAKAOTALK/i.test(ua) ? '카카오톡' : /BAND\//i.test(ua) ? '밴드 앱' : /NAVER\(inapp|NAVER\/|whale/i.test(ua) && /NAVER/i.test(ua) ? '네이버 앱' : /Instagram/i.test(ua) ? '인스타그램' : /FBAN|FBAV/i.test(ua) ? '페이스북' : /Line\//i.test(ua) ? '라인' : /DaumApps|DAUM/i.test(ua) ? '다음 앱' : '';
    }
    if (!src && !localStorage.getItem('ig_src') && !document.referrer) src = '직접 방문(주소 입력·즐겨찾기·문자 링크 등)';
    if (src && !localStorage.getItem('ig_src')) localStorage.setItem('ig_src', JSON.stringify({ s: src, c: q.get('utm_campaign') || '', k: q.get('utm_term') || q.get('n_keyword') || '', lp: location.pathname, t: Date.now() }));
  } catch (e) {}
  function wcs(cb) {
    if (!NAVER_WA) return;
    if (window.wcs) return cb();
    var s = document.createElement('script'); s.src = 'https://wcs.naver.net/wcslog.js'; s.async = true;
    s.onload = function () { window.wcs_add = window.wcs_add || {}; wcs_add['wa'] = NAVER_WA; cb(); }; document.head.appendChild(s);
  }
  // 모든 페이지: 방문(PV) 기록 — 네이버 전환추적 가이드 방식(공통키 + 1차 도메인 쿠키)
  wcs(function () { try { wcs.inflow('ilgammarket.co.kr'); } catch (e) {} if (window.wcs_do) wcs_do(); });
  // 전환: 가입(sign_up) · 결제 완료(purchase, 금액·주문번호) · 팀 이용권 문의(lead)
  window.igConv = function (type, value, id) {
    var t = type === 'signup' ? 'sign_up' : type;
    wcs(function () { try {
      window.wcs_add = window.wcs_add || {}; wcs_add['wa'] = NAVER_WA;
      var _conv = { type: t };
      if (t === 'purchase') { _conv.value = String(value || 0); if (id) _conv.id = String(id); }
      wcs.trans(_conv);
    } catch (e) {} });
  };
})();

/* 소개: 초대 링크(?r=코드)로 온 분을 기억했다가 가입 후 서버에 알려 두 사람 모두 일감 마스터 7일 */
(function () {
  try {
    var r = new URLSearchParams(location.search).get('r');
    if (r && /^[0-9a-f]{8}$/.test(r)) { localStorage.setItem('ig_ref', r); if (!localStorage.getItem('ig_src')) localStorage.setItem('ig_src', JSON.stringify({ s: 'ref', c: r, k: '', lp: location.pathname, t: Date.now() })); }
  } catch (e) {}
  window.igRefQ = function () { try { var r = localStorage.getItem('ig_ref'); return r ? 'r=' + r : ''; } catch (e) { return ''; } };
  window.igToast = function (msg) {
    var t = document.getElementById('igToast');
    if (!t) { t = document.createElement('div'); t.id = 'igToast'; t.setAttribute('role', 'status'); t.style.cssText = 'position:fixed;left:50%;bottom:88px;transform:translateX(-50%);z-index:2147483000;max-width:calc(100% - 32px);width:max-content;padding:14px 20px;border-radius:14px;background:#2d3134;color:#fff;font-size:16px;line-height:1.5;font-weight:600;box-shadow:0 12px 32px rgba(0,0,0,.3);word-break:keep-all;text-align:center'; document.body.appendChild(t); }
    t.textContent = msg; t.hidden = false; clearTimeout(t._h); t._h = setTimeout(function () { t.hidden = true; }, 4200);
  };
  window.igRefDone = function (me) {
    if (!me || !me.refRes) return;
    try { localStorage.removeItem('ig_ref'); } catch (e) {}
    if (me.refRes === 'ok') window.igToast('소개 혜택이 들어왔어요. 일감 마스터 7일, 지금부터 바로 써 보세요.');
  };
  window.igInvite = function (code) {
    var url = 'https://ilgammarket.co.kr/?r=' + code + '&join=1';
    var txt = '전국 낙찰 현장, 영업 리스트로 받아 봐요. 이 링크로 가입하면 우리 둘 다 일감 마스터 7일.';
    if (navigator.share && /Mobi|Android|iPhone/i.test(navigator.userAgent)) { navigator.share({ title: '일감마켓', text: txt, url: url }).catch(function () {}); return; }
    var done = function () { window.igToast('초대 링크를 복사했어요. 동료가 이 링크로 가입하면 두 분 모두 일감 마스터 7일.'); };
    if (navigator.clipboard) navigator.clipboard.writeText(txt + ' ' + url).then(done, function () { window.prompt('초대 링크', url); });
    else window.prompt('초대 링크', url);
  };
})();
