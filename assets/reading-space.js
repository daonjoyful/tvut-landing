// Only adjust the site's reading pane. Google owns all ad placement and controls.
(() => {
  const pane = document.getElementById('tvut-reader');
  if (!pane || !window.ResizeObserver) return;
  const selector = 'iframe, ins.adsbygoogle, [data-anchor-status], [data-anchor-shown]';
  const watched = new Set();
  let frame = 0, reserved = 0, lastHeight = 0;
  const sizes = new ResizeObserver(schedule);
  function schedule() {
    if (!frame) frame = requestAnimationFrame(measure);
  }
  // A banner may use a nested frame inside a zero-height fixed container.
  // Use the visible rectangle, without inspecting or altering any frame content.
  function bottomSpace(item, height) {
    const rect = item.getBoundingClientRect();
    if (rect.width < 80 || rect.height < 5 || rect.bottom < height - 38 ||
        rect.top < height * .48 || rect.top >= height || rect.right <= 0 ||
        rect.left >= innerWidth) return 0;
    for (let node = item; node && node !== document.body; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (style.visibility === 'hidden' || style.opacity === '0') return 0;
      if (style.position === 'fixed') return Math.ceil(height - rect.top) + 28;
    }
    return 0;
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
      space = Math.max(space, bottomSpace(item, height));
    }
    // Account for banners with changing markup and CSS slide-in animations.
    const root = document.documentElement;
    for (const el of document.elementsFromPoint(root.clientWidth / 2, height - 12)) {
      if (el !== pane && el !== root && el !== document.body) {
        space = Math.max(space, bottomSpace(el, height));
      }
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
  window.addEventListener('scroll', schedule, {passive:true});
  document.addEventListener('load', schedule, true);
  document.addEventListener('animationend', schedule);
  document.addEventListener('transitionend', schedule);
  schedule();
})();
