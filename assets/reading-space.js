// Only adjust the site's reading pane. Google owns all ad placement and controls.
(() => {
  const pane = document.getElementById('tvut-reader');
  if (!pane || !window.ResizeObserver) return;
  const selector = 'iframe, ins.adsbygoogle, [data-anchor-status], [data-anchor-shown]';
  const watched = new Set();
  let frame = 0, reserved = 0, lastHeight = 0, usingPane = false, lastInset = 0;
  // Mobile in-page ads follow document scrolling. A second scroll container
  // can leave them stationary while the programme cards move behind them.
  const mobile = window.matchMedia('(max-width: 1000px), (pointer: coarse)');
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
    // Auto ads may appear after the article wrapper. Keep them in the same
    // scrolling document as the article so they do not stay above the anchor.
    const usePane = space > 0 && !mobile.matches && !pane.querySelector?.('.article-ad') &&
      !Array.from(document.body.children || []).some(node => {
        if (node === pane || !node.offsetHeight) return false;
        if (!node.matches?.(selector) && !node.querySelector(selector)) return false;
        return !['fixed','absolute'].includes(getComputedStyle(node).position);
      });
    const inset = space && !usePane ? parseFloat(getComputedStyle(document.body).paddingBottom) || 0 : 0;
    if (space === reserved && usePane === usingPane && inset === lastInset && (!space || height === lastHeight)) return;
    lastInset = inset;
    lastHeight = height;
    const offset = usingPane ? pane.scrollTop : Math.max(0, window.scrollY - pane.offsetTop);
    const wasOpen = usingPane;
    usingPane = usePane;
    reserved = space;
    if (space && !usePane) {
      root.style.setProperty('--tvut-bottom-clearance', space + 'px');
      root.style.setProperty('--tvut-existing-inset', inset + 'px');
    } else {
      root.style.removeProperty('--tvut-bottom-clearance');
      root.style.removeProperty('--tvut-existing-inset');
    }
    if (usePane) {
      pane.style.setProperty('--reader-height', (height - space) + 'px');
      pane.classList.add('with-bottom-banner');
      pane.setAttribute('tabindex', '0');
      if (!wasOpen) {
        window.scrollTo(0, 0);
        pane.scrollTop = offset;
      }
    } else if (wasOpen) {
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
  mobile.addEventListener('change', schedule);
  window.addEventListener('pageshow', schedule);
  window.addEventListener('scroll', schedule, {passive:true});
  document.addEventListener('load', schedule, true);
  document.addEventListener('animationend', schedule);
  document.addEventListener('transitionend', schedule);
  schedule();
})();
