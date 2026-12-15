// Spike only (branch spike/scrivania-layout): measures the reading surface in the page it is loaded into.
// Not part of the app: served by the spike's Vite from /spike-measure.js and loaded by hand.
(() => {
  const CTRL = 'button, a[href], input, select, textarea, [role=button], [role=tab], [role=menuitem], [role=switch], [role=checkbox], summary';
  const vis = (el) => {
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity === 0) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };
  const name = (el) => (el.getAttribute('aria-label') || el.textContent.trim() || el.getAttribute('title') || el.tagName).replace(/\s+/g, ' ').slice(0, 44);
  const linesOf = (els) => {
    const out = [];
    for (const root of els) {
      const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      let n;
      while ((n = w.nextNode())) {
        if (!n.textContent.trim()) continue;
        const rg = document.createRange();
        rg.selectNodeContents(n);
        for (const r of rg.getClientRects()) if (r.width > 0 && r.height > 0) out.push(r);
      }
    }
    return out.sort((a, b) => a.top - b.top || a.left - b.left);
  };
  const pickReader = () => document.querySelector('[data-testid=reading-window]') || document.querySelector('[data-testid=reading-full-screen]') || document.querySelector('.practice-act') || document.querySelector('main article');

  window.__measure = (opts = {}) => {
    const vw = innerWidth, vh = innerHeight;
    const inView = (r) => r.bottom > 0 && r.top < vh && r.right > 0 && r.left < vw;
    const reader = opts.reader || pickReader();
    const roots = [...(reader || document).querySelectorAll('.vlx-art')].filter(vis);
    const lineRects = linesOf(roots);
    const bodyEls = roots.flatMap((r) => [...r.querySelectorAll('.vlx-comma, .vlx-dec-para')]).filter(vis);
    const firstHead = lineRects[0];
    const firstBody = linesOf(bodyEls.slice(0, 1))[0] || firstHead;
    const blocks = roots.flatMap((r) => {
      const bs = [...r.querySelectorAll('.vlx-b, .vlx-dec-para')].filter(vis);
      return bs.length ? bs.filter((b) => !bs.some((o) => o !== b && o.contains(b))) : [r];
    });
    let textArea = 0;
    for (const b of blocks) {
      const r = b.getBoundingClientRect();
      textArea += Math.max(0, Math.min(r.right, vw) - Math.max(r.left, 0)) * Math.max(0, Math.min(r.bottom, vh) - Math.max(r.top, 0));
    }
    const linesInView = new Set(lineRects.filter((r) => r.top >= 0 && r.bottom <= vh).map((r) => Math.round(r.top))).size;
    const ctrls = [...document.querySelectorAll(CTRL)].filter((el) => vis(el) && inView(el.getBoundingClientRect()) && !el.closest('[inert]') && !el.closest('[aria-hidden=true]') && !el.closest('[data-spike-switch]'));
    const zone = (el) => (reader && reader.contains(el) ? 'lettore' : el.closest('[data-testid=reading-row], [data-testid=practice-column]') ? 'tavolo' : el.closest('main') ? 'pagina' : 'barra laterale');
    const byZone = {};
    for (const c of ctrls) byZone[zone(c)] = (byZone[zone(c)] || 0) + 1;
    // Dead bands: stretches of the reader's height, inside the viewport, crossed by no text, control or icon.
    const bands = [];
    let deadBefore = null, readerRect = null;
    if (reader) {
      const rr = reader.getBoundingClientRect();
      readerRect = [Math.round(rr.left), Math.round(rr.top), Math.round(rr.width), Math.round(rr.height)];
      const limit = opts.fullCard ? Infinity : vh;
      const rects = [];
      const w = document.createTreeWalker(reader, NodeFilter.SHOW_TEXT);
      let n;
      while ((n = w.nextNode())) {
        if (!n.textContent.trim()) continue;
        const p = n.parentElement;
        if (!p || !vis(p) || p.closest('.sr-only')) continue;
        const rg = document.createRange();
        rg.selectNodeContents(n);
        for (const r of rg.getClientRects()) if (r.width > 1 && r.height > 1 && r.top < limit && r.bottom > rr.top) rects.push([r.top, r.bottom, n.textContent.trim().slice(0, 28)]);
      }
      for (const el of reader.querySelectorAll(CTRL + ', svg, img')) {
        if (!vis(el)) continue;
        const r = el.getBoundingClientRect();
        if (r.top < limit && r.bottom > rr.top) rects.push([r.top, r.bottom, el.tagName === 'svg' ? 'icona' : name(el)]);
      }
      // A label drawn by CSS (the decision's «Motivazione») is content too.
      for (const el of reader.querySelectorAll('.vlx-dec-block')) {
        const r = el.getBoundingClientRect();
        const before = getComputedStyle(el, '::before');
        if (before.content && before.content !== 'none' && r.top < limit) rects.push([r.top, r.top + (parseFloat(before.lineHeight) || 24), 'etichetta ' + (el.getAttribute('data-label') || '')]);
      }
      rects.sort((a, b) => a[0] - b[0]);
      const end = Math.min(rr.bottom, limit);
      const min = opts.minGap || 14;
      let cur = Math.max(rr.top, 0), last = 'inizio';
      for (const [t, b, label] of rects) {
        if (t - cur >= min) bands.push({ from: Math.round(cur), h: Math.round(t - cur), after: last, before: label });
        if (b > cur) { cur = b; last = label; }
      }
      if (end - cur >= min) bands.push({ from: Math.round(cur), h: Math.round(end - cur), after: last, before: 'fine' });
      if (firstBody) deadBefore = bands.filter((b) => b.from < firstBody.top).reduce((s, b) => s + b.h, 0);
    }
    return {
      viewport: [vw, vh],
      firstHeadingY: firstHead ? Math.round(firstHead.top) : null,
      firstBodyWordY: firstBody ? Math.round(firstBody.top) : null,
      textSharePct: +((100 * textArea) / (vw * vh)).toFixed(1),
      textLinesInView: linesInView,
      textColumnW: blocks[0] ? Math.round(blocks[0].getBoundingClientRect().width) : null,
      controlsInView: ctrls.length,
      controlsByZone: byZone,
      readerControls: opts.names ? ctrls.filter((c) => zone(c) === 'lettore').map(name) : undefined,
      readerRect,
      deadPxBeforeFirstBodyWord: deadBefore,
      deadPxInView: bands.reduce((s, b) => s + b.h, 0),
      bands: opts.bands === false ? undefined : bands,
    };
  };

  // Paints the dead bands over the page, for a screenshot; __unmark() removes them.
  window.__mark = (opts = {}) => {
    window.__unmark();
    const m = window.__measure(opts);
    if (!m.readerRect) return m;
    const [x, , w] = m.readerRect;
    for (const b of m.bands) {
      const d = document.createElement('div');
      d.setAttribute('data-spike-mark', '');
      d.style.cssText = `position:fixed;left:${x}px;top:${b.from}px;width:${w}px;height:${b.h}px;background:rgba(220,38,38,.16);outline:1px dashed rgba(185,28,28,.9);outline-offset:-1px;z-index:99999;pointer-events:none;font:600 11px/1 ui-sans-serif,system-ui;color:#991b1b;display:flex;align-items:center;justify-content:flex-end;padding-right:6px;box-sizing:border-box`;
      d.textContent = b.h + ' px';
      document.body.appendChild(d);
    }
    return m;
  };
  window.__unmark = () => document.querySelectorAll('[data-spike-mark]').forEach((e) => e.remove());
})();
