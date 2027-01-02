import {initializeApp} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import {getAuth,onAuthStateChanged,createUserWithEmailAndPassword,signInWithEmailAndPassword,signOut,sendPasswordResetEmail,reauthenticateWithCredential,EmailAuthProvider,deleteUser,GoogleAuthProvider,signInWithPopup}
  from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import {getFirestore,collection,doc,getDoc,getDocs,setDoc,addDoc,updateDoc,deleteDoc,query,where,orderBy,limit,serverTimestamp}
  from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';
import {initExtractor} from './extractor.js';

const firebaseConfig={
  apiKey:"AIzaSyC7txkoe-zROxqJ5rrbHsdDTuHrFrAy450",
  authDomain:"sanup-jangter.firebaseapp.com",
  projectId:"sanup-jangter",
  storageBucket:"sanup-jangter.firebasestorage.app",
  messagingSenderId:"162560625771",
  appId:"1:162560625771:web:0d355af8bff1fecde3352e"
};
const app=initializeApp(firebaseConfig);
const auth=getAuth(app);
const IGALIVE=()=>{let s=0;try{s=+localStorage.getItem('ig_seen')||0;}catch(e){}return /(?:^|; )ig_alive=1/.test(document.cookie)&&!(s&&Date.now()-s>120000);};const IGMARK=()=>{try{document.cookie='ig_alive=1; path=/; SameSite=Lax'+(location.protocol==='https:'?'; Secure':'');localStorage.setItem('ig_seen',String(Date.now()));}catch(e){}};
const db=getFirestore(app);

const $=id=>document.getElementById(id);
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;};
const btn=(text,cls,fn)=>{const b=el('button',cls,text);b.type='button';if(fn)b.addEventListener('click',fn);return b;};
// '물건 팔아요' 글 이용권 (무료 3번, 이후 이용권)
const IGW='https://ilgam-pay.newntguy.workers.dev',TOSS_CK='live_ck_6BYq7GWPVvDjmOGMJDvn8NE5vbo1';
const MQP={m5:[9900,'물건 파는 글 5회 이용권','5회','1회 1,980원'],m10:[15900,'물건 파는 글 10회 이용권','10회','1회 1,590원'],m30:[39900,'물건 파는 글 30일 이용권','30일','하루 1,330원꼴']};
async function mqCall(path,post){const u=auth.currentUser;if(!u)return null;const t=await u.getIdToken();const r=await fetch(IGW+path,{method:post?'POST':'GET',headers:{Authorization:'Bearer '+t}});return r.json();}
function mqBuy(){let d=$('mqd');if(d)d.remove();d=document.createElement('dialog');d.id='mqd';d.className='mqd';
  d.innerHTML='<button type="button" class="mqx" aria-label="닫기">×</button><h3>무료 3번을 모두 쓰셨어요</h3><p>이용권으로 계속 올려 보세요</p><div class="mqo"></div><div class="mqe"></div>';
  const o=d.querySelector('.mqo');Object.keys(MQP).forEach(k=>{const p=MQP[k];const b=el('button','mqc');b.type='button';b.append(el('b',null,p[2]),el('strong',null,p[0].toLocaleString('ko-KR')+'원'),el('span',null,p[3]));b.addEventListener('click',()=>mqPay(k,d));o.append(b);});
  d.querySelector('.mqx').addEventListener('click',()=>d.close());document.body.append(d);d.showModal();}
async function mqPay(k,d){const u=auth.currentUser,p=MQP[k],e=d.querySelector('.mqe');if(!u){e.textContent='먼저 로그인해 주세요.';return;}
  e.textContent='결제창을 여는 중입니다…';
  try{if(!window.TossPayments)await new Promise((ok,no)=>{const s=document.createElement('script');s.src='https://js.tosspayments.com/v2/standard';s.onload=ok;s.onerror=no;document.head.append(s);});
    const orderId='mk_'+k+'_'+u.uid.replace(/[^A-Za-z0-9]/g,'').slice(0,8)+'_'+Date.now();
    await window.TossPayments(TOSS_CK).payment({customerKey:u.uid}).requestPayment({method:'CARD',amount:{currency:'KRW',value:p[0]},orderId,orderName:p[1],customerEmail:u.email,successUrl:location.origin+'/pay-result.html',failUrl:location.origin+'/pay-result.html'});
  }catch(x){e.textContent='결제창을 열지 못했습니다. 잠시 뒤 다시 눌러 주세요.';}}
const CATS=['자재','장비·공구','가설·임대','공사·서비스','기타'];
const TYPE={need:'견적 요청',sell:'팝니다',team:'같이 입찰'};
const REGS=['전국','서울','경기','인천','강원','충북','충남','대전·세종','전북','광주·전남','경북','대구','경남','부산','울산','제주'];
const DONE=p=>p&&p.type==='team'?'협정 완료':'거래완료';
const TCATS=['지역 업체 구해요','실적 업체 구해요','지역·실적 모두 구해요'];
function dleft(d){if(!d)return '';const t=new Date(d+'T23:59:59+09:00').getTime()-Date.now();if(t<0)return '마감';const dd=Math.floor(t/864e5);return dd>0?dd+'일 남음':Math.max(1,Math.floor(t/36e5))+'시간 남음';}
const S={cc:{},region:'',user:null,profile:null,blocks:new Map(),posts:[],limit:40,more:false,type:'all',cat:'',q:'',closed:false,view:'feed',attach:null,loading:true,loadErr:false,signingUp:false,authMode:'login',wtype:'need',photos:[]};

/* ---------- 공통 ---------- */
let toastT;
function toast(msg){const t=$('toast');t.textContent=msg;t.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>t.classList.remove('on'),2600);}
function ago(ts){
  const ms=ts&&ts.toMillis?ts.toMillis():null;if(!ms)return '방금';
  const s=Math.max(0,(Date.now()-ms)/1000);
  if(s<60)return '방금';if(s<3600)return Math.floor(s/60)+'분 전';if(s<86400)return Math.floor(s/3600)+'시간 전';
  if(s<86400*7)return Math.floor(s/86400)+'일 전';
  const d=new Date(ms);return (d.getMonth()+1)+'월 '+d.getDate()+'일';
}
function authMsg(e){
  const c=(e&&e.code)||'';
  if(/invalid-credential|user-not-found|wrong-password|invalid-login/.test(c))return '이메일 또는 비밀번호가 맞지 않습니다.';
  if(c.includes('email-already-in-use'))return '이미 가입된 이메일입니다. 로그인해 주세요.';
  if(c.includes('weak-password'))return '비밀번호는 6자 이상으로 해 주세요.';
  if(c.includes('invalid-email'))return '이메일 형식을 확인해 주세요.';
  if(c.includes('too-many-requests'))return '시도가 너무 많아요. 잠시 후 다시 해 주세요.';
  if(c.includes('network'))return '인터넷 연결을 확인해 주세요.';
  if(c.includes('requires-recent-login'))return '다시 로그인한 뒤 시도해 주세요.';
  return '처리하지 못했어요. 잠시 후 다시 해 주세요.';
}
function fsMsg(e){
  const c=(e&&e.code)||'';
  if(c.includes('permission'))return '권한이 없어 처리하지 못했어요.';
  if(c.includes('unavailable')||c.includes('network'))return '인터넷 연결을 확인해 주세요.';
  return '처리하지 못했어요. 잠시 후 다시 해 주세요.';
}

