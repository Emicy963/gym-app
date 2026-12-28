import { expect, test, vi } from 'vitest'

vi.stubGlobal('matchMedia', () => ({ matches: false }))
const { shareColors } = await import('./share')
const { TONES } = await import('./tones')

test('nenhum disco nem letra se confunde com o fundo', () => {
  for (const ground of ['cor', 'escuro', 'foto', 'transparente'] as const) {
    for (let day = 0; day < TONES; day++) {
      const { back, ink, accent, plate } = shareColors(ground, day)
      const plates = Array.from({ length: TONES }, (_, i) => plate(i))
      expect([ink, accent, ...plates]).not.toContain(back)
    }
  }
})
