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
  const n = HK.map(h => sum(L.flatMap(e => e.mistakes).filter(m => m.hk === h[0]), m => m.adet)), t = sum(n), all = sum(L, exMiss), rest = noHk(L).length;
  if (!all) return "";
  return `<section class="card"><p class="cap">Neden kaçtı?<span class="fn">${t}/${all} soru kodlu</span></p>${t ? `<div class="gl">${HK.map((h, i) => n[i] ? `<div><p>${h[1]}<span class="mut">${n[i]}</span></p><div class="bar"><i style="width:${n[i] / Math.max(...n) * 100}%"></i></div></div>` : "").join("")}</div>` : `<p class="mut">Yanlışları kodladıkça nedenler burada görünür.</p>`}${rest ? `<div class="bts" style="margin-top:14px"><button class="b" data-a="kodla~${L[0].kind}">Hızlı kodla<span class="mut">${rest}</span></button></div>` : ""}</section>`;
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
  return `Plan ${hm(t)}${no ? `, ${no} blokta süre yok` : ""}.${L.length ? ` Son ${L.length} çalışma gününün ortalaması ${hm(a)}.` : ""}${planFits(B) ? "" : " Sığmayabilir."}`;
}

/* Emek ve kayıp: son 30 günde çözülen soru ile son 3 TYT ve 3 AYT'de kaçan soru yan yana */
const EK = [["Türkçe", ["Türkçe"], ["Türkçe"]], ["Matematik", ["Problem", "TYT Matematik", "AYT Matematik"], ["Matematik"]], ["Geometri", ["Geometri"], ["Geometri"]],
  ["Fizik", ["TYT Fizik", "AYT Fizik"], ["Fizik"]], ["Kimya", ["TYT Kimya", "AYT Kimya"], ["Kimya"]], ["Biyoloji", ["TYT Biyoloji", "AYT Biyoloji"], ["Biyoloji"]],
  ["Coğrafya", ["Coğrafya"], ["Coğrafya"]], ["Tarih, Felsefe, Din", ["Sosyal"], ["Tarih", "Felsefe", "Din Kültürü"]]];
function effort() {
  const last = S.log.filter(d => d.min).at(-1)?.date || today(), from = addD(last, -29), q = {};
  S.log.filter(d => d.date >= from).forEach(d => (d.items || []).forEach(i => { const k = trk(i); if (k >= 0) q[TR[k].n] = (q[TR[k].n] || 0) + iSoru(i); }));
  const X = ["TYT", "AYT"].flatMap(k => exOf(k).slice(-3)).flatMap(e => e.scores);
  return EK.map(([n, t, d]) => { const s = X.filter(x => d.includes(x.ders)); return { n, q: sum(t, x => q[x]), miss: sum(s, x => (+x.y || 0) + (+x.b || 0)), of: sum(s, x => x.soru) }; });
}
function effortCard() {
  const L = effort(), T = sum(L, x => x.q), M = sum(L, x => x.miss);
  if (!T || !M) return "";
  const n = k => Math.min(3, exOf(k).length);
  const low = L.filter(x => x.miss / M > 0.1 && x.miss / M > x.q / T * 1.8).sort((a, b) => b.miss / M - a.miss / M);
  return `<section class="card"><p class="cap">Emek ve kayıp<span class="fn">son 30 gün</span></p><div class="ekw" tabindex="0" role="group" aria-label="Emek ve kayıp tablosu"><table class="ek"><thead><tr><th scope="col">Ders</th><th scope="col">Çözülen</th><th scope="col">Kaçan</th></tr></thead><tbody>${[...L].sort((a, b) => b.miss - a.miss).map(x => `<tr><th scope="row">${x.n}</th><td>${nf(x.q)}<small>%${Math.round(x.q / T * 100)}</small></td><td>${x.miss}<small>/ ${x.of}</small></td></tr>`).join("")}</tbody></table></div><p class="fn" style="margin-top:12px">${low.length ? `Kayıptaki payı, çözülen sorudaki payından belirgin yüksek: ${low.map(x => x.n).join(", ")}. ` : ""}Kaçan, son ${n("TYT")} TYT ve son ${n("AYT")} AYT'deki yanlış ve boş sayısıdır.</p></section>`;
}

