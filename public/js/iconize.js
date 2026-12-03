// Shows icons instead of emoji: every emoji in the page's text is swapped for a coloured icon
// (map and drawings in js/icons.js). Screens are drawn as HTML strings full of emoji, so rather than
// change every string, this watches the page and swaps emoji in any text that appears or changes.
(() => {
  "use strict";
  const MAP = window.ICON_MAP || {}, SVG = window.ICON_SVG || {};
  const VS = "️";   // "show as emoji" marker that may follow any code point
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const keys = Object.keys(MAP).sort((a, b) => b.length - a.length)
    .map(k => [...k].map(ch => esc(ch) + VS + "?").join(""));
  if (!keys.length) return;
  const RX = new RegExp(keys.join("|"), "gu");
  const SKIP = new Set(["SCRIPT", "STYLE", "TEXTAREA", "INPUT", "OPTION", "TITLE", "svg", "SVG"]);
  const strip = s => s.split(VS).join("");

  function icon(emo) {
    const [name, color] = MAP[strip(emo)] || [];
    const [box, body] = SVG[name] || ["0 0 24 24", ""];
    const i = document.createElement("i");
    i.className = "ic ic-" + name;
    i.style.setProperty("--ic", color);
    i.setAttribute("aria-hidden", "true");
    i.innerHTML = `<svg viewBox="${box}" fill="currentColor">${body}</svg>`;
    return i;
  }
  window.Icon = { html: emo => icon(emo).outerHTML, has: emo => !!MAP[strip(emo)] };

  // big icons (stage art, hero icons) get a soft round backdrop; sizes are only known once drawn
  let pend = [];
  const sizeLater = i => {
    if (!pend.length) requestAnimationFrame(() => {
      const l = pend; pend = [];
      l.forEach(x => { if (x.isConnected && parseFloat(getComputedStyle(x).fontSize) >= 30) x.classList.add("ic-lg"); });
    });
    pend.push(i);
  };

  function swapText(t) {
    const s = t.nodeValue;
    RX.lastIndex = 0;
    if (!s || !RX.test(s)) return;
    const p = t.parentNode;
    if (!p || SKIP.has(p.nodeName)) return;
    // React screens (.no-ic) own their DOM; old-HTML islands inside them (.ic-ok) still get icons
    const zone = p.closest && p.closest(".no-ic, .ic-ok");
    if (zone && zone.classList.contains("no-ic")) return;
    const frag = document.createDocumentFragment();
    let last = 0;
    s.replace(RX, (m, at) => {
      if (at > last) frag.appendChild(document.createTextNode(s.slice(last, at)));
      const i = icon(m); sizeLater(i); frag.appendChild(i);
      last = at + m.length;
      return m;
    });
    if (last < s.length) frag.appendChild(document.createTextNode(s.slice(last)));
    p.replaceChild(frag, t);
  }
  function swapIn(root) {
    if (root.nodeType === 3) return swapText(root);
    if (root.nodeType !== 1 || SKIP.has(root.nodeName)) return;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const list = [];
    for (let n = w.nextNode(); n; n = w.nextNode()) list.push(n);
    list.forEach(swapText);
  }
  const obs = new MutationObserver(muts => {
    for (const m of muts) {
      if (m.type === "characterData") swapText(m.target);
      else m.addedNodes.forEach(swapIn);
    }
  });
  const start = () => {
    swapIn(document.body);
    obs.observe(document.body, { childList: true, subtree: true, characterData: true });
    // while building the game, report any emoji the map doesn't cover yet
    if (/^(localhost|127\.)/.test(location.hostname)) {
      const seen = new Set();
      setInterval(() => {
        const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        for (let n = w.nextNode(); n; n = w.nextNode()) {
          const m = n.nodeValue.match(/\p{Extended_Pictographic}/u);
          if (m && !SKIP.has(n.parentNode.nodeName) && !seen.has(m[0])) { seen.add(m[0]); console.warn("emoji without an icon:", m[0], n.parentNode); }
        }
      }, 2000);
    }
  };
  if (document.body) start(); else document.addEventListener("DOMContentLoaded", start);
})();
