// 이용권 구매 (토스페이먼츠 결제창)
(function(){
  var CLIENT_KEY='live_ck_6BYq7GWPVvDjmOGMJDvn8NE5vbo1';
  window.IGPAY={WORKER:'https://ilgam-pay.newntguy.workers.dev',CLIENT_KEY:CLIENT_KEY,
    plans:{'30':{amount:49900,name:'일감 마스터 30일 이용권'},'90':{amount:139000,name:'일감 마스터 90일 이용권'},'180':{amount:269000,name:'일감 마스터 180일 이용권'},'365':{amount:499000,name:'일감 마스터 12개월(365일) 이용권'}}};
  var $=function(i){return document.getElementById(i);};
  var P30END=Date.UTC(2026,11,22,15);
  function p30(){var O=window.IGOFFER;return O&&O.on?O.price:IGPAY.plans['30'].amount;}
  function pp(plan){var S=window.IGST;return S&&S.promoPrices&&S.promoPrices[plan]?S.promoPrices[plan]:(plan==='30'?p30():IGPAY.plans[plan].amount);}
  function fmt(t){var d=new Date(t);return d.getFullYear()+'년 '+(d.getMonth()+1)+'월 '+d.getDate()+'일';}
  function won(n){return Number(n).toLocaleString('ko-KR')+'원';}
  function say(t,bad){var e=$('bmsg');e.textContent=t;e.className='bmsg'+(bad?' bad':'');}

  function pc(k,v){try{var o=JSON.parse(localStorage.getItem('ig_pay')||'{}');if(k===null){localStorage.removeItem('ig_pay');return;}o[k]=v;localStorage.setItem('ig_pay',JSON.stringify(o));}catch(e){}}
  function render(){
    var A=window.IGAUTH,box=$('buybox');if(!A||!A.ready){return;}
    var on=!!A.user;
    $('bin').hidden=on;$('bout').hidden=!on;
    var hg=$('hgo');if(hg){if(on){hg.textContent='결제하기';hg.setAttribute('href','#buy');}else{hg.textContent='가입하기';hg.setAttribute('href','/?join=1');}}
    if(on){$('who').textContent=A.user.email;pc('email',A.user.email);checkStatus();orders();}else pc(null);
  }
  function checkStatus(){
    var A=window.IGAUTH;if(!window.IGPAY.WORKER||!A.user)return;
    A.token().then(function(t){return fetch(IGPAY.WORKER+'/status',{headers:{Authorization:'Bearer '+t}});})
     .then(function(r){return r.json();}).then(function(d){
       window.IGST=d;window.IGOFFER=d.firstPrice>0?{on:true,price:d.firstPrice,list:d.listPrice}:{on:false,price:0,list:d.listPrice};
       if(d.pro){$('until').textContent='일감 마스터 이용 중 · '+fmt(d.until)+'까지. 지금 결제하면 이어서 더해집니다.';$('until').hidden=false;pc('until',$('until').textContent);}else{$('until').hidden=true;pc('until','');}
     }).catch(function(){});
  }
  function orders(){
    var A=window.IGAUTH,box=$('myo');if(!box||!IGPAY.WORKER||!A.user)return;
    A.token().then(function(t){return fetch(IGPAY.WORKER+'/orders',{headers:{Authorization:'Bearer '+t}});})
     .then(function(r){return r.json();}).then(function(d){
       var L=$('mylist');if(!d.ok){return;}box.hidden=false;
       if(!d.orders.length){L.textContent='아직 결제한 내역이 없습니다.';pc('ord',L.innerHTML);return;}
       L.innerHTML='';
       d.orders.forEach(function(o){
         var r=document.createElement('div');r.className='ord';
         var dt=new Date(o.at);
         var s=document.createElement('span');s.textContent=dt.getFullYear()+'.'+(dt.getMonth()+1)+'.'+dt.getDate()+' · '+({m5:'물건 파는 글 5회 이용권',m10:'물건 파는 글 10회 이용권',m30:'물건 파는 글 30일 이용권'}[o.plan]||'일감 마스터 '+o.plan+'일 이용권')+' · '+won(o.amount);
         r.appendChild(s);
         var a=document.createElement('a');a.href='/receipt.html?o='+encodeURIComponent(o.orderId);a.target='_blank';a.rel='noopener';a.textContent='영수증 보기';r.appendChild(a);
         L.appendChild(r);
       });
       pc('ord',L.innerHTML);
     }).catch(function(){});
  }
  function buy(plan){
    var A=window.IGAUTH,P=IGPAY;
    if(!P.WORKER){say('결제 서버를 준비하고 있습니다. 곧 열립니다.',1);return;}
    if(!A.user){say('먼저 로그인해 주세요.',1);return;}
    if(Date.now()<P30END){
      if(!window.IGST){say('결제 금액을 확인하는 중이에요. 잠시 뒤 한 번 더 눌러 주세요.');checkStatus();return;}
      if(!(window.IGST.firstPrice>0)&&!window.IGP30ACK){window.IGP30ACK=1;say('오픈 프로모션은 계정당 1번이라, 이 계정은 정상가로 결제돼요. 계속하시려면 한 번 더 눌러 주세요.',1);return;}
    }
    var uid=A.user.uid.replace(/[^A-Za-z0-9]/g,'').slice(0,8);
    var orderId='ig_'+plan+'_'+uid+'_'+Date.now();
    say('결제창을 여는 중입니다…');
    if(!window.TossPayments){say('결제창을 준비하는 중이에요. 잠시 뒤 한 번 더 눌러 주세요.');return;}
    var tp=window.TossPayments(P.CLIENT_KEY);
    if(/IlgamApp/.test(navigator.userAgent))return;
    try{window.igEv&&window.igEv('pay')}catch(e){}tp.payment({customerKey:A.user.uid}).requestPayment({
      method:'CARD',amount:{currency:'KRW',value:pp(plan)},orderId:orderId,
      orderName:P.plans[plan].name+(pp(plan)<P.plans[plan].amount?' (오픈 프로모션)':''),customerEmail:A.user.email,
      successUrl:location.origin+'/pay-result.html',failUrl:location.origin+'/pay-result.html'
    }).catch(function(e){say(e&&e.code==='USER_CANCEL'?'결제를 취소하셨습니다.':'결제창을 열지 못했습니다. 잠시 뒤 다시 시도해 주세요.',1);});
  }
  function auth(kind){
    var em=$('em').value.trim(),pw=$('pw').value;
    if(!em||!pw){say('이메일과 비밀번호를 입력해 주세요.',1);return;}
    say('처리 중입니다…');
    window.IGAUTH[kind](em,pw).then(function(){say('');}).catch(function(e){say(e.message,1);});
  }
  window.addEventListener('ig-auth',render);window.addEventListener('ig-offer',render);
  document.addEventListener('DOMContentLoaded',function(){
    if(!$('b30'))return;
    $('b30').onclick=function(){buy('30');};$('b90').onclick=function(){buy('90');};$('b180').onclick=function(){buy('180');};$('b365').onclick=function(){buy('365');};
    $('lg').onclick=function(){auth('login');};$('su').onclick=function(){location.href='/?join=1';};
    $('lo').onclick=function(){window.IGAUTH.logout();};
    render();
  });
})();