/* Sohbete yapıştırılacak durum raporu */
function report() {
  const w = week(wkS(today())), g = gaps().list.filter(x => x.late), L = [`Durum raporu, ${fdL(today())}. ${yksTxt() || "YKS bitti"}.`];
  for (const k of ["TYT", "AYT"]) {
    const X = exOf(k).slice(-5); if (!X.length) continue;
    L.push("", `${k} netleri: ${X.map(e => `${e.name} ${f2(exNet(e))}`).join(", ")}${goalT(k) ? `. Hedef ${f1(goalT(k))}` : ""}`);
    L.push(`Son ${Math.min(3, X.length)} deneme ortalaması: ${TPL[k].map(([d, n]) => [d, n, lastAvg(k, d)]).filter(x => x[2] != null).map(([d, n, v]) => `${d} ${f2(v)}/${n}`).join(", ")}`);
    const kn = knownLoss(k); if (kn?.add >= 0.5) L.push(`Biliyorum denen konulardan giden: deneme başına ${f2(kn.add)} net`);
    const P = priority(k).slice(0, 6); if (P.length) L.push("Öncelikli konular:", ...P.map(p => `- ${p.ders}, ${p.grup}: ${p.q} soru, ${prioWhy(p)}${p.t?.s ? `, ${p.t.s}` : ""}`));
  }
  const M = S.exams.filter(e => e.date && diffD(today(), e.date) <= 30).flatMap(e => e.mistakes).filter(m => m.hk);
  if (M.length) L.push("", `Son 30 günde kaçma nedenleri: ${HK.map(h => [h[1], sum(M.filter(m => m.hk === h[0]), m => +m.adet || 0)]).filter(x => x[1]).sort((a, b) => b[1] - a[1]).map(x => `${x[0]} ${x[1]}`).join(", ")}`);
  L.push("", `Bu hafta: ${hm(w.min)}, ${nf(w.soru)} soru, ${w.work} çalışma günü`);
  if (g.length) L.push(`Atlanan: ${g.map(x => `${x.n} ${x.gap} gün`).join(", ")}`);
  L.push(`Son 30 gün çözülen / son denemelerde kaçan: ${effort().map(x => `${x.n} ${nf(x.q)} / ${x.miss}`).join("; ")}`);
  return L.join("\n");
}
A.report = () => copy(report());

/* Planı kur: önce bekleyen tekrar, sonra atlanan dersler ve en çok kaçan konular dönüşümlü. Verilen süreyi aşmaz. */
const pDers = g => g.ders === "Türkçe" ? (/paragraf/i.test(g.grup) ? "Türkçe / Paragraf" : "Dil bilgisi") : g.ders === "Geometri" || g.ders === "Coğrafya" ? g.ders
  : ["Tarih", "Felsefe", "Din Kültürü"].includes(g.ders) ? "Sosyal branş" : /^problem/i.test(g.grup) ? "Problem" : `${g.sc} ${g.ders}`;
const duTxt = m => m % 60 === 0 ? `${m / 60} sa` : m === 90 ? "1,5 sa" : `${m} dk`;
function autoPlan(min, t = today()) {
  const out = [], used = {}; let left = min;
  const add = (ders, is, m) => { if (left < 20 || used[ders]) return false; m = m > left ? Math.floor(left / 15) * 15 : m; if (m < 20) return false; used[ders] = 1; left -= m; out.push({ id: uid(), ders, is: `${is} (${duTxt(m)})`, done: false }); return true; };
  const due = S.defter.filter(q => !q.done && q.next && q.next <= t).length;
  if (due) add("Defter tekrarı", `${due} soru`, Math.min(60, Math.max(20, Math.ceil(due * 4 / 15) * 15)));
  const G = gaps().list.filter(g => g.late).sort((a, b) => b.gap - a.gap).map(g => {
    const x = TR.find(r => r.n === g.n), p = [...S.plans].sort((a, b) => b.date.localeCompare(a.date)).flatMap(p => p.blocks || []).find(b => x.p.includes(b.ders));
    return [p?.ders || x.p[0], p ? splitT(p.is)[0] : "Kısa tekrar ve test", 45];
  });
  const P = ["TYT", "AYT"].flatMap(sc => priority(sc)).sort((a, b) => b.score - a.score).map(g => {
    const n = g.grup.replace(/\s*\(.*\)/, ""), s = g.t?.s;
    return [pDers(g), g.claim || s === "Biliyorum" ? `${n}: soru çöz, süre tut` : s === "Bilmiyorum" ? `${n}: konu, sonra 1 test` : `${n}: eksiği kapat, 1 test`, 60];
  });
  const f = fhSt(fhList("hepsi"));
  while ((G.length || P.length) && left >= 20) { if (P.length) while (P.length && !add(...P.shift())); if (G.length) while (G.length && !add(...G.shift())); }
  if (f.t > f.d) add("Fetih testi", `${Math.min(3, f.t - f.d)} yanlış için konu testi`, 30);
  return out;
}

