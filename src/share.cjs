const http = require('node:http');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const fs = require('node:fs');
const fsp = fs.promises;
const { exportBundle, importBundleZip, makeReadme, assignArchivePaths, validateProject } = require('./core.cjs');

const MIME = {
  '.txt': 'text/plain; charset=utf-8', '.csv': 'text/csv; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.pdf': 'application/pdf', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif',
  '.webp': 'image/webp', '.svg': 'image/svg+xml', '.zip': 'application/zip'
};

function localAddress() {
  const candidates = [];
  for (const entries of Object.values(os.networkInterfaces())) {
    for (const entry of entries || []) {
      if (entry.family === 'IPv4' && !entry.internal) candidates.push(entry.address);
    }
  }
  return candidates[0] || '127.0.0.1';
}

class ShareManager {
  constructor(baseDir) {
    this.baseDir = path.resolve(baseDir);
    this.server = null;
    this.shares = new Map();
  }

  async ensureServer() {
    if (this.server) return;
    const server = http.createServer((req, res) => this.handleRequest(req, res));
    server.on('clientError', (_error, socket) => { try { socket.end('HTTP/1.1 400 Bad Request\r\n\r\n'); } catch {} });
    await new Promise((resolve, reject) => {
      const onError = error => { reject(error); };
      server.once('error', onError);
      server.listen(0, '0.0.0.0', () => { server.removeListener('error', onError); resolve(); });
    });
    this.server = server;
  }

  async create(raw, options = {}) {
    await this.closeAll();
    await fsp.mkdir(this.baseDir, { recursive: true });
    const id = crypto.randomBytes(18).toString('base64url');
    const workDir = path.join(this.baseDir, id);
    await fsp.mkdir(workDir);
    try {
      const project = validateProject(raw);
      const zipPath = path.join(workDir, 'snapshot.zip');
      const exported = await exportBundle({ ...project, accent: options.accent, categoryLabels: options.categoryLabels }, zipPath, () => {}, { compression: options.compression });
      const imported = await importBundleZip(zipPath, workDir);
      const root = imported.extractDir;
      const createdAt = new Date().toISOString();
      const html = makeReadme({
        ...imported.project,
        files: assignArchivePaths(imported.project.files, imported.project.categories),
        createdAt,
        accent: options.accent,
        categoryLabels: options.categoryLabels,
        omittedHistory: project.files.length - imported.project.files.length
      });
      await fsp.writeFile(path.join(root, '先看这里.html'), html, 'utf8');
      await fsp.rm(zipPath, { force: true });
      await this.ensureServer();
      const address = this.server.address();
      const host = localAddress();
      const url = `http://${host}:${address.port}/${id}/`;
      const share = { id, root, workDir, url, createdAt, count: exported.count, localOnly: host === '127.0.0.1' };
      this.shares.set(id, share);
      return { id, url, createdAt, count: exported.count, localOnly: share.localOnly };
    } catch (error) {
      await fsp.rm(workDir, { recursive: true, force: true }).catch(() => {});
      if (!this.shares.size) await this.closeServer();
      throw error;
    }
  }

  get(id) { return this.shares.get(String(id || '')) || null; }

  async stop(id) {
    const key = String(id || '');
    const share = this.shares.get(key);
    if (!share) return false;
    this.shares.delete(key);
    await fsp.rm(share.workDir, { recursive: true, force: true }).catch(() => {});
    if (!this.shares.size) await this.closeServer();
    return true;
  }

  async closeServer() {
    const server = this.server;
    this.server = null;
    if (!server) return;
    server.closeIdleConnections?.();
    server.closeAllConnections?.();
    await new Promise(resolve => server.close(() => resolve()));
  }

  async closeAll() {
    const roots = [...this.shares.values()].map(share => share.workDir);
    this.shares.clear();
    await this.closeServer();
    await Promise.all(roots.map(root => fsp.rm(root, { recursive: true, force: true }).catch(() => {})));
  }

  async handleRequest(req, res) {
    try {
      if (!['GET', 'HEAD'].includes(req.method)) {
        res.writeHead(405, { Allow: 'GET, HEAD' }); res.end(); return;
      }
      const parsed = new URL(req.url, 'http://localhost');
      const rawSegments = parsed.pathname.split('/').filter(Boolean);
      const segments = rawSegments.map(segment => decodeURIComponent(segment));
      if (!segments.length || segments.some(segment => !segment || segment === '.' || segment === '..' || /[\\/\0]/.test(segment))) {
        res.writeHead(400); res.end('Bad request'); return;
      }
      const share = this.get(segments[0]);
      if (!share) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('链接已失效或分享已停止。'); return; }
      const relative = segments.slice(1);
      const isIndex = !relative.length || (relative.length === 1 && relative[0] === '先看这里.html');
      const filePath = isIndex ? path.join(share.root, '先看这里.html') : path.resolve(share.root, ...relative);
      const safePrefix = path.resolve(share.root) + path.sep;
      if (filePath !== path.join(share.root, '先看这里.html') && !filePath.startsWith(safePrefix)) {
        res.writeHead(403); res.end('Forbidden'); return;
      }
      const stat = await fsp.stat(filePath).catch(() => null);
      if (!stat || !stat.isFile()) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('找不到该材料。'); return; }
      const headers = {
        'Content-Type': isIndex ? 'text/html; charset=utf-8' : (MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream'),
        'Content-Length': stat.size,
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'no-referrer'
      };
      if (!isIndex) headers['Content-Disposition'] = `attachment; filename*=UTF-8''${encodeURIComponent(path.basename(filePath))}`;
      res.writeHead(200, headers);
      if (req.method === 'HEAD') { res.end(); return; }
      const stream = fs.createReadStream(filePath);
      stream.on('error', () => { try { res.destroy(); } catch {} });
      stream.pipe(res);
    } catch (_error) {
      if (!res.headersSent) res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('无法读取该链接。');
    }
  }
}

module.exports = { ShareManager, localAddress };
