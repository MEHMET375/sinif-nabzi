// YÖNETİCİ SAYFASI
// Doğru cevaplar yalnızca quizzes/{id}/questions içinde durur (sadece yönetici okuyabilir).
// Soru başlarken öğrencilere sadece metin + şıklar kopyalanır; doğru cevap,
// soru kapandıktan sonra hazır özetle birlikte yazılır.
import { signInWithEmailAndPassword, onAuthStateChanged, signOut } from 'firebase/auth';
import {
  collection, doc, getDoc, getDocs, getDocsFromServer, getCountFromServer, addDoc, setDoc,
  updateDoc, onSnapshot, query, where, orderBy, limit, serverTimestamp, writeBatch,
} from 'firebase/firestore';
import QRCode from 'qrcode';
import {
  firebaseBaslat, saatiEsitle, sunucuSimdi, HARFLER, AG_PAYI_SN, esc, mat, matHataVar, goster, $,
  soruSuresi, sureYazi, SURE_MIN, SURE_MAX,
  sonucKartlari, secenekCubuklari, genelHtml, ekranAcikTut, hataMetni, resimHtml,
} from './ortak.js';

let auth; let db; let kullanici = null;

function hata(mesaj) { $('#hata-metni').innerHTML = mesaj; goster('ekran-hata'); }
const tarih = (ts) => (ts && ts.toDate ? ts.toDate().toLocaleString('tr-TR', { dateStyle: 'medium', timeStyle: 'short' }) : '');

// =================== GİRİŞ ===================
function basla() {
  try { ({ auth, db } = firebaseBaslat('yonetici')); } catch {
    hata('<code>firebase-config.js</code> dosyası henüz doldurulmamış. Kurulum rehberindeki "Firebase ayarlarını yapıştırma" adımını yapın.');
    return;
  }
  $('#giris-form').addEventListener('submit', girisYap);
  onAuthStateChanged(auth, async (user) => {
    kullanici = null;
    if (!user) { $('#ust-sag').innerHTML = ''; goster('ekran-giris'); return; }
    let yonetici = false;
    try { yonetici = (await getDoc(doc(db, 'admins', user.uid))).exists(); } catch { yonetici = false; }
    if (!yonetici) {
      girisHatasi(`Bu hesap henüz yönetici olarak tanımlanmamış.<br>Firebase'de <b>admins</b> koleksiyonuna şu kimlikle bir belge ekleyin:<br><code>${esc(user.uid)}</code>`);
      await signOut(auth);
      return;
    }
    kullanici = user;
    $('#ust-sag').innerHTML = `<span>${esc(user.email || '')}</span><button class="btn hayalet" id="cikis">Çıkış</button>`;
    $('#cikis').addEventListener('click', () => signOut(auth).then(() => { location.href = 'admin.html'; }));
    saatiEsitle(db, user.uid);
    const oturumId = new URLSearchParams(location.search).get('oturum');
    if (oturumId) canliAc(oturumId); else panelAc();
  });
}

function girisHatasi(html) { const k = $('#giris-hata'); k.innerHTML = html; k.hidden = false; goster('ekran-giris'); }

async function girisYap(ev) {
  ev.preventDefault();
  $('#giris-hata').hidden = true;
  try {
    await signInWithEmailAndPassword(auth, $('#eposta').value.trim(), $('#sifre').value);
  } catch (e) {
    const kod = e.code || '';
    let m = hataMetni(e);
    if (/invalid-credential|wrong-password|user-not-found|invalid-email/.test(kod)) m = 'E-posta ya da şifre hatalı.';
    if (/too-many-requests/.test(kod)) m = 'Çok fazla deneme yapıldı. Birkaç dakika sonra tekrar deneyin.';
    girisHatasi(esc(m));
  }
}

