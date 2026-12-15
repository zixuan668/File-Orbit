// Operates on the user's real workspace; no sample files or automatic exports.
const actionTour = (() => {
  let active = false, index = 0, timer, seenDialog = false, lastTarget = null, previousFocus;
  const visible = selector => [...document.querySelectorAll(selector)].find(el => el.getClientRects().length);
  const currentFile = () => project.files.find(f => f.id === selected);
  const main = () => project.files.find(f=>f.relation==='main');
  const attachment = () => project.files.findLast(f=>f.relation!=='main');
  const editorTarget = selector => visible(selector) || visible('#tab-file') || visible('#file-list');
  const steps = [
    {
      title:'放入主文件', hint:'点高亮处或拖入希望对方先读的文件，例如课程报告。',
      target:()=>visible('#list-add-main, #list-edit-main, #main-drop') || visible('#toggle-wheel'), done:()=>!!main(),
      feedback:()=>main() ? '主文件 · '+main().name : '一个交付包只有一份主文件'
    },
    {
      title:'添加一份关联材料', hint:'点“添加文件”，选择分类并放入附件。同一路径的文件会自动跳过，不会重复添加。',
      target:()=>visible('#add-file'), done:()=>!!attachment(),
      feedback:()=>attachment() ? '清单共 '+project.files.length+' 份 · '+attachment().name+'（'+labels[attachment().relation]+'）' : '可在材料清单中搜索文件名，确认是否已添加'
    },
    {
      title:'写下这份文件的用途', hint:'在高亮框里写一句用途，例如“核对报告第 3 节的数据”。说明留空也能导出。',
      target:()=>editorTarget('#file-note'), done:()=>!!currentFile()?.note.trim(),
      prepare:()=>selectFile(attachment() || main()),
      feedback:()=>currentFile() ? (currentFile().note.trim()?'已填写 · ':'正在编辑 · ')+currentFile().name : '先从清单中选择一份文件',
      optionalNote:true, skip:'稍后填写'
    },
    {
      title:'标明文件状态', hint:'为主文件选择当前进度。准备提交的版本可标为“已定稿”。',
      prepare:()=>selectFile(main()), target:()=>editorTarget('#file-status'),
      done:()=>!!main() && !!main().status && main().status!=='unspecified',
      feedback:()=>!main()?'尚未添加主文件':currentFile()?.id!==main().id?'请在清单中选中 '+main().name:main().name+' · '+(statusLabels[main().status] || '未标注')
    },
    {
      prepare:()=>showInspectorTab('delivery'), title:'为交付包命名', hint:'核对文件包名称。可以沿用主文件名，或改成对方熟悉的项目名称。',
      feedback:()=>project.title.trim() && project.title!=='未命名交付包'?'名称已就绪':'填好名称即可继续',
      target:()=>visible('#project-title') || visible('#tab-delivery'), done:()=>!!project.title.trim() && project.title!=='未命名交付包'
    },
    {
      title:'交付检查 · 文件能否打包？', hint:'点“检查通过”或异常提示，核对文件数量和可读性。原文件失效需要处理，空白说明可以保留。',
      target:()=>visible('#check-handoff'), dialog:'交付完整性检查', done:()=>seenDialog,
      feedback:()=>seenDialog?'已查看检查结果，下一步核对阅读顺序':'查看结果后点“返回整理”'
    },
    {
      title:'预览 · 对方会看到什么？', hint:'点“预览交付包”，试着找出主文件和刚添加的附件。只看这一页，能说出附件的用途吗？',
      target:()=>visible('#preview'), dialog:'接收者说明页预览', done:()=>seenDialog,
      feedback:()=>seenDialog?'需要调整时，可返回文件详情修改说明':'看完后关闭预览，回到工作区'
    },
    {
      title:'导出并交付', hint:'点“导出 ZIP”选择 ZIP 的保存位置。对方解压后，打开“先看这里.html”即可查看说明和分类材料。',
      target:()=>visible('#export')||visible('#reveal'), done:()=>true, feedback:()=> '完成引导不会自动导出文件'
    }
  ];
  const host = document.createElement('product-tour');
  host.id='action-tour';
  host.hidden=true;
  document.body.append(host);
  const practice=host.querySelector('#tour-window');
  const maximize=document.querySelector('#maximize-window');
  const returnButton=document.querySelector('#open-workspace');
  let drill=null, resized=false, folded=false, shown=true;
  const windowSteps={
    size:{
      title:'调整工作区大小', target:()=>maximize, done:()=>resized,
      hint:'点高亮按钮切换最大化和还原。还原后，拖动窗口边缘可以调整大小。',
      feedback:()=>resized?'已切换大小，再点一次可切回':'试试“'+maximize.title+'”'
    },
    desktop:{
      title:'回桌面找文件', target:()=>windowSteps.desktop.done()?null:visible('#compact'), done:()=>folded && shown && preferences.windowMode==='workspace',
      hint:'点高亮按钮收起窗口，项目会保留。双击悬浮球即可返回，或单击后选择“进入工作区”。',
      feedback:()=>windowSteps.desktop.done()?'窗口练习完成':'也可右键托盘图标，选“打开详细工作区”'
    }
  };
  steps.push({title:'查看交付结果',hint:'导出后，点“打开所在文件夹”定位 ZIP。接收者应完整解压并打开“先看这里.html”。',target:()=>visible('#reveal')||visible('#export'),done:()=>true,feedback:()=>exportedPath?'已生成交付包':'只有你点击导出才会生成文件'});
  const currentStep=()=>windowSteps[drill] || steps[index];
  window.orbit.onMaximized(()=>{
    if(active && drill==='size' && preferences.windowMode==='workspace') {
      resized=true;
      update();
    }
  });
  window.orbit.onVisibility(value=>{
    shown=value;
    if(active && drill==='desktop' && !value) folded=true;
    update();
  });
  practice.onclick=()=>{
    resized=false;
    folded=false;
    showStep(index,'size');
    maximize.focus();
  };
  function selectFile(file) {
    showInspectorTab('file');
    if(file && currentFile()!==file) focusFile(file.id);
  }
  function update() {
    if(!active)return;
    const step=currentStep(), modal=document.querySelector('#modal');
    if(modal.open && step.dialog===document.querySelector('#modal-title').textContent)seenDialog=true;
    const floating=preferences.windowMode==='floating';
    returnButton.classList.toggle('tour-return',floating && !modal.open);
    if(!shown || modal.open || floating || document.body.matches('.settings-open, .help-open')) {
      host.hidden=true;
      lastTarget=null;
      return;
    }
    const done=step.done();
    const returned=drill==='desktop' && done;
    const finalStep=!drill && index>=7;
    const pass=host.querySelector('#tour-pass');
    const editing=!!step.optionalNote && !!currentFile();
    pass.hidden=finalStep || returned || (editing && done);
    host.querySelector('#guide-next').hidden=editing && !done;
    pass.classList.toggle('primary',editing && !done);
    pass.classList.toggle('quiet',!editing || done);
    practice.hidden=!!drill || index>1;
    host.querySelector('#guide-prev').hidden=drill ? drill==='size' : index===0;
    host.present({
      title:returned?'已返回工作区':step.title,
      hint:returned?'原来的材料还在。继续刚才的步骤，或再练习一次窗口切换。':step.hint,
      label:drill?'窗口练习':index<2?'收集材料':index<5?'整理文件':'检查与交付',
      number:drill?(drill==='size'?1:2):index===8?1:index+1,
      total:drill?2:index===8?1:8,
      done, editing, feedback:step.feedback()
    });
    const target=step.target();
    if(target!==lastTarget) {
      lastTarget=target;
      const narrow=innerWidth<=760 && !target?.closest('.topbar');
      const block=narrow ? 'start' : 'nearest';
      target?.scrollIntoView({block,inline:'nearest',behavior:'instant'});
    }
    host.position(target);
  }
  function showStep(next, exercise=null) {
    drill=exercise;
    index=next;seenDialog=false;lastTarget=null;
    const step=currentStep();
    step.prepare?.();
    host.querySelector('#tour-pass').textContent=drill==='desktop'?'退出练习':step.skip || '跳过此步';
    host.querySelector('#guide-next').textContent=drill==='desktop'?'继续整理':index>=7?'完成引导':'继续';
    update();
  }
  async function stop() {
    active=false;clearInterval(timer);host.dismiss();
    returnButton.classList.remove('tour-return');
    if(host.contains(document.activeElement)) (previousFocus?.isConnected?previousFocus:document.querySelector('#help'))?.focus();
    try {applyPreferences(await call('set-preferences',{onboardingSeen:true,onboardingVersion:guideVersionRequired}));}
    catch(error){toast(error.message,true);}
  }
  function advance() {
    if(drill==='size')return showStep(index,'desktop');
    if(drill==='desktop')return showStep(index);
    if(index>=7)return stop();
    showStep(index+1);
  }
  document.querySelector('#guide-next').onclick=()=>{if(currentStep().done())advance();};
  document.querySelector('#guide-prev').onclick=()=>drill ? showStep(index,'size') : showStep(Math.max(0,index-1));
  document.querySelector('#tour-pass').onclick=advance;
  document.querySelector('#guide-skip').onclick=stop;

  document.addEventListener('keydown',event=>{if(active && !host.hidden && event.key==='Escape'){event.preventDefault();stop();}});
  window.addEventListener('resize',update);
  new MutationObserver(update).observe(document.querySelector('#modal'),{attributes:true,attributeFilter:['open']});
  document.addEventListener('scroll',()=>{if(active&&!host.hidden)host.position(currentStep().target());},true);
  return {async start(at=0){
    if(busy)return;
    if(typeof closeHelpCenter==='function')closeHelpCenter();
    clearInterval(timer);previousFocus=document.activeElement;
    if(document.querySelector('#modal').open)document.querySelector('#modal').close();
    if(document.body.classList.contains('settings-open'))await leaveSettings('workspace');
    if(preferences.windowMode!=='workspace')await enterWorkspace();
    if(typeof syncWorkspaceView==='function'){wheelCollapsed=false;syncWorkspaceView();}
    if(typeof at==='number'&&at>0&&at<8&&!main())at=0;
    if(at===1){filter='all';render();}
    active=true;resized=folded=false;showStep(at==="desktop"?0:at,at==="desktop"?"desktop":null);timer=setInterval(update,150);
    host.querySelector('#guide-skip').focus({preventScroll:true});
  }};
})();
function openHelpGuide(invite=false){
 if(!invite){document.querySelector('#guide-invite')?.remove();actionTour.start().catch(error=>toast(error.message,true));return;}
 if(document.querySelector('#guide-invite'))return;
 const card=document.createElement('section');card.id='guide-invite';card.setAttribute('aria-label','开始使用');
 card.innerHTML='<strong>一起整理第一份交付包</strong><div><button id="guide-invite-later" class="quiet">自己探索</button><button id="guide-invite-start" class="primary">带我操作</button></div>';
 document.querySelector('.main').prepend(card);
 card.querySelector('#guide-invite-start').onclick=()=>openHelpGuide();
 card.querySelector('#guide-invite-later').onclick=async()=>{card.remove();try{applyPreferences(await call('set-preferences',{onboardingSeen:true,onboardingVersion:guideVersionRequired}));}catch(error){toast(error.message,true);}};
}