/* ---------- 겹침 화면(상세·시트) 관리: 뒤로가기 버튼과 맞춤 ---------- */
const stack=[];
let gResolve=null,gResult=false;
function pushO(n){stack.push(n);history.pushState({o:n},'');}
function back(){history.back();}
let skipPop=0;
addEventListener('popstate',()=>{
  if(skipPop>0){skipPop--;return;}
  const n=stack.pop();
  if(n&&n.indexOf('p:')===0){go(n.slice(2),true);return;}
  if(n==='g')hideG();else if(n==='d')hideDetail();else if(n==='v')$('viewer').hidden=true;
});
function hideG(){
  $('gsheet').hidden=true;
  document.body.style.overflow=$('detail').hidden?'':'hidden';
  const r=gResolve;gResolve=null;const v=gResult;gResult=false;if(r)r(v);
}
function showG(build){
  const p=$('gpanel');p.textContent='';build(p);
  $('gsheet').hidden=false;document.body.style.overflow='hidden';pushO('g');
}
$('gbg').addEventListener('click',back);
$('dback').addEventListener('click',back);
function sheetHead(p,title){const h=el('header');h.append(el('h3',null,title),btn('닫기',null,back));p.append(h);}
function ask(title,msg,ok,danger){
  return new Promise(res=>{
    gResolve=res;
    showG(p=>{
      p.append(el('h3',null,title));
      if(msg)p.append(el('div','tip',msg));
      p.append(btn(ok,'big '+(danger?'danger':'primary'),()=>{gResult=true;back();}),btn('취소','big',back));
    });
  });
}
function openPolicy(){
  showG(p=>{sheetHead(p,'약관과 방침');const f=el('iframe','pol');f.src='policy.html';f.title='약관과 방침';p.append(f);});
}

/* ---------- 화면 전환 ---------- */
function ensureBack(v){const sec=$('v-'+v);let b=sec.querySelector(':scope>.vback');if(!b)b=btn('← 돌아가기','vback',()=>go(v==='write'?'feed':(S.prevView&&S.prevView!=='me'?S.prevView:'feed')));sec.prepend(b);}
const POPV=['write','tool','me'];
function popHead(v,title){
  const sec=$('v-'+v);let h=sec.querySelector(':scope>.mkpH');
  if(!h){h=el('div','mkpH');const t=el('b','mkpT');const x=el('button','mkpX','×');x.type='button';x.setAttribute('aria-label','닫기');x.addEventListener('click',closePop);h.append(t,x);sec.prepend(h);
    let sx=0,sy=0,ox=0,oy=0,on=false;
    h.addEventListener('pointerdown',e=>{if(e.target.closest('button')||innerWidth<=640)return;on=true;const r=sec.getBoundingClientRect();ox=r.left;oy=r.top;sx=e.clientX;sy=e.clientY;h.setPointerCapture(e.pointerId);});
    h.addEventListener('pointermove',e=>{if(!on)return;const nx=Math.max(8,Math.min(innerWidth-120,ox+e.clientX-sx)),ny=Math.max(8,Math.min(innerHeight-60,oy+e.clientY-sy));sec.style.left=nx+'px';sec.style.top=ny+'px';sec.style.transform='none';});
    h.addEventListener('pointerup',()=>{on=false;});}
  h.querySelector('.mkpT').textContent=title;
}
function go(v,fromPop){
  if(!fromPop){
    if(POPV.includes(v)&&v!==S.view)pushO('p:'+S.view);
    else if(!POPV.includes(v)){let k=0;while(stack.length&&String(stack[stack.length-1]).indexOf('p:')===0){stack.pop();k++;}if(k){skipPop+=k;history.go(-k);}}
  }
  if(v!==S.view)S.prevView=S.view;
  S.view=v;
  const pop=POPV.includes(v);
  ['feed','write','tool','me'].forEach(k=>{$('v-'+k).hidden=!(k===v||(k==='feed'&&pop));$('v-'+k).classList.toggle('mkpop',k===v&&pop);});
  if(!pop)['write','tool','me'].forEach(k=>{const e=$('v-'+k);e.style.left='';e.style.top='';e.style.transform='';});
  document.body.classList.toggle('mkpopen',pop);
  document.querySelectorAll('#nav button').forEach(b=>{if(b.dataset.v===(v==='tool'?'write':v))b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});
  $('tback').hidden=true;
  const title=v==='tool'?'공내역서에서 품목 불러오기':(v==='write'?(S.wtype==='need'?'견적 받아요':S.wtype==='team'?'같이 입찰해요':'물건 팔아요'):v==='me'?'내 계정':'직거래장터');
  $('ttl').textContent='직거래장터';
  if(pop)popHead(v,title);
  $('who').hidden=v==='tool';
  if(!pop)scrollTo(0,0);else $('v-'+v).scrollTop=0;
  if(v==='write')renderWrite();
  if(v==='me')renderMe();
  if(v==='write'||v==='me')ensureBack(v);
  if(v==='tool')document.body.dataset.tool='1';else delete document.body.dataset.tool;
}
function closePop(){if(stack.length&&String(stack[stack.length-1]).indexOf('p:')===0)back();else go('feed');}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&POPV.includes(S.view)&&$('gsheet').hidden&&$('detail').hidden)closePop();});
document.querySelectorAll('#nav button').forEach(b=>b.addEventListener('click',()=>go(b.dataset.v)));
$('tback').addEventListener('click',()=>go('write'));
function needLogin(){
  if(S.user&&S.profile)return false;
  toast('로그인이 필요합니다');S.authMode='login';go('me');return true;
}
function updateWho(){
  $('who').textContent='';
  const t=$('tme');if(t){t.textContent=S.user?'내 계정 ▾':'로그인';}const j=$('tjn');if(j){let pro=false;try{pro=(JSON.parse(localStorage.getItem('ig_me'))||{}).tier==='pro'}catch(e){}if(S.user){j.hidden=false;j.textContent=pro?'기간 연장':'결제하기';j.className='jn pay';}else{j.hidden=false;j.textContent='가입하기';j.className='jn';}}
}
$('tjn').addEventListener('click',()=>{if(S.user){location.href='../pro.html#buy';return;}S.authMode='signup';go('me');});
$('tme').addEventListener('click',()=>{if(!S.user)S.authMode='login';go('me');});

