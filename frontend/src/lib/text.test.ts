import { expect, it } from 'vitest'

import { matches } from './text'

it('encontra um exercício pelo nome de hoje e pelo antigo', () => {
  for (const [name, searches] of [
    ['Panturrilha em pé na máquina', ['pantu', 'gémeos em pé', 'GEM']],
    ['Leg press', ['leg', 'prensa']],
    ['Stiff com barra', ['stiff', 'peso morto romeno']],
    ['Desenvolvimento de ombros com halteres', ['desenv', 'press de ombros']],
    ['Mesa flexora', ['flexora', 'flexão de pernas']],
  ] as const) {
    for (const search of searches) expect(matches(name, search), search).toBe(true)
  }
  expect(matches('Leg press', 'curl')).toBe(false)
})
