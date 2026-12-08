// Builds the static site that Caddy (or any static file server) serves.
// Copies only the files the browser loads and writes Brotli and gzip copies
// next to each text file so the server never compresses on the fly.
//
//   node app/tools/build-static.cjs /srv/gradthon/site
//
// The new build is written beside the target and swapped in at the end, so
// visitors never see a half-copied site.
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

const app = path.resolve(__dirname, '..');
const target = path.resolve(process.argv[2] ?? path.join(app, '..', 'dist'));
const served = new Set(['.html', '.css', '.js', '.mjs', '.json', '.svg', '.jpg', '.png', '.webp', '.ttf', '.txt', '.md']);
const compressible = new Set(['.html', '.css', '.js', '.mjs', '.json', '.svg', '.txt', '.md']);
const skipDirs = new Set(['tests', 'tools', 'node_modules']);
const skipFiles = new Set(['README.txt', 'package.json']);

if (target === app || target.startsWith(app + path.sep)) {
  console.error('Choose an output folder outside app/.');
  process.exit(1);
}

const staging = target + '.next';
fs.rmSync(staging, { recursive: true, force: true });
let files = 0, raw = 0, brotli = 0;

(function copy(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const from = path.join(dir, entry.name);
    const rel = path.relative(app, from);
    if (entry.isDirectory()) {
      if (!skipDirs.has(entry.name)) copy(from);
      continue;
    }
    const ext = path.extname(entry.name);
    if (!served.has(ext) || skipFiles.has(rel)) continue;
    const to = path.join(staging, rel);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    const data = fs.readFileSync(from);
    fs.writeFileSync(to, data);
    files++; raw += data.length;
    if (compressible.has(ext) && data.length > 1024) {
      const br = zlib.brotliCompressSync(data, { params: {
        [zlib.constants.BROTLI_PARAM_QUALITY]: 11,
        [zlib.constants.BROTLI_PARAM_SIZE_HINT]: data.length,
      } });
      fs.writeFileSync(to + '.br', br);
      fs.writeFileSync(to + '.gz', zlib.gzipSync(data, { level: 9 }));
      brotli += br.length;
    } else brotli += data.length;
  }
})(app);

if (!fs.existsSync(path.join(staging, 'index.html'))) {
  console.error('Build is missing index.html.');
  process.exit(1);
}
const previous = target + '.previous';
fs.rmSync(previous, { recursive: true, force: true });
if (fs.existsSync(target)) fs.renameSync(target, previous);
fs.renameSync(staging, target);
fs.rmSync(previous, { recursive: true, force: true });

const mb = n => (n / 1048576).toFixed(1) + ' MB';
console.log(`Built ${files} files into ${target}`);
console.log(`Download per first visit: ${mb(raw)} uncompressed, about ${mb(brotli)} with Brotli.`);