/* ---------- 장터(목록) ---------- */
function feedCache(){try{const j=JSON.parse(localStorage.getItem('mk_feed')||'null');if(j&&Array.isArray(j.p)&&Date.now()-j.t<6*3600e3)return j.p.map(x=>{const s=x.createdAt&&x.createdAt.seconds;x.createdAt=s?{toMillis:()=>s*1000}:null;return x;});}catch(e){}return null;}
function saveFeed(){try{const a=S.posts.slice(0,20).map(p=>({id:p.id,type:p.type,cat:p.cat,title:p.title,body:(p.body||'').slice(0,140),region:p.region,share:p.share,deadline:p.deadline,status:p.status,authorId:p.authorId,authorName:p.authorName,pc:p.pc,thumb:p.thumb&&p.thumb.length<400?p.thumb:'',createdAt:p.createdAt&&p.createdAt.toMillis?{seconds:Math.floor(p.createdAt.toMillis()/1000)}:null,items:new Array((p.items||[]).length).fill(0)}));const s=JSON.stringify({t:Date.now(),p:a});if(s.length<120000)localStorage.setItem('mk_feed',s);}catch(e){}}
async function loadBids(){try{const r=await fetch('/market/bids.json',{cache:'no-cache'});if(r.ok){S.bids=await r.json();renderFeed();}}catch(e){}}
async function loadFeed(){
  S.loadErr=false;
  const cc=!S.posts.length&&S.limit<=40?feedCache():null;
  if(cc){S.posts=cc;S.loading=false;}else S.loading=!S.posts.length;
  renderFeed();
  try{
    const snap=await getDocs(query(collection(db,'posts'),orderBy('createdAt','desc'),limit(S.limit)));
    S.posts=snap.docs.map(d=>Object.assign({id:d.id},d.data()));
    S.more=snap.docs.length>=S.limit;
    if(S.limit<=40)saveFeed();
  }catch(e){if(!S.posts.length)S.loadErr=true;}
  S.loading=false;renderFeed();loadTeamCounts();
}
async function loadTeamCounts(){
  const ids=S.posts.filter(p=>p.type==='team'&&p.status!=='closed').slice(0,30).map(p=>p.id);
  if(!ids.length)return;
  try{const sn=await getDocs(query(collection(db,'comments'),where('postId','in',ids)));const m={};sn.docs.forEach(d=>{const k=d.data().postId;m[k]=(m[k]||0)+1;});S.cc=m;renderFeed();}catch(e){}
}
function visible(){
  const q=S.q.toLowerCase();
  return S.posts.filter(p=>!S.blocks.has(p.authorId)&&(S.type==='all'||p.type===S.type)&&(!S.cat||p.cat===S.cat)&&(!S.region||S.type!=='team'||p.region===S.region||p.region==='전국')&&(S.closed||p.status!=='closed')&&(!q||((p.title||'')+' '+(p.body||'')).toLowerCase().includes(q)));
}
function postCard(p){
  const b=el('button','post'+(p.status==='closed'?' done':''));b.type='button';
  const tx=el('div','tx');
  const r=el('div','row');r.append(el('span','tag '+p.type,TYPE[p.type]||''));
  if(p.cat)r.append(el('span','tag cat',p.cat));
  if(p.type==='team'){if(p.region)r.append(el('span','tag cat',p.region));if(p.share)r.append(el('span','tag cat','지분 '+p.share+'%'));if(p.deadline)r.append(el('span','tag end',dleft(p.deadline)));}
  if(p.status==='closed')r.append(el('span','tag end',DONE(p)));
  r.append(el('span','tm',ago(p.createdAt)));
  tx.append(r,el('h3',null,p.title||''));
  if(p.body)tx.append(el('p',null,p.body));
  const n=(p.items||[]).length;
  tx.append(el('div','by',(p.authorName||'')+(p.type==='team'?' · '+(S.cc&&S.cc[p.id]?'함께하고 싶어요 '+S.cc[p.id]+'명':'아직 문의가 없어요'):'')+(n?' · 품목 '+n+'개':'')+(p.pc>1?' · 사진 '+p.pc+'장':'')));
  b.append(tx);
  if(p.thumb){const im=el('img');im.src=p.thumb;im.alt='';im.loading='lazy';b.append(im);}
  b.addEventListener('click',()=>openPost(p.id));
  return b;
}
const CORNER={team:['같이 입찰할 업체를 찾으세요?','올려 두시면, 맞는 업체가 연락해요.','업체 찾아요','<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.4"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M15 14.5c3 0 6 1.6 6 5.5"/></svg>'],sell:['팔고 싶은 물건이 있으신가요?','올려 두시면, 필요한 업체가 연락해요.','팔아볼게요','<svg viewBox="0 0 24 24"><path d="M3 8l9-5 9 5v8l-9 5-9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/></svg>'],need:['필요한 물품이 있으신가요?','올려 두시면, 파는 업체가 연락해요.','견적 부탁드려요','<svg viewBox="0 0 24 24"><path d="M14 3H6.5A1.5 1.5 0 0 0 5 4.5v15A1.5 1.5 0 0 0 6.5 21H17.5a1.5 1.5 0 0 0 1.5-1.5V8z"/><path d="M14 3v5h5M8.5 13h7M8.5 17h4"/></svg>']};
function renderCorner(){document.documentElement.classList.remove('mk-alt');const c=$('corner');if(!c)return;const k=CORNER[S.corner]||CORNER.sell;c.textContent='';const ic=el('span','ci');ic.innerHTML=k[3];ic.setAttribute('aria-hidden','true');const d=el('div','ct');const stk=(tag,i)=>{const x=el(tag,'stk');['sell','need','team'].forEach(n=>{const sp=el('span',CORNER[n]===k?'on':null,CORNER[n][i]);if(CORNER[n]!==k)sp.setAttribute('aria-hidden','true');x.append(sp)});return x};d.append(stk('h2',0),stk('p',1));d.append(el('p','cn','이 코너의 거래에서는 결제가 발생하지 않으며 PG(결제대행)를 사용하지 않습니다. 거래는 이용자끼리 직접 하며, 일감마켓은 낙찰을 주관⁠·⁠시행하지 않는 정보서비스입니다.'));c.append(ic,d,btn(k[2],null,()=>{S.wtype=S.corner;go('write');}));}
function renderFeed(){
  renderCorner();
  $('fq').placeholder=S.type==='team'?'공고명·지역·업종으로 찾기':'찾는 물건을 검색하세요';
  const t=$('ftype');t.textContent='';
  [['sell','물건 팔아요'],['need','견적 받아요'],['team','같이 입찰해요']].forEach(([k,l])=>{
    const b=btn(l,null,()=>{S.corner=k;S.type=k;S.wtype=k;S.cat='';S.region='';try{history.replaceState(null,'','?c='+k)}catch(e){}renderFeed();});b.setAttribute('aria-pressed',String(S.corner===k));t.append(b);});
  const c=$('fcat');c.textContent='';
  ['',...(S.type==='team'?TCATS:CATS)].forEach(k=>{const b=btn(k||'모든 분류',null,()=>{S.cat=k;renderFeed();});b.setAttribute('aria-pressed',String(S.cat===k));c.append(b);});
  if(S.type==='team'){const rs=el('select','regsel');rs.setAttribute('aria-label','지역');const o0=el('option',null,'모든 지역');o0.value='';rs.append(o0);REGS.forEach(r=>{const o=el('option',null,r);o.value=r;rs.append(o);});rs.value=S.region||'';rs.addEventListener('change',()=>{S.region=rs.value;renderFeed();});c.prepend(rs);}
  const ls=$('flist');ls.textContent='';
  if(S.loading){let n=4;try{n=Math.max(1,Math.min(6,+localStorage.getItem('mk_n_'+S.type)||1))}catch(e){}for(let i=0;i<n;i++)ls.append(el('div','skel'));let cnt='';try{cnt=localStorage.getItem('mk_c_'+S.type)||''}catch(e){}$('fcnt').textContent=cnt;$('fmore').hidden=true;$('fdone').hidden=false;$('fdone').textContent=S.type==='team'?'협정 완료 글도 보기':'거래완료 글도 보기';return;}
  $('fdone').hidden=false;$('fdone').textContent=S.type==='team'?(S.closed?'협정 완료 글 숨기기':'협정 완료 글도 보기'):(S.closed?'거래완료 글 숨기기':'거래완료 글도 보기');
  if(S.loadErr){
    const e=el('div','empty card');e.append(el('div',null,'글을 불러오지 못했어요.'),el('br'),btn('다시 시도','primary',loadFeed));
    ls.append(e);$('fcnt').textContent='';$('fmore').hidden=true;return;
  }
  const v=visible();$('fcnt').textContent=v.length?v.length+'개의 글':'';try{if(!S.cat&&!S.closed&&!($('fq').value||'').trim()){localStorage.setItem('mk_n_'+S.type,String(Math.min(6,v.length)));localStorage.setItem('mk_c_'+S.type,$('fcnt').textContent)}}catch(e){}
  if(!v.length&&!(S.type==='team'&&S.bids&&S.bids.length&&!S.q&&!S.cat&&!S.region)){
    const e=el('div','empty card');
    if(S.q||S.cat||S.region){e.append(el('div',null,'조건에 맞는 글이 없어요. 조건을 바꿔 보세요.'));}
    else{const EM={sell:['현장 구석에 남은 자재, 누가 찾고 있을지도 몰라요','사진 한 장, 한 줄이면 끝. 필요한 업체가 먼저 연락해요.','팔아볼게요'],need:['찾는 물건, 올려 두면 판매자가 먼저 견적을 보내와요','발품 대신 한 줄. 가격 비교는 받은 견적으로.','견적 받아볼게요'],team:['아직 올라온 공고가 없어요','첫 공고를 올리면 지역·실적이 맞는 업체가 가장 먼저 봐요.','업체 찾아요']}[S.type]||['아직 올라온 글이 없어요','',''];
      e.append(el('b','et',EM[0]));if(EM[1])e.append(el('p','ep',EM[1]));if(EM[2])e.append(btn(EM[2],'eg',()=>{S.wtype=S.type;go('write');}));}
    ls.append(e);
  }
  v.forEach(p=>ls.append(postCard(p)));
  if(S.type==='team'&&S.bids&&S.bids.length&&!S.q&&!S.cat&&!S.loading){
    const hd=el('div','bidhd');hd.append(el('b',null,'지금 마감이 가까운 공고'),el('span',null,'나라장터 공개 공고 · 같이 입찰할 업체를 찾는 데 참고하세요'));if(!v.length)hd.append(btn('업체 찾아요','eg',()=>{S.wtype='team';go('write');}));ls.append(hd);
    S.bids.filter(b=>!S.region||b.rg===S.region).forEach(b=>{
      const c=el('button','post');c.type='button';const tx=el('div','tx');const r=el('div','row');
      r.append(el('span','tag team','나라장터'),el('span','tag cat',b.rg));if(b.kind)r.append(el('span','tag cat',b.kind));
      const dl=dleft(b.cl.slice(0,10));if(dl)r.append(el('span','tag end',dl));
      tx.append(r,el('h3',null,b.nm),el('div','by',(b.dm||'')+(b.pr?' · 추정 '+(b.pr>=1e8?(b.pr/1e8).toFixed(1)+'억':Math.round(b.pr/1e4).toLocaleString()+'만')+'원':'')));
      c.append(tx);c.addEventListener('click',()=>{location.href='/b/'+encodeURIComponent(b.rg.replace(/[·ㆍ\s\/]+/g,'-'))+'/';});ls.append(c);});
  }
  $('fmore').hidden=!S.more;
}
$('fq').addEventListener('input',e=>{S.q=e.target.value.trim();renderFeed();});
$('fdone').addEventListener('click',()=>{S.closed=!S.closed;renderFeed();});
$('fmoreb').addEventListener('click',()=>{S.limit+=40;loadFeed();});

