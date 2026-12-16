export interface CenteredScrollInput {
  itemOffsetLeft: number;
  itemWidth: number;
  containerWidth: number;
  scrollWidth: number;
}

/**
 * Computes the horizontal scrollLeft offset needed to center an active tab
 * inside a horizontally scrollable navigation bar, clamped to valid bounds.
 */
export function computeCenteredScrollLeft({
  itemOffsetLeft,
  itemWidth,
  containerWidth,
  scrollWidth,
}: CenteredScrollInput): number {
  const maxScroll = Math.max(0, scrollWidth - containerWidth);
  if (maxScroll === 0 || containerWidth <= 0) {
    return 0;
  }
  const idealLeft = itemOffsetLeft - containerWidth / 2 + itemWidth / 2;
  return Math.max(0, Math.min(Math.round(idealLeft), maxScroll));
}
