import test from 'node:test';
import assert from 'node:assert/strict';
import { computeCenteredScrollLeft } from './mobileNavScroll';

test('computeCenteredScrollLeft returns 0 for first item near left edge', () => {
  const left = computeCenteredScrollLeft({
    itemOffsetLeft: 12,
    itemWidth: 88,
    containerWidth: 360,
    scrollWidth: 1600,
  });
  assert.equal(left, 0);
});

test('computeCenteredScrollLeft centers middle item cleanly', () => {
  const left = computeCenteredScrollLeft({
    itemOffsetLeft: 600,
    itemWidth: 100,
    containerWidth: 360,
    scrollWidth: 1600,
  });
  // center of item is 650, half container is 180 -> 470
  assert.equal(left, 470);
});

test('computeCenteredScrollLeft clamps last item to maxScroll', () => {
  const left = computeCenteredScrollLeft({
    itemOffsetLeft: 1500,
    itemWidth: 90,
    containerWidth: 390,
    scrollWidth: 1600,
  });
  assert.equal(left, 1210);
});

test('computeCenteredScrollLeft returns 0 when container does not overflow', () => {
  const left = computeCenteredScrollLeft({
    itemOffsetLeft: 100,
    itemWidth: 80,
    containerWidth: 500,
    scrollWidth: 420,
  });
  assert.equal(left, 0);
});