/* ---------- 글 보기 ---------- */
let cur=null,curComments=[];
function hideDetail(){$('detail').hidden=true;document.body.style.overflow='';cur=null;}
async function openPost(id){
  let p=S.posts.find(x=>x.id===id);
  if(!p){
    try{const d=await getDoc(doc(db,'posts',id));if(!d.exists()){toast('삭제된 글입니다');return;}p=Object.assign({id},d.data());}
    catch(e){toast(fsMsg(e));return;}
  }
  cur=p;curComments=[];
  $('detail').hidden=false;document.body.style.overflow='hidden';pushO('d');
  renderDetail();loadComments();loadPhotos(p);
}
function renderDetail(){
  const p=cur;if(!p)return;
  const mine=S.user&&p.authorId===S.user.uid;
  const b=$('dbody');b.textContent='';
  if(p.pc){const g=el('div','gal');g.id='gal';b.append(g);}
  const r=el('div','row');r.append(el('span','tag '+p.type,TYPE[p.type]||''));
  if(p.cat)r.append(el('span','tag cat',p.cat));
  if(p.type==='team'){if(p.region)r.append(el('span','tag cat',p.region));if(p.share)r.append(el('span','tag cat','지분 '+p.share+'%'));if(p.deadline)r.append(el('span','tag end',dleft(p.deadline)));}
  if(p.status==='closed')r.append(el('span','tag end',DONE(p)));
  b.append(r,el('h2','dtitle',p.title||''),el('div','dby',(p.type==='need'?'찾는 분 ':p.type==='team'?'올린 분 ':'파는 분 ')+(p.authorName||'')+(mine?' (나)':'')+' · '+ago(p.createdAt)));
  if(p.body)b.append(el('div','dbody',p.body));
  if(p.items&&p.items.length){
    const c=el('div','card form');c.append(el('h3','h4','품목 '+p.items.length+'개'));
    const w=el('div','its');
    p.items.forEach(it=>{
      const li=el('div','li');const l=el('span',null,it.n+(it.s?' · '+it.s:''));
      li.append(l,el('span',null,Number(it.q).toLocaleString('ko-KR',{maximumFractionDigits:3})+' '+it.u));w.append(li);});
    c.append(w,btn('품목 표 복사',null,async()=>{
      const t=['품명\t규격\t단위\t수량',...p.items.map(i=>[i.n,i.s||'',i.u,i.q].join('\t'))].join('\n');
      try{await navigator.clipboard.writeText(t);toast('복사했습니다');}catch(e){toast('복사하지 못했습니다');}}));
    b.append(c);
  }
  const hw=el('div','how');
  if(mine){
    hw.append(el('b',null,'문의는 연락처나 댓글로 옵니다'),el('p',null,(p.contact?'내 연락처: '+p.contact+'. ':'')+'거래가 끝나면 아래에서 거래완료로 바꿔 두세요. 목록에서 정리됩니다.'));
  }else{
    hw.append(el('b',null,p.type==='need'?'이 물품을 가지고 계신가요?':p.type==='team'?'함께 들어갈 수 있으신가요?':'관심 있으신가요?'));
    if(p.contact){
      if(S.user){
        const isM=p.contact.indexOf('@')>0,cn=el('div','cn');cn.append(el('span',null,'연락받을 곳'),el('strong',null,p.contact));
        const a=el('a','btn-l',isM?'메일 보내기':'전화 걸기');a.href=(isM?'mailto:':'tel:')+p.contact.replace(/\s/g,'');cn.append(a);
        hw.append(cn,el('p',null,'바로 연락하시거나, 아래 댓글로 문의를 남기셔도 돼요. 가격·수량·인도 방법은 서로 직접 정해요.'));
      }else{
        hw.append(el('p',null,'올린 분의 연락처는 로그인하면 바로 보여요. 가격·수량·인도 방법은 서로 직접 정해요.'),btn('로그인하고 연락처 보기','primary',()=>{needLogin();back();}));
      }
    }else{
      hw.append(el('p',null,'아래 댓글에 문의와 연락처를 남겨 주세요. 올린 분이 확인하고 연락해요. 가격·수량·인도 방법은 서로 직접 정해요.'));
      hw.append(btn(S.user?'댓글 남기기':'로그인하고 댓글 남기기','primary',()=>{if(!S.user){needLogin();back();return;}const t=document.querySelector('#cbox textarea');if(t)t.focus({preventScroll:true});}));
    }
  }
  b.append(hw);
  if(mine){
    const a=el('div','own');
    a.append(el('span',null,'내가 올린 글'),btn(p.status==='closed'?'다시 열기':(p.type==='team'?'협정 완료로 바꾸기':'거래완료로 바꾸기'),null,toggleClosed),btn('삭제','danger',delPost));
    b.append(a);
  }else{
    const s=el('div','sub');
    s.append(btn('신고하기',null,()=>report(p.id,null,p.authorId)),btn('작성자 차단',null,()=>blockUser(p.authorId,p.authorName,true)));
    b.append(s);
  }
  b.append(el('div','tip legal','일감마켓은 이용자끼리 거래할 수 있게 연결해 주는 곳입니다. 거래의 당사자가 아니며, 물건의 품질·대금·배송 등 거래와 관련한 분쟁과 책임은 거래 당사자에게 있습니다. 거래 전에 상대방과 조건을 직접 확인해 주세요.'));
  const ch=el('h3','h4','댓글');ch.id='chead';b.append(ch);
  const cl=el('div');cl.id='clist';b.append(cl);
  renderComments();renderCbox();renderGal();
}
function renderGal(){
  const g=$('gal');if(!g||!cur)return;g.textContent='';
  const ph=cur._ph;
  if(!ph){g.append(el('div','skel gs'));return;}
  const sc=el('div','gs');
  ph.forEach((x,i)=>{const im=el('img');im.src=x;im.alt=(cur.title||'')+' 사진 '+(i+1);im.addEventListener('click',()=>viewer(ph,i));sc.append(im);});
  g.append(sc);
  if(ph.length>1){const c=el('span','gc','1 / '+ph.length);g.append(c);
    sc.addEventListener('scroll',()=>{c.textContent=(Math.round(sc.scrollLeft/sc.clientWidth)+1)+' / '+ph.length;});}
}
async function loadPhotos(p){
  if(!p.pc||p._ph)return;
  try{
    const s=await getDocs(collection(db,'posts',p.id,'photos'));
    p._ph=s.docs.map(d=>d.data()).sort((a,b)=>a.n-b.n).map(x=>x.data);
  }catch(e){p._ph=[];}
  if(cur===p)renderGal();
}
function viewer(ph,i){
  const v=$('viewer');v.textContent='';
  const sc=el('div','vs');ph.forEach(x=>{const im=el('img');im.src=x;im.alt='';sc.append(im);});
  const c=el('button','vx','닫기');c.type='button';c.addEventListener('click',back);
  v.append(sc,c);v.hidden=false;pushO('v');sc.scrollLeft=sc.clientWidth*i;
}
async function loadComments(){
  const p=cur;if(!p||!S.user){renderComments();return;}
  try{
    const snap=await getDocs(query(collection(db,'comments'),where('postId','==',p.id)));
    if(cur!==p)return;
    curComments=snap.docs.map(d=>Object.assign({id:d.id},d.data()));
    curComments.sort((a,b)=>((a.createdAt&&a.createdAt.toMillis&&a.createdAt.toMillis())||Infinity)-((b.createdAt&&b.createdAt.toMillis&&b.createdAt.toMillis())||Infinity));
  }catch(e){const l=$('clist');if(l){l.textContent='';l.append(el('div','tip','댓글을 불러오지 못했어요.'));}return;}
  renderComments();
}
function renderComments(){
  const l=$('clist');if(!l)return;l.textContent='';
  if(!S.user){
    const c=el('div','card form');c.append(el('div','tip','로그인하면 댓글을 보고 남길 수 있습니다. 연락처는 댓글로 주고받으세요.'),btn('로그인하기','primary',()=>{needLogin();back();}));
    l.append(c);$('chead').textContent='댓글';return;
  }
  const list=curComments.filter(c=>!S.blocks.has(c.authorId));
  $('chead').textContent='댓글 '+list.length;
  if(!list.length)l.append(el('div','tip','아직 댓글이 없습니다. 첫 댓글을 남겨 보세요.'));
  list.forEach(c=>{
    const w=el('div','cm'),h=el('div','ch');h.append(el('b',null,c.authorName||''),el('span',null,ago(c.createdAt)));
    if(S.user.uid===c.authorId)h.append(btn('삭제',null,()=>delComment(c)));
    else h.append(btn('신고',null,()=>report(cur.id,c.id,c.authorId)));
    w.append(h,el('p',null,c.text||''));l.append(w);
  });
}
function renderCbox(){
  const cb=$('cbox');cb.textContent='';
  if(!S.user||!S.profile){cb.hidden=true;return;}
  cb.hidden=false;
  const t=el('textarea');t.placeholder='댓글을 입력하세요';t.maxLength=500;t.rows=1;t.setAttribute('aria-label','댓글');
  t.addEventListener('input',()=>{t.style.height='auto';t.style.height=Math.min(t.scrollHeight,120)+'px';});
  const s=btn('등록','primary',async()=>{
    const text=t.value.trim();if(!text)return;
    s.disabled=true;
    try{
      const data={postId:cur.id,text,authorId:S.user.uid,authorName:S.profile.nick,createdAt:serverTimestamp()};
      const ref=await addDoc(collection(db,'comments'),data);
      curComments.push(Object.assign({id:ref.id},data,{createdAt:{toMillis:()=>Date.now()}}));
      t.value='';t.style.height='auto';renderComments();
    }catch(e){toast(fsMsg(e));}
    s.disabled=false;
  });
  cb.append(t,s);
}
async function toggleClosed(){
  const p=cur,st=p.status==='closed'?'open':'closed';
  try{await updateDoc(doc(db,'posts',p.id),{status:st});p.status=st;const q=S.posts.find(x=>x.id===p.id);if(q)q.status=st;renderDetail();renderFeed();toast(st==='closed'?'거래완료로 바꿨습니다':'다시 열었습니다');}
  catch(e){toast(fsMsg(e));}
}
async function delPhotos(id){
  const s=await getDocs(collection(db,'posts',id,'photos'));
  for(const d of s.docs)await deleteDoc(d.ref);
}
async function delPost(){
  if(!await ask('글을 삭제할까요?','삭제하면 되돌릴 수 없습니다.','삭제',true))return;
  const id=cur.id;
  try{await delPhotos(id);await deleteDoc(doc(db,'posts',id));S.posts=S.posts.filter(x=>x.id!==id);back();renderFeed();toast('삭제했습니다');}
  catch(e){toast(fsMsg(e));}
}
async function delComment(c){
  if(!await ask('댓글을 삭제할까요?',null,'삭제',true))return;
  try{await deleteDoc(doc(db,'comments',c.id));curComments=curComments.filter(x=>x.id!==c.id);renderComments();}
  catch(e){toast(fsMsg(e));}
}
async function report(postId,commentId,targetUid){
  if(needLogin())return;
  const reasons=['스팸·광고','욕설·비방','사기 의심','불법·위험 물품','기타 부적절한 내용'];
  const reason=await new Promise(res=>{
    gResolve=null;
    showG(p=>{sheetHead(p,'신고 사유를 골라 주세요');
      reasons.forEach(r=>p.append(btn(r,'opt',()=>{p.dataset.r=r;gResult=true;back();})));
      gResolve=()=>res($('gpanel').dataset.r||null);});
  });
  if(!reason)return;
  try{
    const d={postId,targetUid,reason,reporterId:S.user.uid,createdAt:serverTimestamp()};
    if(commentId)d.commentId=commentId;
    await addDoc(collection(db,'reports'),d);
    toast('신고했어요. 확인 후 조치하겠습니다');
  }catch(e){toast(fsMsg(e));}
  delete $('gpanel').dataset.r;
}
async function blockUser(uid,nick,closeDetailAfter){
  if(needLogin())return;
  if(uid===S.user.uid)return;
  if(!await ask((nick||'이 사용자')+' 님을 차단할까요?','이 사용자의 글과 댓글이 보이지 않습니다. 내 정보에서 해제할 수 있습니다.','차단',true))return;
  try{
    await setDoc(doc(db,'users',S.user.uid,'blocks',uid),{nick:nick||'',createdAt:serverTimestamp()});
    S.blocks.set(uid,nick||'');
    if(closeDetailAfter)back();
    renderFeed();toast('차단했습니다');
  }catch(e){toast(fsMsg(e));}
}

