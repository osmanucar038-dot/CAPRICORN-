// CORPUS ajanda ayrıştırıcı — sayfada da aynı kod kullanılır
function parseItem(raw){
  const L=raw.trim();const l=L.toLocaleLowerCase("tr").replace(/paragtaf/g,"paragraf");
  const it={raw:L,tur:"soru",s:"",d:"",soru:0,dk:0,sure:0,brans:0,sonuc:""};
  const toMin=(t)=>{let m=0;const sa=t.match(/(\d+(?:[.,]\d+)?)\s*saat/);if(sa){const v=sa[1].replace(",",".");if(/\.\d\d$/.test(v)&&!/\.5$/.test(v)){const[h,mm]=v.split(".");m+=+h*60+ +mm}else m+=parseFloat(v)*60}const dk=t.match(/(\d+)\s*(dk|dakika)/);if(dk)m+=+dk[1];return Math.round(m)};
  // parantez içi
  const par=[...l.matchAll(/\(([^)]*)\)/g)].map(x=>x[1]);let body=l.replace(/\([^)]*\)/g," ");
  const eq=body.match(/=\s*([\d.,]+\s*net)/);if(eq){par.push(eq[1]);body=body.replace(eq[0]," ")}
  if(/\bfull\b/.test(body)){par.push("full");body=body.replace(/\bfull\b/g," ")}
  if(/deneme/.test(l)&&!/analiz/.test(l)){it.tur="deneme";const sq=l.match(/(\d+)\s*soru/)||l.match(/^(\d+)/);it.soru=sq?+sq[1]:0;it.s=/ayt/.test(l)?"AYT":"TYT";it.sonuc=par.join(" ");const nm=L.match(/\(([^)]*)\)/);it.ad=nm?nm[1]:"";return it}
  if(/koçluk/.test(l)){it.tur="koçluk";it.dk=toMin(l)||0;it.sonuc=par.join(" ");return it}
  if(/analiz/.test(l)){it.tur="analiz";it.dk=toMin(l);return it}
  if(/ajanda|program düzenleme/.test(l)){it.tur="planlama";it.dk=toMin(l);return it}
  if(/offday|diş|hastalık|gezisi|maç/.test(l)&&!/\d+\s*(tyt|ayt|geo|paragraf)/.test(l)){it.tur="not";return it}
  // ders
  const D=[[/paragraf/,"Paragraf"],[/problem/,"Problem"],[/sosyal/,"Sosyal"],[/geo/,"Geometri"],[/mat/,"Matematik"],[/fiz/,"Fizik"],[/kim/,"Kimya"],[/bio|biyo/,"Biyoloji"],[/türk/,"Türkçe"],[/coğ/,"Coğrafya"]];
  for(const[r,n]of D)if(r.test(body)){it.d=n;break}
  it.s=/ayt/.test(body)?"AYT":/tyt/.test(body)?"TYT":"";
  if(!it.s&&["Paragraf","Problem","Sosyal","Türkçe","Coğrafya"].includes(it.d))it.s="TYT";
  if(!it.d){it.tur="diğer"}
  // + kısmı: süre mi branş mı
  let main=body,plus="";const pi=body.indexOf("+");if(pi>=0){main=body.slice(0,pi);plus=body.slice(pi+1)}
  if(plus){if(/dk|saat|dakika/.test(plus))it.dk+=toMin(plus);else{const n=plus.match(/(\d+)/);if(n){it.brans=+n[1];it.sonuc=par.join(" ").trim()}}}
  // ana kısım
  const m1=main.match(/(\d+)\s*(dk|dakika)\s*(\d+)\s*soru/);
  if(m1){it.dk+=+m1[1];it.soru=+m1[3]}
  else{
    if(/saat/.test(main)||/\d+\s*(dk|dakika)/.test(main)){it.dk+=toMin(main);const rest=main.replace(/\d+(?:[.,]\d+)?\s*(saat|dk|dakika)/g,"");const n=rest.match(/(\d+)/);if(n)it.soru=+n[1]}
    else{const n=main.match(/(\d+)/);if(n)it.soru=+n[1]}
  }
  // parantezler: süre / sonuç
  for(const p of par){if(it.brans&&!/dk|saat/.test(p))continue;if(/dk|saat/.test(p)){it.sure+=toMin(p);const r=p.replace(/\d+(?:[.,]\d+)?\s*(saat|dk|dakika)/g,"").trim();if(r)it.sonuc=(it.sonuc+" "+r).trim()}else it.sonuc=(it.sonuc+" "+p).trim()}
  if(/tarama/.test(l)){it.brans=0;it.sonuc=par.join(" ");it.soru=40}
  if(it.tur==="soru"&&!it.soru&&it.brans)it.tur="branş";
  else if(it.soru===0&&it.dk>0&&it.tur==="soru")it.tur="konu";
  if(it.sonuc)it.sonuc=it.sonuc.replace(/\b(\d+)([ybn])\b/g,(m,a,b)=>a+b.toUpperCase()).replace(/\bfull\b/,"Full").replace(/\bnet\b/,"net");
  return it;
}
// ref: bugünün tarihi. Başlıkta yıl yazmıyorsa, ref'ten en çok bir hafta ileri olabilen en yakın yıl seçilir.
function parseAgenda(txt,ref){
  const lim=ref?new Date(new Date(ref+"T12:00:00Z").getTime()+7*864e5).toISOString().slice(0,10):"",p2=n=>String(n).padStart(2,"0");
  const MON={ocak:1,şubat:2,mart:3,nisan:4,mayıs:5,haziran:6,temmuz:7,ağustos:8,eylül:9,ekim:10,kasım:11,aralık:12};
  const days=[];let cur=null;
  for(const raw of txt.split(/\r?\n/)){
    const line=raw.trim();if(!line){continue}
    const l=line.toLocaleLowerCase("tr");
    if(/^(ocak|şubat|mart|nisan|mayıs|haziran|temmuz|ağustos|eylül|ekim|kasım|aralık)\s*\d{2}:?$/.test(l))continue;
    const dm=l.match(/^(\d{1,2})(?:-(\d{1,2}))?(?:-(\d{1,2}))?\s+(ocak|şubat|mart|nisan|mayıs|haziran|temmuz|ağustos|eylül|ekim|kasım|aralık)(?:\s+\d{4})?(?:\s+\S+)?\s*:?\s*(\(.*\))?\s*:?$/);
    if(dm){const mo=MON[dm[4]];const yw=l.match(/\s(20\d{2})\b/),y0=lim?+lim.slice(0,4):2026,yr=yw?+yw[1]:lim?(`${y0}-${p2(mo)}-${p2(+dm[1])}`>lim?y0-1:y0):mo<9?2027:2026;const ds=[dm[1],dm[2],dm[3]].filter(Boolean);
      ds.forEach((d,i)=>{const day={date:`${yr}-${String(mo).padStart(2,"0")}-${String(+d).padStart(2,"0")}`,lines:[],items:[],min:null,soruTop:null,videoTop:null,off:false,note:""};if(dm[5]&&/offday/.test(dm[5]))day.off=true;days.push(day)});
      cur=days.slice(-ds.length);continue}
    if(!cur)continue;
    cur.forEach(c=>c.lines.push(line));
    // gün toplam süresi
    if(/^\d+(?:[.,]\d+)?\s*saat(\s*\d+\s*(dk|dakika))?(\s*\(.*\))?\s*$/.test(l)||/^saat dakika/.test(l)){
      if(/bilinmiyor/.test(l)){cur.forEach(c=>c.min=null);continue}
      const it=parseItem(line.replace(/\(.*\)/,""));cur.forEach(c=>{c.min=it.dk||0;if(/offday/.test(l))c.off=true;if(/rekor/.test(l))c.note="Yeni rekor"});continue}
    // soru/video özeti
    const sm=l.match(/^(\d+)\s*soru\s*[,+]?\s*(\d+)?\s*(dk|dakika)?/);
    if(sm&&!/tyt|ayt|deneme/.test(l)){cur.forEach(c=>{c.soruTop=+sm[1];c.videoTop=sm[2]?+sm[2]:0});continue}
    const it=parseItem(line);
    if(it.tur==="not"){cur.forEach(c=>{c.note=(c.note?c.note+" · ":"")+line;if(/offday/i.test(line)||/hastalık|gezisi|çekimi/i.test(line))c.off=true});continue}
    cur.forEach(c=>c.items.push(it));
  }
  // toplam soruyu yoksa hesapla
  for(const d of days){d.soruCalc=d.items.reduce((a,i)=>a+(i.soru||0)+(i.brans||0),0);d.dkCalc=d.items.filter(i=>i.tur!=="planlama").reduce((a,i)=>a+(i.dk||0),0)}
  return days;
}
