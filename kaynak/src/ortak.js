// Öğrenci ve yönetici sayfalarının ortak kullandığı yardımcılar.
import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore, doc, setDoc, getDocFromServer, serverTimestamp } from 'firebase/firestore';
import katex from 'katex';

export const HARFLER = ['A', 'B', 'C', 'D'];
// Güvenlik kurallarındaki ağ payı ile aynı olmalı (firestore.rules: + 2 saniye).
export const AG_PAYI_SN = 2;
export const SURE_MIN = 5;
export const SURE_MAX = 300;

// Süresi girilmemiş sorular için varsayılan süre (firebase-config.js içinden değiştirilebilir).
export function ayarlar() {
  const a = window.QUIZ_AYAR || {};
  const sure = parseInt(a.soruSuresiSaniye, 10);
  return { soruSuresi: Number.isFinite(sure) && sure >= SURE_MIN && sure <= SURE_MAX ? sure : 30 };
}

// Bir sorunun süresi: soruda geçerli bir süre varsa o, yoksa varsayılan.
export function soruSuresi(q) {
  const s = q && Number(q.duration);
  return Number.isInteger(s) && s >= SURE_MIN && s <= SURE_MAX ? s : ayarlar().soruSuresi;
}

export function sureYazi(toplamSn) {
  const dk = Math.floor(toplamSn / 60); const sn = toplamSn % 60;
  if (!dk) return `${sn} saniye`;
  return sn ? `${dk} dk ${sn} sn` : `${dk} dakika`;
}

// ---- Matematik (LaTeX) ----
// $...$ satır içi, $$...$$ ayrı satır; \(...\) ve \[...\] de olur. \$ düz dolar işaretidir.
// Para birimi gibi kullanımlar yanlışlıkla formül sanılmasın diye satır içi $'ın hemen
// içinde boşluk olamaz ("$5 ve $10" düz metin kalır).
function parcala(s) {
  const parcalar = []; let metin = ''; let i = 0;
  const ekle = (tur, icerik, ham) => { if (metin) { parcalar.push({ tur: 'metin', icerik: metin }); metin = ''; } parcalar.push({ tur, icerik, ham }); };
  while (i < s.length) {
    if (s.startsWith('\\$', i)) { metin += '$'; i += 2; continue; }
    const kapali = [['$$', '$$', 'blok'], ['\\[', '\\]', 'blok'], ['\\(', '\\)', 'satir']];
    let bulundu = false;
    for (const [ac, kapa, tur] of kapali) {
      if (s.startsWith(ac, i)) {
        const son = s.indexOf(kapa, i + ac.length);
        if (son > i + ac.length) {
          ekle(tur, s.slice(i + ac.length, son), s.slice(i, son + kapa.length));
          i = son + kapa.length; bulundu = true;
        }
        break;
      }
    }
    if (bulundu) continue;
    if (s[i] === '$' && s[i + 1] !== '$') {
      let j = i + 1;
      while (j < s.length && (s[j] !== '$' || s[j - 1] === '\\') && s[j] !== '\n') j++;
      const ic = s.slice(i + 1, j);
      if (s[j] === '$' && ic.length && !/^\s|\s$/.test(ic)) {
        ekle('satir', ic, s.slice(i, j + 1)); i = j + 1; continue;
      }
    }
    metin += s[i]; i++;
  }
  if (metin) parcalar.push({ tur: 'metin', icerik: metin });
  return parcalar;
}

// Metni güvenli HTML'e çevirir: düz kısımlar kaçışlanır, formüller KaTeX ile çizilir.
// Hatalı formül sayfayı bozmaz; yazıldığı gibi düz metin olarak görünür.
export function mat(s) {
  return parcala(String(s ?? '')).map((p) => {
    if (p.tur === 'metin') return esc(p.icerik);
    try {
      return katex.renderToString(p.icerik, {
        displayMode: p.tur === 'blok', throwOnError: true, strict: false, trust: false, output: 'html',
      });
    } catch {
      return `<span class="mat-hata" title="Formül hatalı">${esc(p.ham)}</span>`;
    }
  }).join('');
}

