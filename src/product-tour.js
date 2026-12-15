// The tour is a non-modal overlay. All edits go through the real workspace controls.
class ProductTour extends HTMLElement {
  connectedCallback() {
    if (this.card) return;
    this.innerHTML = `
      <div class="tour-ring" aria-hidden="true"></div>
      <section class="tour-card" aria-label="操作引导">
        <i class="tour-pointer" aria-hidden="true"></i>
        <header>
          <span id="tour-progress"></span>
          <div class="tour-track" aria-hidden="true"></div>
          <span class="tour-count"></span>
          <button id="guide-skip" class="quiet" aria-label="结束引导" title="结束引导 (Esc)">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M6 18 18 6"/></svg>
          </button>
        </header>
        <div class="tour-copy" aria-live="polite" aria-atomic="true">
          <h2 id="tour-title"></h2>
          <p id="tour-hint"></p>
        </div>
        <div id="tour-state" role="status">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">
            <path class="tour-info" d="M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 11v5m0-9v.5"/>
            <path class="tour-pencil" d="M4 16 16.5 3.5a2.8 2.8 0 0 1 4 4L8 20l-5 1zM14 6l4 4"/>
            <path class="tour-check" d="M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M8 12l3 3 5-6"/>
          </svg>
          <span></span>
        </div>
        <button id="tour-window" class="secondary">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">
            <rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 9h18M12 20v-6h9"/>
          </svg>练习缩放窗口与返回桌面
        </button>
        <footer>
          <button id="guide-prev" class="quiet" aria-label="上一步" title="上一步">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m14 5-7 7 7 7"/></svg>上一步
          </button>
          <button id="tour-pass" class="quiet">跳过此步</button>
          <button id="guide-next" class="primary">继续</button>
        </footer>
      </section>`;
    this.card = this.querySelector('.tour-card');
    this.ring = this.querySelector('.tour-ring');
    this.copy = this.querySelector('.tour-copy');
    this.state = this.querySelector('#tour-state span');
    this.track = this.querySelector('.tour-track');
  }

  present({title, hint, label, number, total, done, feedback, editing}) {
    clearTimeout(this.exitTimer);
    this.removeAttribute('closing');
    this.hidden = false;
    const heading = this.querySelector('#tour-title');
    if (heading.textContent !== title || this.querySelector('#tour-hint').textContent !== hint) {
      heading.textContent = title;
      this.querySelector('#tour-hint').textContent = hint;
      this.querySelector('#tour-progress').textContent = label;
      this.querySelector('.tour-count').textContent = number+' / '+total;
      if (this.track.childElementCount !== total) {
        this.track.replaceChildren(...Array.from({length:total},()=>document.createElement('i')));
      }
      Array.from(this.track.children).forEach((segment,i)=>segment.classList.toggle('filled',i<number));
      // Restart only the incoming copy. Movement remains interruptible between steps.
      this.copy.classList.toggle('tour-copy-alt');
    }
    this.toggleAttribute('complete', done);
    this.toggleAttribute('editing', editing);
    if (this.state.textContent !== feedback) {
      this.state.textContent = feedback;
      this.state.title = feedback;
    }
    this.querySelector('#guide-next').disabled = !done;
  }

  dismiss() {
    if (this.hidden || document.documentElement.classList.contains('reduce-motion') ||
        matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.hidden = true;
      return;
    }
    this.setAttribute('closing','');
    this.exitTimer = setTimeout(() => {
      this.hidden = true;
      this.removeAttribute('closing');
    }, 145);
  }

  position(target) {
    const rect = target?.getBoundingClientRect();
    const card = this.card;
    const pad = 14, gap = this.clientWidth<=760 ? 24 : 36;
    card.style.setProperty('--leader', (gap-6)+'px');
    // A centred target can have enough space on one side for a slightly narrower card.
    const room=rect ? Math.floor(Math.max(rect.left,this.clientWidth-rect.right)-gap-pad) : 0;
    card.style.maxWidth=room>=326 && rect.top>=70 ? room+'px' : '';
    const w = card.offsetWidth, h = Math.max(card.offsetHeight,card.scrollHeight);
    const clamp = (n, min, max) => Math.max(min, Math.min(n, max));
    const maxX = this.clientWidth-w-pad, maxY = this.clientHeight-h-pad;
    let x = maxX, y = maxY, side = '';
    this.ring.hidden = !rect;
    if (rect) {
      const cx = rect.left+rect.width/2, cy = rect.top+rect.height/2;
      const radius = target.id === 'main-drop' ? rect.width/2+5 : 12;
      Object.assign(this.ring.style, {
        transform:'translate3d('+(rect.left-5)+'px,'+(rect.top-5)+'px,0)',
        width:(rect.width+10)+'px', height:(rect.height+10)+'px', borderRadius:radius+'px'
      });
      const middleX = clamp(cx-w/2,pad,maxX), middleY = clamp(cy-h/2,pad,maxY);
      const horizontal = [
        ['right',rect.right+gap,middleY],
        ['left',rect.left-gap-w,middleY]
      ];
      const vertical = [
        ['below',middleX,rect.bottom+gap],
        ['above',middleX,rect.top-gap-h]
      ];
      const choices = rect.top<70 ? vertical.concat(horizontal) : horizontal.concat(vertical);
      const fit = choices.find(([,a,b])=>a>=pad && a<=maxX && b>=pad && b<=maxY);
      if (fit) {
        [side,x,y] = fit;
        const pointer = side==='left' || side==='right' ? clamp(cy-y,30,h-30) : clamp(cx-x,30,w-30);
        card.style.setProperty('--pointer',pointer+'px');
      } else {
        // Keep the target clickable even with large system fonts or a long file name.
        const above=cy>this.clientHeight/2;
        const height=Math.floor((above ? rect.top : this.clientHeight-rect.bottom)-gap-pad);
        card.style.setProperty('--dock-height',Math.max(80,height)+'px');
        x = middleX;
        y = above ? pad : Math.ceil(rect.bottom+gap);
      }
    }
    card.toggleAttribute('docked',!!rect && !side);
    if (card.dataset.side !== side) card.dataset.side = side;
    this.toggleAttribute('toast-top',y>82 && (!rect || rect.top>82));
    this.toggleAttribute('toast-left',!!rect && rect.left>this.clientWidth/2);
    card.style.transform = 'translate3d('+Math.round(x)+'px,'+Math.round(y)+'px,0)';
  }
}
customElements.define('product-tour', ProductTour);
