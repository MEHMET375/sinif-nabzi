// ÖĞRENCİ SAYFASI
// Öğrenci yalnızca tek bir belgeyi dinler: sessions/{oturumId}. Başka öğrencilerin
// cevaplarını hiç okumaz. Sonuç yüzdeleri bu belgeye yönetici tarafından hazır yazılır.
import { signInAnonymously, onAuthStateChanged } from 'firebase/auth';
import { doc, getDoc, setDoc, onSnapshot, serverTimestamp, deleteField } from 'firebase/firestore';
import {
  firebaseBaslat, saatiEsitle, sunucuSimdi, saatEsitlendi, HARFLER, esc, mat, goster, $,
  sonucKartlari, secenekCubuklari, genelHtml, ekranAcikTut, hataMetni, resimHtml, takmaAdDenetle,
} from './ortak.js';

let auth; let db;
const d = {
  uid: null,
  sid: null,
  oturum: null,
  katildi: false,
  aktifIndex: null,     // ekranda çizili olan soru
  alindiZamani: 0,      // bu soruyu ilk gördüğümüz an (telefon saatiyle)
  ilkCizim: true,
  secim: null,
  gonderiliyor: false,
  cevaplar: {},         // { soruIndex: secim }
  sayacId: null,
  takmaAd: '',          // isteğe bağlı takma ad (bu cihazda hatırlanır)
};

// Takma ad bu cihazda hatırlanır; bir sonraki derste kutuda hazır gelir.
const TAKMA_ANAHTAR = 'sinifNabzi.takmaAd';
function takmaAdOku() { try { return localStorage.getItem(TAKMA_ANAHTAR) || ''; } catch (e) { return ''; } }
function takmaAdSakla(ad) { try { if (ad) localStorage.setItem(TAKMA_ANAHTAR, ad); else localStorage.removeItem(TAKMA_ANAHTAR); } catch (e) { /* gizli sekme */ } }

function hata(mesaj) {
  $('#hata-metni').innerHTML = mesaj;
  goster('ekran-hata');
}

// ---- Yerel kayıt (sayfa yenilenirse cevabı hatırlamak için) ----
const anahtar = (i) => `snabiz_${d.sid}_${i}`;
function yerelYaz(i, s) { try { localStorage.setItem(anahtar(i), String(s)); } catch { /* yok say */ } }
function yerelOku(i) {
  try { const v = localStorage.getItem(anahtar(i)); return v === null ? null : parseInt(v, 10); } catch { return null; }
}
function benimCevabim(i) {
  if (i in d.cevaplar) return d.cevaplar[i];
  return yerelOku(i);
}

// ---- Başlangıç ----
function basla() {
  try {
    ({ auth, db } = firebaseBaslat('ogrenci'));
  } catch {
    hata('Uygulama henüz ayarlanmamış. Yöneticinin <code>firebase-config.js</code> dosyasını doldurması gerekiyor.');
    return;
  }
  window.addEventListener('online', () => { $('#baglanti-durumu').textContent = ''; });
  window.addEventListener('offline', () => { $('#baglanti-durumu').textContent = 'Çevrimdışı'; });

  const sid = new URLSearchParams(location.search).get('s');
  let basladi = false;
  onAuthStateChanged(auth, async (user) => {
    if (!user) {
      try { await signInAnonymously(auth); } catch (e) {
        hata(`Giriş yapılamadı: ${esc(hataMetni(e))}<br><small>Yönetici: Firebase'de "Anonim" giriş yöntemini açmalı.</small>`);
      }
      return;
    }
    d.uid = user.uid;
    if (basladi) return;
    basladi = true;
    saatiEsitle(db, d.uid); // beklemeden arka planda
    if (sid) katil(sid); else goster('ekran-kod');
  });

  $('#kod-form').addEventListener('submit', kodIleKatil);
  $('#takma-form').addEventListener('submit', takmaAdKaydet);
  // Daha önce yazılmış takma ad geçerliyse kutuda hazır gelir ve katılırken kaydedilir.
  const eski = takmaAdDenetle(takmaAdOku());
  d.takmaAd = eski.ok ? eski.ad : '';
  $('#takma-ad').value = d.takmaAd;
  if (d.takmaAd) takmaDurum(`Hoş geldin, ${d.takmaAd}!`, 'tamam');
  // Resme dokununca tam boyutta göster / küçült
  document.addEventListener('click', (ev) => {
    const img = ev.target.closest('.soru-resim img');
    if (img) img.classList.toggle('tam');
  });
  $('#gonder').addEventListener('click', gonder);
}