export function matHataVar(s) {
  return /class="mat-hata"/.test(mat(s));
}

// Öğrenci ve yönetici farklı "uygulama adı" kullanır; böylece aynı tarayıcıda
// iki sayfa açılsa bile girişler birbirine karışmaz.
export function firebaseBaslat(uygulamaAdi) {
  const cfg = window.FIREBASE_CONFIG;
  if (!cfg || !cfg.apiKey || !cfg.projectId || /BURAYA|YAPISTIR/i.test(String(cfg.apiKey))) {
    throw new Error('AYAR_YOK');
  }
  const app = initializeApp(cfg, uygulamaAdi);
  return { auth: getAuth(app), db: getFirestore(app) };
}

// ---- Sunucu saati ----
// Telefonun saatine güvenmiyoruz. Sunucuya "şimdiki zamanı yaz" deyip
// yazılan değeri geri okuyarak telefon saatiyle sunucu saati arasındaki farkı ölçüyoruz.
let saatFarki = 0;
let saatOlculdu = false;
export async function saatiEsitle(db, uid) {
  try {
    const ref = doc(db, 'timeSync', uid);
    let enIyi = null;
    for (let deneme = 0; deneme < 2; deneme++) {
      const once = Date.now();
      await setDoc(ref, { t: serverTimestamp() });
      const sonra = Date.now();
      const snap = await getDocFromServer(ref);
      const t = snap.data().t.toMillis();
      const gidisDonus = sonra - once;
      if (!enIyi || gidisDonus < enIyi.gd) enIyi = { gd: gidisDonus, fark: t - (once + sonra) / 2 };
    }
    saatFarki = enIyi.fark;
    saatOlculdu = true;
  } catch (e) {
    console.warn('Sunucu saati ölçülemedi:', e);
  }
}
export const sunucuSimdi = () => Date.now() + saatFarki;
export const saatEsitlendi = () => saatOlculdu;

// ---- Ekran / metin yardımcıları ----
export const $ = (sec, kok = document) => kok.querySelector(sec);
export function goster(id) {
  document.querySelectorAll('[data-ekran]').forEach((e) => { e.hidden = e.id !== id; });
}
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
));

export function ekranAcikTut() {
  try {
    if ('wakeLock' in navigator) {
      const iste = () => navigator.wakeLock.request('screen').catch(() => {});
      iste();
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') iste(); });
    }
  } catch { /* desteklenmiyorsa önemli değil */ }
}

// Yüzdeleri tam sayıya yuvarlar ve toplamlarının tam 100 olmasını sağlar.
export function yuzdeler(sayilar, toplam) {
  if (!toplam) return sayilar.map(() => 0);
  const ham = sayilar.map((n) => (n * 100) / toplam);
  const taban = ham.map(Math.floor);
  const kalan = 100 - taban.reduce((a, b) => a + b, 0);
  const sira = ham.map((h, i) => [h - taban[i], i]).sort((a, b) => b[0] - a[0]);
  for (let k = 0; k < kalan && k < sira.length; k++) taban[sira[k][1]]++;
  return taban;
}

export function ozet(r) {
  const [d, y, b] = yuzdeler([r.correctCount, r.wrongCount, r.blankCount], r.total);
  return { d, y, b };
}

export function sonucKartlari(r) {
  const { d, y, b } = ozet(r);
  return `<div class="kartlar">
    <div class="kart dogru"><div class="yuzde">%${d}</div>doğru<small>${r.correctCount} kişi</small></div>
    <div class="kart yanlis"><div class="yuzde">%${y}</div>yanlış<small>${r.wrongCount} kişi</small></div>
    <div class="kart bos"><div class="yuzde">%${b}</div>boş bıraktı<small>${r.blankCount} kişi</small></div>
  </div>`;
}

