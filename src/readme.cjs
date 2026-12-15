const fs = require('node:fs');
const path = require('node:path');
// Bundle the same self-contained page for the sandbox, local shares and ZIP recipients.
const styles = fs.readFileSync(path.join(__dirname, 'readme.css'), 'utf8');
const cover = fs.readFileSync(path.join(__dirname, 'readme-cover.svg'), 'utf8');

const palettes = {
  violet: ['#604cad', '#40317e', '#f1effb', '#d6d0ef'],
  blue: ['#216887', '#124668', '#e9f4fa', '#bad6e6'],
  green: ['#2e6d50', '#1c4c38', '#eaf5ee', '#bad9c8'],
  graphite: ['#474c5b', '#242734', '#eff0f4', '#ced1dc'],
  rose: ['#9b405d', '#722940', '#fbecf0', '#ebc3cf'],
  amber: ['#935912', '#643809', '#fcf2df', '#e9d0a4'],
  teal: ['#21736d', '#134b49', '#e6f5f2', '#b6ded8'],
  indigo: ['#4658a1', '#2a3778', '#eceffa', '#c5cced']
};
const paths = {
  main: 'M6 3h8l5 5v13H6zM14 3v6h5M9 13h6M9 17h6',
  data: 'M4 4h16v16H4zM4 10h16M10 10v10M4 15h16',
  images: 'M3 4h18v16H3zM3 17l6-5 4 4 3-3 5 4M10 9a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
  references: 'M4 4h6l2 1 2-1h6v15h-6l-2 1-2-1H4zM12 5v15',
  versions: 'M3 11a9 9 0 1 1 2 7M3 4v7h7M12 7v6l4 2',
  folder: 'M3 5h7l2 3h9v12H3zM3 10h18',
  calendar: 'M4 5h16v16H4zM8 3v4M16 3v4M4 10h16',
  arrow: 'M5 19 19 5M6 5h13v13',
  down: 'm6 9 6 6 6-6',
  check: 'm4 12 5 5L20 6'
};
const icon = key => `<svg class="line-icon" aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[key]||paths.main}"/></svg>`;
const tones = {
  pdf: 'red', doc: 'blue', docx: 'blue', ppt: 'orange', pptx: 'orange',
  csv: 'green', xls: 'green', xlsx: 'green', ods: 'green',
  png: 'purple', jpg: 'purple', jpeg: 'purple', webp: 'purple', svg: 'purple', gif: 'purple'
};

function render(manifest, { RELATIONS, STATUSES, escapeHtml: e, bytes }) {
  const [accent, deep, soft, ring] = Object.hasOwn(palettes, manifest.accent) ? palettes[manifest.accent] : palettes.violet;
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
  const renderFile = (f, key) => {
    const href = f.archivePath.split('/').map(encodeURIComponent).join('/');
    const ext = fileExt(f.name);
    const tone = tones[ext.toLowerCase()] || 'neutral';
    const isMain = key === 'main';
    const meta = [];
    if (key !== 'versions' && Object.hasOwn(statusStyles, f.status)) {
      meta.push(`<span class="${statusStyles[f.status]}">${f.status === 'final' ? icon('check') : ''}${e(STATUSES[f.status])}</span>`);
    }
    if (f.versionLabel) meta.push(`<span>${e(f.versionLabel)}</span>`);
    if (f.contributor) meta.push(`<span>整理人 ${e(f.contributor)}</span>`);
    meta.push(`<span>${bytes(f.size)}</span>`);
    const modified = formatDate(f.modifiedAt || f.modified);
    if (modified) meta.push(`<span>更新于 ${e(modified)}</span>`);
    const note = String(f.note || '').trim();
    const previewAttr = manifest.isPreview && f.id ? ` data-preview-id="${e(f.id)}"` : '';
    return `<article class="file${isMain ? ' primary' : ''}">
      <div class="sheet ${tone}" aria-hidden="true"><span>${e(ext)}</span></div>
      <div class="file-body">
        <a class="file-name" href="${href}"${previewAttr}>${e(f.name)}</a>
        ${note ? `<p class="note">${e(note)}</p>` : ''}
        <div class="meta-bar">${meta.join('')}</div>
      </div>
      <a class="open-btn" href="${href}"${previewAttr} aria-label="打开 ${e(f.name)}">${isMain ? '打开主文件' : '打开'}${icon('arrow')}</a>
    </article>`;
  };

  const sections = Object.entries(RELATIONS).map(([key, info]) => ({
    key, label: e(info.label), files: manifest.files.filter(f => f.relation === key)
  })).filter(group => group.files.length);
  const groups = sections.map(({ key, label, files }) => {
    const rows = files.map(f => renderFile(f, key)).join('');
    const heading = `<h2>${label}</h2>`;
    if (key === 'versions') {
      return `<details id="versions" class="history"><summary><strong>${label}</strong>${icon('down')}</summary>${rows}</details>`;
    }
    return `<section id="${key}" class="group">${heading}${rows}</section>`;
  }).join('');
  const nav = sections.length > 1
    ? `<nav class="jump" aria-label="文件分类导航">${sections.map(({key, label, files}) =>
        `<a href="#${key}">${icon(RELATIONS[key].icon || key)}<span>${label}</span><b>${files.length}</b></a>`
      ).join('')}</nav>`
    : '';
  const created = formatDate(manifest.createdAt);
  return `<!doctype html>
<html lang="zh-CN"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>${e(manifest.title)}</title>
<style>
:root { --accent:${accent}; --deep:${deep}; --soft:${soft}; --ring:${ring}; }
${styles}
</style></head>
<body>
<header><div class="cover">
  <div class="cover-text">
    <h1>${e(manifest.title)}</h1>
    ${manifest.description ? `<p class="intro">${e(manifest.description)}</p>` : ''}
    <div class="facts">
      <span>${icon('folder')}${manifest.files.length} 份材料</span>
      ${created ? `<span>${icon('calendar')}${created}</span>` : ''}
      ${manifest.omittedHistory ? '<span class="st-warn">本次不交付历史版本</span>' : ''}
    </div>
  </div>
  ${cover}
</div></header>
<main>${nav}<div class="files">${groups}</div></main>
</body></html>`;
}
module.exports = { render };
