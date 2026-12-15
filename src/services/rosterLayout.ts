// Work in logical landscape CSS pixels even if the OS keeps portrait locked.
// Keep each fighter in the same location when filters are cleared or changed.
export function rosterLayout(width: number, height: number, count: number, gap = 3) {
  let cols = 1;
  let rows = Math.max(count, 1);
  let size = 0;
  let difference = Infinity;
  for (let x = 1; x <= count; x++) {
    const y = Math.ceil(count / x);
    const cellW = (width - (x - 1) * gap) / x;
    const cellH = (height - (y - 1) * gap) / y;
    const edge = Math.min(cellW, cellH);
    const skew = Math.abs(cellW - cellH);
    if (edge > size || (edge === size && skew < difference)) {
      cols = x;
      rows = y;
      size = edge;
      difference = skew;
    }
  }
  return { cols, rows, size, fit: size >= 32 };
}
