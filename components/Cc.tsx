// Country badge, the same look as the game's (no flag emoji: Windows shows those as two letters anyway)
export default function Cc({ code }: { code: "US" | "CN" | "JP" }) {
  return <span className={`cc cc-${code}`} aria-hidden="true">{code}</span>;
}