async function kodIleKatil(ev) {
  ev.preventDefault();
  const kutu = $('#kod-hata');
  kutu.hidden = true;
  const kod = $('#kod').value.replace(/\D/g, '');
  if (kod.length !== 6) { kutu.textContent = 'Kod 6 haneli olmalı.'; kutu.hidden = false; return; }
  try {
    const s = await getDoc(doc(db, 'joinCodes', kod));
    if (!s.exists()) { kutu.textContent = 'Bu kodla bir ders bulunamadı. Kodu kontrol et.'; kutu.hidden = false; return; }
    const sid = s.data().sid;
    history.replaceState(null, '', `?s=${encodeURIComponent(sid)}`);
    katil(sid);
  } catch (e) {
    kutu.textContent = `Bağlanılamadı: ${hataMetni(e)}`; kutu.hidden = false;
  }
}

async function katilimYaz() {
  // merge: öğretmenin gizleme bayrağı (hidden) korunur; takma ad silinirse alan kaldırılır.
  await setDoc(doc(db, 'sessions', d.sid, 'participants', d.uid),
    { joinedAt: serverTimestamp(), nick: d.takmaAd || deleteField() }, { merge: true });
  d.katildi = true;
}

function takmaDurum(metin, tur = '') {
  const p = $('#takma-durum'); p.textContent = metin; p.className = `kucuk ${tur}`;
}

async function takmaAdKaydet(ev) {
  ev.preventDefault();
  const sonuc = takmaAdDenetle($('#takma-ad').value);
  if (!sonuc.ok) { takmaDurum(sonuc.mesaj, 'uyari'); return; }
  d.takmaAd = sonuc.ad;
  $('#takma-ad').value = sonuc.ad;
  takmaAdSakla(sonuc.ad);
  if (!d.sid) return;
  try {
    await katilimYaz();
    takmaDurum(sonuc.ad ? `Hoş geldin, ${sonuc.ad}!` : 'Takma adsız katılıyorsun.', 'tamam');
  } catch (e) {
    takmaDurum(`Kaydedilemedi: ${hataMetni(e)}`, 'uyari');
  }
}

function katil(sid) {
  d.sid = sid;
  goster('ekran-yukleniyor');
  ekranAcikTut();
  katilimYaz().catch((e) => console.warn('Katılım yazılamadı (oturum bitmiş olabilir):', e));
  onSnapshot(doc(db, 'sessions', sid), (snap) => {
    if (!snap.exists()) { hata('Bu ders oturumu bulunamadı ya da silinmiş. Karekodu yeniden okut.'); return; }
    d.oturum = snap.data();
    ciz();
  }, (e) => hata(`Bağlantı hatası: ${esc(hataMetni(e))}`));
}

// ---- Soru resmi ----
// Resim oturum belgesinde değil, sessions/{id}/images/{soruNo} belgesindedir.
// Her soru için yalnızca bir kez okunur ve sayfa açık kaldıkça bellekte tutulur.
const resimler = {};
function resimGetir(i) {
  if (!resimler[i]) {
    resimler[i] = getDoc(doc(db, 'sessions', d.sid, 'images', String(i)))
      .then((snap) => (snap.exists() ? snap.data().data : null))
      .catch(() => { delete resimler[i]; return null; }); // hata olursa sonra tekrar denenir
  }
  return resimler[i];
}
function resimYerlestir(sec, i, resimVar) {
  const kap = $(sec);
  if (!resimVar) { kap.hidden = true; kap.innerHTML = ''; kap.dataset.i = ''; return; }
  kap.hidden = false;
  if (kap.dataset.i === String(i) && kap.querySelector('img')) return;
  kap.dataset.i = String(i);
  kap.innerHTML = '<div class="resim-yukleniyor">Resim yükleniyor…</div>';
  resimGetir(i).then((src) => {
    if (kap.dataset.i !== String(i)) return;
    kap.innerHTML = src ? resimHtml(src) : '<div class="resim-yukleniyor">Resim yüklenemedi.</div>';
  });
}