export function secenekCubuklari(r, benimSecim = null) {
  const top = r.total || 1;
  return `<ul class="cubuklar">${r.options.map((o, i) => {
    if (!String(o).trim()) return '';
    const n = (r.counts && r.counts[i]) || 0;
    const w = Math.round((n * 100) / top);
    const etiketler = [
      i === r.correct ? '<span class="etiket dogru">Doğru cevap</span>' : '',
      i === benimSecim ? '<span class="etiket benim">Senin cevabın</span>' : '',
    ].join('');
    return `<li class="${i === r.correct ? 'dogru-secenek' : ''}">
      <div class="cubuk-ust"><span class="harf h${i}">${HARFLER[i]}</span><span class="metin">${mat(o)}</span>${etiketler}<span class="sayi">${n}</span></div>
      <div class="cubuk"><span style="width:${w}%"></span></div></li>`;
  }).join('')}</ul>`;
}

export function genelSonuc(results, soruSayisi) {
  let dogru = 0; let toplam = 0; const satirlar = [];
  for (let i = 0; i < soruSayisi; i++) {
    const r = results && results[`q${i}`];
    if (!r) continue;
    dogru += r.correctCount; toplam += r.total; satirlar.push([i, r]);
  }
  return { genel: toplam ? Math.round((dogru * 100) / toplam) : 0, satirlar };
}

export function genelHtml(results, soruSayisi) {
  const { genel, satirlar } = genelSonuc(results, soruSayisi);
  if (!satirlar.length) return '<p class="soluk ortala">Hiç soru sorulmadı.</p>';
  return `<div class="genel"><div class="genel-yuzde">%${genel}</div><div>sınıf genelinde anlaşılma oranı</div>
      <div class="soluk kucuk">${satirlar.length} sorunun doğru cevap ortalaması</div></div>
    <div class="lejant"><span><i style="background:var(--dogru)"></i>doğru</span><span><i style="background:var(--yanlis)"></i>yanlış</span><span><i style="background:var(--bos);opacity:.55"></i>boş</span></div>
    <ol class="soru-listesi">${satirlar.map(([i, r]) => {
      const { d, y, b } = ozet(r);
      return `<li><div class="sl-baslik"><b>${i + 1}.</b> ${mat(r.text)}</div>
        <div class="yigin" role="img" aria-label="%${d} doğru, %${y} yanlış, %${b} boş"><span class="d" style="width:${d}%"></span><span class="y" style="width:${y}%"></span><span class="b" style="width:${b}%"></span></div>
        <div class="sl-alt"><b>%${d} doğru</b> · %${y} yanlış · %${b} boş · ${r.total} katılımcı</div></li>`;
    }).join('')}</ol>`;
}

// ---- Takma ad ----
// Kural (firestore.rules: validNick) ile aynı: 1–16 karakter, harf/rakam/boşluk.
export const TAKMA_AD_MAX = 16;
const TAKMA_AD_DESEN = /^[A-Za-z0-9ÇĞİÖŞÜçğıöşüÂâÎîÛû ]+$/;

// Küfür/argo filtresi. Kelimeler sadeleştirilmiş biçimde karşılaştırılır:
// küçük harf, ç→c ğ→g ö→o ş→s ü→u, 1→i 0→o 3→e 4→a 5→s 7→t, tekrar eden harf teke iner.
// "ı" bilerek "i"ye çevrilmez: böylece "Işık", "Işıktır" gibi masum adlar takılmaz.
// Bilerek kısa tutuldu; kaçan olursa öğretmen projektörden adı gizler.
// Yasaklı kelimeler kodda açık yazılmaz; yalnızca sadeleştirilmiş hallerinin özetleri (hash) tutulur.
// Liste Türkçe ve İngilizce küfür, argo ve hakaret köklerinden oluşur (depoda değil).
// Özetler "kaynak/araclar/kelime-ozeti.mjs" ile üretilir.
// İÇİNDE geçerse engellenen kökler (masum kelimelerde geçmeyecek kadar özgül olanlar):
const YASAK_ICINDE_OZET = new Set([4738196, 109476589, 393538729, 479905200, 507196360, 781863633, 843753989, 940776958, 983195061, 987380743, 1032118122, 1418208120, 1425898032, 1896065219, 1963544767, 2090526271, 2233071915, 2243340996, 2339374633, 2370285139, 2444789715, 2523928442, 2716911755, 2824268595, 3125845923, 3237660652, 3301494741, 3510611045, 3576824681, 3592776092, 3717398075, 3866578250, 4038494152, 4115635925]);
const YASAK_ICINDE_UZUNLUK = [4, 5, 6, 7, 8];
// Yalnızca TAM KELİME olarak engellenenler (başka kelimelerin içinde masum olabilecek kısa kökler):
const YASAK_KELIME_OZET = new Set([472356998, 641486548, 841464616, 978454399, 1076162899, 1478211629, 1545936231, 1579491469, 1580079849, 1681978691, 1698156692, 1848919111, 1869119419, 2143720911, 2281957048, 2382622762, 3677364846, 3739672974]);

