/* Capricorn çekirdek: durum, veri, hesaplar. Veri şeması eski konsolla birebir aynıdır:
   exams/{id}  log/{gün}  plan/{gün}  defter/{id}  meta/config  meta/space
   Yeni eklenenler: meta/app (hedefler, ayarlar)  review/{hafta başı} */
const S={exams:[],log:[],plans:[],defter:[],reviews:[],cfg:{series:[]},app:{},space:null,db:null,ready:false,live:false,
  view:"bugun",ex:"TYT",brans:null,kSc:"TYT",kMode:"liste",kq:"",kf:{},aj:"gun",sel:null,mon:null,tk:"defter",fsrc:"hepsi",fmap:"harita",now:0,chart:"Toplam"};
const $=i=>document.getElementById(i);
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const uid=()=>Math.random().toString(36).slice(2,9);
const clone=x=>JSON.parse(JSON.stringify(x));
const nf=(n,a=0,b=a)=>(+n||0).toLocaleString("tr-TR",{minimumFractionDigits:a,maximumFractionDigits:b});
const f2=n=>nf(Math.round(n*100)/100,2),f1=n=>nf(n,0,1);
const sum=(L,f=x=>x)=>L.reduce((a,x)=>a+(+f(x)||0),0);
const avg=L=>L.length?sum(L)/L.length:0;

/* tarih: hep yerel gün */
const AY=["Ocak","Şubat","Mart","Nisan","Mayıs","Haziran","Temmuz","Ağustos","Eylül","Ekim","Kasım","Aralık"],GN=["Pazar","Pazartesi","Salı","Çarşamba","Perşembe","Cuma","Cumartesi"];
const ds=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
const dt=s=>new Date(s+"T12:00:00"),today=()=>ds(new Date());
const addD=(s,n)=>{const d=dt(s);d.setDate(d.getDate()+n);return ds(d)};
const diffD=(a,b)=>Math.round((dt(a)-dt(b))/864e5);
const wkS=s=>addD(s,-((dt(s).getDay()+6)%7));
const fdL=s=>s?`${+s.slice(8)} ${AY[+s.slice(5,7)-1]}`:"",fd=s=>s?`${+s.slice(8)} ${AY[+s.slice(5,7)-1].slice(0,3)}`:"";
const rel=s=>{if(!s)return"";const n=diffD(s,today());return n===0?"Bugün":n===1?"Yarın":n===-1?"Dün":fdL(s)+(s.slice(0,4)!==today().slice(0,4)?" "+s.slice(0,4):"")};
const hm=m=>m==null?"—":m<60?`${Math.round(m)} dk`:`${Math.floor(m/60)} sa${Math.round(m%60)?" "+Math.round(m%60)+" dk":""}`;
const wkName=w=>{const e=addD(w,6);return w.slice(5,7)===e.slice(5,7)?`${+w.slice(8)}–${fdL(e)}`:`${fdL(w)} – ${fdL(e)}`};

/* sabitler */
const TPL={TYT:[["Türkçe",40],["Tarih",5],["Coğrafya",5],["Felsefe",5],["Din Kültürü",5],["Matematik",30],["Geometri",10],["Fizik",7],["Kimya",7],["Biyoloji",6]],AYT:[["Matematik",30],["Geometri",10],["Fizik",14],["Kimya",13],["Biyoloji",13]]};
const TIPS=["Konu Eksiği","Konu / Soru Tipi","DİKKAT HATASI","BİLİNMEYEN KONU"],TIPN={"Konu Eksiği":"Konu eksiği","Konu / Soru Tipi":"Soru tipi","DİKKAT HATASI":"Dikkat hatası","BİLİNMEYEN KONU":"Bilinmeyen konu","BİLGİ EKSİĞİ":"Bilgi eksiği","YANLIŞ YÖNTEM":"Yanlış yöntem"};
const CAL=["Tekrar / Çalışma Bekliyor","Konu Öğrenildi","Soru Çözümü Yapıldı"];
const ST=["Biliyorum","Eksik var","Çalışıyorum","Bilmiyorum","Çalışmıyorum"],STC=["var(--green)","var(--yellow)","var(--blue)","var(--purple)","var(--gray)"];
const STD=["Konu tamam, soru pratiği kaldı","Konu biliniyor, eksik kısımlar var","Şu an işleniyor","Konu hiç bilinmiyor","Özel olarak çalışılmıyor"];
const HK=[["K","Bilmiyordum","var(--indigo)"],["Y","Yanlış yöntem","var(--blue)"],["İ","İşlem hatası","var(--orange)"],["O","Yanlış okuma","var(--yellow)"],["Z","Süre yetmedi","var(--red)"]];
const ENL=["","Çok düşük","Düşük","Orta","İyi","Çok iyi"],ENC=["","var(--red)","var(--orange)","var(--yellow)","var(--green)","var(--teal)"];
const DFI=[1,3,7,21];
const YKS="2027-06-19";
const dcol=d=>{d=String(d||"");for(const[r,c]of[[/bran.*bio|biyo/i,"green"],[/geometri/i,"purple"],[/fetih/i,"teal"],[/defter/i,"indigo"],[/mat|problem/i,"blue"],[/fiz/i,"pink"],[/kim/i,"orange"],[/türk|paragraf|dil/i,"yellow"],[/coğ|sosyal|tarih|felsefe|din/i,"brown"]])if(r.test(d))return`var(--${c})`;return"var(--gray)"};
/* Takip edilen 13 ders. p: plan blok adları */
const TR=[
 {n:"Türkçe",f:i=>i.d==="Türkçe"||i.d==="Paragraf",p:["Türkçe / Paragraf","Dil bilgisi"]},
 {n:"Problem",f:i=>i.d==="Problem",p:["Problem"],s:"prob"},
 {n:"TYT Matematik",f:i=>i.d==="Matematik"&&i.s!=="AYT",p:["TYT Matematik"],s:"mat"},
 {n:"Geometri",f:i=>i.d==="Geometri",p:["Geometri"]},
 {n:"AYT Matematik",f:i=>i.d==="Matematik"&&i.s==="AYT",p:["AYT Matematik"]},
 {n:"TYT Fizik",f:i=>i.d==="Fizik"&&i.s!=="AYT",p:["TYT Fizik"]},
 {n:"AYT Fizik",f:i=>i.d==="Fizik"&&i.s==="AYT",p:["AYT Fizik"]},
 {n:"TYT Kimya",f:i=>i.d==="Kimya"&&i.s!=="AYT",p:["TYT Kimya","Branş (2 Bio + 1 Kim)"],s:"kim"},
 {n:"AYT Kimya",f:i=>i.d==="Kimya"&&i.s==="AYT",p:["AYT Kimya"]},
 {n:"TYT Biyoloji",f:i=>i.d==="Biyoloji"&&i.s!=="AYT",p:["TYT Biyoloji","Branş (2 Bio + 1 Kim)"],s:"bio"},
 {n:"AYT Biyoloji",f:i=>i.d==="Biyoloji"&&i.s==="AYT",p:["AYT Biyoloji"]},
 {n:"Coğrafya",f:i=>i.d==="Coğrafya",p:["Coğrafya"]},
 {n:"Sosyal",f:i=>["Sosyal","Tarih","Felsefe"].includes(i.d),p:["Sosyal branş"],s:"sos"}];
