import { expect, test } from 'vitest'

import { ticksFor } from './ticks'

test.each([
  [60, 71.5, [60, 65, 70, 75]],
  [100, 100, [100, 101]],
  [58.3, 58.3, [58, 59]],
  [20, 240, [0, 100, 200, 300]],
])('eixo entre %d e %d', (min, max, expected) => {
  const ticks = ticksFor(min, max)
  expect(ticks).toEqual(expected)
  expect(ticks[0]).toBeLessThanOrEqual(min)
  expect(ticks.at(-1)).toBeGreaterThanOrEqual(max)
})