// =================== PANEL ===================
async function panelAc() {
  document.body.classList.remove('soru-acik');
  history.replaceState(null, '', 'admin.html');
  goster('ekran-panel');
  $('#yeni-quiz').onclick = yeniQuiz;
  const ql = $('#quiz-listesi');
  ql.innerHTML = '<li class="bos-liste">Yükleniyor…</li>';
  try {
    const qs = await getDocs(query(collection(db, 'quizzes'), orderBy('createdAt', 'desc')));
    if (qs.empty) ql.innerHTML = '<li class="bos-liste">Henüz soru seti yok. “+ Yeni soru seti” ile başlayın.</li>';
    else {
      ql.innerHTML = qs.docs.map((d) => {
        const q = d.data();
        return `<li><div class="ad"><b>${esc(q.title || 'Adsız')}</b><span class="soluk kucuk">${q.questionCount || 0} soru</span></div>
          <button class="btn" data-baslat="${d.id}" ${q.questionCount ? '' : 'disabled'}>Derste başlat ▶</button>
          <button class="btn ikincil" data-duzenle="${d.id}">Düzenle</button>
          <button class="btn tehlike" data-sil="${d.id}">Sil</button></li>`;
      }).join('');
    }
  } catch (e) { ql.innerHTML = `<li class="uyari">Soru setleri okunamadı: ${esc(hataMetni(e))}</li>`; }
  ql.onclick = (ev) => {
    const b = ev.target.closest('button'); if (!b) return;
    if (b.dataset.baslat) oturumBaslat(b.dataset.baslat, b);
    if (b.dataset.duzenle) duzenleAc(b.dataset.duzenle);
    if (b.dataset.sil) quizSil(b.dataset.sil);
  };

  const ol = $('#oturum-listesi');
  ol.innerHTML = '<li class="bos-liste">Yükleniyor…</li>';
  try {
    const ss = await getDocs(query(collection(db, 'sessions'), orderBy('createdAt', 'desc'), limit(15)));
    const durumAd = { waiting: 'bekleme', question: 'soru açık', results: 'sonuç ekranı', finished: 'bitti' };
    ol.innerHTML = ss.empty ? '<li class="bos-liste">Henüz oturum yok.</li>' : ss.docs.map((d) => {
      const s = d.data();
      return `<li><div class="ad"><b>${esc(s.title)}</b><span class="soluk kucuk">${tarih(s.createdAt)} · ${durumAd[s.status] || s.status} · kod ${esc(s.joinCode || '-')}</span></div>
        <button class="btn ikincil" data-ac="${d.id}">${s.status === 'finished' ? 'Sonuçları aç' : 'Devam et'}</button>
        <button class="btn tehlike" data-osil="${d.id}">Sil</button></li>`;
    }).join('');
  } catch (e) { ol.innerHTML = `<li class="uyari">Oturumlar okunamadı: ${esc(hataMetni(e))}</li>`; }
  ol.onclick = (ev) => {
    const b = ev.target.closest('button'); if (!b) return;
    if (b.dataset.ac) { history.pushState(null, '', `admin.html?oturum=${b.dataset.ac}`); canliAc(b.dataset.ac); }
    if (b.dataset.osil) oturumSil(b.dataset.osil);
  };
}

async function yeniQuiz() {
  try {
    const ref = await addDoc(collection(db, 'quizzes'), {
      title: 'Yeni soru seti', questionCount: 0, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
    });
    duzenleAc(ref.id);
  } catch (e) { alert(`Oluşturulamadı: ${hataMetni(e)}`); }
}

async function quizSil(id) {
  if (!confirm('Bu soru seti ve tüm soruları silinsin mi? (Geçmiş oturum sonuçları silinmez.)')) return;
  try {
    const qs = await getDocs(collection(db, 'quizzes', id, 'questions'));
    const b = writeBatch(db);
    qs.forEach((d) => b.delete(d.ref));
    b.delete(doc(db, 'quizzes', id));
    await b.commit();
    panelAc();
  } catch (e) { alert(`Silinemedi: ${hataMetni(e)}`); }
}

async function oturumSil(id) {
  if (!confirm('Bu oturum ve sonuçları kalıcı olarak silinsin mi?')) return;
  try {
    const s = await getDoc(doc(db, 'sessions', id));
    const [cev, kat, res] = await Promise.all([
      getDocs(collection(db, 'sessions', id, 'answers')),
      getDocs(collection(db, 'sessions', id, 'participants')),
      getDocs(collection(db, 'sessions', id, 'images')),
    ]);
    const hepsi = [...cev.docs, ...kat.docs, ...res.docs].map((d) => d.ref);
    for (let i = 0; i < hepsi.length; i += 400) {
      const b = writeBatch(db);
      hepsi.slice(i, i + 400).forEach((r) => b.delete(r));
      await b.commit();
    }
    const b = writeBatch(db);
    if (s.exists() && s.data().joinCode) b.delete(doc(db, 'joinCodes', s.data().joinCode));
    b.delete(doc(db, 'sessions', id));
    await b.commit();
    panelAc();
  } catch (e) { alert(`Silinemedi: ${hataMetni(e)}`); }
}

// =================== SORU DÜZENLEME ===================
let duz = { id: null, sorular: [], silinecek: [] };

async function duzenleAc(id) {
  document.body.classList.remove('soru-acik');
  goster('ekran-yukleniyor');
  try {
    const [q, qs] = await Promise.all([
      getDoc(doc(db, 'quizzes', id)),
      getDocs(query(collection(db, 'quizzes', id, 'questions'), orderBy('order'))),
    ]);
    duz = {
      id,
      sorular: qs.docs.map((d) => ({ id: d.id, ...d.data() })),
      silinecek: [],
    };
    $('#quiz-baslik').value = q.exists() ? q.data().title : '';
  } catch (e) { hata(`Soru seti açılamadı: ${esc(hataMetni(e))}`); return; }
  if (!duz.sorular.length) duz.sorular.push(bosSoru());
  kartlariCiz();
  $('#duzenle-hata').hidden = true;
  $('#toplu-alan').hidden = true;
  goster('ekran-duzenle');
  $('#soru-ekle').onclick = () => { formdanOku(); duz.sorular.push(bosSoru()); kartlariCiz(); };
  $('#kaydet').onclick = kaydet;
  $('#duzenle-geri').onclick = () => { if (confirm('Kaydedilmemiş değişiklikler kaybolur. Panele dönülsün mü?')) panelAc(); };
  $('#toplu-ac').onclick = () => { $('#toplu-alan').hidden = false; $('#toplu-sonuc').innerHTML = ''; };
  $('#toplu-kapat').onclick = () => { $('#toplu-alan').hidden = true; };
  $('#toplu-ekle').onclick = topluEkle;
}