const PDERS=["Geometri","TYT Matematik","Problem","AYT Matematik","TYT Fizik","AYT Fizik","TYT Kimya","AYT Kimya","TYT Biyoloji","AYT Biyoloji","Branş (2 Bio + 1 Kim)","Sosyal branş","Türkçe / Paragraf","Dil bilgisi","Coğrafya","Deneme","Deneme analizi","Defter tekrarı","Fetih testi","Diğer"];

/* Okunan belgeyi düzene sokar; veritabanına yazmaz. Bozuk satırlar atılır.
   Durumu Yanlış ya da Boş olmayan kayıt, tabloda o denemenin yanlışı varsa yanlış sayılır. */
const obs=a=>Array.isArray(a)?a.filter(x=>x&&typeof x==="object"&&!Array.isArray(x)):[];
function norm(c,v){v={...v};
  if(c==="exams"){v.name=String(v.name||"Adsız");v.kind=v.kind||"BRANS";v.scores=obs(v.scores).filter(s=>s.ders);const df=sum(v.scores,s=>+s.y||0)?"Yanlış":"Boş";v.mistakes=obs(v.mistakes).filter(m=>m.ders).map(m=>({...m,grup:m.grup||m.konu||"Diğer",konu:m.konu||m.grup||"Diğer",adet:+m.adet||1,durum:m.durum==="Yanlış"||m.durum==="Boş"?m.durum:df}))}
  if(c==="log"){if("items"in v)v.items=obs(v.items).map(i=>({tur:"diğer",s:"",d:"",soru:0,dk:0,sure:0,brans:0,sonuc:"",...i,raw:String(i.raw||i.d||"Kayıt")}));if("lines"in v)v.lines=Array.isArray(v.lines)?v.lines.map(String):[]}
  if(c==="plan")v.blocks=obs(v.blocks);
  return v}
/* deneme hesapları */
const NET=(d,y)=>(+d||0)-(+y||0)*.25;
const exNet=e=>sum(e.scores,s=>NET(s.d,s.y)),exQ=e=>sum(e.scores,s=>s.soru),exYB=e=>sum(e.scores,s=>(+s.y||0)+(+s.b||0)),exMiss=e=>sum(e.mistakes,m=>m.adet);
const ser=id=>(S.cfg.series||[]).find(s=>s.id===id);
const byDate=(a,b)=>(a.date||"").localeCompare(b.date||"")||(a.no||0)-(b.no||0);
const exOf=k=>S.exams.filter(e=>e.kind===k).sort(byDate);
const brOf=id=>S.exams.filter(e=>e.kind==="BRANS"&&e.series===id).sort((a,b)=>(a.no||0)-(b.no||0));
const exName=e=>e.kind==="BRANS"?`${ser(e.series)?.label||e.series} ${e.name}`:e.name;
const label=e=>e.kind==="BRANS"?exName(e):`${e.kind} ${e.name}`;
const dersNet=(e,d)=>{const s=e.scores.find(x=>x.ders===d);return s?NET(s.d,s.y):null};
function warnings(){const w=[];for(const e of S.exams){
  if(e.scores.some(s=>s.kayitNet!=null&&Math.abs(s.kayitNet-NET(s.d,s.y))>.001))w.push([e,"Kayıtlı net, doğru ve yanlışla uyuşmuyor"]);
  if(!e.ignoreMissCheck&&(e.mistakes.length||e.kind!=="BRANS")&&exMiss(e)!==exYB(e))w.push([e,`Konu listesinde ${exMiss(e)}, tabloda ${exYB(e)} yanlış ve boş var`]);
  for(const s of e.scores)if((+s.d||0)+(+s.y||0)+(+s.b||0)!==(+s.soru||0))w.push([e,`${s.ders}: doğru, yanlış ve boş toplamı ${s.soru} etmiyor`]);
}return w}
/* konu toplama */
const tk=(sc,d,g)=>`${sc}|${d}|${g}`,tget=(sc,d,g)=>(S.cfg.topics||{})[tk(sc,d,g)],sidx=t=>t?ST.indexOf(t.s):-1;
function agg(sc,keep=()=>true){const G=new Map();
  for(const e of S.exams)if(sc==="AYT"?e.kind==="AYT":e.kind!=="AYT")e.mistakes.forEach((m,i)=>{if(!keep(e,m))return;const k=m.ders+"|"+m.grup;
    if(!G.has(k))G.set(k,{ders:m.ders,grup:m.grup,y:0,b:0,u:0,tot:0,rows:[],sc,t:tget(sc,m.ders,m.grup)});
    const g=G.get(k),a=+m.adet||0;m.durum==="Yanlış"?g.y+=a:g.b+=a;if(m.tip==="BİLİNMEYEN KONU")g.u+=a;g.tot+=a;g.rows.push({e,m,i})});
  return[...G.values()].sort((a,b)=>b.tot-a.tot||a.grup.localeCompare(b.grup,"tr"))}