/* Deneme sonucunu fotoğraftan oku. Okunan değerler forma yazılır, kaydetmek kullanıcıya kalır. */
const EXA = { "din": "Din Kültürü", "din kültürü ve ahlak bilgisi": "Din Kültürü", "temel matematik": "Matematik", "tarih-1": "Tarih", "coğrafya-1": "Coğrafya" };
function mergeExam(E, j) {
  const N = x => Number.isInteger(+x) && x !== "" && x != null && +x >= 0 ? +x : null;
  const D = d => { const l = low(d).trim(), a = EXA[l] || d; return E.scores.find(s => low(s.ders) === low(a).trim()); };
  let ok = 0; const skip = [];
  for (const r of j.scores || []) {
    const s = D(r.ders); if (!s) { skip.push(String(r.ders)); continue; }
    let d = N(r.d), y = N(r.y), b = N(r.b);
    if (y == null && b == null && d == null) continue;
    y ??= 0; if (b == null) b = d == null ? 0 : Math.max(0, s.soru - d - y); d ??= Math.max(0, s.soru - y - b);
    if (d + y + b !== +s.soru) { skip.push(s.ders); continue; }
    Object.assign(s, { d, y, b }); ok++;
  }
  const known = [...new Set(S.exams.flatMap(e => e.mistakes.map(m => m.ders + "|" + m.grup)))];
  let mis = 0;
  for (const m of j.mistakes || []) {
    const s = D(m.ders), konu = String(m.konu || "").trim().slice(0, 160); if (!s || !konu) continue;
    const g = String(m.grup || "").trim(), hit = known.find(k => low(k) === low(s.ders + "|" + g));
    const durum = m.durum === "Boş" ? "Boş" : "Yanlış";
    if (E.mistakes.some(x => x.ders === s.ders && low(x.konu) === low(konu) && x.durum === durum)) continue;
    E.mistakes.push({ ders: s.ders, grup: hit ? hit.slice(s.ders.length + 1) : g || konu, konu, tip: "", durum, adet: Math.min(20, N(m.adet) || 1), calisma: CAL[0] }); mis++;
  }
  if (E.isNew && E.kind !== "BRANS") { if (!E.name && j.name) E.name = String(j.name).slice(0, 80); if (!E.publisher && j.publisher) E.publisher = String(j.publisher).slice(0, 60); }
  return { ok, mis, skip };
}
async function readExam(files, E) {
  const sm = await claude.use("sample"); if (!sm) throw Error("yok");
  const G = [...new Set(S.exams.flatMap(e => e.mistakes.map(m => m.ders + ": " + m.grup)))].sort().join("\n");
  const images = []; for (const f of files.slice(0, 6)) images.push(await shrink(f, 2400));
  const t = (await sm(`Görseller bir ${E.kind === "BRANS" ? "branş" : E.kind} deneme sınavının öğrenci sonuç karnesi. Yalnız görselde yazanı oku, tahmin etme. Okuyamadığın sayıya null yaz.
Dersler ve soru sayıları: ${E.scores.map(s => `${s.ders} ${s.soru}`).join(", ")}. Karnede Matematik ve Geometri birleşikse ve ayrımı görünmüyorsa ikisini de null bırak.
Sadece JSON döndür, başka metin yazma:
{"name":"deneme adı","publisher":"yayın","scores":[{"ders":"yukarıdaki adlardan biri","d":0,"y":0,"b":0}],"mistakes":[{"ders":"yukarıdaki adlardan biri","konu":"karnede yazan kazanım ya da konu","grup":"aşağıdaki listeden en uygun grup, uymuyorsa boş","durum":"Yanlış ya da Boş","adet":1}]}
mistakes yalnız yanlış ve boş soruların konularıdır. Karnede konu dökümü yoksa boş dizi bırak.
Konu grupları:
${G}`, { images, modelTier: "default" })).text;
  return mergeExam(E, JSON.parse(t.slice(t.indexOf("{"), t.lastIndexOf("}") + 1)));
}

