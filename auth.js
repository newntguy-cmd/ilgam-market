// 일감마켓 로그인·관심 업체 동기화 (장터와 같은 계정을 씁니다)
import {initializeApp} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import {getAuth,onAuthStateChanged,createUserWithEmailAndPassword,signInWithEmailAndPassword,signOut,sendPasswordResetEmail,sendEmailVerification,RecaptchaVerifier,signInWithPhoneNumber,linkWithCredential,EmailAuthProvider,GoogleAuthProvider,signInWithPopup,getAdditionalUserInfo,signInWithCustomToken}
  from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import {getFirestore,doc,getDoc,setDoc,serverTimestamp}
  from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';

const app=initializeApp({
  apiKey:"AIzaSyC7txkoe-zROxqJ5rrbHsdDTuHrFrAy450",
  authDomain:"sanup-jangter.firebaseapp.com",
  projectId:"sanup-jangter",
  storageBucket:"sanup-jangter.firebasestorage.app",
  messagingSenderId:"162560625771",
  appId:"1:162560625771:web:0d355af8bff1fecde3352e"
});
const auth=getAuth(app), db=getFirestore(app);
auth.languageCode='ko';
// 브라우저를 껐다 켜면 로그아웃: 로그인할 때 '브라우저 열려 있는 동안만' 남는 표시를 남기고, 표시가 없으면 이어진 로그인을 끊습니다.
const IGALIVE=()=>{let s=0;try{s=+localStorage.getItem('ig_seen')||0;}catch(e){}return /(?:^|; )ig_alive=1/.test(document.cookie)&&!(s&&Date.now()-s>120000);};const IGMARK=()=>{try{document.cookie='ig_alive=1; path=/; SameSite=Lax'+(location.protocol==='https:'?'; Secure':'');localStorage.setItem('ig_seen',String(Date.now()));}catch(e){}};

// 2026-12-18부터 가입한 계정은 메일 인증을 마쳐야 자료가 열립니다(그 전 회원은 그대로).
const NV_FROM=Date.UTC(2026,11,17,15,0,0);
function needV(u){return !!u&&!u.emailVerified&&!u.phoneNumber&&Date.parse(u.metadata&&u.metadata.creationTime||0)>=NV_FROM;}
const VURL={url:'https://ilgammarket.co.kr/?verified=1'};