const bosSoru = () => ({ id: null, text: '', options: ['', '', '', ''], correct: -1, duration: null, image: null });

// ---- Soru resmi ----
// Ücretsiz planda Cloud Storage yok; resim tarayıcıda küçültülüp sıkıştırılır ve
// soru belgesinin içinde metin (data URL) olarak saklanır. Sınır kurallarla aynı olmalı
// (firestore.rules: validImage, en fazla 350.000 karakter); altında kalıyoruz.
const RESIM_MAX_KENAR = 1280;
const RESIM_MAX_UZUNLUK = 200000; // yaklaşık 150 KB: projektörde ve telefonda net, kotayı az harcar

function webpDestekli() {
  const t = document.createElement('canvas'); t.width = 1; t.height = 1;
  return t.toDataURL('image/webp').startsWith('data:image/webp');
}

async function resimSikistir(dosya) {
  if (!dosya || !/^image\//.test(dosya.type)) throw new Error('Bu dosya bir resim değil.');
  const adres = URL.createObjectURL(dosya);
  try {
    const img = new Image();
    img.src = adres;
    await img.decode();
    const w = img.naturalWidth; const h = img.naturalHeight;
    if (!w || !h) throw new Error('Resim okunamadı.');
    const tur = webpDestekli() ? 'image/webp' : 'image/jpeg';
    let olcek = Math.min(1, RESIM_MAX_KENAR / Math.max(w, h));
    const tuval = document.createElement('canvas');
    for (let deneme = 0; deneme < 8; deneme++) {
      tuval.width = Math.max(1, Math.round(w * olcek));
      tuval.height = Math.max(1, Math.round(h * olcek));
      const ctx = tuval.getContext('2d');
      ctx.fillStyle = '#fff'; // saydam PNG'ler siyah görünmesin
      ctx.fillRect(0, 0, tuval.width, tuval.height);
      ctx.drawImage(img, 0, 0, tuval.width, tuval.height);
      for (const kalite of [0.82, 0.72, 0.62]) {
        const sonuc = tuval.toDataURL(tur, kalite);
        if (sonuc.length <= RESIM_MAX_UZUNLUK) return sonuc;
      }
      olcek *= 0.8; // hâlâ büyükse resmi biraz daha küçült
    }
    throw new Error('Resim yeterince küçültülemedi.');
  } finally { URL.revokeObjectURL(adres); }
}

async function resimEkle(i, dosya) {
  formdanOku();
  const kart = document.querySelector(`.soru-kart[data-i="${i}"]`);
  const durum = kart && kart.querySelector('.resim-durum');
  if (durum) { durum.textContent = 'Resim hazırlanıyor…'; durum.className = 'resim-durum soluk kucuk'; }
  try {
    duz.sorular[i].image = await resimSikistir(dosya);
    kartlariCiz();
  } catch (e) {
    if (durum) { durum.textContent = `Resim eklenemedi: ${e.message || e}`; durum.className = 'resim-durum uyari kucuk'; }
  }
}

function resimSatiri(s, i) {
  return `<div class="resim-satir">
        ${s.image ? `<img class="resim-kucuk" src="${esc(s.image)}" alt="${i + 1}. sorunun resmi">` : ''}
        <label class="btn ikincil">${s.image ? 'Resmi değiştir' : 'Resim ekle'}<input type="file" accept="image/*" data-resim="${i}" hidden></label>
        ${s.image ? `<button class="btn tehlike" data-resim-sil="${i}">Resmi kaldır</button>` : ''}
        <span class="resim-durum soluk kucuk">${s.image ? `${Math.round((s.image.length * 0.75) / 1024)} KB` : 'ya da soru metnine tıklayıp Ctrl+V ile yapıştırın'}</span>
      </div>`;
}

// Kartın altındaki önizleme: öğrencinin telefonunda nasıl görüneceği (formüller dahil).
function onizlemeHtml(s) {
  const satirlar = s.options.map((o, k) => (o ? `<div class="oniz-sec"><span class="harf h${k}">${HARFLER[k]}</span><span>${mat(o)}</span></div>` : '')).join('');
  const hata = [s.text, ...s.options].some((t) => t && matHataVar(t))
    ? '<div class="oniz-uyari">Bazı formüller hatalı; öğrencilere yazıldığı gibi düz metin olarak görünecek.</div>' : '';
  return `<div class="oniz-baslik">Önizleme</div><div class="oniz-soru">${s.text ? mat(s.text) : '<span class="soluk">Soru metni</span>'}</div>${satirlar}${hata}`;
}
const formulVar = (s) => /\$|\\\(|\\\[/.test([s.text, ...s.options].join(' '));

function kartlariCiz() {
  $('#soru-kartlari').innerHTML = duz.sorular.map((s, i) => `
    <div class="soru-kart" data-i="${i}">
      <div class="baslik"><b>${i + 1}. soru</b>
        <div class="araclar">
          <button class="btn ikincil" data-yukari="${i}" ${i === 0 ? 'disabled' : ''} title="Yukarı taşı">↑</button>
          <button class="btn ikincil" data-asagi="${i}" ${i === duz.sorular.length - 1 ? 'disabled' : ''} title="Aşağı taşı">↓</button>
          <button class="btn tehlike" data-kaldir="${i}">Sil</button>
        </div></div>
      <textarea class="s-metin" rows="2" maxlength="2000" placeholder="Soru metni (matematik için $...$)">${esc(s.text)}</textarea>
      ${resimSatiri(s, i)}
      ${[0, 1, 2, 3].map((k) => `
        <div class="sec-satir">
          <span class="harf h${k}">${HARFLER[k]}</span>
          <input type="text" class="s-secenek" data-k="${k}" maxlength="500" value="${esc(s.options[k])}" placeholder="${k < 2 ? 'Şık (zorunlu)' : 'Şık (isteğe bağlı)'}">
          <label class="dogru-sec"><input type="radio" name="dogru-${i}" value="${k}" ${s.correct === k ? 'checked' : ''}> doğru</label>
        </div>`).join('')}
      <div class="sure-satir">
        <label for="sure-${i}">Çözüm süresi (saniye)</label>
        <input id="sure-${i}" class="s-sure" type="number" inputmode="numeric" min="${SURE_MIN}" max="${SURE_MAX}" step="1" placeholder="${soruSuresi({})}" value="${s.duration ?? ''}">
        <span class="soluk kucuk">${SURE_MIN}–${SURE_MAX} arası; boş bırakılırsa ${soruSuresi({})} saniye.</span>
      </div>
      <div class="onizleme" ${formulVar(s) ? '' : 'hidden'}>${onizlemeHtml(s)}</div>
    </div>`).join('');
  $('#soru-kartlari').oninput = (ev) => {
    const kart = ev.target.closest('.soru-kart'); if (!kart) return;
    const s = kartOku(kart);
    const oniz = kart.querySelector('.onizleme');
    oniz.hidden = !formulVar(s);
    if (!oniz.hidden) oniz.innerHTML = onizlemeHtml(s);
  };
  $('#soru-kartlari').onclick = (ev) => {
    const b = ev.target.closest('button'); if (!b) return;
    formdanOku();
    const S = duz.sorular;
    if (b.dataset.kaldir !== undefined) {
      const i = +b.dataset.kaldir;
      if (S[i].text || S[i].options.some((o) => o)) { if (!confirm(`${i + 1}. soru silinsin mi?`)) return; }
      const [c] = S.splice(i, 1); if (c.id) duz.silinecek.push(c.id);
    }
    if (b.dataset.yukari !== undefined) { const i = +b.dataset.yukari; [S[i - 1], S[i]] = [S[i], S[i - 1]]; }
    if (b.dataset.asagi !== undefined) { const i = +b.dataset.asagi; [S[i + 1], S[i]] = [S[i], S[i + 1]]; }
    if (b.dataset.resimSil !== undefined) S[+b.dataset.resimSil].image = null;
    kartlariCiz();
  };
  $('#soru-kartlari').onchange = (ev) => {
    const inp = ev.target.closest('input[data-resim]');
    if (inp && inp.files && inp.files[0]) resimEkle(+inp.dataset.resim, inp.files[0]);
  };
  // Panodan resim yapıştırma (Ctrl+V). Panoda resim yoksa normal metin yapıştırma çalışır.
  $('#soru-kartlari').onpaste = (ev) => {
    const kart = ev.target.closest('.soru-kart');
    const oge = [...((ev.clipboardData && ev.clipboardData.items) || [])].find((it) => it.type.startsWith('image/'));
    if (!kart || !oge) return;
    ev.preventDefault();
    resimEkle(+kart.dataset.i, oge.getAsFile());
  };
}

function kartOku(kart) {
  const s = duz.sorular[+kart.dataset.i];
  s.text = kart.querySelector('.s-metin').value.trim();
  kart.querySelectorAll('.s-secenek').forEach((inp) => { s.options[+inp.dataset.k] = inp.value.trim(); });
  const r = kart.querySelector('input[type=radio]:checked');
  s.correct = r ? +r.value : -1;
  const sure = kart.querySelector('.s-sure').value.trim();
  s.duration = sure === '' ? null : Number(sure);
  return s;
}

function formdanOku() {
  document.querySelectorAll('#soru-kartlari .soru-kart').forEach(kartOku);
}

// "Cevap: B" ya da doğru şıkkın başına * koyma biçimini anlar.
function metniCoz(metin) {
  const bloklar = metin.replace(/\r/g, '').split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean);
  const sorular = []; const hatalar = [];
  bloklar.forEach((blok, bi) => {
    const s = bosSoru(); const govde = [];
    blok.split('\n').forEach((satir) => {
      const t = satir.trim(); if (!t) return;
      // Şık satırı: "A) ...", "B. ...", "C: ...", "D - ..." ya da küçük harfle yalnızca "a) ...".
      // ("a - b = ?" gibi matematik satırları şık sanılmasın.)
      const sec = t.match(/^(\*)?\s*([A-D])\s*(?:[)\]]|[.:\-–](?=\s))\s*(.*)$/) || t.match(/^(\*)?\s*([a-d])\s*[)\]]\s*(.*)$/);
      const cvp = t.match(/^(cevap|doğru cevap|dogru cevap|doğru|dogru|yanıt|yanit)\s*[:=\-–]?\s*([A-Da-d])\b/i);
      const sur = t.match(/^(süre|sure|çözüm süresi|cozum suresi)\s*[:=\-–]?\s*(\d+)\s*(sn|saniye|s)?\.?$/i);
      if (sur) s.duration = Number(sur[2]);
      else if (cvp) s.correct = HARFLER.indexOf(cvp[2].toUpperCase());
      else if (sec) { const k = HARFLER.indexOf(sec[2].toUpperCase()); s.options[k] = sec[3].trim(); if (sec[1]) s.correct = k; }
      else govde.push(govde.length ? t : t.replace(/^\d+\s*[).]\s+/, ''));
    });
    s.text = govde.join('\n');
    const sorun = soruSorunu(s);
    if (sorun) hatalar.push(`${bi + 1}. blok: ${sorun}`); else sorular.push(s);
  });
  return { sorular, hatalar };
}

