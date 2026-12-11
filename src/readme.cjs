function render(manifest, { RELATIONS, STATUSES, escapeHtml: e, bytes }) {
  const palettes = {
  rose: ['#9b405d','#81334c','#f8edf1','#e7c8d3'],
  amber: ['#8b5b1b','#714914','#f7f0e6','#e5d2b7'],
  teal: ['#21736d','#1b5c57','#e9f4f2','#beddd8'],
  indigo: ['#4658a1','#354580','#eef0f8','#cbd1e9'],

    violet: ['#5b48a8', '#48378f', '#f4f1fc', '#ddd6f3'],
    blue: ['#1f6482', '#174e66', '#eef6fa', '#c5dfea'],
    green: ['#2e6d50', '#23553e', '#eef6f1', '#c4dfd0'],
    graphite: ['#3f434e', '#2c2f38', '#f1f2f5', '#d5d8e0']
  };
  const [accent, accentHover, accentSoft, accentRing] = palettes[manifest.accent] || palettes.blue;
  const dotColors = { main: accent, data: '#2b6cb0', images: '#2f855a', references: '#b7791f', versions: '#6b7280' };
  const statusStyles = { final: 'st-final', needsChanges: 'st-warn', draft: 'st-draft' };
  const formatDate = value => {
    const d = new Date(value);
    if (!value || !Number.isFinite(d.getTime())) return '';
    const p = n => String(n).padStart(2, '0');
    const local = new Date(d.getTime() + 8 * 3600000);
    return `${local.getUTCFullYear()}/${p(local.getUTCMonth() + 1)}/${p(local.getUTCDate())} ${p(local.getUTCHours())}:${p(local.getUTCMinutes())}`;
  };
  const fileExt = name => {
    const raw = String(name || '');
    const dot = raw.lastIndexOf('.');
    return dot > 0 && dot < raw.length - 1 ? raw.slice(dot + 1, dot + 6).toUpperCase() : 'FILE';
  };
  const extTone = ext => {
    if (['PNG', 'JPG', 'JPEG', 'WEBP', 'SVG', 'GIF'].includes(ext)) return 'ext-img';
    if (['XLS', 'XLSX', 'CSV'].includes(ext)) return 'ext-data';
    if (['PDF', 'DOC', 'DOCX', 'PPT', 'PPTX'].includes(ext)) return 'ext-doc';
    return 'ext-gen';
  };
  const renderCard = (f, key) => {
    const href = f.archivePath.split('/').map(encodeURIComponent).join('/');
    const ext = fileExt(f.name);
    const isMain = key === 'main';
    const tags = [];
    if (key !== 'versions' && f.status && f.status !== 'unspecified' && STATUSES[f.status]) {
      tags.push(`<span class="tag ${statusStyles[f.status] || ''}">${e(STATUSES[f.status])}</span>`);
    }
    if (f.versionLabel) tags.push(`<span class="tag tag-ver">${e(f.versionLabel)}</span>`);
    if (f.contributor) tags.push(`<span class="tag tag-user">整理人：${e(f.contributor)}</span>`);
    tags.push(`<span class="meta-text">${bytes(f.size)}</span>`);
    const modified = formatDate(f.modifiedAt || f.modified);
    if (modified) tags.push(`<span class="meta-text">更新 ${e(modified)}</span>`);
    const note = String(f.note || '').trim();
    const previewAttr = manifest.isPreview && f.id ? ` data-preview-id="${e(f.id)}"` : '';
    return `<article class="file${isMain ? ' primary' : ''}">
      <div class="file-row">
        <div class="ext ${extTone(ext)}" aria-hidden="true">${e(ext)}</div>
        <div class="file-body">
          <div class="file-head">
            <a class="file-name" href="${href}"${previewAttr}>${e(f.name)}</a>
          </div>
          <div class="meta-bar">${tags.join('')}</div>
          ${note ? `<p class="note">${e(note)}</p>` : ''}
        </div>
        <a class="open-btn${isMain ? ' open-primary' : ''}" href="${href}"${previewAttr}>${isMain ? '打开主文件' : '打开'}</a>
      </div>
    </article>`;
  };
  const activeGroups = Object.entries(RELATIONS).filter(([key]) => manifest.files.some(f => f.relation === key));
  const groups = activeGroups.map(([key, info]) => {
    const files = manifest.files.filter(f => f.relation === key);
    const cards = files.map(f => renderCard(f, key)).join('');
    if (key === 'versions') {
      return `<details id="versions" class="history"><summary><span class="summary-left"><i class="dot" style="background:${dotColors[key]}"></i><strong>历史版本</strong><span class="count">${files.length}</span></span><span class="summary-toggle">展开 / 收起</span></summary><div class="history-list">${cards}</div></details>`;
    }
    return `<section id="${key}" class="group"><div class="group-head"><i class="dot" style="background:${dotColors[key]}"></i><h2>${info.label}</h2><span class="count">${files.length}</span></div><div class="card-list">${cards}</div></section>`;
  }).join('');
  const nav = activeGroups.length > 1
    ? `<nav class="jump" aria-label="文件分类导航">${activeGroups.map(([key, value]) => `<a href="#${key}"><i class="dot" style="background:${dotColors[key]}"></i><span>${value.label}</span><b>${manifest.files.filter(f => f.relation === key).length}</b></a>`).join('')}</nav>`
    : '';
  const created = formatDate(manifest.createdAt);
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"><title>${e(manifest.title)}</title><style>
:root{--accent:${accent};--accent-hover:${accentHover};--accent-soft:${accentSoft};--accent-ring:${accentRing};--bg:#f3f4f6;--surface:#ffffff;--ink:#111827;--body:#374151;--muted:#6b7280;--line:#e5e7eb}
*{box-sizing:border-box}
body{margin:0;min-height:100vh;background:linear-gradient(180deg,#eef1f5 0%,#f6f7f9 260px,#f3f4f6 100%);color:var(--ink);font:15px/1.65 'Noto Sans SC','Microsoft YaHei UI','Microsoft YaHei',-apple-system,sans-serif;font-variant-numeric:tabular-nums;-webkit-font-smoothing:antialiased}
main{max-width:920px;margin:0 auto;padding:40px 24px 72px}
.hero{background:var(--surface);border:1px solid var(--line);border-top:4px solid var(--accent);border-radius:18px;padding:32px 36px;box-shadow:0 1px 2px rgba(15,23,42,.04),0 10px 30px rgba(15,23,42,.05)}
.hero h1{margin:0;font-size:28px;line-height:1.35;font-weight:700;letter-spacing:-.02em;overflow-wrap:anywhere}
.intro{margin:14px 0 0;color:var(--body);font-size:15px;line-height:1.75;white-space:pre-wrap;overflow-wrap:anywhere}
.hero-meta{display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin-top:18px}
.stat{display:inline-flex;align-items:center;padding:4px 11px;border-radius:999px;background:#f3f4f6;color:var(--body);font-size:13px;font-weight:500}
.stat-warn{background:#fef3c7;color:#92400e}
.jump{display:flex;flex-wrap:wrap;gap:8px;margin-top:22px;padding-top:20px;border-top:1px solid #f0f2f5}
.jump a{display:inline-flex;align-items:center;gap:8px;padding:7px 14px;border:1px solid var(--line);border-radius:10px;background:#fafbfc;color:var(--ink);text-decoration:none;font-size:13px;font-weight:500;transition:background-color .15s,border-color .15s}
.jump a:hover{background:var(--accent-soft);border-color:var(--accent-ring);color:var(--accent)}
.jump b{font-weight:600;color:var(--muted);font-size:12px}
.dot{display:inline-block;width:8px;height:8px;border-radius:50%;flex-shrink:0}
.group,.history{margin-top:32px}
.group-head{display:flex;align-items:center;gap:10px;margin-bottom:14px;padding:0 4px}
.group-head h2{margin:0;font-size:18px;font-weight:700;letter-spacing:-.01em}
.count{display:inline-flex;align-items:center;justify-content:center;min-width:24px;height:22px;padding:0 8px;border-radius:999px;background:#e5e7eb;color:#374151;font-size:12px;font-weight:600}
.card-list,.history-list{display:grid;gap:12px}
.file{background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:20px 24px;box-shadow:0 1px 2px rgba(15,23,42,.03);transition:border-color .15s,box-shadow .15s}
.file:hover{border-color:#d1d5db;box-shadow:0 4px 14px rgba(15,23,42,.06)}
.file.primary{border-color:var(--accent-ring);border-left:4px solid var(--accent);background:linear-gradient(180deg,var(--accent-soft) 0%,var(--surface) 72px)}
.file-row{display:grid;grid-template-columns:44px minmax(0,1fr) auto;gap:16px;align-items:start}
.ext{width:44px;height:48px;border-radius:10px;display:grid;place-items:center;font:700 11px/1 'Segoe UI',sans-serif;letter-spacing:.03em;border:1px solid transparent;flex-shrink:0}
.ext-img{background:#ecfdf5;color:#047857;border-color:#a7f3d0}
.ext-data{background:#eff6ff;color:#1d4ed8;border-color:#bfdbfe}
.ext-doc{background:#f5f3ff;color:#5b21b6;border-color:#ddd6fe}
.ext-gen{background:#f3f4f6;color:#374151;border-color:#e5e7eb}
.file-body{min-width:0}
.file-head{display:flex;align-items:center;gap:10px}
.file-name{color:var(--ink);font-size:16px;font-weight:600;text-decoration:none;overflow-wrap:anywhere;line-height:1.45}
.file.primary .file-name{font-size:17px}
.file-name:hover{color:var(--accent);text-decoration:underline;text-underline-offset:4px}
.meta-bar{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:8px}
.tag{display:inline-flex;align-items:center;padding:2px 9px;border-radius:6px;font-size:12px;font-weight:600;background:#f3f4f6;color:#374151}
.st-final{background:#dcfce7;color:#166534}
.st-warn{background:#fef3c7;color:#92400e}
.st-draft{background:#e0e7ff;color:#3730a3}
.tag-ver{background:var(--accent-soft);color:var(--accent)}
.tag-user{background:#f3f4f6;color:#374151}
.meta-text{color:var(--muted);font-size:12px}
.meta-text + .meta-text::before{content:'·';margin-right:8px;color:#cbd5e1}
.note{margin:12px 0 0;padding:11px 14px;border-radius:10px;background:#f8fafc;border:1px solid #eef2f6;color:var(--body);font-size:14px;line-height:1.7;white-space:pre-wrap;overflow-wrap:anywhere}
.open-btn{display:inline-flex;align-items:center;justify-content:center;min-height:38px;padding:0 16px;border-radius:10px;border:1px solid #d1d5db;background:var(--surface);color:var(--ink);text-decoration:none;font-size:13px;font-weight:600;white-space:nowrap;transition:background-color .15s,border-color .15s,color .15s}
.open-btn:hover{border-color:var(--accent);background:var(--accent-soft);color:var(--accent)}
.open-primary{background:var(--accent);border-color:var(--accent);color:#fff;padding:0 18px}
.open-primary:hover{background:var(--accent-hover);border-color:var(--accent-hover);color:#fff}
.history{background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:16px 20px}
.history summary{display:flex;align-items:center;justify-content:space-between;gap:12px;cursor:pointer;list-style:none;font-size:15px}
.history summary::-webkit-details-marker{display:none}
.summary-left{display:flex;align-items:center;gap:10px}
.summary-toggle{font-size:12px;color:var(--muted);font-weight:500}
.history-list{margin-top:16px;padding-top:16px;border-top:1px solid #f0f2f5}
a:focus-visible,summary:focus-visible{outline:2px solid var(--accent);outline-offset:3px}
@media(max-width:640px){main{padding:20px 14px 48px}.hero{padding:22px 20px}.hero h1{font-size:22px}.file{padding:16px}.file-row{grid-template-columns:40px minmax(0,1fr)}.open-btn{grid-column:1/-1;width:100%;margin-top:4px}}
</style></head><body><main><header class="hero"><h1>${e(manifest.title)}</h1>${manifest.description ? `<p class="intro">${e(manifest.description)}</p>` : ''}<div class="hero-meta"><span class="stat">${manifest.files.length} 份材料</span>${created ? `<span class="stat">${e(created)}</span>` : ''}${manifest.omittedHistory ? '<span class="stat stat-warn">本次不交付历史版本</span>' : ''}</div>${nav}</header>${groups}</main></body></html>`;
}
module.exports = { render };
