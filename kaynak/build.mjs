// Kaynak kodu tek dosyalık paketlere çevirir ve KaTeX dosyalarını siteye kopyalar.
// Kullanım (kaynak klasöründe): npm install && npm run build
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

for (const ad of ['ogrenci', 'yonetici']) {
  await build({
    entryPoints: [`src/${ad}.js`], bundle: true, minify: true, format: 'esm',
    target: 'es2020', outfile: `../yayin/js/${ad}.js`, legalComments: 'none',
  });
}

// KaTeX (matematik yazımı) siteye gömülü olsun diye CSS ve woff2 yazı tiplerini kopyala.
// Yalnızca woff2 kullanıldığı için CSS'teki woff/ttf yedek bağlantıları çıkarılır.
const kaynak = 'node_modules/katex/dist';
const hedef = '../yayin/katex';
fs.rmSync(hedef, { recursive: true, force: true });
fs.mkdirSync(path.join(hedef, 'fonts'), { recursive: true });
const css = fs.readFileSync(path.join(kaynak, 'katex.min.css'), 'utf8')
  .replace(/,url\(fonts\/[^)]+\.woff\) format\("woff"\)/g, '')
  .replace(/,url\(fonts\/[^)]+\.ttf\) format\("truetype"\)/g, '');
fs.writeFileSync(path.join(hedef, 'katex.min.css'), css);
for (const f of fs.readdirSync(path.join(kaynak, 'fonts'))) {
  if (f.endsWith('.woff2')) fs.copyFileSync(path.join(kaynak, 'fonts', f), path.join(hedef, 'fonts', f));
}
console.log('Paketler hazır.');
