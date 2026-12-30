import { expect, test } from 'vitest'

import { ApiError } from './api'

test('o limite de tentativas aparece em português', () => {
  const error = new ApiError(429, { detail: 'Pedido foi limitado. Expected available in 20 seconds.' })
  expect(error.fields).toEqual({ detail: ['Demasiadas tentativas. Espera um minuto.'] })
})