/* ---------- 글쓰기 ---------- */
const MAXP=5;
function loadImg(file){return new Promise((res,rej)=>{const u=URL.createObjectURL(file);const i=new Image();
  i.onload=()=>{URL.revokeObjectURL(u);res(i);};i.onerror=()=>{URL.revokeObjectURL(u);rej(new Error('img'));};i.src=u;});}
function drawJ(img,max,q,square){
  const w=img.naturalWidth,h=img.naturalHeight,c=document.createElement('canvas'),x=c.getContext('2d');
  if(square){c.width=c.height=max;const sc=Math.max(max/w,max/h);x.fillStyle='#fff';x.fillRect(0,0,max,max);x.drawImage(img,(max-w*sc)/2,(max-h*sc)/2,w*sc,h*sc);}
  else{const r=Math.min(1,max/Math.max(w,h));c.width=Math.round(w*r);c.height=Math.round(h*r);x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(img,0,0,c.width,c.height);}
  return c.toDataURL('image/jpeg',q);
}
async function prep(file){
  const img=await loadImg(file);
  let q=.8,m=1280,full=drawJ(img,m,q);
  while(full.length>380000&&q>.4){q-=.08;m=Math.max(800,m-160);full=drawJ(img,m,q);}
  let tq=.7,thumb=drawJ(img,240,tq,true);
  while(thumb.length>38000&&tq>.3){tq-=.1;thumb=drawJ(img,240,tq,true);}
  return {full,thumb};
}
function renderWrite(){
  const f=$('wform');
  if(!S.user||!S.profile){
    f.textContent='';f.append(el('h2',null,'올리려면 가입이 필요해요'),el('div','tip','이메일과 비밀번호만 있으면 됩니다.'),
      btn('가입하기','primary big',()=>{S.authMode='signup';go('me');}),
      btn('이미 계정이 있어요 · 로그인',null,()=>{S.authMode='login';go('me');}));
    return;
  }
  const keep={title:($('wt')||{}).value,body:($('wb')||{}).value,cat:($('wc')||{}).value};
  if(S.pre){keep.title=S.pre.title;keep.body=S.pre.body;S.pre=null;}
  f.textContent='';
  f.append(el('h2','dupT',S.wtype==='need'?'견적 받아요':S.wtype==='team'?'같이 입찰해요':'물건 팔아요'));
  const pl=el('div');pl.append(el('label',null,'사진 (선택, 최대 '+MAXP+'장)'));
  const ph=el('div','photos');
  const add=btn('','ph add',()=>inp.click());add.append(el('b',null,'+'),el('span',null,S.photos.length+'/'+MAXP));add.setAttribute('aria-label','사진 추가');
  const inp=el('input');inp.type='file';inp.accept='image/*';inp.multiple=true;inp.hidden=true;
  inp.addEventListener('change',async()=>{
    const fl=[...inp.files].slice(0,MAXP-S.photos.length);inp.value='';if(!fl.length)return;
    add.disabled=true;toast('사진을 줄이는 중…');
    for(const fi of fl){try{S.photos.push(await prep(fi));}catch(e){toast('사진을 읽지 못했습니다');}}
    renderWrite();
  });
  if(S.photos.length<MAXP)ph.append(add,inp);
  S.photos.forEach((x,i)=>{
    const t=el('div','ph');const im=el('img');im.src=x.thumb;im.alt='선택한 사진 '+(i+1);t.append(im);
    const rm=btn('✕','x',()=>{S.photos.splice(i,1);renderWrite();});rm.setAttribute('aria-label','사진 빼기');t.append(rm);
    if(i===0)t.append(el('span','mn','대표'));ph.append(t);});
  pl.append(ph);f.append(pl);
  const a=el('div','attach');
  if(S.attach){
    a.append(el('span',null,'공내역서 품목 '),el('b',null,S.attach.rows.length+'개'),el('span',null,' 포함'));
    a.append(btn('빼기',null,()=>{S.attach=null;renderWrite();}));f.append(a);
  }else if(S.wtype==='need'){
    f.append(btn('공내역서 엑셀에서 품목 불러오기','big ghost',()=>go('tool')));
  }
  const g1=el('div');g1.append(el('label',null,'분류'));
  const sel=el('select');sel.id='wc';(S.wtype==='team'?TCATS:CATS).forEach(c=>{const o=el('option',null,c);o.value=c;sel.append(o);});sel.value=keep.cat||(S.wtype==='team'?TCATS:CATS)[0];g1.append(sel);
  const g2=el('div');g2.append(el('label',null,'제목'));
  const ti=el('input');ti.id='wt';ti.maxLength=80;ti.placeholder=S.wtype==='need'?'예) 조립식 가설사무소 임대 구합니다':S.wtype==='team'?'예) 경기 통신공사 51% 대표사 모십니다':'예) 사용 안 한 H빔 10톤 팝니다';ti.value=keep.title||'';g2.append(ti);
  const g3=el('div');g3.append(el('label',null,'내용'));
  const bo=el('textarea');bo.id='wb';bo.maxLength=3000;bo.placeholder=S.wtype==='need'?'수량, 지역, 필요한 시기를 적어 주세요.':S.wtype==='team'?'공고명, 찾는 지역·업종, 내 지분(예: 51%), 하고 싶은 일을 적어 주세요.':'상태, 수량, 가격, 지역을 적어 주세요.';bo.value=keep.body||'';g3.append(bo);
  const g4=el('div');g4.append(el('label',null,'연락받을 곳 (휴대폰 번호 또는 이메일)'));
  const co=el('input');co.id='wk';co.maxLength=60;co.placeholder='예) 010-1234-5678 또는 abc@naver.com';co.autocomplete='off';co.value=keep.contact||'';g4.append(co);
  let wd=null,wr=null,ws=null;const tx=[];if(S.wtype==='team'){const g6=el('div');g6.append(el('label',null,'찾는 지역'));wr=el('select');wr.id='wr';REGS.forEach(r=>{const o=el('option',null,r);o.value=r;wr.append(o);});g6.append(wr);tx.push(g6);
    const g7=el('div');g7.append(el('label',null,'내 지분 (선택)'));ws=el('input');ws.type='number';ws.id='ws';ws.min='1';ws.max='99';ws.inputMode='numeric';ws.placeholder='예) 51';g7.append(ws);tx.push(g7);
    const g5=el('div');g5.append(el('label',null,'협정 마감일 (선택)'));wd=el('input');wd.type='date';wd.id='wd';g5.append(wd);tx.push(g5);}
  f.append(g1,g2,g3,...tx,g4,el('div','tip','연락받을 곳은 로그인한 회원에게만 보입니다. 문의는 댓글로도 받을 수 있습니다.'),el('div','tip legal','올리는 글은 올린 사람의 책임입니다. 일감마켓은 이용자끼리 거래할 수 있게 연결해 주는 곳입니다. 거래의 당사자가 아니며, 물건의 품질·대금·배송 등 거래와 관련한 분쟁과 책임은 거래 당사자에게 있습니다.'));
  const err=el('div','err');err.id='werr';
  if(S.wtype!=='need'&&S.wtype!=='team'&&auth.currentUser){const qt=el('div','tip mqt');f.append(qt);mqCall('/mq').then(q=>{if(!q||!q.ok)return;qt.textContent=q.period?'물건 파는 글 30일 이용권 사용 중':q.freeLeft>0?'물건 파는 글, 무료로 '+q.freeLeft+'번 더 올릴 수 있어요':q.credits>0?'물건 파는 글 이용권 '+q.credits+'회 남음':'무료 3번을 모두 쓰셨어요. 올리기를 누르면 이용권을 고를 수 있어요';}).catch(()=>{});}
  const sub=btn('올리기','primary big',async()=>{
    const title=ti.value.trim(),body=bo.value.trim();
    err.textContent='';
    if(title.length<2){err.textContent='제목을 2자 이상 적어 주세요.';ti.focus();return;}
    if(body.length<10){err.textContent='내용을 10자 이상 적어 주세요. 상태·수량·지역이 있으면 연락이 더 잘 옵니다.';bo.focus();return;}
    const contact=co.value.trim();
    if(!/^[0-9][0-9\- ]{8,}$/.test(contact)&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact)){err.textContent='연락받을 휴대폰 번호나 이메일을 정확히 적어 주세요.';co.focus();return;}
    sub.disabled=true;sub.textContent='올리는 중…';
    if(S.wtype!=='need'&&S.wtype!=='team'){let q=null;try{q=await mqCall('/mq/use',1);}catch(e){}if(q&&q.need){sub.disabled=false;sub.textContent='올리기';mqBuy();return;}if(!q||!q.ok){sub.disabled=false;sub.textContent='올리기';toast('이용 횟수를 확인하지 못했습니다. 잠시 뒤 다시 눌러 주세요.');return;}}
    try{
      const data={type:S.wtype,title,body,contact,cat:sel.value,...(wd&&wd.value?{deadline:wd.value}:{}),...(wr?{region:wr.value}:{}),...(ws&&ws.value&&+ws.value>0&&+ws.value<100?{share:Math.round(+ws.value)}:{}),authorId:S.user.uid,authorName:S.profile.nick,status:'open',createdAt:serverTimestamp()};
      if(S.attach&&S.attach.rows.length)data.items=S.attach.rows.slice(0,300);
      const pics=S.photos.slice();
      if(pics.length){data.thumb=pics[0].thumb;data.pc=pics.length;}
      let ref;
      try{ref=await addDoc(collection(db,'posts'),data);}
      catch(e0){
        if(!e0||e0.code!=='permission-denied')throw e0;
        data.body=body+'\n\n연락처: '+contact;delete data.contact;
        ref=await addDoc(collection(db,'posts'),data);
      }
      let fail=0;
      for(let i=0;i<pics.length;i++){
        sub.textContent='사진 올리는 중 ('+(i+1)+'/'+pics.length+')';
        try{await addDoc(collection(db,'posts',ref.id,'photos'),{data:pics[i].full,n:i});}catch(e){fail++;}
      }
      if(fail)toast('사진 '+fail+'장을 올리지 못했습니다');
      S.attach=null;S.photos=[];S.posts.unshift(Object.assign({id:ref.id},data,{createdAt:{toMillis:()=>Date.now()}}));
      renderWrite();go('feed');renderFeed();toast('글을 올렸습니다');openPost(ref.id);
    }catch(e){err.textContent=fsMsg(e);sub.disabled=false;sub.textContent='올리기';}
  });
  f.append(err,sub);
}