/* ajanda */
const dSoru=d=>d?(d.soruTop!=null?d.soruTop:d.soruCalc||0):0,dVid=d=>d?(d.videoTop?d.videoTop:d.dkCalc||0):0;
const logOf=s=>S.log.find(d=>d.date===s);
const trk=i=>TR.findIndex(t=>t.f(i)),iSoru=i=>(+i.soru||0)+(+i.brans||0);
/* Atlanan ders: ajanda satırı, biten plan bloğu ya da tarihli branş denemesi "çalışıldı" sayılır.
   Fark, o dersten sonra kaydı olan gün sayısıdır. Böylece ajandaya yazılmamış gün yanlış uyarı üretmez. */
function gaps(){const last=TR.map(()=>""),t=today(),mark=(k,d)=>{if(d<=t&&d>last[k])last[k]=d};
  S.log.forEach(d=>(d.items||[]).forEach(i=>{const k=trk(i);if(k>=0)mark(k,d.date)}));
  S.plans.forEach(p=>(p.blocks||[]).forEach(b=>b.done&&TR.forEach((x,k)=>x.p.includes(b.ders)&&mark(k,p.date))));
  S.exams.forEach(e=>e.kind==="BRANS"&&e.date&&TR.forEach((x,k)=>x.s===e.series&&mark(k,e.date)));
  const asOf=last.reduce((a,b)=>b>a?b:a,"");
  /* kaydı olan günler: yalnız bunlar sayılır, izinli ve yazılmamış günler sayılmaz */
  const days=[...new Set([...S.log.filter(d=>d.min||d.items?.length).map(d=>d.date),...S.plans.filter(p=>p.blocks?.some(b=>b.done)).map(p=>p.date),...S.exams.filter(e=>e.date).map(e=>e.date)])].filter(d=>d<=asOf);
  const logged=S.log.filter(d=>d.date<=t&&(d.min||d.items?.length||d.off)).reduce((a,d)=>d.date>a?d.date:a,"");
  return{asOf,logged,list:TR.map((x,k)=>{const lim=S.app.gaps?.[x.n]??4,l=last[k];const g=l?days.filter(d=>d>l).length:null;return{n:x.n,last:l,gap:g,lim,late:lim>0&&g!=null&&g>=lim}})}}
const planOf=(s,past)=>{const p=S.plans.find(p=>p.date===s);if(p||(s<today()&&!past))return p;const l=S.plans.filter(p=>p.date<s&&p.blocks?.length).sort((a,b)=>b.date.localeCompare(a.date))[0];return l?{date:s,blocks:l.blocks.map(b=>({...b,done:false})),ifthen:l.ifthen||"",auto:l.date}:undefined};
const splitT=t=>{const x=/^(.*?)\s*\(([^()]*\b(?:sa|dk))\)\s*$/.exec(t||"");return x?[x[1],x[2]]:[t||"",""]};
/* defter ve fetih */
/* sıradaki tekrar sınavdan sonraya düşmez, en geç iki gün önceye çekilir */
const dfNext=n=>{const d=addD(today(),n),l=addD(yks(),-2);return d>l&&today()<l?l:d};
const dfDue=()=>S.defter.filter(q=>!q.done&&q.next&&q.next<=today()).sort((a,b)=>a.next.localeCompare(b.next));
/* öğrenildi denip 30 gündür sorulmayanlar */
const dfOld=()=>S.defter.filter(q=>q.done&&diffD(today(),(q.reviews||[]).at(-1)?.date||today())>=30);
const fhDone=m=>(m.testler||[]).length;
const fhSt=L=>{let t=0,d=0;L.forEach(e=>e.mistakes.forEach(m=>{const a=+m.adet||1;t+=a;d+=Math.min(a,fhDone(m))}));return{t,d}};
const fhList=(src=S.fsrc)=>S.exams.filter(e=>e.date&&e.date>=(S.cfg.fetihStart||"")&&e.mistakes.length&&(src==="hepsi"||(src==="brans")===(e.kind==="BRANS"))).sort((a,b)=>byDate(b,a));
/* günlük hedef: ayarlanmadıysa son 14 çalışma gününün ortalaması */
function daily(){const L=S.log.filter(d=>d.min&&d.date<today()).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,14);const a=S.app.daily||{};return{min:a.min||Math.round(avg(L.map(d=>d.min))/15)*15||360,soru:a.soru||Math.round(avg(L.map(dSoru))/10)*10||200,set:!!(a.min||a.soru)}}
/* hedef net */
const goal=k=>S.app.goals?.[k]||null;
const goalT=k=>{const g=goal(k);return g?+g.total||sum(Object.values(g.ders||{})):0};
const lastAvg=(k,d,n=3)=>{const v=exOf(k).map(e=>d?dersNet(e,d):exNet(e)).filter(x=>x!=null).slice(-n);return v.length?avg(v):null};
const yks=()=>S.app.yks||YKS;
/* TYT ilk gün, AYT ertesi gün */
const yksTxt=()=>{const d=diffD(yks(),today());return d>1?`YKS'ye ${d} gün`:d===1?"Yarın TYT":d===0?"Bugün TYT, yarın AYT":d===-1?"Bugün AYT":""};
/* hafta; bitmemiş haftada günlük ortalama yalnız geçen günlere bölünür */
function week(w){const e=addD(w,6),D=S.log.filter(d=>d.date>=w&&d.date<=e),n=diffD(today(),w);const inW=x=>x&&x>=w&&x<=e;
  const tr=TR.map(x=>({n:x.n,q:0,dk:0,hit:false}));D.forEach(d=>(d.items||[]).forEach(i=>{const k=trk(i);if(k>=0){tr[k].q+=iSoru(i);tr[k].dk+=+i.dk||0;tr[k].hit=true}}));
  const P=S.plans.filter(p=>inW(p.date));P.forEach(p=>(p.blocks||[]).forEach(b=>b.done&&TR.forEach((x,k)=>{if(x.p.includes(b.ders))tr[k].hit=true})));
  const B=P.flatMap(p=>p.blocks||[]);const ex=S.exams.filter(x=>inW(x.date)).sort(byDate);
  ex.forEach(x=>x.kind==="BRANS"&&TR.forEach((t,k)=>{if(t.s===x.series)tr[k].hit=true}));
  let fh=0;S.exams.forEach(x=>x.mistakes.forEach(m=>(m.testler||[]).forEach(z=>inW(z.date)&&fh++)));
  const min=sum(D,d=>d.min),en=D.filter(d=>d.enerji).map(d=>d.enerji);
  return{w,e,D,min,soru:sum(D,dSoru),vid:sum(D,dVid),work:D.filter(d=>d.min).length,avg:Math.round(min/(n>=0&&n<7?Math.max(1,n+(logOf(today())?.min?1:0)):7)),live:n>=0&&n<7,tr,ex,fh,plan:B.length?B.filter(b=>b.done).length/B.length:null,planN:B.length,en:en.length?avg(en):null,best:D.filter(d=>d.min).sort((a,b)=>b.min-a.min)[0]}}
