// An emoji drawn as the game's coloured icon (js/icons.js), like iconize.js does for the old HTML screens.
// React screens sit inside a .no-ic box, so iconize.js leaves their DOM alone and React stays in charge of it.
export function Ic({ e }: { e: string }) {
  const html = typeof window !== "undefined" && window.Icon?.has(e) ? window.Icon.html(e) : null;
  return html ? <span className="ic-wrap" dangerouslySetInnerHTML={{ __html: html }} /> : <>{e}</>;
}

/** Country-code badge: US / UK / CN / JP / TH */
export function CC({ code }: { code: string }) {
  return <span className={`cc cc-${code}`}>{code}</span>;
}

/** Text with its emoji drawn as icons, e.g. a verdict like "⏰ หมดเวลา". */
export function IcText({ text }: { text: string }) {
  const parts = text.split(/(\p{Extended_Pictographic}(?:️|‍\p{Extended_Pictographic})*)/u);
  return <>{parts.map((s, i) => (i % 2 ? <Ic key={i} e={s} /> : s))}</>;
}
