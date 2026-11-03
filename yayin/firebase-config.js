// =====================================================================
//  FIREBASE AYARLARI — Bu dosyayı yalnızca BİR KEZ, kurulum sırasında düzenleyeceksiniz.
//
//  Firebase konsolunda "Web uygulaması ekle" dedikten sonra size şuna benzeyen
//  bir kod gösterilir:
//
//      const firebaseConfig = {
//        apiKey: "AIza....",
//        authDomain: "....firebaseapp.com",
//        projectId: "....",
//        storageBucket: "....",
//        messagingSenderId: "....",
//        appId: "1:....:web:...."
//      };
//
//  Aşağıdaki örnek bloğun YERİNE kendi "const firebaseConfig = { ... };" bloğunuzu
//  yapıştırın. Başka hiçbir satırı değiştirmeyin.
//
//  Not: Bu bilgiler gizli şifre DEĞİLDİR; her Firebase web uygulamasında herkese
//  açıktır. Verilerinizi koruyan şey Firestore güvenlik kurallarıdır (firestore.rules).
// =====================================================================

// ---- KENDİ BLOĞUNUZU BURAYA YAPIŞTIRIN (bu satırın altından) ----
const firebaseConfig = {
  apiKey: "BURAYA_YAPISTIRIN",
  authDomain: "",
  projectId: "",
  storageBucket: "",
  messagingSenderId: "",
  appId: ""
};
// ---- (bu satırın üstüne kadar) ----


// İsteğe bağlı ayar: süresi girilmemiş sorular için varsayılan süre (saniye, 5–300).
// Her sorunun kendi süresi yönetici panelindeki "Çözüm süresi" alanından girilir.
var QUIZ_AYAR = { soruSuresiSaniye: 30 };

// Aşağıdaki satırlara dokunmayın.
window.FIREBASE_CONFIG = firebaseConfig;
window.QUIZ_AYAR = QUIZ_AYAR;