function msg(e){
  const c=(e&&e.code)||'';
  if(c.includes('email-already-in-use'))return '이미 가입된 이메일입니다. 로그인해 주세요.';
  if(c.includes('invalid-email'))return '이메일 형식을 확인해 주세요.';
  if(c.includes('weak-password'))return '비밀번호는 6자 이상으로 해 주세요.';
  if(c.includes('invalid-credential')||c.includes('wrong-password')||c.includes('user-not-found'))return '이메일 또는 비밀번호가 맞지 않습니다.';
  if(c.includes('too-many-requests'))return '시도가 너무 많습니다. 잠시 뒤 다시 해 주세요.';
  if(c.includes('invalid-verification-code'))return '인증번호가 맞지 않습니다. 다시 확인해 주세요.';
  if(c.includes('code-expired'))return '인증번호 시간이 지났습니다. 다시 받아 주세요.';
  if(c.includes('invalid-phone-number'))return '휴대폰 번호를 확인해 주세요.';
  if(c.includes('quota-exceeded'))return '오늘 문자 발송이 많습니다. 잠시 뒤 다시 해 주세요.';
  if(c.includes('credential-already-in-use')||c.includes('provider-already-linked'))return '이미 가입된 휴대폰 번호입니다. 로그인해 주세요.';
  if(c.includes('captcha'))return '확인 절차가 끝나지 않았습니다. 다시 눌러 주세요.';
  if(c.includes('network'))return '인터넷 연결을 확인해 주세요.';
  return '처리하지 못했습니다. 잠시 뒤 다시 시도해 주세요.';
}
const api={
  user:null, ready:false,
  async login(em,pw){IGMARK();try{await signInWithEmailAndPassword(auth,em,pw);}catch(e){throw new Error(msg(e));}},
  async signup(em,pw){IGMARK();try{const c=await createUserWithEmailAndPassword(auth,em,pw);try{await sendEmailVerification(c.user,VURL);}catch(e){}}catch(e){throw new Error(msg(e));}},
  // 휴대폰 문자 인증: 번호로 인증번호를 보내고, 맞으면 그 번호 계정에 이메일·비밀번호를 붙여 하나의 계정으로 가입합니다.
  _conf:null,_cap:null,
  async sendCode(tel){
    const n=String(tel||'').replace(/[^0-9]/g,'');const e164='+82'+n.replace(/^0/,'');
    try{
      if(this._cap){try{this._cap.clear();}catch(x){}const el=document.getElementById('lgCap');if(el)el.innerHTML='';}
      this._cap=new RecaptchaVerifier(auth,'lgCap',{size:'invisible'});
      this._conf=await signInWithPhoneNumber(auth,e164,this._cap);
    }catch(e){try{this._cap&&this._cap.clear();}catch(x){}this._cap=null;const el=document.getElementById('lgCap');if(el)el.innerHTML='';const c=(e&&e.code)||'';const er=new Error(msg(e));if(/operation-not-allowed|billing|admin-restricted|unauthorized-domain|quota-exceeded|too-many-requests/.test(c))er.off=true;throw er;}
  },
  async signupPhone(em,pw,code){
    if(!this._conf)throw new Error('인증번호를 먼저 받아 주세요.');
    IGMARK();
    let u;
    try{u=(await this._conf.confirm(String(code||'').replace(/[^0-9]/g,''))).user;}catch(e){throw new Error(msg(e));}
    if(u.providerData.some(p=>p.providerId==='password')){await signOut(auth);throw new Error('이미 가입된 휴대폰 번호입니다. 로그인해 주세요.');}
    try{await linkWithCredential(u,EmailAuthProvider.credential(em,pw));}
    catch(e){try{await u.delete();}catch(x){try{await signOut(auth);}catch(y){}}throw new Error(msg(e));}
    this._conf=null;
    try{await u.reload();}catch(e){}
    const cu=auth.currentUser;
    try{localStorage.removeItem('ig_nv');}catch(e){}document.documentElement.classList.remove('iggate');
    api.user=cu?{uid:cu.uid,email:cu.email,nv:false}:null;window.dispatchEvent(new CustomEvent('ig-auth'));
  },
  async resend(){const u=auth.currentUser;if(!u)return;try{await sendEmailVerification(u,VURL);}catch(e){throw new Error(msg(e));}},
  async recheck(){const u=auth.currentUser;if(!u)return false;await u.reload();return !needV(auth.currentUser);},
  // 구글 계정으로 한 번에 로그인·가입 (처음이면 자동 가입)
  async google(){IGMARK();const pv=new GoogleAuthProvider();pv.setCustomParameters({prompt:'select_account'});
    try{const r=await signInWithPopup(auth,pv);const i=getAdditionalUserInfo(r);return {isNew:!!(i&&i.isNewUser)};}
    catch(e){const c=(e&&e.code)||'';if(/popup-closed|cancelled-popup/.test(c)){const x=new Error('');x.quiet=true;throw x;}
      if(/popup-blocked/.test(c))throw new Error('팝업이 막혀 있습니다. 브라우저에서 팝업을 허용해 주세요.');
      if(/account-exists-with-different-credential/.test(c))throw new Error('이미 이메일로 가입된 계정입니다. 이메일로 로그인해 주세요.');
      throw new Error(msg(e));}},
  async custom(tk){IGMARK();try{await signInWithCustomToken(auth,tk);}catch(e){throw new Error(msg(e));}},
  async reset(em){try{await sendPasswordResetEmail(auth,em);}catch(e){throw new Error(msg(e));}},
  async logout(){await signOut(auth);},
  async token(){return auth.currentUser?auth.currentUser.getIdToken():null;},
  async pull(){
    if(!auth.currentUser)return null;
    const s=await getDoc(doc(db,'watch',auth.currentUser.uid));
    return s.exists()?s.data():null;
  },
  async profile(pf){
    const u=auth.currentUser; if(!u)return;
    const c=x=>String(x||'').trim().slice(0,40);
    await setDoc(doc(db,'watch',u.uid),{email:u.email,name:c(pf.name),company:c(pf.company),job:c(pf.job),phone:c(pf.phone).replace(/[^0-9-]/g,''),profileAt:serverTimestamp()},{merge:true});
  },
  async push(cos,notify,tr){
    const u=auth.currentUser; if(!u)return;
    const o={email:u.email,cos:cos.slice(0,200),notify:!!notify,updatedAt:serverTimestamp()}; if(tr)o.tr=Number(tr)||0;
    await setDoc(doc(db,'watch',u.uid),o,{merge:true});
  }
};
window.IGAUTH=api;
onAuthStateChanged(auth,async u=>{
  if(u&&!IGALIVE()){try{localStorage.removeItem('ig_me');}catch(e){}try{await signOut(auth);}catch(e){}return;}
  if(needV(u)){try{await u.reload();u=auth.currentUser;}catch(e){}}
  const nv=needV(u);
  try{if(nv)localStorage.setItem('ig_nv','1');else localStorage.removeItem('ig_nv');}catch(e){}
  if(nv)document.documentElement.classList.add('iggate');
  if(u&&!u.email){api.ready=true;return;}
  api.user=u?{uid:u.uid,email:u.email,nv:nv}:null; api.ready=true;
  window.dispatchEvent(new CustomEvent('ig-auth'));
});
