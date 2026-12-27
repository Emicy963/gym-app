import { expect, test } from 'vitest'

import { fitWithin } from './photo'

test('reduz mantendo a proporção e nunca aumenta', () => {
  expect(fitWithin(3000, 4000)).toEqual([960, 1280])
  expect(fitWithin(4000, 3000)).toEqual([1280, 960])
  expect(fitWithin(600, 800)).toEqual([600, 800])
})
