/* Capricorn ekleri: öncelik listesi, hata kodları, genel arama */

/* Öncelik: son 3 genel denemede kaçan soru sayısı esas alınır, eski denemeler ve branşlar az sayılır.
   "Çalışmıyorum" işaretli konular listeye girmez. */
function priority(sc) {
  const last = exOf(sc).slice(-3).map(e => e.id);
  return agg(sc).filter(g => g.t?.s !== "Çalışmıyorum").map(g => {
    const recent = g.rows.filter(r => last.includes(r.e.id));
    const open = r => (r.m.calisma || CAL[0]) === CAL[0];
    const q = sum(recent, r => r.m.adet), seen = new Set(recent.map(r => r.e.id)).size;
    const rest = sum(g.rows.filter(r => !last.includes(r.e.id) && open(r)), r => r.m.adet);
    const claim = g.t?.s === "Biliyorum" && seen >= 2;
    return { ...g, q, seen, of: last.length, claim, score: q + rest * 0.25 + (claim ? 1 : 0) };
  }).filter(g => g.q > 0).sort((a, b) => b.score - a.score);
}
/* durum, son yanlıştan sonra mı işaretlendi? Öyleyse konu kapanmış olabilir ama henüz sınanmamıştır */
const after = g => g.t?.u && g.rows.every(r => !r.e.date || r.e.date <= g.t.u);
const prioWhy = g => `son ${g.of} denemenin ${["", "1'inde", "2'sinde", "3'ünde"][g.seen]}`;
function vOncelik(sc) {
  const L = priority(sc), C = L.filter(g => g.claim), R = L.filter(g => !g.claim).slice(0, 12);
  if (!L.length) return `<div class="card">${emp("check", "Öncelik yok", "Genel deneme eklendikçe burada sıralanır.")}</div>`;
  const line = g => row({
    i: `<i class="dot" style="--d:${g.t?.s ? STC[sidx(g.t)] : "var(--c3)"}"></i>`, t: esc(g.grup),
    s: `${esc(g.ders)} · ${prioWhy(g)}`, v: `<b>${g.q}</b>`, a: "topic~" + tk(sc, g.ders, g.grup)
  });
  return (C.length ? lst("Biliyorum işaretli, sınanmalı", C.map(line), "Bu konular son denemelerde birden çok kez kaçtı. Soru çözerek doğrula, yanlış çıkarsa durumunu değiştir.") : "") +
    (R.length ? lst("Sıradaki konular", R.map(line), "Son 3 genel deneme esas alınır. Çalışmıyorum dediğin konular girmez.") : "");
}
/* Bugün ekranı için en üstteki üç konu */
function prioCard() {
  const L = ["TYT", "AYT"].flatMap(sc => priority(sc).slice(0, 3)).sort((a, b) => b.score - a.score).slice(0, 3);
  return L.length ? lst("Öncelikli konular", L.map(g => row({
    t: esc(g.grup), s: `${g.sc} ${esc(g.ders)} · ${g.claim ? (after(g) ? "Biliyorum işaretli, sınanmalı" : "Biliyorum işaretli, yine kaçtı") : prioWhy(g)}`,
    v: `<b>${g.q}</b>`, a: "topic~" + tk(g.sc, g.ders, g.grup)
  })), "", `<button class="lk" data-a="goprio">Tümü</button>`) : "";
}
A.goprio = () => { S.kMode = "oncelik"; if (S.view === "konu") render(); else location.hash = "konu"; };

/* Hata kodu dağılımı */
function hkCard(L) {
  const n = HK.map(h => sum(L.flatMap(e => e.mistakes).filter(m => m.hk === h[0]), m => m.adet)), t = sum(n), all = sum(L, exMiss);
  if (!t) return "";
  return `<section class="card"><p class="cap">Neden kaçtı?<span class="fn">${t}/${all} soru kodlu</span></p><div class="gl">${HK.map((h, i) => n[i] ? `<div><p>${h[1]}<span class="mut">${n[i]}</span></p><div class="bar"><i style="width:${n[i] / Math.max(...n) * 100}%"></i></div></div>` : "").join("")}</div></section>`;
}

/* Genel arama: konu, yanlış, deneme, ajanda, plan, defter */
const low = s => String(s ?? "").toLocaleLowerCase("tr");
function find(q) {
  const w = low(q).split(/\s+/).filter(Boolean), hit = s => { const l = low(s); return w.every(x => l.includes(x)); };
  const T = ["TYT", "AYT"].flatMap(sc => agg(sc).filter(g => hit(`${sc} ${g.ders} ${g.grup} ${g.t?.n || ""}`))
    .map(g => row({ t: esc(g.grup), s: `${sc} ${esc(g.ders)}${g.t?.s ? " · " + g.t.s : ""}`, v: `<b>${g.tot}</b>`, a: "topic~" + tk(sc, g.ders, g.grup) })));
  const X = S.exams.filter(e => hit(`${label(e)} ${e.publisher || ""} ${e.note || ""} ${fdL(e.date)}`)).sort((a, b) => byDate(b, a))
    .map(e => row({ t: esc(exName(e)), s: rel(e.date) || "Tarih yok", v: `<b>${f2(exNet(e))}</b>`, a: "exam~" + e.id }));
  const M = [...S.exams].sort((a, b) => byDate(b, a)).flatMap(e => e.mistakes.map((m, i) => hit(`${m.ders} ${m.konu}`) ? missRow(e, m, i, 1) : "").filter(Boolean));
  const G = [...S.log].reverse().flatMap(d => (d.lines || []).filter(hit).map(l => row({ t: esc(l), s: rel(d.date), a: "goday~" + d.date })));
  const D = S.defter.filter(d => hit(`${d.ders} ${d.konu} ${d.grup} ${d.kaynak} ${d.not}`)).map(d => row({ t: esc(d.konu || d.grup || "Soru"), s: esc(d.ders), a: "dfed~" + d.id }));
  return [["Konular", T], ["Denemeler", X], ["Yanlışlar", M], ["Ajanda", G], ["Defter", D]].filter(x => x[1].length)
    .map(([n, L]) => lst(`${n} · ${L.length}`, L.slice(0, 8))).join("") || emp("search", "Sonuç yok", "Başka bir kelime dene.");
}
A.search = () => sheet({
  title: "Ara", cls: "full",
  body: `<label class="sf">${ic("search")}<input id="gq" type="search" placeholder="Konu, deneme, ajanda" aria-label="Ara"></label><div id="gr"></div>`,
  mount: s => { const i = s.q("#gq"), r = s.q("#gr"); i.oninput = () => { r.innerHTML = i.value.trim().length > 1 ? find(i.value) : ""; }; i.focus(); }
});
A.goday = d => { document.querySelectorAll("dialog[open]").forEach(x => x.close()); S.sel = d; S.mon = d.slice(0, 7); S.aj = "gun"; if (S.view === "ajanda") render(); else location.hash = "ajanda"; };

/* Planın toplam süresi ve gerçek ortalama */
const planMin = B => sum(B, b => duMin(b.is));
function planNote(B) {
  const t = planMin(B), L = S.log.filter(d => d.min).slice(-14), a = avg(L.map(d => d.min)), no = B.filter(b => !duMin(b.is)).length;
  if (!t) return "";
  return `Plan ${hm(t)}${no ? `, ${no} blokta süre yok` : ""}.${L.length ? ` Son ${L.length} çalışma gününün ortalaması ${hm(a)}.` : ""}${L.length && t > a * 1.25 ? " Sığmayabilir, önemli olanı üste al." : ""}`;
}