/* 2027-YKS başvurusu. Kaynak: ÖSYM 2027 Yılı Sınav Takvimi (osym.gov.tr) */
const BAS = { a: "2027-02-04", b: "2027-03-02", ga: "2027-03-16", gb: "2027-03-18" };
function basvuru() {
  const t = today(); if (S.app.basvuru || t < addD(BAS.a, -7) || t > BAS.gb) return "";
  const kal = d => { const n = diffD(d, t); return n === 0 ? "bugün" : n === 1 ? "yarın" : `${n} gün sonra`; };
  const s = t < BAS.a ? `${fdL(BAS.a)}'ta açılıyor, ${kal(BAS.a)}` : t <= BAS.b ? `Son gün ${fdL(BAS.b)}, ${kal(BAS.b)}` : t < BAS.ga ? `Süre bitti. Geç başvuru ${fdL(BAS.ga)}, ${kal(BAS.ga)}` : `Geç başvurunun son günü ${fdL(BAS.gb)}, ${kal(BAS.gb)}`;
  return row({ i: si("flag", t > BAS.b || t >= addD(BAS.b, -5) ? "red" : "blue"), t: "YKS başvurusu", s, a: "basvuru" });
}
A.basvuru = () => sheet({
  title: "YKS başvurusu",
  body: lst("", [["Başvuru", "4 Şubat – 2 Mart"], ["Geç başvuru", "16 – 18 Mart"], ["TYT", "19 Haziran"], ["AYT", "20 Haziran"], ["Sonuç", "21 Temmuz"]].map(([a, b]) => row({ t: a, v: b })), "ÖSYM 2027 sınav takvimi. Tarihler değişebilir, başvurmadan önce osym.gov.tr'ye bak.") + `<button class="b p w l" style="margin-top:16px" data-ok>${S.app.basvuru ? "Başvuru yapıldı" : "Başvurdum"}</button>`,
  mount: s => { const b = s.q("[data-ok]"); if (S.app.basvuru) b.disabled = true; b.onclick = async () => { if (await appSet({ basvuru: today() }, "Kaydedildi, artık hatırlatmaz")) s.close(); }; }
});

/* sayaç açıkken ekran kapanmasın */
let WL = null;
async function awake(on) { try { if (on && !WL) { WL = await navigator.wakeLock.request("screen"); WL.addEventListener("release", () => WL = null); } else if (!on && WL) { await WL.release(); WL = null; } } catch (e) { WL = null; } }
document.addEventListener("visibilitychange", () => { if (!document.hidden && TM?.on && document.querySelector(".tmr")) awake(true); });

