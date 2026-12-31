window.alert=()=>{};window.confirm=()=>true;
const S=ms=>new Promise(r=>setTimeout(r,ms));
const KEY='사흘 동안 관급공사 낙찰 2,004건';
const T=document.title||'';
const V=/컨테이너|농막|이동식/.test(T)?'현장사무실 컨테이너 자리는 먼저 연락한 사람 몫':/안전|칼하트|장갑/.test(T)?'안전용품 납품 자리는 먼저 연락한 사람 몫':/전기|소방|통신|설비|배관/.test(T)?'전기·소방·설비 협력 자리는 먼저 연락한 사람 몫':/자재|가설재|판넬|공구|건설|건축|굴착기/.test(T)?'자재·가설재 납품 자리는 먼저 연락한 사람 몫':'컨테이너·자재·장비 자리는 먼저 연락한 사람 몫';
const lines=["📌 사흘 동안 관급공사 낙찰 2,004건 · 1.6조", "", "올해 마지막 주 1등은 노들섬 하늘예술정원 2,241억", "동부건설이 가져갔습니다. 한강 한가운데 정원이 생깁니다 🌳", "", "🏗 분야별 1위", "🏢 건축 · 노들섬 하늘예술정원 2,241억", "🛣 토목 · 인천항 내항 1·8부두 768억", "⚡ 전기 · 도봉산~옥정 광역철도 전차선 86억", "", "낙찰 뜨는 날, 현장은 아직 텅 비어 있습니다.", V, "", "우리 지역 낙찰, 매일 아침 한곳에서", "👉 ilgammarket.co.kr", "", "※ 나라장터 공개 자료 정리 · 일감마켓은 거래 당사자가 아닙니다"];
let btn=null; for(let i=0;i<20&&!btn;i++){await S(500); btn=document.querySelector('._btnOpenWriteLayer');}
let res;
if(!btn){ res='NOBTN' } else if(document.body.innerText.includes(KEY)) res='ALREADY'; else {
btn.click(); await S(1800);
let ph=0; const fi=document.querySelector('input[type=file][accept*=image]');
if(fi){ try{ const b=await (await fetch('https://raw.githubusercontent.com/newntguy-cmd/ilgam-market/main/app/store/band1231.png')).blob(); const dt=new DataTransfer(); dt.items.add(new File([b],'band1231.png',{type:'image/png'})); fi.files=dt.files; fi.dispatchEvent(new Event('change',{bubbles:true})); await S(4500);
 const at=[...document.querySelectorAll('button')].find(x=>x.offsetParent&&x.innerText.trim()==='첨부하기'); if(at){at.click(); await S(3000);} }catch(e){} }
const ed=window.CKEDITOR&&CKEDITOR.instances.editor1; res='NOED';
if(ed){ ed.focus(); const r=ed.createRange(); r.moveToElementEditStart(r.root); r.select(); ed.insertHtml(lines.map(x=>'<p>'+(x||'<br>')+'</p>').join('')); await S(900);
 const el=ed.element.$, t=el.innerText; ph=el.querySelectorAll('img').length;
 if(t.includes('낙찰 2,004건')&&t.includes('ilgammarket.co.kr')){ const pb=[...document.querySelectorAll('button')].find(x=>x.offsetParent&&x.innerText.trim()==='게시'); if(pb){pb.click(); await S(4500); const msg=[...document.querySelectorAll('[role=dialog],.uLayer,[class*=Layer]')].filter(x=>x.offsetParent).map(x=>x.innerText.slice(0,50)).join('|'); res=(document.body.innerText.includes(KEY)?'POSTED':'SENT?')+' img'+ph+' '+msg.slice(0,80);} else res='NOPOSTBTN'; } else res='TEXTFAIL'; } }
return res+' | '+T.slice(0,20);