function topluEkle() {
  formdanOku();
  const { sorular, hatalar } = metniCoz($('#toplu-metin').value);
  duz.sorular = duz.sorular.filter((s) => s.id || s.text || s.options.some((o) => o));
  duz.sorular.push(...sorular);
  if (!duz.sorular.length) duz.sorular.push(bosSoru());
  kartlariCiz();
  $('#toplu-sonuc').innerHTML = `<div class="bilgi">${sorular.length} soru eklendi. Kaydetmeyi unutmayın.</div>${
    hatalar.length ? `<div class="uyari">Eklenemeyenler:<br>${hatalar.map(esc).join('<br>')}</div>` : ''}`;
  if (sorular.length && !hatalar.length) $('#toplu-metin').value = '';
}

function soruSorunu(s) {
  if (!s.text) return 'soru metni boş';
  if (!s.options[0] || !s.options[1]) return 'en az A ve B şıkları dolu olmalı';
  if (s.correct < 0) return 'doğru cevap seçilmemiş';
  if (!s.options[s.correct]) return 'doğru olarak seçilen şık boş';
  if (s.duration !== null && s.duration !== undefined
    && !(Number.isInteger(s.duration) && s.duration >= SURE_MIN && s.duration <= SURE_MAX)) {
    return `süre ${SURE_MIN} ile ${SURE_MAX} saniye arasında tam sayı olmalı`;
  }
  return '';
}

