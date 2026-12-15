function wheelMarkup(sectors,counts) {
  return sectors.map(({key,angle,half,label,color,icon:shape})=>{
    const [x,y]=point(155,angle),count=counts[key]||0;
    const title=label==='图片与素材'?'图片素材':label.length>4?label.slice(0,3)+'…':label;
    return `<g style="--sector-tint:${color}"><title>${label} · ${count} 个文件</title><path class="sector ${key}" d="${sectorPath(angle-half,angle+half)}" data-relation="${key}" role="button" tabindex="0" aria-label="${label}，已有${count}个文件"/><g transform="translate(${x-11},${y-(count?32:25)})" class="sector-icon"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${icons[shape]||icons.main}</svg></g><text class="sector-label" x="${x}" y="${y+(count?10:20)}">${title}</text>${count?`<text class="sector-sub" x="${x}" y="${y+31}">${count} 份</text>`:''}</g>`;
  }).join('');
}
