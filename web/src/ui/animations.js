// Shared UI motion helpers. Reduced-motion preferences are read at call time.
export function createUIAnimations({ $, format, getSettings }) {
  const settings = { get reducedMotion() { return Boolean(getSettings()?.reducedMotion); } };
  let tpCounterAnimating = false;
  let tpCounterAnimationFrame = 0;
  let tpCounterValue = null;
  function animateTPCount(target, previousValue) {
    const node = $('#points');
    if (!node) return;
    const start = tpCounterValue == null ? previousValue : tpCounterValue;
    const end = Number(target) || 0;
    cancelAnimationFrame(tpCounterAnimationFrame);
    if (settings.reducedMotion || !Number.isFinite(start) || end <= start) {
      tpCounterAnimating = false;
      tpCounterValue = end;
      node.textContent = format(end);
      return;
    }
    tpCounterAnimating = true;
    const started = performance.now();
    const duration = 460;
    const step = now => {
      const progress = Math.min(1, (now - started) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      tpCounterValue = start + (end - start) * eased;
      node.textContent = format(tpCounterValue);
      if (progress < 1) tpCounterAnimationFrame = requestAnimationFrame(step);
      else {
        tpCounterValue = end;
        node.textContent = format(end);
        tpCounterAnimating = false;
      }
    };
    tpCounterAnimationFrame = requestAnimationFrame(step);
  }
  function animateChangedText(node, value) {
    if (!node) return;
    const next = String(value);
    if (node.textContent === next) return;
    node.textContent = next;
    if (settings.reducedMotion) return;
    node.classList.remove('text-value-change');
    void node.offsetWidth;
    node.classList.add('text-value-change');
    node.addEventListener('animationend', () => node.classList.remove('text-value-change'), { once: true });
  }
  function animatePurchase(selector) {
    const nodes = [...document.querySelectorAll(selector)];
    const target = nodes.find(node => node.getClientRects().length) || nodes[0];
    if (!target || settings.reducedMotion) return;
    const card = target.matches('.generator-card,.upgrade-card') ? target : target.closest('.generator-card,.upgrade-card') || target;
    card.classList.remove('purchase-success');
    void card.offsetWidth;
    card.classList.add('purchase-success');
    card.addEventListener('animationend', () => card.classList.remove('purchase-success'), { once: true });
  }
  function animateGemsToWallet(amount, sourceRect = null) {
    if (!amount) return;
    const wallet = $('#gem-wallet');
    const shopBalance = $('#gem-shop-balance');
    const visible = node => { if(!node)return false; const r=node.getBoundingClientRect(); return r.width>0&&r.height>0; };
    const target = visible(wallet) ? wallet : visible(shopBalance) ? shopBalance : null;
    if (!target) return;
    const end = target.getBoundingClientRect();
    const start = sourceRect || { left: end.left, top: end.top, width: end.width, height: end.height };
    const sx = start.left + start.width / 2, sy = start.top + start.height / 2;
    const ex = end.left + end.width / 2, ey = end.top + end.height / 2;
    target.classList.remove('gem-wallet-receiving');
    void target.offsetWidth;
    target.classList.add('gem-wallet-receiving');
    if (settings?.reducedMotion || typeof document.createElement('span').animate !== 'function') return;
    const count = Math.min(8, Math.max(3, Math.ceil(Math.log10(Number(amount) + 1) * 2)));
    for (let i=0;i<count;i++) {
      const gem=document.createElement('span'); gem.className='gem-flight'; gem.textContent='◆';
      gem.style.left=sx+'px'; gem.style.top=sy+'px'; document.body.appendChild(gem);
      const spread=(i-(count-1)/2)*7;
      const dx=ex-sx+spread, dy=ey-sy+spread*.35;
      const animation=gem.animate([
        { transform:'translate(-50%,-50%) scale(.65) rotate(0deg)', opacity:0 },
        { transform:'translate(calc(-50% + '+(dx*.35)+'px),calc(-50% + '+(dy*.35)+'px)) scale(1.15) rotate(90deg)', opacity:1, offset:.28 },
        { transform:'translate(calc(-50% + '+dx+'px),calc(-50% + '+dy+'px)) scale(.25) rotate(240deg)', opacity:0 }
      ],{duration:620+i*35,delay:i*38,easing:'cubic-bezier(.2,.75,.25,1)',fill:'forwards'});
      animation.finished.catch(()=>{}).finally(()=>gem.remove());
    }
  }
  function showTapFeedback(amount) {
    if (settings.reducedMotion || !amount) return;
    const layer = $('#tap-feedback-layer');
    if (!layer) return;
    const node = document.createElement('span');
    node.className = 'tap-feedback';
    node.textContent = '+' + format(amount) + ' TP';
    node.style.setProperty('--drift', (Math.random() * 44 - 22).toFixed(0) + 'px');
    layer.appendChild(node);
    node.addEventListener('animationend', () => node.remove(), { once: true });
  }
  return { animateTPCount, isTPCounterAnimating: () => tpCounterAnimating, animateChangedText, animatePurchase, animateGemsToWallet, showTapFeedback };
}