/* Hızlı kodla: kodsuz yanlışlar sırayla gelir, tek dokunuş kaydeder ve geçer */
const noHk = L => [...L].sort((a, b) => byDate(b, a)).flatMap(e => e.mistakes.map((m, i) => [e.id, i, m]).filter(x => !x[2].hk));
A.kodla = key => {
  const L = S.exams.filter(e => key === "TYT" || key === "AYT" ? e.kind === key : e.id === key), Qk = noHk(L).map(x => [x[0], x[1]]); let i = 0, n = 0;
  const s = sheet({ title: "Neden kaçtı?", cls: "full", body: "" });
  const at = () => { const e = Qk[i] && S.exams.find(x => x.id === Qk[i][0]); return [e, e?.mistakes[Qk[i][1]]]; };
  const draw = () => { paint(); if (!s.contains(document.activeElement)) s.focus(); };
  const paint = () => {
    const [e, m] = at(); if (!m) return s.set(emp("check", Qk.length ? "Liste bitti" : "Kodsuz yanlış yok", n ? `${n} yanlış kodlandı.` : "", `${i ? `<button class="b" data-g="-1">Geri</button> ` : ""}<button class="b p" data-g="x">Tamam</button>`));
    s.set(`<p class="fn" style="text-align:center">${i + 1}/${Qk.length}</p><div class="bar" style="margin:8px 0 18px"><i style="width:${i / Qk.length * 100}%"></i></div><div class="hd"><h2>${esc(m.konu || m.grup)}</h2><p>${esc([m.ders, m.grup !== m.konu ? m.grup : "", label(e).replace("BRANS ", ""), m.durum].filter(Boolean).join(" · "))}</p></div><div class="kd" style="margin-top:16px">${HK.map(([k, l, c]) => `<button type="button" data-h="${k}" style="--d:${c}" aria-pressed="${m.hk === k}"><b>${k}</b><span style="flex:1">${l}</span></button>`).join("")}</div><div class="bts" style="margin-top:16px"><button class="b l" style="flex:1" data-g="-1" ${i ? "" : "disabled"}>Geri</button><button class="b l" style="flex:1" data-g="1">Geç</button></div>`);
  };
  const code = async k => { const [e, m] = at(); if (!m) return; const p = Qk[i], had = m.hk; const w = exSave(p[0], x => { x.mistakes[p[1]].hk = k; }); if (!had) n++; i++; draw(); if (!await w) { if (!had) n--; i = Qk.indexOf(p); draw(); } };
  s.body.onclick = ev => { const D = ev.target.closest("button")?.dataset; if (!D) return; if (D.h) code(D.h); else if (D.g === "x") s.close(); else if (D.g) { i = Math.max(0, i + +D.g); draw(); } };
  s.addEventListener("keydown", ev => { if (ev.repeat || ev.ctrlKey || ev.metaKey || ev.altKey) return; const k = HK[+ev.key - 1]?.[0] || HK.find(h => low(h[0]) === low(ev.key))?.[0]; if (k) { ev.preventDefault(); code(k); } else if (ev.key === "ArrowRight" || ev.key === "ArrowLeft") { i = Math.min(Qk.length, Math.max(0, i + (ev.key === "ArrowRight" ? 1 : -1))); draw(); } });
  draw();
};

/* klavye: / arama, n ekle, 1–5 sekmeler */
addEventListener("keydown", e => {
  if (e.metaKey || e.ctrlKey || e.altKey || !S.ready || document.querySelector("dialog[open]") || e.target.matches("input,textarea,select")) return;
  if (e.key === "/") { e.preventDefault(); A.search(); } else if (e.key === "n") { e.preventDefault(); A.add(); } else if (NAV[+e.key - 1]) location.hash = NAV[+e.key - 1][0];
});

/* Bildiğin konulardan giden net: yanlış 1,25, boş 1 net sayılır */
function knownLoss(k) {
  const L = exOf(k).slice(-3), D = {}; if (!L.length) return null;
  L.forEach(e => e.mistakes.forEach(m => { if (tget(k, m.ders, m.grup)?.s === "Biliyorum") D[m.ders] = (D[m.ders] || 0) + (+m.adet || 0) * (m.durum === "Yanlış" ? 1.25 : 1); }));
  const T = Object.entries(D).map(([d, v]) => [d, v / L.length]).sort((a, b) => b[1] - a[1]);
  return { n: L.length, now: avg(L.map(exNet)), add: sum(T, x => x[1]), T };
}
function knownCard(k) {
  const x = knownLoss(k); if (!x || x.add < 0.5) return "";
  return `<section class="card" style="margin-top:16px"><p class="cap">Bildiğin konulardan giden<span class="fn">son ${x.n} deneme</span></p><p style="font:700 28px/34px var(--round)">${f2(x.add)} <small class="mut" style="font:500 15px var(--font)">net, deneme başına</small></p><p class="mut" style="margin-top:4px">Biliyorum dediğin konular kaçmasaydı ortalaman ${f2(x.now)} yerine ${f2(x.now + x.add)} olurdu. En çok: ${x.T.slice(0, 3).map(([d, v]) => `${esc(d)} ${f2(v)}`).join(", ")}.</p></section>`;
}

