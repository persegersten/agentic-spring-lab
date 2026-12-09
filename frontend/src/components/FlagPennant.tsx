/** Shared numbered objective symbol for the board and ownership strip. */
export function FlagPennant({ order, numbered = true }: { order: number; numbered?: boolean }) {
  return <><svg className="flag-pennant" viewBox="0 0 40 40" role="img" aria-label={`Flagga ${order}`}>
    <path className="flag-pole" d="M8 4v32M4 36h9"/>
    <path className="flag-cloth" d="M8 5 36 15 8 26Z"/>
  </svg>{numbered && <span className="flag-number">{order}</span>}</>
}
