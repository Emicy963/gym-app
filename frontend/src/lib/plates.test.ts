import { expect, test } from 'vitest'

import { platesFor } from './plates'

test.each([
  [82.5, [25, 5, 1.25]],
  [20, []],
  [140, [25, 25, 10]],
  [15, null],
  // 0,5 kg de cada lado não se faz com discos normais.
  [21, null],
])('%d kg', (load, plates) => expect(platesFor(load)).toEqual(plates))
