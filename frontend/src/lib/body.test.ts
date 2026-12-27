import { expect, test } from 'vitest'

import { parseMeasure, signed, weekAverage } from './body'

const weighing = (date: string, value: number) => ({ date, value })

test('a média usa só os 7 dias que acabam na data', () => {
  const weighings = [
    weighing('2026-12-25', 90),
    weighing('2026-12-26', 82),
    weighing('2026-12-29', 83),
    weighing('2027-01-01', 81),
    weighing('2027-01-02', 70),
  ]
  expect(weekAverage(weighings, '2027-01-01')).toBe(82)
})

test('sem 3 pesagens não há média', () => {
  const two = [weighing('2026-12-26', 82), weighing('2026-12-27', 83)]
  expect(weekAverage(two, '2026-12-27')).toBeNull()
  expect(weekAverage([], '2026-12-27')).toBeNull()
})

test('diferença com sinal e vírgula', () => {
  expect([0.31, -0.26, 0.04, -0.04].map((value) => signed(value))).toEqual(['+0,3', '−0,3', '0', '0'])
  expect(signed(0.25, 2)).toBe('+0,25')
})

test('lê medidas com vírgula e recusa valores impossíveis', () => {
  expect(parseMeasure('weight_kg', '82,45')).toBe(82.45)
  expect(parseMeasure('waist_cm', '81.46')).toBe(81.5)
  expect(parseMeasure('waist_cm', ' ')).toBeNull()
  for (const text of ['8', '4000', 'abc', '-80']) expect(parseMeasure('weight_kg', text)).toBeUndefined()
})
