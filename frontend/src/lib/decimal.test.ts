import { expect, test } from 'vitest'

import { formatDecimal, parseDecimal } from './decimal'

test.each([
  ['47,5', 47.5],
  ['47.5', 47.5],
  [' 0 ', 0],
  ['', null],
  ['47,', null],
  ['-5', null],
  ['1.000,5', null],
])('parseDecimal(%j) = %j', (text, expected) => {
  expect(parseDecimal(text)).toBe(expected)
})

test('formatDecimal usa vírgula', () => {
  expect(formatDecimal(47.5)).toBe('47,5')
  expect(formatDecimal(50)).toBe('50')
})