/* Konu temposu: kalan konular, bitiş gününe göre haftada kaç konu eder. Son haftalar denemeye kalsın diye varsayılan bitiş sınavdan 7 hafta önce. */
const konuBit = () => S.app.bitis || addD(yks(), -49);
function paceCard() {
  const T = S.cfg.topics || {}, left = k => Object.entries(T).filter(([x, t]) => x.startsWith(k + "|") && ["Bilmiyorum", "Çalışıyorum", "Eksik var"].includes(t.s)).length;
  const a = left("TYT"), b = left("AYT"), n = a + b, d = diffD(konuBit(), today()); if (!n) return "";
  const w = d / 7, r = n / w, dn = Object.values(T).filter(t => t.s === "Biliyorum" && t.b && diffD(today(), t.b) < 28).length;
  const say = d <= 0 ? `Bitiş günü ${fdL(konuBit())} geçti.` : w < 1 ? `${fdL(konuBit())} için ${d} gün kaldı.` : r >= 1 ? `${fdL(konuBit())} için haftada ${f1(Math.ceil(r * 2) / 2)} konu gerekiyor.` : `${fdL(konuBit())} için ${Math.max(1, Math.floor(d / n))} günde bir konu yeter.`;
  return `<section class="card" style="margin-bottom:16px"><p class="cap">Kalan konu<button class="lk" data-a="dates">Tarih</button></p><p style="font:700 28px/34px var(--round)">${n} <small class="mut" style="font:500 15px var(--font)">${a} TYT, ${b} AYT</small></p><p class="mut" style="margin-top:4px">${say}${dn ? ` Son 4 haftada ${dn} konu bitti.` : ""}</p></section>`;
}

/* Deneme yorumu: yalnız kayıttaki sayılar gönderilir, yanıt denemeye kaydedilir */
function exPrompt(e) {
  const L = e.kind === "BRANS" ? brOf(e.series) : exOf(e.kind), p = L[L.findIndex(x => x.id === e.id) - 1], sc = e.kind === "AYT" ? "AYT" : "TYT", G = {};
  e.mistakes.forEach(m => { const k = m.ders + "|" + m.grup, g = G[k] ??= { y: 0, b: 0, hk: [] }; m.durum === "Yanlış" ? g.y += +m.adet || 0 : g.b += +m.adet || 0; if (m.hk) g.hk.push(HK.find(h => h[0] === m.hk)?.[1]); });
  const P = priority(sc), seen = k => P.find(g => g.ders + "|" + g.grup === k)?.seen || 0;
  return `Bir YKS öğrencisinin deneme sonucunu yorumla. Türkçe yaz, sen diye hitap et. En çok 110 kelime, kısa cümleler, başlık ve madde işareti yok. Önce bu denemenin en belirgin iki gerçeğini sayıyla söyle. Sonra bu haftaya iki somut iş ver, hangi konu ve ne yapılacağı açık olsun. "Çalışmıyorum" işaretli konuları önerme. Verilmeyen bir şeyi varsayma, övgü doldurma.
Deneme: ${label(e).replace("BRANS ", "")}, ${f2(exNet(e))} net, ${exQ(e)} soru.${p ? ` Önceki: ${exName(p)} ${f2(exNet(p))} net.` : ""}
Dersler: ${e.scores.map(s => `${s.ders} ${s.d}D ${s.y}Y ${s.b}B${p && dersNet(p, s.ders) != null ? ` (önceki net ${f2(dersNet(p, s.ders))})` : ""}`).join("; ")}
Kaçan konular: ${Object.entries(G).map(([k, g]) => { const [d, ...r] = k.split("|"), t = tget(sc, d, r.join("|")); return `${d}, ${r.join("|")}: ${g.y} yanlış ${g.b} boş, durum ${t?.s || "işaretsiz"}${g.hk.length ? `, neden ${g.hk.join("/")}` : ""}${seen(k) > 1 ? `, son ${Math.min(3, exOf(sc).length)} denemenin ${seen(k)} tanesinde çıktı` : ""}`; }).join("; ") || "girilmemiş"}`;
}
A.exai = async (id, b) => {
  const e = S.exams.find(x => x.id === id); if (!e || b.disabled) return; const h = b.innerHTML; b.disabled = true; b.textContent = "Yorumlanıyor…"; const k = exKey(e);
  try { const sm = await claude.use("sample"); if (!sm) throw 0; const t = (await sm(exPrompt(e), { modelTier: "default" })).text.trim(); if (!t) throw 0; if (await exSave(id, x => { x.yorum = t; x.yorumK = k; }, "Yorum kaydedildi")) { const s = top_(); if (s?.live) s.set(s.live()); } }
  catch (x) { toast("Yorum alınamadı, biraz sonra dene"); }
  if (b.isConnected) { b.disabled = false; b.innerHTML = h; }
};
/* yorumun hangi sonuçlara yazıldığı; sonuç sonradan değişirse yorum eski sayılır */
const exKey = e => JSON.stringify([e.scores.map(s => [s.ders, s.d, s.y, s.b]), e.mistakes.map(m => [m.ders, m.grup, m.durum, m.adet])]).split("").reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7);
const exNote = e => e.yorum ? `<div class="card" style="margin-top:16px"><p class="cap">${ic("spark")}Claude'un yorumu</p><p style="white-space:pre-line">${esc(e.yorum)}</p>${e.yorumK != null && e.yorumK !== exKey(e) ? `<p class="fn" style="margin-top:8px">Sonuç bu yorumdan sonra değişti.</p>` : ""}</div>` : "";