async function kaydet() {
  formdanOku();
  const kutu = $('#duzenle-hata'); kutu.hidden = true;
  // Tamamen boş bırakılmış kartları yok say
  const sorular = duz.sorular.filter((s) => s.text || s.options.some((o) => o) || s.id);
  const sorunlar = sorular.map((s, i) => { const m = soruSorunu(s); return m ? `${i + 1}. soru: ${m}` : ''; }).filter(Boolean);
  const baslik = $('#quiz-baslik').value.trim() || 'Adsız soru seti';
  if (sorunlar.length) { kutu.innerHTML = sorunlar.map(esc).join('<br>'); kutu.hidden = false; kutu.scrollIntoView({ block: 'center' }); return; }
  try {
    // Resimli sorular büyük olabilir; tek yazma isteği sınırını aşmamak için parça parça kaydedilir.
    const paketler = [writeBatch(db)]; let boyut = 0; let adet = 0;
    const paket = (ek) => {
      if (adet && (boyut + ek > 4000000 || adet >= 400)) { paketler.push(writeBatch(db)); boyut = 0; adet = 0; }
      boyut += ek; adet++;
      return paketler[paketler.length - 1];
    };
    sorular.forEach((s, i) => {
      const ref = s.id ? doc(db, 'quizzes', duz.id, 'questions', s.id) : doc(collection(db, 'quizzes', duz.id, 'questions'));
      s.id = ref.id;
      const veri = { text: s.text, options: s.options.slice(0, 4), correct: s.correct, order: i, duration: soruSuresi(s) };
      if (s.image) veri.image = s.image;
      paket(5000 + (s.image ? s.image.length : 0)).set(ref, veri);
    });
    duz.silinecek.forEach((id) => paket(200).delete(doc(db, 'quizzes', duz.id, 'questions', id)));
    paket(500).update(doc(db, 'quizzes', duz.id), { title: baslik, questionCount: sorular.length, updatedAt: serverTimestamp() });
    for (const p of paketler) await p.commit();
    duz.silinecek = []; duz.sorular = sorular.length ? sorular : [bosSoru()];
    kartlariCiz();
    kutu.className = 'bilgi'; kutu.textContent = `Kaydedildi (${sorular.length} soru).`; kutu.hidden = false;
    setTimeout(() => { kutu.hidden = true; kutu.className = 'uyari'; }, 2500);
  } catch (e) { kutu.className = 'uyari'; kutu.textContent = `Kaydedilemedi: ${hataMetni(e)}`; kutu.hidden = false; }
}

// =================== OTURUM BAŞLATMA ===================
async function kodAyir(sid) {
  for (let deneme = 0; deneme < 8; deneme++) {
    const kod = String(Math.floor(100000 + Math.random() * 900000));
    try {
      // Kural: bu kod zaten varsa "create" reddedilir, başka kod deneriz.
      await setDoc(doc(db, 'joinCodes', kod), { sid, createdAt: serverTimestamp() });
      return kod;
    } catch { /* dolu, tekrar dene */ }
  }
  throw new Error('Katılım kodu üretilemedi');
}