const weekText=w=>{const L=m=>`${Math.floor(m/60)} Saat ${m%60} Dakika`;return`Hafta Özeti (${wkName(w.w).replace("–","-")}):\nToplam Soru Sayısı: ${nf(w.soru)} Soru\nToplam Video/Koçluk Dakikası: ${nf(w.vid)} Dakika\nToplam Saat: ${L(w.min)}\nGünlük Ortalama Çalışma: ${L(w.avg)}`};
/* öneri: önce atlanan ders, sonra bekleyen tekrar, sonra işlenen konular */
function suggest(){const L=[],G=gaps();G.list.filter(g=>g.late).sort((a,b)=>b.gap-a.gap).forEach(g=>L.push({ders:TR.find(x=>x.n===g.n).p[0],is:`${g.gap} gündür çalışılmadı. Kısa bir blok yeter.`}));
  const q=dfDue().length;if(q)L.push({ders:"Defter tekrarı",is:`${q} soru bugün tekrar bekliyor.`});
  Object.entries(S.cfg.topics||{}).filter(([,t])=>t.s==="Çalışıyorum").forEach(([k,t])=>{const[s,d,g]=k.split("|");L.push({ders:d==="Geometri"?d:`${s} ${d}`,is:`${g}${t.n?". "+t.n:""}`})});
  const f=fhSt(fhList("hepsi"));if(f.t>f.d)L.push({ders:"Fetih testi",is:`${f.t-f.d} yanlış test bekliyor.`});return L}

/* ---------- kaydetme ---------- */
const COL={exams:"exams",log:"log",plan:"plans",defter:"defter",review:"reviews"};
const cur=p=>{const[c,i]=p.split("/");if(c==="meta")return i==="config"?S.cfg:i==="app"?S.app:S.space;return S[COL[c]].find(x=>(["log","plan"].includes(c)?x.date:x.id)===i)};
let tT;
function toast(t,undo){const e=$("toast");e.innerHTML=`<span>${esc(t)}</span>${undo?`<button>Geri al</button>`:""}`;if(undo)e.querySelector("button").onclick=()=>{e.classList.remove("on");undo()};
  try{e.popover="manual";if(e.matches(":popover-open"))e.hidePopover();e.showPopover()}catch(x){}
  requestAnimationFrame(()=>e.classList.add("on"));clearTimeout(tT);tT=setTimeout(()=>e.classList.remove("on"),undo?6000:Math.max(2400,t.length*70))}
/* önce ekranda uygula, sonra yaz; aynı belgeye yazımlar sıraya girer */
const Q={},PEND={},SRV={}; /* SRV: yazım sürerken, en son gerçekten kaydedilmiş hal */
function local(p,data){const[c,i]=p.split("/");if(c==="meta"){const v=data||{};if(i==="config")S.cfg={series:[],...v};else if(i==="app")S.app=v;else S.space=data;return}
  const day=c==="log"||c==="plan",k=COL[c],L=S[k].filter(x=>(day?x.date:x.id)!==i);if(data)L.push(day?{...data,date:i}:{...data,id:i});S[k]=c==="log"?L.sort((a,b)=>a.date.localeCompare(b.date)):L}
