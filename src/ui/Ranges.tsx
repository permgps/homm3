// Text with number ranges in it. A line may break after the dash of «80–110», which leaves «80–» at the end of one line
// and «110» at the start of the next: here every range is kept together.
import { Fragment } from "react";

/** The text cut into pieces; every second one is a range. */
export function rangeParts(text: string): string[] {
  return text.split(/(\d+–\d+)/);
}

export function Ranges({ text }: { text: string }) {
  return (
    <>
      {rangeParts(text).map((part, i) =>
        i % 2 === 1 ? (
          <span key={i} className="range">
            {part}
          </span>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        ),
      )}
    </>
  );
}
