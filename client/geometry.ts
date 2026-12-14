// Geometry in CSS pixels. The canvas reserves 150% height plus 50% upward travel.
export function glowBounds(panoramic: boolean, bottom: number, position: number, height: number) {
  const unit = panoramic ? 208 : 96;
  const top = unit * 2;
  const base =
    position <= 100
      ? bottom + ((top - bottom) * position) / 100
      : top - (unit * (position - 100)) / 100;
  return { base, span: (unit * height) / 100 };
}
