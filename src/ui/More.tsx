// The sign «▾» of a box that scrolls: on a phone and under a finger nothing else says that it goes on below (there is
// no scroll bar). Every box whose text may not fit has it as its last child.

/** How much may stay hidden without a sign: rounding, not a line. */
const NOTHING = 4;

/** Marks the box the sign stands in with `data-more` while some of it lies below its lower edge. */
function watchBox(sign: HTMLElement | null): (() => void) | undefined {
  const box = sign?.parentElement;
  if (!sign || !box) return;
  const look = () => {
    if (!box.toggleAttribute("data-more", box.scrollHeight - box.clientHeight - box.scrollTop > NOTHING)) return;
    // The sign covers the box from edge to edge, its padding included.
    const { paddingLeft, paddingRight, paddingBottom } = getComputedStyle(box);
    sign.style.cssText = `--left: ${paddingLeft}; --right: ${paddingRight}; --bottom: ${paddingBottom}`;
  };
  // In a frame of its own: the sign changes what the observer watches.
  let frame = 0;
  const lookSoon = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(look);
  };
  const sizes = new ResizeObserver(lookSoon);
  const follow = () => {
    sizes.disconnect();
    for (const el of [box, ...box.children]) if (el !== sign) sizes.observe(el);
    lookSoon();
  };
  // Another tab, card or row in the same box.
  const content = new MutationObserver(follow);
  content.observe(box, { childList: true, subtree: true, characterData: true });
  box.addEventListener("scroll", look, { passive: true });
  follow();
  look();
  return () => {
    cancelAnimationFrame(frame);
    sizes.disconnect();
    content.disconnect();
    box.removeEventListener("scroll", look);
  };
}

/** `as="li"` inside a list. */
export function More({ as: Tag = "div" }: { as?: "div" | "li" }) {
  return (
    <Tag className="ts-more" aria-hidden="true" ref={watchBox as (el: HTMLElement | null) => (() => void) | undefined}>
      ▾
    </Tag>
  );
}
