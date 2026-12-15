// Project-scoped schema shared by the desktop process, workspace and quick picker.
const OrbitCategories = (() => {
  const defaults = [
    ['data','数据资料','#547e9b','data'], ['images','图片与素材','#498267','images'],
    ['references','参考文献','#a17c3d','references'], ['versions','历史版本','#9275ab','versions'],
    ['other','其他附件','#757b89','folder']
  ].map(([id,label,color,icon])=>({id,label,color,icon}));
  const icons = ['folder','data','images','references','versions','main','link','check','sparkle'];
  const validId = id => typeof id==='string' && (defaults.some(c=>c.id===id)||/^c_[0-9a-f]{8,32}$/.test(id));
  const validLabel = s => typeof s==='string' && !!s.trim() && s.trim().length<=12 && !/[<>:"/\\|?*\x00-\x1f]/.test(s);
  function parse(rows) {
    if (!Array.isArray(rows)||rows.length<2||rows.length>24||!rows.some(c=>c?.id==='versions')) throw Error('需保留历史版本和至少一个其他分类，最多 24 类');
    const ids=new Set(), names=new Set(['主文件']);
    return rows.map(c=>{
      if (!c || !validId(c.id)||ids.has(c.id)||!validLabel(c.label)||names.has(c.label.trim().toLowerCase())) throw Error('分类名称须唯一，限 1–12 字，不含文件名禁用字符');
      ids.add(c.id);names.add(c.label.trim().toLowerCase());
      return {id:c.id,label:c.label.trim(),color:/^#[a-f\d]{6}$/i.test(c.color)?String(c.color):'#757b89',icon:icons.includes(c.icon)?c.icon:'folder'};
    });
  }
  function legacy(names={},order=[]) {
    const old = {data:'配套数据',images:'插图素材',references:'参考来源'};
    const rows=defaults.map(c=>({...c,label:validLabel(names?.[c.id]) && names[c.id]!==old[c.id]?names[c.id].trim():c.label}));
    const score=c=>Array.isArray(order)&&order.includes(c.id)?order.indexOf(c.id):99;
    rows.sort((a,b)=>score(a)-score(b));
    try {return parse(rows);} catch {return parse(defaults);}
  }
  const labels = rows => Object.fromEntries(rows.map(c=>[c.id,c.label]));
  const sectors = rows => {
    const visible=rows.length>6?[...rows.slice(0,5),{id:'more',label:'更多分类',icon:'folder',color:'#858395'}]:rows;
    const step=360/visible.length;
    return visible.map((c,i)=>({...c,key:c.id,angle:-90+step*i,half:step/2-1}));
  };
  return {defaults,icons,validId,parse,legacy,labels,sectors};
})();
if(typeof module!=='undefined')module.exports=OrbitCategories;