// ---- Ekranları çiz ----
function ciz() {
  const s = d.oturum;
  if (s.status !== 'question') sayaciDurdur();
  // Soru sırasında imza satırı gizlenir, dikkat dağıtmasın.
  document.body.classList.toggle('soru-acik', s.status === 'question');
  if (s.status === 'waiting') {
    $('#bekle-baslik').textContent = s.title ? `“${s.title}” dersine katıldın` : 'Derse katıldın';
    goster('ekran-bekle');
  } else if (s.status === 'question') {
    soruCiz(s);
  } else if (s.status === 'results') {
    sonucCiz(s);
  } else if (s.status === 'finished') {
    $('#bitti-icerik').innerHTML = genelHtml(s.results, s.questionCount);
    goster('ekran-bitti');
  }
  d.ilkCizim = false;
}

function soruCiz(s) {
  const i = s.currentIndex;
  if (d.aktifIndex !== i) {
    d.aktifIndex = i;
    d.alindiZamani = Date.now();
    d.secim = null;
    d.gonderiliyor = false;
    $('#soru-no').textContent = `Soru ${i + 1} / ${s.questionCount}`;
    $('#soru-metni').innerHTML = s.current ? mat(s.current.text) : '';
    resimYerlestir('#soru-resim', i, !!(s.current && s.current.image));
    const kap = $('#secenekler');
    kap.innerHTML = '';
    (s.current ? s.current.options : []).forEach((metin, k) => {
      if (!String(metin).trim()) return;
      const b = document.createElement('button');
      b.className = 'secenek';
      b.type = 'button';
      b.dataset.k = k;
      b.innerHTML = `<span class="harf h${k}">${HARFLER[k]}</span><span class="secenek-metin">${mat(metin)}</span>`;
      b.addEventListener('click', () => sec(k));
      kap.appendChild(b);
    });
    durumYaz(null);
    const onceki = benimCevabim(i);
    if (onceki !== null && onceki !== undefined) {
      gonderildiGoster(onceki);
    } else {
      butonlariGuncelle();
      if (d.ilkCizim) sunucudanCevapKontrol(i); // sayfa soru sırasında yenilendiyse
    }
  }
  goster('ekran-soru');
  sayaciBaslat();
}

async function sunucudanCevapKontrol(i) {
  try {
    const snap = await getDoc(doc(db, 'sessions', d.sid, 'answers', `${i}_${d.uid}`));
    if (snap.exists() && d.aktifIndex === i) {
      d.cevaplar[i] = snap.data().choice;
      yerelYaz(i, snap.data().choice);
      gonderildiGoster(snap.data().choice);
    }
  } catch { /* önemli değil */ }
}

function sec(k) {
  if (d.gonderiliyor || d.cevaplar[d.aktifIndex] !== undefined || kalanMs() <= 0) return;
  d.secim = k;
  butonlariGuncelle();
}

function butonlariGuncelle() {
  const kilitli = d.gonderiliyor || d.cevaplar[d.aktifIndex] !== undefined || kalanMs() <= 0;
  document.querySelectorAll('#secenekler .secenek').forEach((b) => {
    b.classList.toggle('secili', Number(b.dataset.k) === d.secim);
    b.disabled = kilitli;
  });
  const g = $('#gonder');
  g.disabled = kilitli || d.secim === null;
  g.hidden = d.cevaplar[d.aktifIndex] !== undefined;
}

function durumYaz(metin, tur = 'bekle') {
  const el = $('#soru-durum');
  if (!metin) { el.hidden = true; return; }
  el.hidden = false;
  el.className = `durum-mesaji ${tur}`;
  el.textContent = metin;
}

function gonderildiGoster(secim) {
  d.cevaplar[d.aktifIndex] = secim;
  d.secim = secim;
  butonlariGuncelle();
  durumYaz(`Cevabın kaydedildi: ${HARFLER[secim]}. Sonuçlar için bekle.`, 'tamam');
}

