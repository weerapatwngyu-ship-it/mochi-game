import type { Forms } from "../bridge";
import { CC } from "./Ic";

// All forms of a word in one row; each one can be tapped to hear it in its own accent (was formsLine() in app.js)
export function FormsRow({ f, big, speak }: { f: Forms; big?: boolean; speak: (text: string, lang: string) => void }) {
  const differs = f.uk !== f.us;
  return (
    <div className={`forms${big ? " big" : ""}`}>
      <button type="button" className={`form ${f.cur === "en-US" ? "cur" : ""}`} onClick={() => speak(f.us, "en-US")}>
        <CC code="US" /> {f.us}
      </button>
      <button type="button" className={`form ${f.cur === "en-GB" ? "cur" : ""} ${differs ? "differs" : ""}`} onClick={() => speak(f.uk, "en-GB")}>
        <CC code="UK" /> {f.uk}
        {differs && <> <i>ต่างจาก US</i></>}
      </button>
      {f.zh && (
        <button type="button" className={`form ${f.cur === "zh" ? "cur" : ""}`} onClick={() => speak(f.zh!, "zh-CN")}>
          <CC code="CN" /> {f.zh} <small>{f.py}</small>
        </button>
      )}
      {f.ja && (
        <button type="button" className={`form ${f.cur === "ja" ? "cur" : ""}`} onClick={() => speak(f.ja!, "ja-JP")}>
          <CC code="JP" /> {f.ja}
          {f.kana && f.kana !== f.ja && <> <small>{f.kana}</small></>}
        </button>
      )}
      <span className="form"><CC code="TH" /> {f.th}</span>
    </div>
  );
}