/* ---------- 내 정보 ---------- */
function field(label,type,id,ph,extra){
  const w=el('div');w.append(el('label',null,label));
  const i=el('input');i.type=type;i.id=id;if(ph)i.placeholder=ph;if(extra)Object.assign(i,extra);
  if(type==='password'){
    const box=el('div','pw');box.append(i);
    const t=btn('보기',null,()=>{const show=i.type==='password';i.type=show?'text':'password';t.textContent=show?'숨기기':'보기';});
    t.setAttribute('aria-label','비밀번호 보기 또는 숨기기');box.append(t);w.append(box);
  }else w.append(i);
  return w;
}
function renderMe(){
  const v=$('v-me');v.textContent='';
  if(!S.user){renderAuth(v);return;}
  if(!S.profile){renderNick(v);return;}
  const h=el('div','card me-h');h.append(el('b',null,S.profile.nick),el('span',null,S.user.email));v.append(h);
  const m=el('div','card menu');
  m.append(
    mi('내가 쓴 글','',myPosts),
    mi('차단한 사용자',S.blocks.size?S.blocks.size+'명':'',blockList),
    mi('약관과 개인정보처리방침','',openPolicy),
    mi('로그아웃','',async()=>{await signOut(auth);toast('로그아웃했습니다');}));
  v.append(m);
  const d=btn('회원 탈퇴','danger big',delAccount);v.append(d);
}
function mi(t,r,fn){const b=btn('',null,fn);b.append(el('span',null,t),el('span',null,r?r+'  ›':'›'));return b;}
function socGo(pv){
  let r='';try{const a=new Uint8Array(12);crypto.getRandomValues(a);r=[...a].map(x=>('0'+x.toString(16)).slice(-2)).join('');}catch(e){r=String(Math.random()).slice(2);}
  const st=(pv==='kakao'?'k.':'n.')+r,cb=encodeURIComponent('https://ilgammarket.co.kr/login-callback.html');
  try{sessionStorage.setItem('ig_soc',st);sessionStorage.setItem('ig_soc_back','/market/');}catch(e){}
  location.href=pv==='kakao'?'https://kauth.kakao.com/oauth/authorize?response_type=code&client_id=83ea2c39f2a79d023633734464da481f&redirect_uri='+cb+'&state='+st
    :'https://nid.naver.com/oauth2.0/authorize?response_type=code&client_id=WuacDqEjR2mKy_YNWP5P&redirect_uri='+cb+'&state='+st;
}
function socBtns(err){
  const w=el('div','socw');
  const mk=(cls,txt,fn)=>{const b=btn(txt,'soc '+cls,fn);w.append(b);return b;};
  mk('kk','카카오로 시작하기',()=>socGo('kakao'));
  mk('nv','네이버로 시작하기',()=>socGo('naver'));
  const g=mk('gg','Google로 시작하기',async()=>{g.disabled=true;try{IGMARK();const pv=new GoogleAuthProvider();pv.setCustomParameters({prompt:'select_account'});await signInWithPopup(auth,pv);toast('로그인했습니다');}catch(e){const c=(e&&e.code)||'';if(!/popup-closed|cancelled-popup/.test(c))err.textContent=/account-exists/.test(c)?'이미 이메일로 가입된 계정입니다. 아래 이메일 로그인을 이용해 주세요.':authMsg(e);}g.disabled=false;});
  w.append(el('p','socf','처음이면 자동으로 가입됩니다 · 같은 이메일로 가입한 기존 회원은 그 계정으로 그대로 들어갑니다'));
  return w;
}
function renderAuth(v){
  const c=el('div','card form f');
  const serr=el('div','err');c.append(socBtns(serr),serr);
  const mt=btn(S.mailOpen?'간편 로그인만 보기':'이메일로 가입한 기존 회원이세요?','mtog',()=>{S.mailOpen=!S.mailOpen;renderMe();});c.append(mt);
  if(!S.mailOpen){v.append(c);return;}
  const tabs=el('div','auth-tabs');
  [['login','로그인'],['signup','회원가입']].forEach(([k,l])=>{const b=btn(l,null,()=>{S.authMode=k;renderMe();});b.setAttribute('aria-pressed',String(S.authMode===k));tabs.append(b);});
  c.append(tabs);
  const signup=S.authMode==='signup';
  c.append(el('h2',null,signup?'회원가입':'로그인'));
  if(signup)c.append(field('닉네임 (2~20자, 다른 사람에게 보입니다)','text','anick','예) 현장소장김씨',{maxLength:20,autocomplete:'nickname'}));
  c.append(field('이메일','email','aem','name@example.com',{autocomplete:'email',inputMode:'email'}));
  c.append(field(signup?'비밀번호 (6자 이상)':'비밀번호','password','apw','',{autocomplete:signup?'new-password':'current-password'}));
  let chk;
  if(signup){
    const w=el('label','chk');chk=el('input');chk.type='checkbox';chk.id='aok';
    const s=el('span');const lk=btn('약관과 개인정보처리방침',null,e=>{e.preventDefault();openPolicy();});
    s.append('만 14세 이상이며 ',lk,' 에 동의합니다.');w.append(chk,s);c.append(w);
  }
  const err=el('div','err');
  const go1=btn(signup?'가입하기':'로그인','primary big',async()=>{
    err.textContent='';
    const em=$('aem').value.trim(),pw=$('apw').value;
    if(!em||!pw){err.textContent='이메일과 비밀번호를 입력해 주세요.';return;}
    go1.disabled=true;
    try{
      if(signup){
        const nick=$('anick').value.trim();
        if(nick.length<2){err.textContent='닉네임을 2자 이상 적어 주세요.';go1.disabled=false;return;}
        if(!chk.checked){err.textContent='약관 동의에 체크해 주세요.';go1.disabled=false;return;}
        S.signingUp=true;
        IGMARK();const cr=await createUserWithEmailAndPassword(auth,em,pw);
        try{await setDoc(doc(db,'users',cr.user.uid),{nick,createdAt:serverTimestamp()});S.profile={nick};}
        catch(e){S.profile=null;}
        S.signingUp=false;S.user=cr.user;
        updateWho();if(S.pre&&S.profile)go('write');else renderMe();toast('가입했습니다');
      }else{
        IGMARK();await signInWithEmailAndPassword(auth,em,pw);
        toast('로그인했습니다');
      }
    }catch(e){S.signingUp=false;err.textContent=authMsg(e);go1.disabled=false;}
  });
  c.append(err,go1);
  if(!signup)c.append(btn('비밀번호를 잊으셨나요?','',async()=>{
    const em=$('aem').value.trim();if(!em){err.textContent='위에 이메일을 먼저 입력해 주세요.';return;}
    try{await sendPasswordResetEmail(auth,em);toast('재설정 메일을 보냈습니다');}catch(e){err.textContent=authMsg(e);}
  }));
  v.append(c);
}
function renderNick(v){
  const c=el('div','card form f');c.append(el('h2',null,'닉네임을 정해 주세요'),field('닉네임 (2~20자)','text','nn','',{maxLength:20}));
  const err=el('div','err');
  c.append(err,btn('저장','primary big',async()=>{
    const nick=$('nn').value.trim();if(nick.length<2){err.textContent='2자 이상 적어 주세요.';return;}
    try{await setDoc(doc(db,'users',S.user.uid),{nick,createdAt:serverTimestamp()});S.profile={nick};updateWho();renderMe();}
    catch(e){err.textContent=fsMsg(e);}
  }));
  v.append(c);
}
async function myPosts(){
  let list=[];
  try{const s=await getDocs(query(collection(db,'posts'),where('authorId','==',S.user.uid)));list=s.docs.map(d=>Object.assign({id:d.id},d.data()));}
  catch(e){toast(fsMsg(e));return;}
  list.sort((a,b)=>((b.createdAt&&b.createdAt.toMillis&&b.createdAt.toMillis())||0)-((a.createdAt&&a.createdAt.toMillis&&a.createdAt.toMillis())||0));
  showG(p=>{sheetHead(p,'내가 쓴 글');
    if(!list.length)p.append(el('div','tip','아직 쓴 글이 없습니다.'));
    list.forEach(x=>{const c=postCard(x);c.addEventListener('click',()=>{S.posts.some(y=>y.id===x.id)||S.posts.push(x);back();setTimeout(()=>openPost(x.id),60);});p.append(c);});});
}
function blockList(){
  showG(p=>{sheetHead(p,'차단한 사용자');
    if(!S.blocks.size)p.append(el('div','tip','차단한 사용자가 없습니다.'));
    [...S.blocks].forEach(([uid,nick])=>{
      const r=el('div','row');r.style.justifyContent='space-between';r.append(el('b',null,nick||'(이름 없음)'));
      r.append(btn('해제',null,async()=>{
        try{await deleteDoc(doc(db,'users',S.user.uid,'blocks',uid));S.blocks.delete(uid);back();renderMe();renderFeed();toast('차단을 해제했습니다');}
        catch(e){toast(fsMsg(e));}}));
      p.append(r);});});
}
async function delAccount(){
  showG(p=>{
    sheetHead(p,'회원 탈퇴');
    const hasPw=(S.user.providerData||[]).some(x=>x.providerId==='password');
    p.append(el('div','tip','내가 쓴 글과 댓글, 차단 목록, 계정 정보가 모두 삭제되며 되돌릴 수 없습니다. '+(hasPw?'계속하려면 비밀번호를 입력해 주세요.':'간편 로그인 회원은 비밀번호 없이 바로 탈퇴됩니다.')));
    if(hasPw){const f=el('div','f');f.append(field('비밀번호','password','dpw','',{autocomplete:'current-password'}));p.append(f);}
    const err=el('div','err');
    const ok=btn('탈퇴하기','big danger',async()=>{
      err.textContent='';const pw=hasPw?$('dpw').value:'';if(hasPw&&!pw){err.textContent='비밀번호를 입력해 주세요.';return;}
      ok.disabled=true;ok.textContent='처리 중…';
      try{
        const u=S.user;
        if(hasPw)await reauthenticateWithCredential(u,EmailAuthProvider.credential(u.email,pw));
        else if(Date.now()-new Date(u.metadata.lastSignInTime).getTime()>4*60*1000)throw {code:'auth/requires-recent-login'};
        for(const col of ['posts','comments']){
          const s=await getDocs(query(collection(db,col),where('authorId','==',u.uid)));
          for(const d of s.docs){if(col==='posts')await delPhotos(d.id);await deleteDoc(d.ref);}
        }
        const b=await getDocs(collection(db,'users',u.uid,'blocks'));
        for(const d of b.docs)await deleteDoc(d.ref);
        try{await deleteDoc(doc(db,'watch',u.uid));}catch(e){}
        await deleteDoc(doc(db,'users',u.uid));
        await deleteUser(u);
        back();toast('탈퇴했어요');loadFeed();
      }catch(e){err.textContent=authMsg(e);ok.disabled=false;ok.textContent='탈퇴하기';}
    });
    p.append(err,ok,btn('취소','big',back));
  });
}