async function put(path,data,msg,undo){
  if(!S.db||!S.live){toast("Bağlantı yok, kaydedilmedi");return false}
  const old=cur(path),was=old&&Object.keys(old).length?clone(old):null;
  const v=data===null?null:clone({...data,updatedAt:new Date().toISOString(),updatedBy:"konsol"});
  if(!PEND[path])SRV[path]=was;local(path,v);const me=PEND[path]={v};changed();const end=()=>{if(PEND[path]===me)delete PEND[path]};
  const w=(Q[path]||Promise.resolve()).then(()=>{const d=S.db.doc(path);return v===null?d.delete():d.set(v)});Q[path]=w.catch(()=>{});
  try{await w;SRV[path]=v;end();if(msg)toast(msg,undo?()=>put(path,was,"Geri alındı"):null);return true}
  catch(e){if(PEND[path]===me){end();local(path,SRV[path])}changed();toast("Kaydedilemedi. Tekrar dene.");console.warn(path,e);return false}}
const cfgSet=(p,msg,undo)=>put("meta/config",{...S.cfg,...p},msg,undo),appSet=(p,msg)=>put("meta/app",{...S.app,...p},msg);

/* ---------- arayüz yardımcıları ---------- */
const I={today:"M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M18.7 5.3l-1.4 1.4M6.7 17.3l-1.4 1.4",chart:"M4 20V12M10 20V5M16 20v-9M21 20H3",stack:"M12 3.5 3 8.2l9 4.7 9-4.7zM3.5 12.6 12 17l8.5-4.4M3.5 16.6 12 21l8.5-4.4",cal:"M4.5 9.5h15M8 3v3.5M16 3v3.5M6.5 5h11A2.5 2.5 0 0 1 20 7.5v10a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17.5v-10A2.5 2.5 0 0 1 6.5 5z",redo:"M20 12a8 8 0 1 1-2.5-5.8M20 3.5v4.2h-4.2",plus:"M12 5v14M5 12h14",gear:"M4 7h9M17 7h3M4 17h3M11 17h9M15 4.8a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4zM9 14.8a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4z",timer:"M12 6.5a7.5 7.5 0 1 0 0 15 7.5 7.5 0 0 0 0-15zM12 10v4l2.5 1.5M9.5 2.5h5",bell:"M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15zM10 20.5h4",warn:"M12 4 2.8 19.5h18.4zM12 10v4.5M12 17v.01",flag:"M5.5 21V4M5.5 4.5h12l-2.5 4 2.5 4h-12",check:"M5 12.5l4.5 4.5L19 7.5",search:"M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5 20 20",filter:"M4 7h16M7 12h10M10 17h4",book:"M5 4.5h11a3 3 0 0 1 3 3V20H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11",hex:"M12 3l7.8 4.5v9L12 21l-7.8-4.5v-9z",cam:"M4 8.5h3.5L9 6h6l1.5 2.5H20V19H4zM12 10.5a3.2 3.2 0 1 0 0 6.4 3.2 3.2 0 0 0 0-6.4z",out:"M12 15V4M8 7.5 12 3.5l4 4M5 13v6.5h14V13",inn:"M12 4v11M8 11.5l4 4 4-4M5 15v4.5h14V15",moon:"M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z",bolt:"M13 3 5 13.5h6L10 21l8-10.5h-6z",pen:"M4 20l1-4L16.5 4.5l3 3L8 19z",wk:"M4 5h16v14H4zM8 9.5h8M8 14h5",minus:"M5 12h14",fit:"M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5",spark:"M12 3l2 6.5L20.5 12 14 14l-2 7-2-7-6.5-2L10 9.5z",left:"M15 5l-7 7 7 7",right:"M9 5l7 7-7 7",copy:"M8 8h12v12H8zM16 8V4H4v12h4",play:"M7 4.5v15l12-7.5z"};
const ic=n=>`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${I[n]}"/></svg>`;
const chev=`<svg class="ch" viewBox="0 0 8 14" aria-hidden="true"><path d="M1 1l6 6-6 6"/></svg>`;
const si=(n,c)=>`<i class="si" style="background:var(--${c})">${ic(n)}</i>`;
/* a: eylem, h: bağlantı */
const row=({i="",t,s,v,a,h,x="",c="",ch=!!(a||h)})=>{const tag=h?"a":a?"button":"div";return`<${tag} class="rw ${c}${i?" i":""}"${h?` href="#${h}"`:a?` type="button" data-a="${esc(a)}"`:""}>${i}<span class="t"><b>${t}</b>${s?`<span>${s}</span>`:""}</span>${v!=null&&v!==""?`<span class="v">${v}</span>`:""}${x}${ch?chev:""}</${tag}>`};
const lst=(t,R,f,r="")=>`${t?`<div class="lt"><span>${t}</span>${r}</div>`:""}<div class="lst">${Array.isArray(R)?R.join(""):R}</div>${f?`<p class="lf">${f}</p>`:""}`;
const seg=(a,L,c)=>`<div class="seg" role="group">${L.map(([v,l])=>`<button type="button" data-a="${a}~${v}" aria-pressed="${v===c}">${l}</button>`).join("")}</div>`;
const pills=(a,L,c)=>`<div class="pills scroll">${L.map(([v,l])=>`<button type="button" data-a="${a}~${esc(v)}" aria-pressed="${v===c}">${l}</button>`).join("")}</div>`;
const sec=(t,r="")=>`<div class="sec"><h2>${t}</h2>${r}</div>`;
const emp=(i,t,s,b="")=>`<div class="emp">${ic(i)}<b>${t}</b>${s}${b?`<div>${b}</div>`:""}</div>`;
const tag=(t,c)=>`<span class="tag" style="--d:${c||"var(--gray)"}">${esc(t)}</span>`;
const dlt=(a,b,u="")=>{if(a==null||b==null)return"";const d=Math.round((a-b)*100)/100;if(!d)return`<span class="mut">0${u}</span>`;return`<span class="${d>=0?"up":"dn"}">${d>=0?"▲":"▼"} ${f2(Math.abs(d))}${u}</span>`};
const opts=(L,v,e)=>`${e!=null?`<option value="">${e}</option>`:""}${L.map(o=>{const[k,l]=Array.isArray(o)?o:[o,o];return`<option value="${esc(k)}"${k===v?" selected":""}>${esc(l)}</option>`}).join("")}`;
const ring=(r,p,c,w,cx=60)=>{const L=2*Math.PI*r;return`<circle cx="${cx}" cy="${cx}" r="${r}" fill="none" stroke="${c}" stroke-opacity=".24" stroke-width="${w}"/>${p>0?`<circle cx="${cx}" cy="${cx}" r="${r}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-dasharray="${(L*Math.min(1,p)).toFixed(1)} ${L.toFixed(1)}" transform="rotate(-90 ${cx} ${cx})"/>`:""}`};

/* ---------- eylemler ---------- */
const A={},C={};
document.addEventListener("click",e=>{const t=e.target.closest("[data-a]");if(!t)return;const i=t.dataset.a.indexOf("~"),k=i<0?t.dataset.a:t.dataset.a.slice(0,i);A[k]?.(i<0?"":t.dataset.a.slice(i+1),t,e)});
document.addEventListener("change",e=>{const t=e.target,a=t.dataset?.c;if(!a)return;const i=a.indexOf("~");C[i<0?a:a.slice(0,i)]?.(i<0?"":a.slice(i+1),t)});
/* sayfa: her çağrı kendi <dialog>'unu açar, üst üste binebilir */
function sheet({title,body,ok,okL="Kaydet",left="Kapat",cls="",mount,close,draft}){const dk="capricorn-draft:"+draft,d=document.createElement("dialog");d.className=cls;d.setAttribute("aria-label",title);d.tabIndex=-1;d.autofocus=true;
  d.innerHTML=`<div class="dh"><button type="button" data-x>${ok?(left==="Kapat"?"Vazgeç":left):left}</button><strong>${esc(title)}</strong>${ok?`<button type="button" class="go">${okL}</button>`:"<span></span>"}</div><div class="db"></div>`;
  const b=d.querySelector(".db");d.set=h=>{const y=b.scrollTop,sx=[...b.querySelectorAll(".scroll")].map(e=>e.scrollLeft);d.ok=ok;b.innerHTML=h;b.scrollTop=y;b.querySelectorAll(".scroll").forEach((e,i)=>{if(sx[i])e.scrollLeft=sx[i]});mountCharts(b);d.onset?.()};d.body=b;d.q=s=>b.querySelector(s);d.val=n=>{const x=b.querySelector(`[name="${n}"]`);return x?(x.type==="checkbox"?x.checked:x.value.trim()):""};
  /* kaydedilmemiş değişiklik varken kapatma sorar; başlığı aşağı çekmek de kapatır */
  const leave=()=>{if(!ok||!d.dirty)return d.close();sheet({title:"Kaydedilmedi",left:"Geri dön",body:`<p class="mut" style="margin:0 6px 16px">Değişikliklerin silinecek.</p><button type="button" class="b r w l" data-drop>Değişiklikleri sil</button>`,mount:q=>{q.querySelector("[data-x]").textContent="Geri dön";q.q("[data-drop]").onclick=()=>{q.close();d.close()}}})};
  b.addEventListener("input",()=>{d.dirty=true});d.addEventListener("cancel",e=>{if(e.target===d){e.preventDefault();leave()}});
  const dh=d.querySelector(".dh");let y0=null;dh.onpointerdown=e=>{if(!e.target.closest("button")){y0=e.clientY;dh.setPointerCapture(e.pointerId)}};dh.onpointermove=e=>{if(y0!=null)d.style.translate=`0 ${Math.max(0,e.clientY-y0)}px`};dh.onpointerup=dh.onpointercancel=e=>{if(y0==null)return;const m=e.clientY-y0;y0=null;d.style.translate="";if(e.type==="pointerup"&&m>90)leave()};
  d.querySelector("[data-x]").onclick=leave;const go=d.querySelector(".go");if(go)go.onclick=async()=>{go.disabled=true;try{if(await ok(d)!==false)d.close()}finally{go.disabled=false}};
  d.addEventListener("click",e=>{if(e.target===d&&!ok)d.close()});d.addEventListener("close",()=>{d.remove();if(draft)try{localStorage.removeItem(dk)}catch(e){}close?.();render()});
  document.body.appendChild(d);d.showModal();d.focus();d.set(typeof body==="function"?body(d):body);mount?.(d);
  /* taslak: sayfa arka planda kapanırsa yazı kaybolmaz; kaydedince ya da bilerek kapatınca silinir */
  if(draft){const T=[...b.querySelectorAll("textarea")],base=T.map(t=>t.value);try{const o=JSON.parse(localStorage.getItem(dk));if(o&&JSON.stringify(o.base)===JSON.stringify(base)&&o.v.length===T.length){T.forEach((t,i)=>{t.value=o.v[i];t.dispatchEvent(new Event("input",{bubbles:true}))});toast("Yarım kalan yazın geri geldi")}}catch(e){}
    b.addEventListener("input",()=>{try{localStorage.setItem(dk,JSON.stringify({base,v:T.map(t=>t.value)}))}catch(e){}})}
  return d}
const top_=()=>[...document.querySelectorAll("dialog[open]")].at(-1);
const fr=(l,h,c="")=>`<label class="fr ${c}"><span>${l}</span>${h}</label>`;
const inp=(n,v,x="")=>`<input name="${n}" id="f-${n}" value="${esc(v??"")}" autocomplete="off" ${x}>`;
/* iki dokunuşlu silme */
const sure=(t,fn)=>{if(t.dataset.s)fn();else{t.dataset.s=1;t.textContent="Emin misin? Tekrar dokun";setTimeout(()=>{if(t.isConnected){delete t.dataset.s;t.textContent="Sil"}},3500)}};
async function copy(t){try{await navigator.clipboard.writeText(t);toast("Kopyalandı")}catch(e){sheet({title:"Metin",body:`<div class="lst"><label class="fr c"><textarea rows="12">${esc(t)}</textarea></label></div>`})}}

/* ---------- grafikler ---------- */
const CH={};let chN=0;const chart=(kind,o,h=220)=>{const id="c"+(++chN);CH[id]=[kind,o];return`<div class="ch0" data-ch="${id}" style="--h:${h}px"></div>`};
const chRO=new ResizeObserver(L=>L.forEach(x=>drawCh(x.target)));
function mountCharts(r){r.querySelectorAll("[data-ch]").forEach(e=>{drawCh(e);chRO.observe(e)})}
function drawCh(el){const c=CH[el.dataset.ch];if(!c||!el.clientWidth)return;c[0](el,c[1],el.clientWidth,el.clientHeight)}
const showTip=(h,x,y)=>{const t=$("tip"),d=top_()||document.body;if(t.parentNode!==d)d.appendChild(t);t.innerHTML=h;t.style.opacity=1;const w=t.offsetWidth;t.style.left=Math.max(8,Math.min(innerWidth-w-8,x-w/2))+"px";t.style.top=Math.max(8,y-t.offsetHeight-14)+"px"},hideTip=()=>{$("tip").style.opacity=0};
function hover(el,P,go){el.onpointermove=e=>{const r=el.getBoundingClientRect(),x=e.clientX-r.left;let b=0;P.forEach((p,i)=>{if(Math.abs(p.x-x)<Math.abs(P[b].x-x))b=i});el.querySelectorAll("[data-p]").forEach((n,i)=>n.style.opacity=i===b?1:"");showTip(P[b].h,r.left+P[b].x,r.top+P[b].y)};el.onpointerleave=()=>{hideTip();el.querySelectorAll("[data-p]").forEach(n=>n.style.opacity="")};if(go)el.onclick=e=>{const r=el.getBoundingClientRect(),x=e.clientX-r.left;const b=P.reduce((a,p)=>Math.abs(p.x-x)<Math.abs(a.x-x)?p:a);hideTip();go(b)}}
/* ma: çok noktalı seride çizgi, o noktaya kadarki son ma değerin ortalamasıdır; tek tek değerler soluk nokta kalır */
function line(el,{pts,target,color="var(--blue)",go,max,ma},W,H){if(!pts.length)return;const V=ma?pts.map((_,i)=>avg(pts.slice(Math.max(0,i-ma+1),i+1).map(p=>p.v))):pts.map(p=>p.v);const l=8,r=38,t=16,b=36;const vs=pts.map(p=>p.v).concat(target?[target]:[]);let lo=Math.min(...vs),hi=Math.max(...vs);const st=[.5,1,2,5,10,20,50].find(s=>(hi-lo)/s<=4)||50;lo=Math.max(0,Math.floor(lo/st)*st);hi=Math.ceil(hi/st)*st;if(hi===lo)hi=lo+st;
  const X=i=>pts.length===1?(W-l-r)/2+l:l+14+i*(W-l-r-28)/(pts.length-1),Y=v=>t+(1-(v-lo)/(hi-lo))*(H-t-b);let g="";
  for(let v=lo;v<=hi+1e-9;v+=st)g+=`<line x1="${l}" x2="${W-r}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)" stroke-width=".7"/><text x="${W-r+7}" y="${Y(v)+4}">${f1(v)}</text>`;
  if(target)g+=`<line x1="${l}" x2="${W-r}" y1="${Y(target)}" y2="${Y(target)}" stroke="var(--green)" stroke-width="2"/><text x="${l+2}" y="${Y(target)-6}" style="fill:var(--greent);font-weight:600">Hedef ${f1(target)}</text>`;
  g+=`<path d="${V.map((v,i)=>ma&&i<ma-1?"":`${i>(ma?ma-1:0)?"L":"M"}${X(i)} ${Y(v)}`).join("")}" fill="none" stroke="${color}" stroke-width="${ma?3:2.5}" stroke-linejoin="round" stroke-linecap="round"/>`;
  const every=Math.ceil(pts.length/Math.max(1,Math.floor((W-l-r)/68)));
  pts.forEach((p,i)=>{g+=`<circle cx="${X(i)}" cy="${Y(p.v)}" r="${ma?3:4.5}" fill="${ma?"var(--gray)":color}" ${ma?"":`stroke="var(--c1)" stroke-width="2"`}/>`;if((pts.length-1-i)%every===0)g+=`<text x="${X(i)}" y="${H-10}" text-anchor="${i===0&&pts.length>1?"start":i===pts.length-1&&pts.length>1?"end":"middle"}" dx="${i===0&&pts.length>1?-12:i===pts.length-1&&pts.length>1?12:0}">${esc(p.l)}</text>`});
  el.innerHTML=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(pts.map(p=>p.l+" "+f2(p.v)).join(", "))}" class="${go?"ht":""}">${g}</svg>`;hover(el,pts.map((p,i)=>({x:X(i),y:Y(p.v),h:`<b>${f2(p.v)} net</b>${esc(p.t||p.l)}${ma&&i>=ma-1?`<br>Son ${ma} ort. ${f2(V[i])}`:""}`,id:p.id})),go)}
function bars(el,{pts,mean,color="var(--blue)",go,fmt=hm,step=120,unit=v=>v/60+" sa"},W,H){const l=4,r=40,t=14,b=26;const mx=Math.max(step*2,...pts.map(p=>p.v));const st=[1,2,3,5,10].map(x=>x*step).find(s=>mx/s<=4)||step*10,hi=Math.ceil(mx/st)*st;const bw=(W-l-r)/pts.length,Y=v=>t+(1-v/hi)*(H-t-b);let g="";
  for(let v=0;v<=hi;v+=st)g+=`<line x1="${l}" x2="${W-r}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)" stroke-width=".7"/><text x="${W-r+7}" y="${Y(v)+4}">${unit(v)}</text>`;
  const w=Math.min(26,Math.max(2,bw*.68));pts.forEach((p,i)=>{const x=l+i*bw+(bw-w)/2,h=H-b-Y(p.v),q=Math.min(5,w/2,h);if(p.v)g+=`<path data-p d="M${x} ${H-b}V${H-b-h+q}Q${x} ${H-b-h} ${x+q} ${H-b-h}H${x+w-q}Q${x+w} ${H-b-h} ${x+w} ${H-b-h+q}V${H-b}Z" fill="${p.c||color}" style="opacity:${p.f?.45:1}"/>`;else g+=`<path data-p d=""/>`;if(p.l&&(pts.some(q=>!q.l)||(pts.length-1-i)%Math.ceil((Math.max(...pts.map(q=>q.l.length))*7+4)/bw)===0))g+=`<text x="${x+w/2}" y="${H-6}" text-anchor="middle">${esc(p.l)}</text>`});
  if(mean)g+=`<line x1="${l}" x2="${W-r}" y1="${Y(mean)}" y2="${Y(mean)}" stroke="var(--green)" stroke-width="2"/>`;
  el.innerHTML=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Çubuk grafik">${g}</svg>`;hover(el,pts.map((p,i)=>({x:l+i*bw+bw/2,y:Y(p.v),h:`<b>${fmt(p.v)}</b>${esc(p.t)}`,id:p.id})),go)}
/* kaydırılıp yakınlaştırılan tuval */
const PZ={};
function panzoom(el,key,box,tap){const svg=el.querySelector("svg");const fit=()=>{const r=el.clientWidth/el.clientHeight;let{x,y,w,h}=box;const p=Math.max(w,h)*.05;x-=p;y-=p;w+=2*p;h+=2*p;if(w/h<r){const n=h*r;x-=(n-w)/2;w=n}else{const n=w/r;y-=(n-h)/2;h=n}PZ[key]={x,y,w,h};ap()};const ap=()=>{const v=PZ[key];svg.setAttribute("viewBox",`${v.x} ${v.y} ${v.w} ${v.h}`)};
  const zoom=(f,cx,cy)=>{const v=PZ[key],r=el.getBoundingClientRect(),u=(cx??r.width/2)/r.width,w=(cy??r.height/2)/r.height;const nw=Math.min(box.w*4,Math.max(120,v.w/f)),k=nw/v.w;v.x+=v.w*u*(1-k);v.y+=v.h*w*(1-k);v.w*=k;v.h*=k;ap()};
  PZ[key]?ap():fit();const P=new Map();let mv=0,pd=0;
  el.onpointerdown=e=>{if(e.target.closest(".zm"))return;P.set(e.pointerId,[e.clientX,e.clientY]);if(P.size===1){mv=0;el._t=e.target}try{el.setPointerCapture(e.pointerId)}catch(x){}if(P.size===2){const[a,b]=[...P.values()];pd=Math.hypot(a[0]-b[0],a[1]-b[1]);mv=99}};
  el.onpointermove=e=>{const o=P.get(e.pointerId);if(!o)return;const v=PZ[key],r=el.getBoundingClientRect();if(P.size===1){const dx=e.clientX-o[0],dy=e.clientY-o[1];mv+=Math.abs(dx)+Math.abs(dy);if(mv>5){v.x-=dx*v.w/r.width;v.y-=dy*v.h/r.height;ap()}}P.set(e.pointerId,[e.clientX,e.clientY]);if(P.size===2){const[a,b]=[...P.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);zoom(d/pd,(a[0]+b[0])/2-r.left,(a[1]+b[1])/2-r.top);pd=d}};
  el.onpointerup=el.onpointercancel=e=>{if(!P.delete(e.pointerId))return;if(e.type==="pointerup"&&mv<=5&&!P.size)tap(el._t)};
  el.addEventListener("wheel",e=>{e.preventDefault();const r=el.getBoundingClientRect();if(e.ctrlKey||e.metaKey||Math.abs(e.deltaY)>=50&&!e.deltaX)zoom(e.deltaY<0?1.14:1/1.14,e.clientX-r.left,e.clientY-r.top);else{const v=PZ[key];v.x+=e.deltaX*v.w/r.width;v.y+=e.deltaY*v.h/r.height;ap()}},{passive:false});
  el.querySelector(".zm").onclick=e=>{const b=e.target.closest("button");if(b)b.dataset.z==="0"?fit():zoom(+b.dataset.z)}}
const zmB=`<div class="zm"><button type="button" data-z=".77" aria-label="Uzaklaştır">${ic("minus")}</button><button type="button" data-z="0" aria-label="Sığdır">${ic("fit")}</button><button type="button" data-z="1.3" aria-label="Yakınlaştır">${ic("plus")}</button></div>`;
