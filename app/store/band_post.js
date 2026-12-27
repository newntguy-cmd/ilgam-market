window.alert=()=>{};window.confirm=()=>true;
const S=ms=>new Promise(r=>setTimeout(r,ms));
const KEY='12월 26일 관급공사 낙찰 134건';
const T=document.title||'';
const V=/컨테이너|농막|이동식/.test(T)?'현장사무실 컨테이너는 착공 전에 정해집니다. 긴급 공사일수록 먼저입니다.':/안전|칼하트|장갑/.test(T)?'안전용품 납품은 착공 전 준비 단계가 승부입니다.':/전기|소방|통신|설비|배관/.test(T)?'전기·소방·통신 협력업체는 낙찰 직후가 영업 타이밍입니다.':/입찰|조달/.test(T)?'낙찰 결과부터 착공 일정까지 지역별로 한곳에서 봅니다.':/자재|가설재|판넬|공구|건설|건축|굴착기/.test(T)?'자재·가설재 납품은 착공 전 영업이 승부입니다.':'긴급 공사는 착공이 빠릅니다. 먼저 닿는 쪽이 일을 가져갑니다.';
const lines=['📌 12월 26일 관급공사 낙찰 134건 · 합계 451억원','','경북 안동에서 \'긴급\' 공사 낙찰이 하루 3건 나왔습니다.','휴양림, 문화도시 플랫폼, 다목적계류장 현장입니다.','','🏗 금액 큰 순 TOP 3','1️⃣ 26.3억 · 경기 시흥 · 장곡고 내진보강 및 외벽개선','2️⃣ 24.3억 · 경북 안동 · 계명산 자연휴양림 기반시설(긴급)','3️⃣ 19.3억 · 경북 안동 · 문화도시 플랫폼 조성(긴급)','',V,'','내 지역 · 내 공종 낙찰과 착공 일정은 한곳에서','👉 ilgammarket.co.kr','','※ 나라장터 공개 자료 정리 · 일감마켓은 거래 당사자가 아닙니다'];
let btn=null; for(let i=0;i<20&&!btn;i++){await S(500); btn=document.querySelector('._btnOpenWriteLayer');}
let res;
if(!btn){ res='NOBTN' } else if(document.body.innerText.includes(KEY)) res='ALREADY'; else {
btn.click(); await S(1800);
let ph=0; const fi=document.querySelector('input[type=file][accept*=image]');
if(fi){ try{ const b=await (await fetch('https://raw.githubusercontent.com/newntguy-cmd/ilgam-market/main/app/store/band1226.png')).blob(); const dt=new DataTransfer(); dt.items.add(new File([b],'band1226.png',{type:'image/png'})); fi.files=dt.files; fi.dispatchEvent(new Event('change',{bubbles:true})); await S(4500);
 const at=[...document.querySelectorAll('button')].find(x=>x.offsetParent&&x.innerText.trim()==='첨부하기'); if(at){at.click(); await S(3000);} }catch(e){} }
const ed=window.CKEDITOR&&CKEDITOR.instances.editor1; res='NOED';
if(ed){ ed.focus(); const r=ed.createRange(); r.moveToElementEditStart(r.root); r.select(); ed.insertHtml(lines.map(x=>'<p>'+(x||'<br>')+'</p>').join('')); await S(900);
 const el=ed.element.$, t=el.innerText; ph=el.querySelectorAll('img').length;
 if(t.includes('12월 26일 관급공사 낙찰')&&t.includes('ilgammarket.co.kr')){ const pb=[...document.querySelectorAll('button')].find(x=>x.offsetParent&&x.innerText.trim()==='게시'); if(pb){pb.click(); await S(4500); const msg=[...document.querySelectorAll('[role=dialog],.uLayer,[class*=Layer]')].filter(x=>x.offsetParent).map(x=>x.innerText.slice(0,50)).join('|'); res=(document.body.innerText.includes(KEY)?'POSTED':'SENT?')+' img'+ph+' '+msg.slice(0,80);} else res='NOPOSTBTN'; } else res='TEXTFAIL'; } }
return res+' | '+T.slice(0,20);
