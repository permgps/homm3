// The lines and numbers of Authority on the screens with two armies (docs/mechanics/hero-meeting.md#authority): the line of
// a hero with what a transfer of the picked stack would make of it, and the small number on each stack it could change
// places with. The values are the core's (app/authorityView.ts).
import type { AuthorityChange, Hero } from "../game";
import { t } from "../i18n";

/** A weight that would pass the Authority carries a sign beside its colour. */
const REFUSED = "✕";

export function AuthorityLine({ name, authority, after }: { name: string | null; authority: { weight: number; limit: number }; after?: AuthorityChange }) {
  const line = t.authority.line(authority.weight, authority.limit);
  return (
    <p className="authority-line" data-authority>
      {name === null ? line : t.authority.hero(name, line)}
      {after && after.after !== after.weight ? (
        <span className={after.fits ? undefined : "over"} data-authority-after={after.after}>
          , {t.authority.afterMove(after.after)}
          {after.fits ? "" : `: ${t.authority.tooHeavy}`}
        </span>
      ) : null}
    </p>
  );
}

export function SwapWeights({ changes }: { changes?: AuthorityChange[] }) {
  if (!changes) return null;
  return (
    <span className="swap-weights" data-swap={changes.map((c) => c.after).join(" ")}>
      {changes.map((c, i) => (
        <span key={c.heroId} className={c.fits ? undefined : "over"}>
          {i > 0 ? "· " : ""}
          {c.fits ? "" : REFUSED}
          {c.after}
        </span>
      ))}
    </span>
  );
}

/** What the numbers on the stacks are; with two heroes, whose comes first. */
export function SwapLegend({ changes, heroes }: { changes: AuthorityChange[]; heroes: readonly Hero[] }) {
  const names = changes.map((c) => heroes.find((h) => h.id === c.heroId)?.name ?? "");
  return (
    <p className="authority-line muted" data-swap-legend>
      {names.length > 1 ? t.authority.swapTwo(names[0], names[1]) : t.authority.swapOne}
    </p>
  );
}
