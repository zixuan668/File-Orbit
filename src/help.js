const helpQuestions = [
  ['入门','File Orbit 可以帮我做什么？','把主文件、配套材料和每份文件的用途整理在一起，生成带说明页的交付包。适合课程作业、论文、设计稿和实验材料交付。'],
  ['文件','附件不知道怎么分类？','参考论文放入参考文献，图表和截图放入图片与素材。暂时不确定的文件可放入其他附件。设置中的圆盘分类支持新建、调整顺序和保存个人模板。'],
  ['文件','每个文件都要写说明吗？','说明选填。单击列表中的“添加说明”，输入它和正文的关系，如“核对报告第三章的问卷统计结果”。按 Enter 保存，Esc 取消。'],
  ['交付','文件检查和预览交付包有什么区别？','文件检查自动核对原文件是否可读。预览交付包用于核对首读顺序和说明。导出后可直接打开 ZIP 或定位所在文件夹。'],
  ['文件','放入、移除文件会改变原文件吗？','放入只记录原文件的位置。移除只从项目清单中移除，不会删除磁盘文件。导出会复制材料，原文件保持不变。'],
  ['文件','主文件、文件状态和历史版本有什么区别？','主文件是接收者的阅读起点，每个项目只有一个；更换后，旧主文件归入历史版本。草稿、待修改、已定稿表示文件进度；历史版本是材料分类。'],
  ['文件','智能分类分错了怎么办？','智能分类依据扩展名和文件名推测用途。选中材料，在右侧修改“文件关系”；刚导入时也可以撤销。它不会理解文件正文。'],
  ['文件','用途说明和“给接收者的话”分别写什么？','用途说明针对单个文件，例如“第三章统计表的原始数据”；给接收者的话针对整个交付，例如“先读报告，再核对数据”。'],
  ['保存','保存项目和导出文件包有什么区别？','保存项目得到 .orbit 文件，记录路径、关系和说明，方便下次继续编辑，不包含原文件。交给别人请导出 ZIP，里面包含材料和阅读说明。'],
  ['保存','关闭软件后内容还在吗？','草稿会自动保存，正常退出前会完成保存。需要保留多个项目时，分别保存为 .orbit 文件；下次从“打开项目”或最近项目中继续。'],
  ['保存','文件移动、改名后打不开怎么办？','选择提示缺失的材料，点击“重新定位”找到原文件的新位置，已有说明和关系会保留。导出前可用“交付检查”确认是否仍有缺失材料。'],
  ['交付','接收者需要安装软件吗？','不需要。完整解压 ZIP 后，打开“先看这里.html”查看说明并打开材料。只在压缩包里预览 HTML 可能无法打开关联文件；材料本身仍需要相应的阅读软件。'],
  ['交付','只读链接为什么在别人的电脑上打不开？','链接来自本机临时服务，需要双方处于可互相访问的同一局域网，并保持 File Orbit 运行。停止分享或退出后失效；网络或防火墙限制也可能阻止访问。跨网络交付可使用 ZIP。'],
  ['交付','文件会上传到云端吗？','整理、保存和打包都在本机进行。主动生成只读链接后，同一局域网中拿到链接的人可以读取那次生成的文件快照；停止分享会使链接失效。'],
  ['交付','已导出的 ZIP 还能继续修改吗？','可以通过“导入交付包”恢复为可编辑项目，软件会校验清单和文件哈希，并把材料恢复到你选择的文件夹。'],
  ['交付','历史版本要一起交吗？压缩策略怎么选？','在“设置 → 收集与交付”决定当前项目是否包含历史版本。智能加速适合日常交付；体积优先尝试更高压缩；仅打包不压缩，适合已压缩的材料。'],
  ['悬浮','悬浮球、悬浮圆盘和工作区怎么切换？','双击悬浮球直接进入工作区，单击展开或收起圆盘，圆盘下方可进入工作区。右上角收起按钮返回悬浮球。启动界面、圆盘大小、置顶和球的不透明度都在“设置 → 悬浮工具”。'],
  ['悬浮','关闭窗口为什么没有退出？','默认关闭时保留悬浮球，在设置的外观页可更改关闭行为。彻底退出请右键悬浮球或托盘图标，选择“退出 File Orbit”。'],
  ['悬浮','快捷键没有反应，怎么修改？','进入“设置 → 快捷键”，点击按键框后按新的组合。Esc 取消，Backspace 清空。全局快捷键被其他软件占用时会提示并保留原设置；也可从悬浮球右键菜单放入文件。']
];
const helpPage=document.createElement('section');helpPage.id='help-page';helpPage.hidden=true;
helpPage.setAttribute('aria-label','帮助中心');
helpPage.innerHTML=`<div class="help-inner"><header class="help-heading"><button id="help-back" class="secondary">返回</button><h1>帮助中心</h1></header>
<section class="help-intro"><div><h2>让说明跟着文件一起交付</h2><p>File Orbit 将主文件、关联材料和用途说明整理成一份可阅读的交付包。</p></div><button id="help-start-tour" class="primary">开始操作引导</button></section>
<div class="practice-list">${[['整理课程作业',0],['添加与分类',1],['填写用途',2],['返回工作区','desktop'],['检查与导出',5],['查看导出结果',8]].map(([title,step])=>`<button class="secondary" data-practice="${step}">${title}</button>`).join('')}</div>
<div class="help-search-row"><h2>常见问题</h2><input id="help-search" type="search" aria-label="搜索常见问题" placeholder="搜索问题"></div>
<nav class="help-topics" aria-label="问题分类">${['全部','入门','文件','保存','交付','悬浮'].map(label=>`<button class="quiet" data-help-topic="${label}" aria-pressed="${label==='全部'}">${label}</button>`).join('')}</nav>
<div id="help-results"></div><p id="help-empty" hidden>没有找到相关问题，试试“保存”“链接”或“悬浮”。</p></div>`;
document.body.append(helpPage);
let helpTopic='全部',helpFocus=null;
function renderHelpQuestions(){
  const query=document.querySelector('#help-search').value.trim().toLowerCase();
  const rows=helpQuestions.filter(([topic,q,a])=>(helpTopic==='全部'||topic===helpTopic)&&(!query||(q+a).toLowerCase().includes(query)));
  document.querySelector('#help-results').innerHTML=rows.map(([,q,a])=>`<details class="help-question" ${query?'open':''}><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('');
  document.querySelector('#help-empty').hidden=!!rows.length;
}
async function openHelpCenter(query=''){
  if(busy)return;
  if(!document.body.classList.contains('help-open'))helpFocus=document.activeElement;
  if(preferences.windowMode!=='workspace')await enterWorkspace();
  closeTopbarMenu();
  helpPage.hidden=false;document.body.classList.add('help-open');
  document.querySelector('#help').setAttribute('aria-current','page');
  helpTopic='全部';document.querySelector('#help-search').value=query;
  document.querySelectorAll('[data-help-topic]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.helpTopic===helpTopic)));
  renderHelpQuestions();helpPage.scrollTop=0;document.querySelector('#help-back').focus();
}
function closeHelpCenter(){
  const wasOpen=!helpPage.hidden;helpPage.hidden=true;document.body.classList.remove('help-open');
  document.querySelector('#help').removeAttribute('aria-current');
  if(wasOpen&&helpPage.contains(document.activeElement))(helpFocus?.isConnected?helpFocus:document.querySelector('#help'))?.focus();
}
document.querySelector('#help').onclick=()=>openHelpCenter().catch(error=>toast(error.message,true));
document.querySelector('#help-back').onclick=closeHelpCenter;
document.querySelector('#help-start-tour').onclick=()=>{closeHelpCenter();openHelpGuide();};
document.querySelector('#help-search').oninput=renderHelpQuestions;
document.querySelectorAll('[data-help-topic]').forEach(button=>button.onclick=()=>{
  helpTopic=button.dataset.helpTopic;
  document.querySelectorAll('[data-help-topic]').forEach(el=>el.setAttribute('aria-pressed',String(el===button)));
  renderHelpQuestions();
});
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!helpPage.hidden&&!document.querySelector('#modal').open){event.preventDefault();closeHelpCenter();}});

helpPage.querySelectorAll('[data-practice]').forEach(b=>b.onclick=()=>{closeHelpCenter();$('#guide-invite')?.remove();const step=b.dataset.practice;actionTour.start(step==='desktop'?step:Number(step)).catch(err=>toast(err.message,true));});
