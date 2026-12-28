// The heights of the labels over the stacks of a line: stacks side by side have labels wider than their hexes, so a label
// that would cover another one goes up by a row.

export interface LabelBox {
  /** The middle of the label. */
  x: number;
  y: number;
  width: number;
  height: number;
}

/** The heights at which no label covers another, in the order given; the first ones stay where they are. */
export function placeLabels(boxes: readonly LabelBox[]): number[] {
  const placed: LabelBox[] = [];
  for (const box of boxes) {
    let { y } = box;
    const over = () => placed.find((p) => Math.abs(p.x - box.x) < (p.width + box.width) / 2 && Math.abs(p.y - y) < (p.height + box.height) / 2 - 1e-6);
    for (let other = over(); other; other = over()) y = other.y - (other.height + box.height) / 2;
    placed.push({ ...box, y });
  }
  return placed.map((p) => p.y);
}
