window.alert=()=>{};window.confirm=()=>true;
const S=ms=>new Promise(r=>setTimeout(r,ms));
const KEY='월요일 하루, 전국 458곳 착공';
const T=document.title||'';
const V=/컨테이너|농막|이동식/.test(T)?'현장사무실 컨테이너는 착공 2주 전에 정해집니다':/안전|칼하트|장갑/.test(T)?'안전용품은 착공 주간에 줄줄이 들어갑니다':/전기|소방|통신|설비|배관|조명/.test(T)?'가설전기·소방·설비 협력사는 착공 전후로 정해집니다':/자재|가설재|판넬|공구|건설|건축|굴착기|중장비|크레인|지게차/.test(T)?'장비·자재·가설재 자리는 착공 2주 전에 정해집니다':'현장사무실·울타리·장비는 착공 2주 전에 정해집니다';
const lines=["🏗 월요일 하루, 전국 458곳 착공", "", "다음 주(1/11~15)엔 223곳 · 4,504억이 또 문을 엽니다", "", "📍 다음 주 큰 현장", "1️⃣ 2,242억 · 서울 · 노들섬 하늘예술정원 (동부건설) · 1/11", "2️⃣ 384억 · 경기 · 용인 공세~지곡동 연결도로 (양우건설) · 1/12", "3️⃣ 149억 · 경북 · 문경 마성 차집관로 (신화건설) · 1/11", "", V, "소식 듣고 가면 \"벌써 정해졌는데요\" 😇", "", "우리 지역 착공 D-day, 매일 아침 한곳에서", "👉 ilgammarket.co.kr", "카카오·네이버 계정이면 버튼 하나로 시작", "", "※ 나라장터 공개 자료 정리 · 일감마켓은 거래 당사자가 아닙니다"];
let btn=null; for(let i=0;i<20&&!btn;i++){await S(500); btn=document.querySelector('._btnOpenWriteLayer');}
let res;
if(!btn){ res='NOBTN' } else if(document.body.innerText.includes(KEY)) res='ALREADY'; else {
btn.click(); await S(1800);
let ph=0; const fi=document.querySelector('input[type=file][accept*=image]');
if(fi){ try{ const b=await (await fetch('https://raw.githubusercontent.com/newntguy-cmd/ilgam-market/main/app/store/band0102.png')).blob(); const dt=new DataTransfer(); dt.items.add(new File([b],'band0102.png',{type:'image/png'})); fi.files=dt.files; fi.dispatchEvent(new Event('change',{bubbles:true})); await S(4500);
 const at=[...document.querySelectorAll('button')].find(x=>x.offsetParent&&x.innerText.trim()==='첨부하기'); if(at){at.click(); await S(3000);} }catch(e){} }
const ed=window.CKEDITOR&&CKEDITOR.instances.editor1; res='NOED';
if(ed){ ed.focus(); const r=ed.createRange(); r.moveToElementEditStart(r.root); r.select(); ed.insertHtml(lines.map(x=>'<p>'+(x||'<br>')+'</p>').join('')); await S(900);
 const el=ed.element.$, t=el.innerText; ph=el.querySelectorAll('img').length;
 if(t.includes('낙찰 4,073건')&&t.includes('ilgammarket.co.kr')){ const pb=[...document.querySelectorAll('button')].find(x=>x.offsetParent&&x.innerText.trim()==='게시'); if(pb){pb.click(); await S(4500); const msg=[...document.querySelectorAll('[role=dialog],.uLayer,[class*=Layer]')].filter(x=>x.offsetParent).map(x=>x.innerText.slice(0,50)).join('|'); res=(document.body.innerText.includes(KEY)?'POSTED':'SENT?')+' img'+ph+' '+msg.slice(0,80);} else res='NOPOSTBTN'; } else res='TEXTFAIL'; } }
return res+' | '+T.slice(0,20);
