// Small local server for the sheet: node serve.js  ->  http://127.0.0.1:8765
// For phones on the same Wi-Fi: HOST=0.0.0.0 node serve.js
//
// It also keeps a copy of the character on this Mac:
//   saves/latest.json             newest copy sent by any device
//   saves/history/YYYY-MM-DD.json last copy of each day
//   saves/replaced/<time>.json    copies you chose to replace with "Keep this one"
const http = require('http'), fs = require('fs'), path = require('path');
const root = __dirname, port = Number(process.env.PORT) || 8765, host = process.env.HOST || '127.0.0.1';
const SAVES = path.join(root, 'saves'), LATEST = path.join(SAVES, 'latest.json');
const MAX_BODY = 20 * 1024 * 1024; // portraits can make backups a few MB
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml' };

const send = (res, code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(obj)); };
const writeAtomic = (file, text) => { fs.mkdirSync(path.dirname(file), { recursive: true }); const tmp = file + '.tmp'; fs.writeFileSync(tmp, text); fs.renameSync(tmp, file); };
const readLatest = () => { try { return JSON.parse(fs.readFileSync(LATEST, 'utf8')); } catch { return null; } };
const stamp = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };

function handleApi(req, res, url) {
  if (req.method === 'GET') {
    const data = readLatest();
    return data ? send(res, 200, data) : send(res, 404, { error: 'No copy on this Mac yet' });
  }
  if (req.method !== 'POST') return send(res, 405, { error: 'Method not allowed' });
  let size = 0; const chunks = [];
  req.on('data', c => { size += c.length; if (size > MAX_BODY) { send(res, 413, { error: 'Too large' }); req.destroy(); } else chunks.push(c); });
  req.on('end', () => {
    if (size > MAX_BODY) return;
    let data;
    try { data = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { return send(res, 400, { error: 'Not JSON' }); }
    if (!data || data.app !== 'drawsteel-sheet' || typeof data.sheet !== 'object' || !data.sheet) return send(res, 400, { error: 'Not a character sheet' });
    const incoming = String(data.sheet.updatedAt || ''), current = readLatest(), stored = String(current?.sheet?.updatedAt || '');
    const base = String(data.base || ''), force = url.searchParams.get('force') === '1';
    // A device may only replace the copy it last saw. If another device saved in between, refuse
    // (unless the player chose "Keep this one"), so changes from the other device aren't lost.
    const changedElsewhere = current && stored !== base && stored !== incoming;
    if (changedElsewhere && !force) return send(res, 409, { error: 'The Mac has a different, newer copy', updatedAt: stored });
    delete data.base;
    const text = JSON.stringify(data);
    try {
      if (changedElsewhere) writeAtomic(path.join(SAVES, 'replaced', `${stored.replace(/[:.]/g, '-')}.json`), JSON.stringify(current));
      writeAtomic(LATEST, text);
      writeAtomic(path.join(SAVES, 'history', `${stamp()}.json`), text);
    } catch (e) { return send(res, 500, { error: 'Could not write on the Mac' }); }
    send(res, 200, { ok: true, updatedAt: incoming });
  });
}

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  const p = decodeURIComponent(url.pathname);
  if (p === '/api/sheet') return handleApi(req, res, url);
  const file = path.join(root, p === '/' ? 'index.html' : p);
  if (!file.startsWith(root + path.sep) || p.includes('/.') || p.startsWith('/saves')) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(buf);
  });
}).listen(port, host, () => console.log(`Sheet at http://${host}:${port} (copies saved in ${SAVES})`));
