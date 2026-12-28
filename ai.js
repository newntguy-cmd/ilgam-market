/* 일감마켓 AI 매니저: 묻는 말을 알아듣고, 일감마켓이 매일 모으는 실제 낙찰 기록(조달청 나라장터)으로만 답합니다.
   - 숫자·목록은 전부 이 기기에서 실제 자료를 세어 만듭니다(지어낸 숫자 없음).
   - 서버의 AI(/ai)가 켜져 있으면 그 숫자를 바탕으로 문장만 자연스럽게 다듬고, 안 되면 정리된 답을 그대로 보여 줍니다.
   - 가입한 분만 씁니다. 가입만: 하루 FREE_DAY번 / 체험·일감 마스터: 제한 없음. 업체 전화·주소는 답에 넣지 않습니다. */
(function () {
  'use strict';
  if (window.igAI) return;
  var WORKER = 'https://ilgam-pay.newntguy.workers.dev';
  var DATA = (location.hostname === 'localhost' || location.protocol === 'capacitor:') ? 'https://ilgammarket.co.kr/data/public.json' : '/data/public.json';
  var FREE_DAY = 3, SHOW = 8, MORE = 30;

  // ---------- 자료 ----------
  var ITEMS = null, LOADING = null, MAXD = '', COS = null, DMS = null;
  function load() {
    if (ITEMS) return Promise.resolve(ITEMS);
    if (LOADING) return LOADING;
    LOADING = fetch(DATA).then(function (r) { return r.json(); }).then(function (j) {
      ITEMS = (j.items || []).filter(function (r) { return r.s === '낙찰' || r.s === '낙찰예정'; });
      ITEMS.forEach(function (r) { r._c = catOf(r); if (r.d > MAXD) MAXD = r.d; });
      return ITEMS;
    }).catch(function (e) { LOADING = null; throw e; });
    return LOADING;
  }
  var CATMAP = [['조경','조경'],['전기','전기'],['토목','토목'],['건축','건축'],['정보통신','정보통신'],['소방','소방'],['기계설비','기계설비'],['산림','산림'],['국유림','산림'],['국가유산','건축'],['실내건축','건축'],['도장','건축'],['금속창호','건축'],['철근','건축'],['지반조성','토목'],['상ㆍ하수도','토목'],['구조물해체','건축'],['석면','건축'],['승강기','기계설비']];
  var CATRULE = [['조경',/조경|식재|수목|공원|녹지|정원|놀이시설|화단|가로수|생태/],['소방',/소방|스프링클러|화재/],['전기',/전기|수배전|변전|조명|가로등|배전|태양광|발전/],['정보통신',/통신|CCTV|방송|전산|네트워크|정보화|관제|무선/],['기계설비',/기계설비|냉난방|보일러|가스|공조|급배수|환기|배관|에어컨|냉동|승강기/],['산림',/산림|숲|임도|산불|조림|사방|산지/],['토목',/도로|교량|하천|포장|토목|배수|하수|상수|옹벽|제방|준설|정비|급수|관로|농로|수로|터널|항만|매립|보도|도시계획|구거|저수|우수/],['건축',/건축|신축|증축|리모델링|개축|보수|지붕|방수|도장|외벽|창호|인테리어|실내|해체|철거|내진|어린이집|학교|청사|회관|체육관|경로당|화장실|주택|건물|시설/]];
  function catOf(r) {
    var k = r.kind || '', nm = r.nm || '', i;
    if (/분전반|배전반|수배전|MCC|제어반|큐비클/.test(nm)) return '분전반';
    if (/조명|LED|엘이디|가로등|보안등|투광등|등기구/.test(nm)) return '조명';
    for (i = 0; i < CATMAP.length; i++) if (k.indexOf(CATMAP[i][0]) >= 0) return CATMAP[i][1];
    for (i = 0; i < CATRULE.length; i++) if (CATRULE[i][1].test(nm)) return CATRULE[i][0];
    return '기타';
  }
  var normCo = function (s) { return String(s || '').replace(/\(주\)|㈜|주식회사|\(유\)|유한회사|\(합\)|합자회사|\(사\)|사단법인|\s+/g, ''); };
  function coIndex() {
    if (COS) return COS;
    var m = {};
    ITEMS.forEach(function (r) { var k = normCo(r.co); if (k.length >= 3) (m[k] = m[k] || r.co); if (r.cc && r.cc !== r.co) { var k2 = normCo(r.cc); if (k2.length >= 3) (m[k2] = m[k2] || r.cc); } });
    COS = Object.keys(m).sort(function (a, b) { return b.length - a.length; }).map(function (k) { return [k, m[k]]; });
    return COS;
  }

  // ---------- 날짜·금액 ----------
  function kst(off) { return new Date(Date.now() + 9 * 3600e3 + (off || 0) * 86400e3).toISOString().slice(0, 10); }
  function addDay(s, n) { var d = new Date(s + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
  function md(s) { return s ? (+s.slice(5, 7)) + '/' + (+s.slice(8, 10)) : ''; }
  function money(n) { n = +n || 0; if (n >= 1e12) return (Math.round(n / 1e11) / 10).toLocaleString('ko-KR', { maximumFractionDigits: 1 }) + '조'; if (n >= 1e8) return (Math.round(n / 1e7) / 10).toLocaleString('ko-KR', { maximumFractionDigits: 1 }) + '억'; if (n >= 1e4) return Math.round(n / 1e4).toLocaleString('ko-KR') + '만'; return n.toLocaleString('ko-KR'); }
  function won(num, unit) { var u = { '억': 1e8, '천만': 1e7, '백만': 1e6, '만': 1e4 }[unit] || 1; return num * u; }

  // ---------- 묻는 말 알아듣기 ----------
  var RG = [['서울', /서울/], ['경기', /경기/], ['인천', /인천/], ['강원', /강원/], ['충북', /충북|충청북도/], ['충남', /충남|충청남도/], ['대전', /대전/], ['세종', /세종/], ['전북', /전북|전라북도/], ['광주·전남', /광주|전남|전라남도/], ['경북', /경북|경상북도/], ['대구', /대구/], ['경남', /경남|경상남도/], ['부산', /부산/], ['울산', /울산/], ['제주', /제주/]];
  var CT = [['정보통신', /정보통신|통신공사|통신/], ['기계설비', /기계설비|설비|기계/], ['분전반', /분전반|배전반|수배전반/], ['조명', /조명|LED|가로등|보안등/], ['전기', /전기/], ['소방', /소방/], ['조경', /조경/], ['토목', /토목/], ['건축', /건축/], ['산림', /산림/]];
  var STOP = '이번|저번|지난|요즘|최근|오늘|어제|그제|이번주|지난주|이번달|지난달|올해|주|달|월|일|간|동안|안|내|낙찰|낙찰된|낙찰받은|낙찰자|현장|공사|공사업|몇|건|개|곳|얼마|얼마나|총|합계|전체|모두|다|좀|좀만|알려|알려줘|알려주세요|보여|보여줘|보여주세요|찾아|찾아줘|정리|정리해줘|해줘|해주세요|주세요|있어|있나|있나요|있어요|있는|뭐|뭐야|어디|어디야|어디에|누구|누가|업체|회사|큰|크게|큰거|큰것|대형|많이|많은|많이받은|받은|따낸|딴|금액|금액이|비싼|작은|소규모|새로|새로운|방금|최신|목록|리스트|순|순으로|순서|순서로|순서대로|차례|차례로|큰순|큰순서|금액순|최신순|날짜순|순위|top|TOP|이상|이하|미만|초과|넘는|넘게|아래|까지|부터|사이|정도|쯤|억|천만|만원|원|착공|착공일|예정|앞둔|다가오는|곧|남은|시작|발주|발주한|발주처|에서|의|은|는|이|가|을|를|에|도|만|랑|하고|와|과|로|으로|요|?|그리고|또|중|중에|가장|제일|기준|관련|대한|대해|우리|내가|저|제|지역|공종|분야|전국|전체적으로|어때|어떤|어떻게|많아|있을까|궁금|궁금해|싶어|보고|봐|볼래|해|줘|나라장터|관급|관급공사|공공|입찰';
  var STOPSET = {}; STOP.split('|').forEach(function (w) { STOPSET[w] = 1; });
  var JOSA = /(에서는|에서|으로는|으로|부터|까지|에게|한테|이랑|랑|하고|이나|나|은|는|이|가|을|를|의|에|도|만|와|과|로|요)$/;

  function parse(q0) {
    var q = String(q0 || '').trim(), P = { rg: [], ct: [], from: '', to: '', plabel: '', min: 0, max: 0, alabel: '', co: '', coName: '', dm: '', kw: [], sch: 0, schLabel: '', intent: 'list', sort: 'amt' };
    var today = kst(0), base = MAXD || today;
    // 기간
    var m;
    if (/오늘/.test(q)) { P.from = P.to = today; P.plabel = '오늘'; }
    else if (/어제/.test(q)) { P.from = P.to = kst(-1); P.plabel = '어제'; }
    else if (/지난\s?주|저번\s?주/.test(q)) { var dw = (new Date(today + 'T00:00:00Z').getUTCDay() + 6) % 7; P.from = addDay(today, -dw - 7); P.to = addDay(today, -dw - 1); P.plabel = '지난주'; }
    else if (/이번\s?주|금주|일주일|한\s?주/.test(q)) { P.from = addDay(base, -6); P.to = base; P.plabel = '최근 7일'; }
    else if (/지난\s?달|저번\s?달/.test(q)) { var t = new Date(today + 'T00:00:00Z'); t.setUTCDate(1); var e = addDay(t.toISOString().slice(0, 10), -1); P.from = e.slice(0, 8) + '01'; P.to = e; P.plabel = (+e.slice(5, 7)) + '월'; }
    else if (/이번\s?달|이달|한\s?달/.test(q)) { if (/한\s?달/.test(q)) { P.from = addDay(base, -29); P.to = base; P.plabel = '최근 30일'; } else { P.from = today.slice(0, 8) + '01'; P.to = today; P.plabel = (+today.slice(5, 7)) + '월'; } }
    else if ((m = /(\d{1,2})\s*월/.exec(q)) && !/착공/.test(q)) { var mm = ('0' + m[1]).slice(-2), yy = +mm > +today.slice(5, 7) ? String(+today.slice(0, 4) - 1) : today.slice(0, 4); P.from = yy + '-' + mm + '-01'; P.to = addDay((+mm === 12 ? (+yy + 1) + '-01' : yy + '-' + ('0' + (+mm + 1)).slice(-2)) + '-01', -1); P.plabel = (+mm) + '월'; }
    else if ((m = /(\d{1,3})\s*일(\s*(간|동안|치|안|이내|내))?/.exec(q)) && !/착공/.test(q)) { var n = Math.min(+m[1], 90); P.from = addDay(base, -(n - 1)); P.to = base; P.plabel = '최근 ' + n + '일'; }
    else if (/(\d)\s*주/.exec(q) && !/착공/.test(q)) { var w = +/(\d)\s*주/.exec(q)[1]; P.from = addDay(base, -(w * 7 - 1)); P.to = base; P.plabel = '최근 ' + w + '주'; }
    // 착공
    if (/착공/.test(q)) {
      P.intent = 'sch'; P.sort = 'cs';
      var n2 = 30; if ((m = /(\d{1,3})\s*일/.exec(q))) n2 = +m[1]; else if ((m = /(\d)\s*주/.exec(q))) n2 = +m[1] * 7; else if (/이번\s?주|일주일/.test(q)) n2 = 7; else if (/이번\s?달|한\s?달/.test(q)) n2 = 30; else if (/(\d)\s*달|(\d)\s*개월/.test(q)) n2 = +(RegExp.$1 || RegExp.$2) * 30;
      P.sch = Math.min(n2, 365); P.schLabel = '착공 ' + (P.sch % 7 === 0 && P.sch <= 28 ? (P.sch / 7) + '주' : P.sch + '일') + ' 안';
    }
    // 금액
    var amtRe = /(\d+(?:\.\d+)?)\s*(억|천만|백만|만)\s*원?\s*(이상|넘는|넘게|초과|이하|미만|아래|까지|안쪽|짜리|대)?/g, a, got = [];
    while ((a = amtRe.exec(q))) got.push([won(+a[1], a[2]), a[3] || '', a[0]]);
    if (got.length >= 2 && /~|에서|부터|사이/.test(q)) { P.min = Math.min(got[0][0], got[1][0]); P.max = Math.max(got[0][0], got[1][0]); P.alabel = money(P.min) + '~' + money(P.max); }
    else if (got.length) { var g = got[0]; if (/이하|미만|아래|까지|안쪽/.test(g[1])) { P.max = g[0]; P.alabel = money(g[0]) + ' 미만'; } else if (/대/.test(g[1])) { P.min = g[0]; P.max = g[0] * 10; P.alabel = money(g[0]) + '대'; } else { P.min = g[0]; P.alabel = money(g[0]) + ' 이상'; } }
    // 지역·공종
    var qr = q.replace(/광주시/g, '');
    RG.forEach(function (x) { if (x[1].test(qr)) P.rg.push(x[0]); });
    var qc = q;
    CT.forEach(function (x) { if (x[1].test(qc)) { P.ct.push(x[0]); qc = qc.replace(x[1], ' '); } });
    // 업체
    var nq = normCo(q);
    var cos = coIndex();
    var qt = q.split(/\s+/).map(normCo).filter(Boolean);
    for (var i = 0; i < cos.length; i++) { if (cos[i][0].length >= 3 && qt.some(function (t) { return t.indexOf(cos[i][0]) >= 0; })) { P.co = cos[i][0]; P.coName = cos[i][1]; break; } }
    if (P.co) { P.coName = P.co; P.intent = P.intent === 'sch' ? 'sch' : 'co'; }
    // 의도
    if (!P.co && /(업체|회사|누가|어디가|어디서).{0,12}(많이|최다|제일|가장|top|순위)|(많이|최다|제일|가장).{0,10}(낙찰|따낸|받은|딴)\s*(업체|회사|곳)|업체\s*(순위|top|TOP)/i.test(q)) P.intent = 'topco';
    if (/최근|새로|방금|최신|오늘|어제/.test(q) && !/큰|대형|비싼|금액/.test(q)) P.sort = 'd';
    if (/작은|소규모|저렴/.test(q)) P.sort = 'amt+';
    if (P.intent === 'sch' && /큰|대형|비싼|금액/.test(q)) P.sort = 'amt';
    // 발주처 / 남는 낱말(현장명에 들어간 말)
    var rest = q.replace(/[0-9.,~?!·()\[\]"'“”]/g, ' ');
    if (P.coName) rest = rest.replace(P.coName, ' ');
    var toks = rest.split(/\s+/).filter(Boolean).map(function (t) { if (STOPSET[t] || t.length < 2) return t; var u = t.replace(JOSA, ''); if (u === t || u.length < 2) return t; var hitT = ITEMS.some(function (r) { return (r.nm || '').indexOf(t) >= 0 || (r.dm || '').indexOf(t) >= 0; }); return hitT ? t : u; });
    toks.forEach(function (t) {
      if (t.length < 2 || STOPSET[t] || STOPSET[t.replace(JOSA, '')]) return;
      if (RG.some(function (x) { return x[1].test(t) && t.replace(x[1], '').replace(/특별시|광역시|특별자치시|특별자치도|도|시/g, '').length === 0; })) return;
      if (CT.some(function (x) { return x[1].test(t) && t.replace(x[1], '').replace(/공사|공사업|업|분야/g, '').length === 0; })) return;
      if (P.co && normCo(t).length >= 3 && P.co.indexOf(normCo(t)) >= 0) return;
      if (/(청|시청|군청|구청|교육청|교육지원청|공사|공단|공항|대학교|대학|병원|본부|사업소|사무소|조합|위원회|부|처|원)$/.test(t) && t.length >= 3) {
        var hitDm = ITEMS.some(function (r) { return r.dm && r.dm.indexOf(t) >= 0; });
        if (hitDm) { P.dm = t; return; }
      }
      var hit = ITEMS.some(function (r) { return r.nm && r.nm.indexOf(t) >= 0; });
      if (hit) P.kw.push(t);
    });
    if (P.dm && P.intent === 'list') P.intent = 'dm';
    var any = P.rg.length || P.ct.length || P.from || P.min || P.max || P.co || P.dm || P.sch || P.intent === 'topco';
    if (!any && !/낙찰|현장|공사|업체|착공|발주|억|공종|분야|어디|몇\s*건/.test(q)) P.intent = 'help';
    return P;
  }

  function filt(P) {
    var today = kst(0), schTo = P.sch ? addDay(today, P.sch) : '';
    return ITEMS.filter(function (r) {
      if (P.rg.length && P.rg.indexOf(r.rg) < 0) return false;
      if (P.ct.length && P.ct.indexOf(r._c) < 0) return false;
      if (P.from && (r.d < P.from || r.d > P.to)) return false;
      if (P.min && r.amt < P.min) return false;
      if (P.max && r.amt >= P.max) return false;
      if (P.co && normCo(r.co) !== P.co && normCo(r.cc) !== P.co) return false;
      if (P.dm && (r.dm || '').indexOf(P.dm) < 0) return false;
      for (var i = 0; i < P.kw.length; i++) if ((r.nm || '').indexOf(P.kw[i]) < 0) return false;
      if (P.sch && (!r.cs || r.cs < today || r.cs > schTo)) return false;
      return true;
    });
  }

  function condText(P) {
    var c = [];
    c.push(P.rg.length ? P.rg.join('·') : '전국');
    if (P.ct.length) c.push(P.ct.join('·'));
    if (P.coName) c.push(P.coName);
    if (P.dm) c.push(P.dm + ' 발주');
    if (P.kw.length) c.push('"' + P.kw.join(' ') + '" 들어간 현장');
    if (P.alabel) c.push(P.alabel);
    if (P.schLabel) c.push(P.schLabel);
    if (P.plabel || !P.sch) c.push(P.plabel || '최근 두 달');
    return c;
  }

  function answer(q) {
    var P = parse(q), L = filt(P), N = L.length, sum = 0, small = 0, cats = {}, rgs = {};
    L.forEach(function (r) { sum += r.amt || 0; if (r.amt < 1e8) small++; cats[r._c] = (cats[r._c] || 0) + 1; rgs[r.rg] = (rgs[r.rg] || 0) + 1; });
    var topk = function (o, n) { return Object.keys(o).filter(function (k) { return k !== '기타' && k !== '미분류'; }).sort(function (a, b) { return o[b] - o[a]; }).slice(0, n).map(function (k) { return k + ' ' + o[k].toLocaleString('ko-KR') + '건'; }); };
    var sorted = L.slice();
    if (P.sort === 'd') sorted.sort(function (a, b) { return a.d < b.d ? 1 : a.d > b.d ? -1 : b.amt - a.amt; });
    else if (P.sort === 'cs') sorted.sort(function (a, b) { return a.cs < b.cs ? -1 : a.cs > b.cs ? 1 : b.amt - a.amt; });
    else if (P.sort === 'amt+') sorted.sort(function (a, b) { return a.amt - b.amt; });
    else sorted.sort(function (a, b) { return b.amt - a.amt; });
    var A = { q: q, P: P, cond: condText(P), n: N, sum: sum, rows: sorted, lines: [], head: '', kind: P.intent, cos: null };
    var nn = N.toLocaleString('ko-KR');
    if (P.intent === 'help') {
      A.n = 0; A.rows = []; A.kind = 'help';
      if (/안녕|하이|헬로|hello|hi\b|ㅎㅇ|반가|처음/i.test(q)) { A.head = '안녕하세요, 일감마켓 AI 매니저입니다.'; A.lines = ['찾고 싶은 현장을 평소 말하듯 물어보시면 낙찰 기록에서 바로 골라 드려요. 아래 예시를 눌러 보셔도 됩니다.']; }
      else if (/고마|감사|땡큐|thank|ㄳ|ㄱㅅ/i.test(q)) { A.head = '도움이 됐다니 다행입니다.'; A.lines = ['다음 영업처가 필요할 때 지역이나 공종만 말씀해 주세요.']; }
      else if (/누구|뭐야|뭐해|뭘\s*할|할\s*수\s*있/.test(q)) { A.head = '관급공사 낙찰 기록을 대신 찾아 드리는 매니저입니다.'; A.lines = ['지역·공종·금액·착공일·업체·발주처를 섞어서 물어보셔도 한 번에 찾아 드려요.']; }
      else { HELPN++; A.head = HELPN > 1 ? '이번에도 낙찰과 관련된 말을 찾지 못했어요.' : '그 말은 낙찰 기록에서 찾을 수 없었어요.'; A.lines = ['지역이나 공종을 하나만 넣어 주시면 바로 찾아 드려요. 예를 들면 \'경기 전기\', \'서울 학교 공사\'처럼요.']; }
      A.cond = []; return A;
    }
    if (!N) {
      A.head = '말씀하신 조건(' + A.cond.join(' · ') + ')으로는 낙찰된 현장이 없어요.';
      A.lines.push('기간을 넓히거나 지역·금액 조건을 하나 빼서 다시 물어봐 주세요.');
      return A;
    }
    if (P.intent === 'topco') {
      var m = {};
      L.forEach(function (r) { var k = r.b || normCo(r.co); if (!k) return; var o = m[k] = m[k] || { name: String(r.co || '').replace(/\s+/g, ' ').trim(), n: 0, sum: 0, rg: {} }; o.n++; o.sum += r.amt || 0; o.rg[r.rg] = 1; });
      A.cos = Object.keys(m).map(function (k) { return m[k]; }).sort(function (a, b) { return b.n - a.n || b.sum - a.sum; }).slice(0, 10);
      A.head = A.cond.join(' · ') + ' 낙찰 ' + nn + '건 중 가장 많이 낙찰받은 곳은 ' + A.cos[0].name + '(' + A.cos[0].n + '건)이에요.';
      A.lines.push('이 조건 낙찰 합계는 약 ' + money(sum) + '이에요.');
      return A;
    }
    if (P.intent === 'co') {
      var last = L.reduce(function (a, r) { return r.d > a ? r.d : a; }, '');
      var bz = {}; L.forEach(function (r) { if (r.b) bz[r.b] = 1; }); var nb = Object.keys(bz).length;
      A.head = P.coName + ', ' + (P.plabel || '최근 두 달') + ' 낙찰 ' + nn + '건 · 합계 약 ' + money(sum) + '이에요.';
      if (nb > 1) A.lines.push('이름이 같은 업체 ' + nb + '곳의 낙찰을 함께 보여 드려요. 업체 이름은 현장마다 적혀 있어요.');
      A.lines.push('가장 최근 낙찰은 ' + md(last) + '이고, 지역은 ' + topk(rgs, 3).join(', ') + '이에요.');
      if (topk(cats, 3).length) A.lines.push('분야: ' + topk(cats, 3).join(', '));
      return A;
    }
    if (P.intent === 'sch') {
      A.head = A.cond.join(' · ') + ' 현장은 ' + nn + '곳이에요. ' + (P.sort === 'cs' ? '착공일 빠른' : '금액 큰') + ' 순으로 정리했어요.';
      A.lines.push('낙찰 합계 약 ' + money(sum) + ' · 가장 빠른 착공 ' + md(L.reduce(function (a, r) { return !a || r.cs < a ? r.cs : a; }, '')));
      if (topk(cats, 3).length) A.lines.push('많은 분야: ' + topk(cats, 3).join(', '));
      return A;
    }
    A.head = A.cond.join(' · ') + ' 낙찰은 ' + nn + '건, 합계 약 ' + money(sum) + '이에요.';
    if (topk(cats, 3).length && P.ct.length !== 1) A.lines.push('많이 나온 분야: ' + topk(cats, 3).join(', '));
    if (!P.rg.length && topk(rgs, 3).length) A.lines.push('많이 나온 지역: ' + topk(rgs, 3).join(', '));
    if ((!P.max || P.max > 1e8) && P.min < 1e8 && small) A.lines.push('1억 미만 현장 ' + small.toLocaleString('ko-KR') + '건(' + Math.round(small / N * 100) + '%)');
    A.lines.push(P.sort === 'd' ? '최근 낙찰 순으로 보여 드려요.' : P.sort === 'amt+' ? '금액 작은 순으로 보여 드려요.' : '금액 큰 순으로 보여 드려요.');
    return A;
  }

  // ---------- 서버 AI(있으면 문장만 다듬기) ----------
  function polish(A) {
    var tok = window.IGAUTH && window.IGAUTH.token ? window.IGAUTH.token() : Promise.resolve(null);
    return tok.then(function (t) {
      if (!t) return null;
      var top = (A.cos ? A.cos.map(function (c) { return c.name + ' ' + c.n + '건 ' + money(c.sum); }) : A.rows.slice(0, 6).map(function (r) { return [r.d, r.rg, r._c, r.nm, money(r.amt), r.co, r.cs ? '착공 ' + r.cs : ''].join(' | '); }));
      var ctl = new AbortController(); setTimeout(function () { ctl.abort(); }, 9000);
      return fetch(WORKER + '/ai', { method: 'POST', signal: ctl.signal, headers: { 'Authorization': 'Bearer ' + t, 'Content-Type': 'application/json' },
        body: JSON.stringify({ q: A.q.slice(0, 300), cond: A.cond.join(' · '), facts: [A.head].concat(A.lines).join('\n'), top: top }) })
        .then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { return j && j.ok && j.text ? String(j.text).slice(0, 900) : null; });
    }).catch(function () { return null; });
  }

  // ---------- 사용 횟수(가입만) ----------
  function me() { try { return JSON.parse(localStorage.getItem('ig_me') || 'null'); } catch (e) { return null; } }
  function signedIn() { var A = window.IGAUTH; if (A && A.user) return true; if (A && A.ready) return false; return !!me(); }
  function tier() { var m = me(); return m && m.tier ? m.tier : 'free'; }
  function usedToday() { try { var o = JSON.parse(localStorage.getItem('ig_ai') || '{}'); return o.d === kst(0) ? o.n || 0 : 0; } catch (e) { return 0; } }
  function addUse() { try { localStorage.setItem('ig_ai', JSON.stringify({ d: kst(0), n: usedToday() + 1 })); } catch (e) {} }
  function leftToday() { return tier() === 'free' ? Math.max(0, FREE_DAY - usedToday()) : Infinity; }

  // ---------- 화면 ----------
  var CSS = '#igai{position:fixed;right:24px;bottom:24px;z-index:2147483100;box-sizing:border-box;width:460px;max-width:calc(100vw - 16px);height:min(700px,calc(100vh - 48px));display:flex;flex-direction:column;background:#fff;border:1px solid #e6dcc6;border-radius:14px;box-shadow:0 24px 60px rgba(20,23,28,.28);font-family:Pretendard,-apple-system,"Apple SD Gothic Neo","Malgun Gothic",sans-serif;color:#14171c;overflow:hidden}'
    + '#igai[hidden]{display:none}#igai *{box-sizing:border-box}'
    + '#igai .ia-ah{flex:none;display:flex;align-items:center;gap:12px;padding:14px 14px 14px 18px;background:#1c1f24;color:#fff;border-bottom:3px solid #f5a20a;cursor:move;user-select:none;touch-action:none}'
    + '#igai .ia-ah .ia-lg{flex:none;width:36px;height:36px;border-radius:10px;background:#f5a20a;display:flex;align-items:center;justify-content:center}#igai .ia-ah .ia-lg svg{width:20px;height:20px;stroke:#1c1f24;fill:none;stroke-width:2}'
    + '#igai .ia-ah b{display:block;font-size:18px;font-weight:800;letter-spacing:-.02em}#igai .ia-ah small{display:block;margin-top:1px;font-size:13px;color:#d9cdb5}'
    + '#igai .ia-ah .ia-x{margin-left:auto;flex:none;width:38px;height:38px;border:0;border-radius:8px;background:rgba(255,255,255,.08);color:#fff;font-size:24px;line-height:1;cursor:pointer}#igai .ia-ah .ia-x:hover{background:rgba(255,255,255,.18)}'
    + '#igai .ia-ab{flex:1;overflow-y:auto;padding:16px 16px 8px;background:#faf8f3}'
    + '#igai .ia-m{margin:0 0 14px;font-size:15.5px;line-height:1.65;word-break:keep-all}'
    + '#igai .ia-m.ia-me{display:flex;justify-content:flex-end}#igai .ia-m.ia-me span{max-width:84%;padding:10px 14px;border-radius:14px 14px 4px 14px;background:#1c1f24;color:#fff}'
    + '#igai .ia-m.ia-bot .ia-bb{padding:14px 16px;border:1px solid #ece3cf;border-radius:4px 14px 14px 14px;background:#fff}'
    + '#igai .ia-bb .ia-hd{font-size:16.5px;font-weight:700;color:#14171c}#igai .ia-bb .ia-ln{margin-top:6px;color:#43484d;font-size:15px}#igai .ia-bb .ia-ln p{margin:4px 0 0}'
    + '#igai .ia-cd{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}#igai .ia-cd span{padding:3px 9px;border-radius:999px;background:#fbf1d6;color:#8a5a06;font-size:13px;font-weight:600}'
    + '#igai .ia-rs{margin-top:12px;border-top:1px solid #efe7d6}'
    + '#igai .ia-r{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 10px;width:100%;padding:10px 2px;border:0;border-bottom:1px solid #f2ecdf;background:none;text-align:left;font:inherit;color:inherit;cursor:pointer}#igai .ia-r:hover{background:#fdf8ec}'
    + '#igai .ia-r .ia-n{font-size:15px;font-weight:600;color:#14171c;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#igai .ia-r .ia-a{font-size:15.5px;font-weight:800;color:#14171c;text-align:right}'
    + '#igai .ia-r .ia-s{grid-column:1/3;font-size:13px;color:#646a71;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#igai .ia-r .ia-s i{font-style:normal;color:#b06d06;font-weight:700}'
    + '#igai .ia-mr{display:block;width:100%;margin-top:10px;height:42px;border:1px solid #e3d6b8;border-radius:8px;background:#fff;color:#14171c;font:inherit;font-size:14.5px;font-weight:700;cursor:pointer}#igai .ia-mr:hover{background:#fbf1d6}'
    + '#igai .ia-src{margin-top:10px;font-size:12.5px;color:#7a8087}'
    + '#igai .ia-ex{display:flex;flex-direction:column;gap:8px;margin:4px 0 14px}#igai .ia-ex button{padding:11px 14px;border:1px solid #e6dcc6;border-radius:10px;background:#fff;color:#14171c;font:inherit;font-size:15px;text-align:left;cursor:pointer;word-break:keep-all}#igai .ia-ex button:hover{border-color:#f5a20a;background:#fffaf0}'
    + '#igai .ia-gate{padding:16px;border:1px solid #f0d9a3;border-radius:12px;background:#fffaf0;text-align:center}#igai .ia-gate b{display:block;font-size:17px;margin-bottom:6px}#igai .ia-gate p{margin:0 0 12px;color:#4b5157;font-size:15px}#igai .ia-gate button{height:46px;padding:0 26px;border:0;border-radius:8px;background:#f5a20a;color:#14171c;font:inherit;font-size:16px;font-weight:800;cursor:pointer}'
    + '#igai .ia-af{flex:none;display:flex;gap:8px;padding:12px;border-top:1px solid #ece3cf;background:#fff}'
    + '#igai .ia-af textarea{flex:1;min-width:0;height:48px;max-height:120px;padding:12px 14px;border:1.5px solid #e3d6b8;border-radius:10px;font:inherit;font-size:16px;line-height:1.4;resize:none;color:#14171c;background:#fff}#igai .ia-af textarea:focus{outline:none;border-color:#f5a20a}'
    + '#igai .ia-af button{flex:none;width:76px;height:48px;border:0;border-radius:10px;background:#f5a20a;color:#14171c;font:inherit;font-size:16px;font-weight:800;cursor:pointer}#igai .ia-af button:disabled{opacity:.5;cursor:default}'
    + '#igai .ia-lf{flex:none;padding:0 14px 12px;background:#fff;text-align:center;line-height:1.45}#igai .ia-lf b{display:block;font-size:13.5px;font-weight:700;color:#14171c}#igai .ia-lf b::before{content:"";display:inline-block;width:6px;height:6px;margin:0 7px 2px 0;border-radius:50%;background:#f5a20a;vertical-align:middle}#igai .ia-lf span{display:block;font-size:12px;color:#8a8f98}#igai .ia-hx{margin:12px 0 0}'
    + '#igai .ia-dots{display:inline-flex;gap:4px}#igai .ia-dots i{width:7px;height:7px;border-radius:50%;background:#c9a45c;opacity:.35}#igai .ia-dots i.ia-on{opacity:1}'
    + '@media (max-width:600px){#igai{right:8px;left:8px;bottom:8px;width:auto;height:calc(100vh - 16px)}}';

  var box, body, ta, sendB, lf, busy = false;
  function el(t, c, s) { var e = document.createElement(t); if (c) e.className = c; if (s != null) e.textContent = s; return e; }
  function build() {
    if (box) return;
    var st = el('style'); st.textContent = CSS; document.head.appendChild(st);
    box = el('section'); box.id = 'igai'; box.hidden = true; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'AI 매니저');
    box.innerHTML = '<div class="ia-ah"><span class="ia-lg" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 3l1.8 4.2L18 9l-4.2 1.8L12 15l-1.8-4.2L6 9l4.2-1.8z"/><path d="M18 15l.9 2.1L21 18l-2.1.9L18 21l-.9-2.1L15 18l2.1-.9z"/></svg></span><div><b>AI 매니저</b><small>실제 낙찰 기록으로 답해요</small></div><button type="button" class="ia-x" aria-label="닫기">×</button></div>'
      + '<div class="ia-ab" aria-live="polite"></div><div class="ia-af"><textarea rows="1" maxlength="300" placeholder="예) 이번 주 경기 전기공사 낙찰 몇 건?" aria-label="AI 매니저에게 묻기"></textarea><button type="button">묻기</button></div><div class="ia-lf"></div>';
    document.body.appendChild(box);
    body = box.querySelector('.ia-ab'); ta = box.querySelector('textarea'); sendB = box.querySelector('.ia-af button'); lf = box.querySelector('.ia-lf');
    if (innerWidth <= 600) ta.placeholder = '예) 서울 전기공사 몇 건?';
    box.querySelector('.ia-x').addEventListener('click', close);
    sendB.addEventListener('click', function () { ask(ta.value); });
    ta.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); ask(ta.value); } });
    ta.addEventListener('input', function () { ta.style.height = '48px'; ta.style.height = Math.min(120, ta.scrollHeight) + 'px'; });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !box.hidden && !document.querySelector('dialog[open]')) close(); });
    // 머리 부분을 끌어서 옮기기
    var hd = box.querySelector('.ia-ah'), sx, sy, ox, oy, mv = false;
    hd.addEventListener('pointerdown', function (e) { if (e.target.closest('button') || innerWidth <= 600) return; var r = box.getBoundingClientRect(); box.style.left = r.left + 'px'; box.style.top = r.top + 'px'; box.style.right = 'auto'; box.style.bottom = 'auto'; sx = e.clientX; sy = e.clientY; ox = r.left; oy = r.top; mv = true; hd.setPointerCapture(e.pointerId); });
    hd.addEventListener('pointermove', function (e) { if (!mv) return; box.style.left = Math.min(Math.max(ox + e.clientX - sx, 80 - box.offsetWidth), innerWidth - 80) + 'px'; box.style.top = Math.min(Math.max(oy + e.clientY - sy, 0), innerHeight - 60) + 'px'; });
    hd.addEventListener('pointerup', function () { mv = false; });
    intro();
  }
  function foot() {
    var l = signedIn() ? leftToday() : 0, a = !signedIn() ? '가입하면 바로 물어볼 수 있어요' : l === Infinity ? '일감 마스터 · 질문 횟수 걱정 없이 쓰는 중' : '오늘 남은 질문 ' + l + '번 · 일감 마스터는 횟수 걱정 없이';
    lf.textContent = ''; lf.appendChild(el('b', null, a)); lf.appendChild(el('span', null, '조달청 나라장터 공공데이터 기준'));
  }
  var HELPN = 0;
  var EX = ['이번 주 서울 전기공사 낙찰 몇 건이에요?', '경기 1억 미만 건축 현장 보여줘', '착공 2주 안 남은 큰 현장 알려줘', '이번 달 소방 낙찰 많이 받은 업체는?', '최근 7일 학교 공사 낙찰 정리해줘'];
  function intro() {
    var m = el('div', 'ia-m ia-bot'), bb = el('div', 'ia-bb');
    bb.appendChild(el('div', 'ia-hd', '무엇이든 물어보세요'));
    var ln = el('div', 'ia-ln'); ln.appendChild(el('p', null, '일감마켓이 매일 모으는 관급공사 낙찰 기록에서 바로 찾아 드려요. 지역·분야·금액·기간·업체·발주처·착공일 무엇이든 섞어서 물어보셔도 돼요.')); bb.appendChild(ln);
    m.appendChild(bb); body.appendChild(m);
    var ex = el('div', 'ia-ex'); EX.forEach(function (t) { var b = el('button', null, t); b.type = 'button'; b.addEventListener('click', function () { ask(t); }); ex.appendChild(b); });
    body.appendChild(ex);
    foot();
  }
  function gate(t, p, btn, fn) {
    var g = el('div', 'ia-gate'); g.appendChild(el('b', null, t)); g.appendChild(el('p', null, p));
    var b = el('button', null, btn); b.type = 'button'; b.addEventListener('click', fn); g.appendChild(b);
    var m = el('div', 'ia-m ia-bot'); m.appendChild(g); body.appendChild(m); show(m);
  }
  function join() { close(); var t = document.createElement('button'); t.setAttribute('data-act', 'join'); t.hidden = true; document.body.appendChild(t); t.click(); t.remove(); }
  function show(node) { body.scrollTop = Math.max(0, body.scrollTop + node.getBoundingClientRect().top - body.getBoundingClientRect().top - 12); }
  function rowsOf(A, bb) {
    if (A.cos) {
      var rs = el('div', 'ia-rs');
      A.cos.forEach(function (c, i) { var r = el('button', 'ia-r'); r.type = 'button'; r.appendChild(el('span', 'ia-n', (i + 1) + '. ' + c.name)); r.appendChild(el('span', 'ia-a', c.n + '건')); r.appendChild(el('span', 'ia-s', '합계 약 ' + money(c.sum) + ' · ' + Object.keys(c.rg).join('·')));
        r.addEventListener('click', function () { ask(c.name.replace(/주식회사|\(주\)|㈜/g, '').trim() + ' 낙찰'); }); rs.appendChild(r); });
      bb.appendChild(rs); return;
    }
    if (!A.rows.length) return;
    var list = el('div', 'ia-rs'), shown = 0;
    var add = function (n) {
      A.rows.slice(shown, shown + n).forEach(function (r) {
        var b = el('button', 'ia-r'); b.type = 'button';
        b.appendChild(el('span', 'ia-n', r.nm)); b.appendChild(el('span', 'ia-a', money(r.amt)));
        var s = el('span', 'ia-s'); var ii = el('i', null, A.kind === 'sch' && r.cs ? '착공 ' + md(r.cs) : md(r.d) + ' 낙찰'); s.appendChild(ii);
        s.appendChild(document.createTextNode(' · ' + [r.rg, r._c !== '기타' ? r._c : '', r.co].filter(Boolean).join(' · '))); b.appendChild(s);
        b.addEventListener('click', function () { if (window.igOpenSite) window.igOpenSite(r); });
        list.appendChild(b);
      });
      shown = Math.min(A.rows.length, shown + n);
    };
    add(SHOW); bb.appendChild(list);
    if (A.rows.length > SHOW) {
      var mb = el('button', 'ia-mr'); mb.type = 'button';
      var lab = function () { mb.textContent = shown >= Math.min(A.rows.length, MORE) ? (A.rows.length > MORE ? '전체 ' + A.rows.length.toLocaleString('ko-KR') + '건은 낙찰정보에서 보세요' : '') : '더 보기 (' + shown + ' / ' + Math.min(A.rows.length, MORE) + ')'; mb.hidden = !mb.textContent; };
      mb.addEventListener('click', function () { if (shown < Math.min(A.rows.length, MORE)) { add(Math.min(A.rows.length, MORE) - shown); lab(); } else { close(); if (window.igWsGo) window.igWsGo('win'); } });
      lab(); bb.appendChild(mb);
    }
  }
  function ask(q) {
    q = String(q || '').trim(); if (!q || busy) return;
    var mq = el('div', 'ia-m ia-me'); mq.appendChild(el('span', null, q)); body.appendChild(mq);
    ta.value = ''; ta.style.height = '48px';
    if (!signedIn()) { gate('가입하면 바로 답해 드려요', '일감마켓 낙찰 기록은 가입한 분께만 보여 드려요. 가입하면 7일 동안 일감 마스터 기능을 전부 써 볼 수 있어요.', '가입하기', join); return; }
    if (!leftToday()) { gate('오늘 질문을 다 쓰셨어요', '가입만 한 계정은 하루 ' + FREE_DAY + '번까지 물어볼 수 있어요. 일감 마스터는 횟수 걱정 없이 물어볼 수 있어요.', '일감 마스터 보기', function () { location.href = '/pro.html#buy'; }); return; }
    busy = true; sendB.disabled = true;
    var m = el('div', 'ia-m ia-bot'), bb = el('div', 'ia-bb'), wt = el('span', 'ia-dots'); for (var i = 0; i < 3; i++) wt.appendChild(el('i')); bb.appendChild(wt); m.appendChild(bb); body.appendChild(m); show(mq);
    var k = 0, tm = setInterval(function () { var d = wt.children; for (var j = 0; j < 3; j++) d[j].className = j === k % 3 ? 'ia-on' : ''; k++; }, 300);
    load().then(function () {
      var A = answer(q);
      return (A.kind === 'help' ? Promise.resolve(null) : polish(A)).then(function (txt) { return [A, txt]; });
    }).then(function (x) {
      var A = x[0], txt = x[1];
      clearInterval(tm); bb.textContent = '';
      bb.appendChild(el('div', 'ia-hd', A.head));
      var ln = el('div', 'ia-ln');
      if (txt) txt.split(/\n+/).forEach(function (p) { if (p.trim()) ln.appendChild(el('p', null, p.trim())); });
      else A.lines.forEach(function (p) { ln.appendChild(el('p', null, p)); });
      bb.appendChild(ln);
      var cd = el('div', 'ia-cd'); A.cond.forEach(function (c) { cd.appendChild(el('span', null, c)); }); bb.appendChild(cd);
      rowsOf(A, bb);
      if (A.kind === 'help') { var hx = el('div', 'ia-ex ia-hx'); EX.slice(HELPN % 3, HELPN % 3 + 3).forEach(function (t) { var b = el('button', null, t); b.type = 'button'; b.addEventListener('click', function () { ask(t); }); hx.appendChild(b); }); bb.appendChild(hx); }
      if (A.n) bb.appendChild(el('div', 'ia-src', '조달청 나라장터 공공데이터 · ' + md(MAXD) + '까지 낙찰 기준' + (A.rows.length && !A.cos ? ' · 현장을 누르면 자세히 보여요' : '')));
      if (A.kind !== 'help') addUse(); foot(); show(mq);
      try { if (window.gtag) window.gtag('event', 'ai_ask', { n: A.n }); } catch (e) {}
    }).catch(function () {
      clearInterval(tm); bb.textContent = ''; bb.appendChild(el('div', 'ia-hd', '자료를 불러오지 못했어요. 인터넷 연결을 확인하고 다시 물어봐 주세요.'));
    }).then(function () { busy = false; sendB.disabled = false; ta.focus(); });
  }
  function open(q) {
    build(); box.hidden = false; foot(); load().catch(function () {});
    if (q) ask(q); else setTimeout(function () { try { ta.focus({ preventScroll: true }); } catch (e) {} }, 0);
  }
  function close() { if (box) box.hidden = true; }
  window.igAI = { open: open, close: close, _answer: function (q) { return load().then(function () { return answer(q); }); } };
  if (/[?&]ai=1/.test(location.search)) { var go = function () { try { history.replaceState(history.state, '', location.pathname + location.hash); } catch (e) {} open(); }; if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else setTimeout(go, 0); }
  document.addEventListener('click', function (e) { var t = e.target.closest && e.target.closest('[data-ai]'); if (!t) return; e.preventDefault(); open(t.getAttribute('data-ai') === '1' ? '' : t.getAttribute('data-ai')); });
})();
