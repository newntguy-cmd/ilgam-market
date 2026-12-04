// 홈 '오늘' 띠: 오늘(또는 내일) 마감하는 입찰, 가장 최근 낙찰일의 건수. 다시 올 이유를 숫자로 보여 줍니다.
(function () {
  var box = document.getElementById('td'); if (!box) return;
  function $(i) { return document.getElementById(i) || document.createElement('i'); }
  function num(n) { return Number(n).toLocaleString('ko-KR'); }
  var kst = new Date(Date.now() + 324e5), today = kst.toISOString().slice(0, 10), hm = kst.toISOString().slice(11, 16);
  var tom = new Date(Date.parse(today) + 864e5).toISOString().slice(0, 10);
  fetch('data/today.json').then(function (r) { return r.json(); }).then(function (j) {
    var t = j.t || {}, by = {};
    Object.keys(t).forEach(function (k) { var d = k.slice(0, 10), h = k.slice(11); if (d > today || (d === today && h > hm)) by[d] = (by[d] || 0) + t[k]; });
    var ds = Object.keys(by).sort(), d0 = ds[0];
    if (!d0) return;
    var lab = d0 === today ? '오늘 마감하는 입찰' : d0 === tom ? '내일 마감하는 입찰' : (Number(d0.slice(5, 7)) + '월 ' + Number(d0.slice(8, 10)) + '일(' + '일월화수목금토'[new Date(d0 + 'T00:00:00Z').getUTCDay()] + ') 마감 입찰');
    $('tdA').textContent = num(by[d0]); $('tdAl').textContent = lab;
    var bx = document.getElementById('td'); if (bx) bx.hidden = false;
  }).catch(function () {});
  fetch('data/recent.json').then(function (r) { return r.json(); }).then(function (j) {
    var it = j.items || [], cnt = {}, mx = ''; it.forEach(function (x) { cnt[x.d] = (cnt[x.d] || 0) + 1; });
    Object.keys(cnt).forEach(function (d) { if (cnt[d] >= 100 && d > mx) mx = d; });  /* 아침 갱신 직후 일부만 모인 날은 건너뜁니다 */
    if (!mx) return;
    var n = 0, c = {}; it.forEach(function (x) { if (x.d === mx) { n++; if (x.co) c[x.co] = 1; } });
    window.__rs = { n: num(n), l: Number(mx.slice(5, 7)) + '월 ' + Number(mx.slice(8, 10)) + '일 낙찰' }; window.dispatchEvent(new Event('ig-rs'));
    $('tdB').textContent = num(n); $('tdBl').textContent = Number(mx.slice(5, 7)) + '월 ' + Number(mx.slice(8, 10)) + '일 낙찰\n업체 ' + num(Object.keys(c).length) + '곳'; $('tdBl').style.whiteSpace = 'pre-line';
    var bx = document.getElementById('td'); if (bx) bx.hidden = false;
  }).catch(function () {});
})();