async function oturumBaslat(quizId, buton) {
  if (buton) buton.disabled = true;
  try {
    const [q, qs] = await Promise.all([
      getDoc(doc(db, 'quizzes', quizId)),
      getDocs(query(collection(db, 'quizzes', quizId, 'questions'), orderBy('order'))),
    ]);
    if (qs.empty) { alert('Bu soru setinde soru yok.'); return; }
    const ref = doc(collection(db, 'sessions'));
    const kod = await kodAyir(ref.id);
    await setDoc(ref, {
      quizId,
      title: q.data().title || 'Ders',
      status: 'waiting',
      currentIndex: -1,
      questionIds: qs.docs.map((d) => d.id),
      questionCount: qs.size,
      durationSec: soruSuresi(qs.docs[0].data()),
      questionStartedAt: null,
      current: null,
      results: {},
      joinCode: kod,
      createdAt: serverTimestamp(),
    });
    history.pushState(null, '', `admin.html?oturum=${ref.id}`);
    canliAc(ref.id);
  } catch (e) {
    alert(`Oturum başlatılamadı: ${hataMetni(e)}`);
  } finally { if (buton) buton.disabled = false; }
}

// =================== CANLI OTURUM ===================
const c = {
  sid: null, ref: null, oturum: null, sorular: [], katilimci: 0, cevapSayisi: 0,
  dinleyiciler: [], cevapDinleyici: null, cevapIndex: null, sayacId: null, kapaniyor: false,
  hesaplaniyor: false, otoKapatZaman: null, qrCizildi: false,
};

window.addEventListener('popstate', () => {
  const id = new URLSearchParams(location.search).get('oturum');
  if (!kullanici) return;
  if (id) canliAc(id); else { canliKapat(); panelAc(); }
});

function canliKapat() {
  c.dinleyiciler.forEach((f) => f()); c.dinleyiciler = [];
  if (c.cevapDinleyici) { c.cevapDinleyici(); c.cevapDinleyici = null; }
  if (c.sayacId) { clearInterval(c.sayacId); c.sayacId = null; }
}

async function canliAc(sid) {
  canliKapat();
  Object.assign(c, { sid, ref: doc(db, 'sessions', sid), oturum: null, sorular: [], katilimci: 0, cevapSayisi: 0, cevapIndex: null, kapaniyor: false, hesaplaniyor: false, qrCizildi: false });
  goster('ekran-yukleniyor');
  ekranAcikTut();
  try {
    const ilk = await getDoc(c.ref);
    if (!ilk.exists()) { hata('Oturum bulunamadı.'); return; }
    const s = ilk.data();
    const sorular = await Promise.all((s.questionIds || []).map((id) => getDoc(doc(db, 'quizzes', s.quizId, 'questions', id))));
    c.sorular = sorular.map((d) => (d.exists() ? d.data() : null));
  } catch (e) { hata(`Oturum açılamadı: ${esc(hataMetni(e))}`); return; }

  c.dinleyiciler.push(onSnapshot(collection(db, 'sessions', sid, 'participants'), (snap) => {
    c.katilimci = snap.size; sayilariYaz();
    takmaListesiCiz(snap.docs.map((x) => ({ id: x.id, ...x.data({ serverTimestamps: 'estimate' }) })));
  }));
  c.dinleyiciler.push(onSnapshot(c.ref, (snap) => {
    if (!snap.exists()) { hata('Oturum silinmiş.'); return; }
    c.oturum = snap.data({ serverTimestamps: 'estimate' });
    canliCiz();
  }, (e) => hata(`Bağlantı hatası: ${esc(hataMetni(e))}`)));

  $('#ilk-soru').onclick = () => soruBaslat(0);
  // Uygunsuz takma adı projektörden gizleme (öğrenci bu bayrağı kaldıramaz)
  $('#takma-liste').onclick = async (ev) => {
    const b = ev.target.closest('button[data-gizle]');
    if (!b || !c.sid) return;
    b.disabled = true;
    try { await updateDoc(doc(db, 'sessions', c.sid, 'participants', b.dataset.gizle), { hidden: true }); } catch (e) { b.disabled = false; alert(`Gizlenemedi: ${hataMetni(e)}`); }
  };
  $('#sure-bitir').onclick = () => soruyuKapat();
  $('#bitti-panel').onclick = () => { canliKapat(); panelAc(); };
  $('#ust-sag').querySelector('#tam-ekran') || $('#ust-sag').insertAdjacentHTML('afterbegin', '<button class="btn hayalet" id="tam-ekran">Tam ekran</button>');
  $('#tam-ekran').onclick = () => {
    if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => {});
  };
}

function cevaplariDinle(i) {
  if (c.cevapIndex === i) return;
  if (c.cevapDinleyici) c.cevapDinleyici();
  c.cevapIndex = i; c.cevapSayisi = 0;
  c.cevapDinleyici = onSnapshot(query(collection(db, 'sessions', c.sid, 'answers'), where('qIndex', '==', i)), (snap) => {
    c.cevapSayisi = snap.size; sayilariYaz();
  });
}