/* ---------- 공내역서 연결 ---------- */
initExtractor({onPost:({site,rows})=>{
  if(!rows.length)return;
  const capped=rows.slice(0,300);
  S.attach={site,rows:capped};S.wtype='need';
  go('write');
  const t=$('wt'),b=$('wb');
  if(t&&!t.value)t.value=('[공내역서] '+(site?site+' ':'')+'자재 견적 요청').slice(0,80);
  if(b&&!b.value)b.value='아래 품목의 단가를 알고 싶습니다.\n'+(site?'현장: '+site+'\n':'')+'납품 지역과 시기: ';
  if(rows.length>300)toast('품목이 많아 앞의 300개만 담았습니다');
}});

/* ---------- 로그인 상태 ---------- */
async function loadBlocks(){
  S.blocks=new Map();
  try{const s=await getDocs(collection(db,'users',S.user.uid,'blocks'));s.docs.forEach(d=>S.blocks.set(d.id,(d.data()||{}).nick||''));}catch(e){}
}
onAuthStateChanged(auth,async u=>{
  if(u&&!IGALIVE()){try{localStorage.removeItem('ig_me');}catch(e){}try{await signOut(auth);}catch(e){}return;}
  S.user=u;
  if(u){
    if(!S.signingUp){
      try{const d=await getDoc(doc(db,'users',u.uid));S.profile=d.exists()?{nick:d.data().nick}:null;}catch(e){S.profile=null;}
    }
    await loadBlocks();
  }else{S.profile=null;S.blocks=new Map();}
  updateWho();renderFeed();
  if(S.pre&&S.user&&S.profile&&S.view!=='write'){go('write');}
  else if(S.view==='me'||S.view==='write'){if(S.view==='me')renderMe();else renderWrite();}
  if(cur){renderDetail();loadComments();}
});

/* 낙찰 사이트에서 넘어온 글쓰기: 제목과 내용만 채워 주고, 올리기 전에 직접 고치고 고릅니다 */
const QP=new URLSearchParams(location.search);{const c=QP.get('c');S.corner=c==='need'?'need':c==='team'?'team':'sell';S.type=S.corner;S.wtype=S.corner;}
if(QP.get('title')||QP.get('body')){S.pre={title:(QP.get('title')||'').slice(0,80),body:(QP.get('body')||'').slice(0,3000)};if(QP.get('type')==='sell')S.wtype='sell';}
go(S.pre?'write':'feed');
loadFeed();