async function gonder() {
  const s = d.oturum;
  const i = s.currentIndex;
  if (d.secim === null || d.gonderiliyor || d.cevaplar[i] !== undefined) return;
  const secim = d.secim;
  d.gonderiliyor = true;
  butonlariGuncelle();
  durumYaz('Gönderiliyor…');
  try {
    if (!d.katildi) await katilimYaz();
    await setDoc(doc(db, 'sessions', d.sid, 'answers', `${i}_${d.uid}`), {
      uid: d.uid, qIndex: i, choice: secim, at: serverTimestamp(),
    });
    yerelYaz(i, secim);
    d.gonderiliyor = false;
    if (d.aktifIndex === i) gonderildiGoster(secim); else d.cevaplar[i] = secim;
  } catch (e) {
    d.gonderiliyor = false;
    // Daha önce cevap verilmiş olabilir (ör. başka sekmeden).
    try {
      const snap = await getDoc(doc(db, 'sessions', d.sid, 'answers', `${i}_${d.uid}`));
      if (snap.exists()) { yerelYaz(i, snap.data().choice); if (d.aktifIndex === i) gonderildiGoster(snap.data().choice); return; }
    } catch { /* yok say */ }
    if (d.aktifIndex !== i) return;
    if (kalanMs() <= 0 || d.oturum.status !== 'question') {
      durumYaz('Süre doldu, cevabın kaydedilemedi.', 'hata');
      butonlariGuncelle();
    } else {
      durumYaz(`Gönderilemedi (${hataMetni(e)}). Tekrar dene.`, 'hata');
      butonlariGuncelle();
    }
  }
}

// ---- Geri sayım (sunucu zamanına göre) ----
function kalanMs() {
  const s = d.oturum;
  if (!s || s.status !== 'question' || !s.questionStartedAt) return 0;
  const sureMs = s.durationSec * 1000;
  const sunucuyaGore = s.questionStartedAt.toMillis() + sureMs - sunucuSimdi();
  // Soruyu ilk gördüğümüz andan hesaplanan süre, kalan sürenin üst sınırıdır.
  const gormeyeGore = d.alindiZamani + sureMs - Date.now();
  return saatEsitlendi() ? Math.min(sunucuyaGore, gormeyeGore) : gormeyeGore;
}

function sayaciBaslat() {
  sayaciDurdur();
  const tik = () => {
    const ms = Math.max(0, kalanMs());
    const sn = Math.ceil(ms / 1000);
    const az = sn <= 5;
    $('#sayac').textContent = sn;
    $('#sayac').classList.toggle('az', az);
    $('#sure-cubuk').classList.toggle('az', az);
    $('#sure-cubuk span').style.width = `${(ms / (d.oturum.durationSec * 1000)) * 100}%`;
    if (ms <= 0) {
      sayaciDurdur();
      butonlariGuncelle();
      if (d.cevaplar[d.aktifIndex] === undefined && !d.gonderiliyor) durumYaz('Süre doldu. Sonuçlar birazdan gelecek.', 'bekle');
    }
  };
  tik();
  d.sayacId = setInterval(tik, 200);
}
function sayaciDurdur() { if (d.sayacId) { clearInterval(d.sayacId); d.sayacId = null; } }

function sonucCiz(s) {
  const i = s.currentIndex;
  const r = s.results && s.results[`q${i}`];
  $('#sonuc-no').textContent = `Soru ${i + 1} sonucu`;
  resimYerlestir('#sonuc-resim', i, r ? !!r.image : !!(s.current && s.current.image));
  if (!r) {
    $('#sonuc-metni').innerHTML = s.current ? mat(s.current.text) : '';
    $('#sonuc-icerik').innerHTML = '<div class="donen"></div><p class="ortala soluk">Sonuçlar hesaplanıyor…</p>';
  } else {
    const benim = benimCevabim(i);
    let kisisel;
    if (benim === null || benim === undefined) kisisel = '<div class="kisisel bos">Bu soruyu boş bıraktın.</div>';
    else if (benim === r.correct) kisisel = '<div class="kisisel dogru">Doğru cevap verdin!</div>';
    else kisisel = `<div class="kisisel yanlis">Cevabın ${HARFLER[benim]} — doğru cevap ${HARFLER[r.correct]}.</div>`;
    $('#sonuc-metni').innerHTML = mat(r.text);
    $('#sonuc-icerik').innerHTML = kisisel + sonucKartlari(r) + secenekCubuklari(r, benim);
  }
  goster('ekran-sonuc');
}

basla();