/* plan, gerçek ortalamanın çeyrek fazlasını aşıyorsa sığmaz sayılır */
function planFits(B) { const L = S.log.filter(d => d.min).slice(-14); return !L.length || planMin(B) <= avg(L.map(d => d.min)) * 1.25; }
A.sigdir = () => { A.plan(today()); top_().querySelector("[data-auto]").click(); };

/* İki cihaz aynı kaydı değiştirirse: açılıştaki hal (b), benim yazdığım (m) ve şu anki hal (t) alan alan birleştirilir.
   Yalnız aynı alan iki yerde farklı değiştiyse çakışma sayılır. */
const eqv = (a, b) => core({ v: a }) === core({ v: b });
const isO = x => x && typeof x === "object" && !Array.isArray(x);
function merge3(b, m, t, hit) {
  if (eqv(m, b) || eqv(m, t)) return t; if (eqv(t, b)) return m;
  if (isO(m) && isO(t)) {
    const r = {}; b = isO(b) ? b : {};
    for (const k of new Set([...Object.keys(m), ...Object.keys(t)])) { const v = k.startsWith("updated") ? m[k] : merge3(b[k], m[k], t[k], hit); if (v !== undefined) r[k] = v; }
    return r;
  }
  if (Array.isArray(m) && Array.isArray(t) && Array.isArray(b)) {
    if ([m, t, b].every(a => a.every(x => isO(x) && x.id))) {
      const B = new Map(b.map(x => [x.id, x])), T = new Map(t.map(x => [x.id, x])), M = new Set(m.map(x => x.id));
      return [...m.flatMap(x => T.has(x.id) ? [merge3(B.get(x.id), x, T.get(x.id), hit)] : B.has(x.id) && eqv(x, B.get(x.id)) ? [] : [x]), ...t.filter(x => !M.has(x.id) && !B.has(x.id))];
    }
    if (m.length === t.length && t.length === b.length && m.every(isO)) return m.map((x, i) => merge3(b[i], x, t[i], hit));
  }
  hit.n++; return m;
}
/* s: açık pencere, base: açılıştaki kayıt. Çakışma varsa ilk Kaydet uyarır, ikincisi yazar. Dönen null: kaydetme. */
function settle(s, base, now, mine) {
  const hit = { n: 0 }, r = now ? merge3(base || {}, mine, now, hit) : mine, k = hit.n && core(now);
  if (hit.n && s.okc !== k) { s.okc = k; toast("Bu kayıt sen yazarken başka bir cihazda değişti. Seninkini kaydetmek için yeniden dokun."); return null; }
  return r;
}