// Kısa, geri çevrilemeyen özet (FNV-1a, 32 bit).
export function metinOzeti(metin) {
  let h = 0x811c9dc5;
  for (let i = 0; i < metin.length; i++) { h ^= metin.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h >>> 0;
}

export function metinSadelestir(metin) {
  return metin
    .replace(/[İI]/g, 'i').toLowerCase() // büyük I/İ -> i; küçük "ı" olduğu gibi kalır
    .replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/ö/g, 'o').replace(/ş/g, 's')
    .replace(/[üû]/g, 'u').replace(/â/g, 'a').replace(/î/g, 'i')
    .replace(/0/g, 'o').replace(/1/g, 'i').replace(/3/g, 'e').replace(/4/g, 'a')
    .replace(/5/g, 's').replace(/7/g, 't').replace(/8/g, 'b').replace(/9/g, 'g')
    .replace(/w/g, 'v').replace(/x/g, 'ks')
    .replace(/(.)\1+/g, '$1'); // "maviii" -> "mavi"
}

// Döner: { ok: true, ad } ya da { ok: false, mesaj }
export function takmaAdDenetle(girdi) {
  const ad = String(girdi || '').replace(/\s+/g, ' ').trim();
  if (!ad) return { ok: true, ad: '' }; // boş = takma adsız katılım
  if (ad.length > TAKMA_AD_MAX) return { ok: false, mesaj: `Takma ad en fazla ${TAKMA_AD_MAX} karakter olabilir.` };
  if (!TAKMA_AD_DESEN.test(ad)) return { ok: false, mesaj: 'Yalnızca harf, rakam ve boşluk kullanabilirsin.' };
  const kelimeler = ad.split(' ').map(metinSadelestir);
  const bitisik = metinSadelestir(ad.replace(/ /g, '')); // "s i k t i r" gibi aralıklı yazım
  const kelimeYasak = (k) => YASAK_KELIME_OZET.has(metinOzeti(k));
  const icindeYasak = YASAK_ICINDE_UZUNLUK.some((L) => {
    for (let i = 0; i + L <= bitisik.length; i++) if (YASAK_ICINDE_OZET.has(metinOzeti(bitisik.slice(i, i + L)))) return true;
    return false;
  });
  const uygunsuz = kelimeler.some(kelimeYasak) || kelimeYasak(bitisik) || icindeYasak;
  if (uygunsuz) return { ok: false, mesaj: 'Bu takma ad uygun değil. Lütfen başka bir ad seç.' };
  return { ok: true, ad };
}

// Soru resmi (data URL). Kaynağı kurallarla sınırlı (yalnızca JPEG/WebP data URL) olsa da kaçışlanır.
export function resimHtml(src) {
  return `<img src="${esc(src)}" alt="Soru resmi" loading="eager" decoding="async">`;
}

export function hataMetni(e) {
  const kod = (e && e.code) || '';
  if (kod.includes('permission-denied')) return 'İzin verilmedi.';
  if (kod.includes('unavailable') || kod.includes('network')) return 'İnternet bağlantısı yok ya da zayıf.';
  if (kod.includes('admin-restricted-operation') || kod.includes('operation-not-allowed')) return 'Firebase\'de bu giriş yöntemi açılmamış.';
  return (e && e.message) || String(e);
}