// Projektörde bekleme ekranı: takma adlar (gizlenmemiş olanlar), katılış sırasına göre.
// Takma adlar yalnızca burada görünür; cevaplarla hiçbir yerde birleştirilmez.
function takmaListesiCiz(katilimcilar) {
  const zaman = (k) => (k.joinedAt && k.joinedAt.toMillis ? k.joinedAt.toMillis() : 0);
  const adli = katilimcilar.filter((k) => k.nick && !k.hidden).sort((a, b) => zaman(a) - zaman(b));
  const misafir = katilimcilar.length - adli.length;
  $('#takma-liste').innerHTML = adli.map((k) => `<span class="takma-cip">${esc(k.nick)}<button type="button" data-gizle="${esc(k.id)}" title="Bu adı gizle" aria-label="${esc(k.nick)} adını gizle">×</button></span>`).join('')
    + (misafir > 0 && adli.length ? `<span class="takma-misafir">+ ${misafir} misafir</span>` : '');
}

function sayilariYaz() {
  $('#katilim-sayi').textContent = c.katilimci;
  $('#canli-cevap-sayac').textContent = `Cevaplayan: ${c.cevapSayisi} / ${Math.max(c.katilimci, c.cevapSayisi)}`;
  // Herkes cevap verdiyse soruyu otomatik kapat
  const s = c.oturum;
  if (s && s.status === 'question' && c.katilimci > 0 && c.cevapSayisi >= c.katilimci && !c.kapaniyor) {
    if (!c.otoKapatZaman) c.otoKapatZaman = setTimeout(() => { c.otoKapatZaman = null; soruyuKapat(); }, 1200);
  }
}

// Projektörde resim: aynı resim her güncellemede yeniden çizilmesin (titreme olmasın).
function resimKoy(sec, src) {
  const k = $(sec);
  k.hidden = !src;
  if (k._src === src) return;
  k._src = src;
  k.innerHTML = src ? resimHtml(src) : '';
}

function bolumGoster(id) {
  ['canli-bekle', 'canli-soru', 'canli-sonuc', 'canli-bitti'].forEach((b) => { $(`#${b}`).hidden = b !== id; });
  goster('ekran-canli');
}

function canliCiz() {
  const s = c.oturum;
  document.body.classList.toggle('soru-acik', s.status === 'question');
  if (s.status !== 'question' && c.sayacId) { clearInterval(c.sayacId); c.sayacId = null; }
  if (s.status === 'waiting') beklemeCiz(s);
  else if (s.status === 'question') soruCiz(s);
  else if (s.status === 'results') sonucCiz(s);
  else if (s.status === 'finished') {
    $('#canli-bitti-baslik').textContent = `${s.title} · ders sonucu`;
    $('#canli-bitti-icerik').innerHTML = genelHtml(s.results, s.questionCount);
    bolumGoster('canli-bitti');
  }
}

