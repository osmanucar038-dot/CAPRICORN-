/* Capricorn açılış, çizim ve veri dinleme */
function head(){const on=TM?`<button class="gb tm" data-a="timer" aria-label="Odak sayacı">${ic("timer")}<span id="tmv" class="num">${mmss(tmS())}</span></button>`:"";$("barBtns").innerHTML=`${on}<button class="gb" data-a="search" aria-label="Ara">${ic("search")}</button><button class="gb" data-a="add" aria-label="Ekle">${ic("plus")}</button><button class="gb" data-a="settings" aria-label="Ayarlar">${ic("gear")}</button>`}
function nav(){const n={tekrar:dfDue().length},L=NAV.map(([k,l,i])=>`<a href="#${k}" ${S.view===k?'aria-current="page"':""}>${ic(i)}<span>${l}</span>${n[k]?`<b class="bd">${n[k]}</b>`:""}</a>`).join("");$("tabs").innerHTML=L;const d=diffD(yks(),today());$("side").innerHTML=`<b>Capricorn</b>${L}${d>0?`<div class="cd"><b>${d}</b>YKS'ye kalan gün</div>`:""}`}
let shown="";
function render(){if(!S.ready)return;const m=$("main"),a=document.activeElement,f=a&&m.contains(a)&&a.id?[a.id,a.selectionStart,a.selectionEnd]:null,sx=[...m.querySelectorAll(".scroll")].map(e=>e.scrollLeft);
  for(const k in CH)delete CH[k];hideTip();
  m.innerHTML=`<div class="pg" ${shown===S.view?'style="animation:none"':""}>${V[S.view]()}</div>`;$("barTitle").textContent=NAV.find(n=>n[0]===S.view)[1];nav();mountCharts(m);
  if(shown===S.view){m.querySelectorAll(".scroll").forEach((e,i)=>{if(sx[i])e.scrollLeft=sx[i]});if(f&&$(f[0])){const e=$(f[0]);e.focus({preventScroll:true});try{e.setSelectionRange(f[1],f[2])}catch(x){}}}else scrollTo(0,0);shown=S.view;
  m.querySelectorAll("[data-pz]").forEach(e=>panzoom(e,e.dataset.pz,UZ.box,t=>{const g=t.closest("[data-k]");if(g)(e.dataset.pz==="fetih"?A.miss:A.topic)(g.dataset.k)}))}
let rq=0;
/* veri değişince: ana ekran ve açık bilgi sayfaları yenilenir; yazı yazılan sayfaya dokunulmaz */
function changed(){if(rq||!S.ready)return;rq=requestAnimationFrame(()=>{rq=0;render();document.querySelectorAll("dialog[open]").forEach(d=>{const a=document.activeElement;if(d.live&&!(d.contains(a)&&a.matches("input,textarea,select"))){const h=d.live();if(d.open)d.set(h)}})})}
addEventListener("input",e=>{if(e.target.id==="kq"){S.kq=e.target.value;render()}});
function route(){const h=location.hash.slice(1);S.view=V[h]?h:"bugun";render()}
addEventListener("hashchange",route);addEventListener("scroll",()=>$("bar").classList.toggle("on",scrollY>44),{passive:true});
/* gün değişince yenile: geri dönünce ve sayfa açık dururken */
let dayWas=today();const dayTurn=()=>{if(!document.hidden&&S.ready&&today()!==dayWas){dayWas=today();nowI=0;render()}};document.addEventListener("visibilitychange",dayTurn);setInterval(dayTurn,20000);
function fail(t,s){$("main").innerHTML=`<div class="load"><h2 style="color:var(--ink)">${t}</h2><p style="text-align:center;max-width:36ch">${s}</p><button class="b p" type="button" id="again">Yeniden dene</button></div>`;$("again").onclick=()=>location.reload()}
(async()=>{setMode((()=>{try{return localStorage.getItem("corpus2-mode")}catch(e){}})()||"dark");head();
  const tm=setTimeout(()=>{if(!S.ready)fail("Bağlantı yavaş","Veriler henüz gelmedi. Gelince sayfa kendiliğinden açılır.")},10000);
  let db=null;try{db=await window.claude?.use("db")}catch(e){}
  if(!db)return clearTimeout(tm),fail("Veriye ulaşılamıyor","Bu sayfa claude.ai içinde, kendi hesabınla açıldığında çalışır.");
  S.db=db;const need=["exams","log","plan","defter","review","meta"],got=new Set(),live=new Set();
  need.forEach(c=>db.collection(c).onSnapshot(s=>{const D=s.docs.map(d=>[d.id,d.data()]);
    /* yazımı süren belgede ekrandaki yeni hali korunur */
    for(const p in PEND)if(p.startsWith(c+"/")){const id=p.slice(c.length+1),k=D.findIndex(d=>d[0]===id);if(k>=0)D.splice(k,1);if(PEND[p].v)D.push([id,PEND[p].v])}
    if(c==="meta"){const m=Object.fromEntries(D);S.cfg={series:[],...(m.config||{})};S.app=m.app||{};S.space=m.space||null;let l=null;try{l=localStorage.getItem("corpus2-mode")}catch(e){}if(!l&&S.app.mode)setMode(S.app.mode)}
    else{const L=D.map(([id,v])=>c==="log"||c==="plan"?{...v,date:id}:{...v,id});if(c==="exams")L.forEach(e=>{e.scores=e.scores||[];e.mistakes=e.mistakes||[]});S[COL[c]]=c==="log"?L.sort((a,b)=>a.date.localeCompare(b.date)):L}
    got.add(c);if(!s.metadata?.fromCache)live.add(c);S.live=live.size===need.length;
    if(got.size===need.length&&!S.ready){clearTimeout(tm);S.ready=true;route()}else changed()},e=>{console.warn(c,e);if(!S.ready){clearTimeout(tm);fail("Veri okunamadı","Bu kayıtlar yalnızca sahibine açık.")}else{S.live=false;toast("Bağlantı koptu, sayfayı yenile")}}))})();
