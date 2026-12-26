import fs from 'fs';
import crypto from 'crypto';
const html = fs.readFileSync('src/app.html', 'utf8');
const server = fs.readFileSync('src/server.js', 'utf8');
const icons = fs.readFileSync('src/icons.json', 'utf8');
const build = crypto.createHash('sha1').update(html + server).digest('hex').slice(0, 10);
const out = server
  .replace('/* __HTML__ */', 'const HTML = ' + JSON.stringify(html.replace('__BUILD__', build)) + ';')
  .replace('/* __ICONS__ */', 'const ICONS = ' + icons + ';')
  .replace('/* __BUILD__ */', "const BUILD = '" + build + "';");
fs.writeFileSync('worker.js', out);
console.log('worker.js', out.length, 'bytes, build', build);