function beklemeCiz(s) {
  const adres = new URL(`./?s=${encodeURIComponent(c.sid)}`, location.href).href;
  const kokAdres = new URL('./', location.href).href;
  $('#canli-baslik').textContent = s.title;
  $('#canli-kod').textContent = s.joinCode || '';
  $('#canli-adres').textContent = kokAdres.replace(/^https?:\/\//, '');
  const toplam = c.sorular.reduce((t, q) => t + (q ? soruSuresi(q) : 0), 0);
  $('#bekle-soru-bilgi').textContent = `${s.questionCount} soru · toplam süre ${sureYazi(toplam)}`;
  if (!c.qrCizildi) {
    QRCode.toCanvas($('#qr'), adres, { width: 440, margin: 1, errorCorrectionLevel: 'M' }).catch((e) => console.error(e));
    c.qrCizildi = true;
  }
  sayilariYaz();
  bolumGoster('canli-bekle');
}

function soruCiz(s) {
  const i = s.currentIndex;
  cevaplariDinle(i);
  $('#canli-soru-no').textContent = `Soru ${i + 1} / ${s.questionCount}`;
  $('#canli-soru-metni').innerHTML = s.current ? mat(s.current.text) : '';
  resimKoy('#canli-soru-resim', c.sorular[i] && c.sorular[i].image);
  $('#canli-secenekler').innerHTML = (s.current ? s.current.options : []).map((o, k) => (String(o).trim()
    ? `<div class="secenek"><span class="harf h${k}">${HARFLER[k]}</span><span class="secenek-metin">${mat(o)}</span></div>` : '')).join('');
  $('#canli-soru-durum').textContent = '';
  bolumGoster('canli-soru');
  sayilariYaz();
  if (c.sayacId) clearInterval(c.sayacId);
  const tik = () => {
    const o = c.oturum;
    if (!o || o.status !== 'question' || !o.questionStartedAt) return;
    const kalan = o.questionStartedAt.toMillis() + o.durationSec * 1000 - sunucuSimdi();
    const sn = Math.max(0, Math.ceil(kalan / 1000));
    $('#canli-sayac').textContent = sn;
    $('#canli-sayac').classList.toggle('az', sn <= 5);
    $('#canli-sure-cubuk').classList.toggle('az', sn <= 5);
    $('#canli-sure-cubuk span').style.width = `${Math.max(0, Math.min(1, kalan / (o.durationSec * 1000))) * 100}%`;
    if (kalan <= 0) $('#canli-soru-durum').textContent = 'Süre doldu, son cevaplar bekleniyor…';
    // Sunucu, süre + ağ payı dolunca cevapları zaten reddeder; biz biraz daha bekleyip kapatıyoruz.
    if (kalan <= -(AG_PAYI_SN * 1000 + 700)) soruyuKapat();
  };
  tik();
  c.sayacId = setInterval(tik, 250);
}

async function soruBaslat(i) {
  const q = c.sorular[i];
  if (!q) { alert('Bu soru bulunamadı (soru setinden silinmiş olabilir). Sonraki soruya geçin.'); return; }
  document.querySelectorAll('#sonraki, #ilk-soru').forEach((b) => { b.disabled = true; });
  try {
    // Resim varsa önce ayrı belgeye yazılır; öğrenciler soruyu görünce bir kez okur.
    if (q.image) await setDoc(doc(db, 'sessions', c.sid, 'images', String(i)), { data: q.image });
    const aktif = { text: q.text, options: q.options }; // DOĞRU CEVAP BURAYA YAZILMAZ
    if (q.image) aktif.image = true;
    await updateDoc(c.ref, {
      status: 'question',
      currentIndex: i,
      questionStartedAt: serverTimestamp(),
      durationSec: soruSuresi(q), // bu sorunun süresi (kurallar geç cevabı buna göre reddeder)
      current: aktif,
    });
  } catch (e) { alert(`Soru başlatılamadı: ${hataMetni(e)}`); } finally {
    document.querySelectorAll('#sonraki, #ilk-soru').forEach((b) => { b.disabled = false; });
  }
}

async function soruyuKapat() {
  if (c.kapaniyor) return;
  const s = c.oturum; if (!s) return;
  c.kapaniyor = true;
  if (c.otoKapatZaman) { clearTimeout(c.otoKapatZaman); c.otoKapatZaman = null; }
  try {
    // 1) Önce soruyu kapat: bundan sonra sunucu yeni cevapları reddeder.
    if (s.status === 'question') await updateDoc(c.ref, { status: 'results' });
    // 2) Sonra cevapları sunucudan bir kez say ve hazır özeti yaz.
    await sonucuHesapla(s.currentIndex);
  } catch (e) {
    console.error(e);
    $('#canli-soru-durum').textContent = `Kapatılamadı: ${hataMetni(e)}`;
  } finally { c.kapaniyor = false; }
}

async function sonucuHesapla(i) {
  if (c.hesaplaniyor) return;
  c.hesaplaniyor = true;
  try {
    const q = c.sorular[i];
    const [cev, kat] = await Promise.all([
      getDocsFromServer(query(collection(db, 'sessions', c.sid, 'answers'), where('qIndex', '==', i))),
      getCountFromServer(collection(db, 'sessions', c.sid, 'participants')),
    ]);
    const counts = [0, 0, 0, 0];
    cev.forEach((d) => { const k = d.data().choice; if (k >= 0 && k < 4) counts[k]++; });
    const cevaplayan = counts.reduce((a, b) => a + b, 0);
    const toplam = Math.max(kat.data().count, cevaplayan);
    const dogru = counts[q.correct];
    await updateDoc(c.ref, {
      [`results.q${i}`]: {
        text: q.text, options: q.options, correct: q.correct, counts, image: !!q.image,
        correctCount: dogru, wrongCount: cevaplayan - dogru, blankCount: toplam - cevaplayan, total: toplam,
      },
    });
  } finally { c.hesaplaniyor = false; }
}

function sonucCiz(s) {
  const i = s.currentIndex;
  const r = s.results && s.results[`q${i}`];
  $('#canli-sonuc-no').textContent = `Soru ${i + 1} / ${s.questionCount} · sonuç`;
  const son = i + 1 >= s.questionCount;
  resimKoy('#canli-sonuc-resim', c.sorular[i] && c.sorular[i].image);
  const btn = $('#sonraki');
  btn.textContent = son ? 'Genel sonucu göster ▶' : `${i + 2}. soruya geç ▶`;
  btn.onclick = son ? bitir : () => soruBaslat(i + 1);
  if (!r) {
    $('#canli-sonuc-metni').innerHTML = s.current ? mat(s.current.text) : '';
    $('#canli-sonuc-icerik').innerHTML = '<div class="donen"></div><p class="ortala soluk">Sonuçlar hesaplanıyor…</p>';
    $('#canli-sonuc-bilgi').textContent = '';
    btn.disabled = true;
    // Sayfa hesaplama sırasında kapanmışsa burada tamamlanır.
    if (!c.kapaniyor) sonucuHesapla(i).catch((e) => { $('#canli-sonuc-icerik').innerHTML = `<div class="uyari">Sonuç hesaplanamadı: ${esc(hataMetni(e))}</div>`; });
  } else {
    btn.disabled = false;
    $('#canli-sonuc-metni').innerHTML = mat(r.text);
    $('#canli-sonuc-icerik').innerHTML = sonucKartlari(r) + secenekCubuklari(r);
    $('#canli-sonuc-bilgi').textContent = `${r.total} katılımcı · ${r.correctCount + r.wrongCount} cevap`;
  }
  bolumGoster('canli-sonuc');
}

async function bitir() {
  try { await updateDoc(c.ref, { status: 'finished', current: null }); } catch (e) { alert(`Bitirilemedi: ${hataMetni(e)}`); }
}

basla();
