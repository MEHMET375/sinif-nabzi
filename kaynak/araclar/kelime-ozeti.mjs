// Yasaklı kelime listesinden, takma ad filtresinin kullandığı özet (hash) dizilerini üretir.
// Liste dosyası depoya KONMAZ (her satırda bir kelime; "*" ile başlayanlar "içinde geçerse" engellenir,
// diğerleri yalnızca tam kelime olarak). Kullanım: node araclar/kelime-ozeti.mjs liste.txt
import fs from 'node:fs';
import { metinSadelestir, metinOzeti } from '../src/ortak.js';

const satirlar = fs.readFileSync(process.argv[2], 'utf8').split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
const icinde = new Set(); const kelime = new Set(); const uzunluk = new Set();
for (const s of satirlar) {
  if (s.startsWith('*')) { const t = metinSadelestir(s.slice(1)); icinde.add(metinOzeti(t)); uzunluk.add(t.length); }
  else kelime.add(metinOzeti(metinSadelestir(s)));
}
const yaz = (a) => `[${[...a].sort((x, y) => x - y).join(', ')}]`;
console.log(`const YASAK_ICINDE_OZET = new Set(${yaz(icinde)});`);
console.log(`const YASAK_ICINDE_UZUNLUK = ${yaz(uzunluk)};`);
console.log(`const YASAK_KELIME_OZET = new Set(${yaz(kelime)});`);
