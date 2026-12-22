// Only adjust the site's reading pane. Google owns all ad placement and controls.
(() => {
  const pane = document.getElementById('tvut-reader');
  if (!pane || !window.ResizeObserver) return;
  const selector = 'ins.adsbygoogle, ins[data-anchor-status], [data-anchor-shown], [id^="google_anchor_"]';
  const watched = new Set();
  let frame = 0, reserved = 0, lastHeight = 0;
  const sizes = new ResizeObserver(schedule);
  function schedule() {
    if (!frame) frame = requestAnimationFrame(measure);
  }
  function measure() {
    frame = 0;
    let space = 0;
    const height = document.documentElement.clientHeight;
    for (const item of watched) {
      if (!item.isConnected) {
        sizes.unobserve(item);
        watched.delete(item);
        continue;
      }
      const style = getComputedStyle(item);
      if (style.position !== 'fixed' || style.visibility === 'hidden' || style.opacity === '0') continue;
      const box = item.getBoundingClientRect();
      if (box.width < 80 || box.height < 5 || box.bottom < height - 8 ||
          box.top < height * .48 || box.top >= height || box.right <= 0 || box.left >= innerWidth) continue;
      space = Math.max(space, Math.ceil(height - box.top) + 28);
    }
    if (space === reserved && (!space || height === lastHeight)) return;
    lastHeight = height;
    const offset = reserved ? pane.scrollTop : Math.max(0, window.scrollY - pane.offsetTop);
    const wasOpen = reserved > 0;
    reserved = space;
    if (space) {
      pane.style.setProperty('--reader-height', (height - space) + 'px');
      pane.classList.add('with-bottom-banner');
      pane.setAttribute('tabindex', '0');
      if (!wasOpen) {
        window.scrollTo(0, 0);
        pane.scrollTop = offset;
      }
    } else {
      pane.classList.remove('with-bottom-banner');
      pane.removeAttribute('tabindex');
      pane.style.removeProperty('--reader-height');
      window.scrollTo(0, offset + pane.offsetTop);
    }
  }
  function register(node) {
    if (node.nodeType !== 1 || watched.has(node) || !node.matches(selector)) return;
    watched.add(node);
    sizes.observe(node);
  }
  function collect(node) {
    if (node.nodeType !== 1) return;
    register(node);
    node.querySelectorAll(selector).forEach(register);
  }
  collect(document.body);
  new MutationObserver(changes => {
    for (const change of changes) {
      if (change.type === 'childList') change.addedNodes.forEach(collect);
      else register(change.target);
    }
    schedule();
  }).observe(document.body, {childList:true, subtree:true, attributes:true, attributeFilter:['class','style','data-anchor-status','data-anchor-shown']});
  window.addEventListener('resize', schedule);
  window.addEventListener('pageshow', schedule);
  document.addEventListener('transitionend', schedule);
  schedule();
})();
