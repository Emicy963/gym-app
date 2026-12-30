export type FieldErrors = Record<string, string[]>

/** O servidor respondeu, mas recusou o pedido. */
export class ApiError extends Error {
  status: number
  body: unknown

  constructor(status: number, body: unknown) {
    super(`HTTP ${status}`)
    this.status = status
    this.body = body
  }

  /** Mensagens por campo; as que não são de um campo ficam em `detail`. */
  get fields(): FieldErrors {
    // A mensagem do servidor para este caso vem meia em inglês.
    if (this.status === 429) return { detail: ['Demasiadas tentativas. Espera um minuto.'] }
    if (typeof this.body !== 'object' || this.body === null) return {}
    return Object.fromEntries(
      Object.entries(this.body).map(([key, value]) => [key, [value].flat().map(String)]),
    )
  }
}

/** Sem rede, tempo esgotado ou servidor em baixo: vale a pena tentar mais tarde. */
export function isUnreachable(error: unknown): boolean {
  if (error instanceof ApiError) return error.status >= 500
  // fetch sem rede dá TypeError; AbortSignal.timeout dá TimeoutError.
  return error instanceof TypeError || (error instanceof Error && error.name === 'TimeoutError')
}

const csrfToken = () => document.cookie.match(/(?:^|; )csrftoken=([^;]+)/)?.[1]

export async function api<T>(
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  path: string,
  { body, userId }: { body?: unknown; userId?: number } = {},
): Promise<T> {
  if (method !== 'GET' && !csrfToken()) await api('GET', 'auth/csrf/')
  const headers: Record<string, string> = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  // Lido em cada pedido, porque o login troca o token.
  if (method !== 'GET') headers['X-CSRFToken'] = csrfToken() ?? ''
  if (userId !== undefined) headers['X-User-Id'] = String(userId)

  const response = await fetch(`/api/v1/${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  })
  if (response.status === 204) return undefined as T
  const data: unknown = await response.json().catch(() => null)
  if (!response.ok) throw new ApiError(response.status, data)
  return data as T
}

function messages(body: unknown): string[] {
  if (typeof body === 'string') return [body]
  if (typeof body !== 'object' || body === null) return []
  return Object.values(body).flatMap(messages)
}

export function errorMessage(error: unknown): string {
  if (isUnreachable(error)) return 'Sem ligação ao servidor. Tenta de novo quando tiveres rede.'
  if (error instanceof ApiError) {
    if (error.status === 401) return 'A sessão expirou.'
    const texts = [...new Set(messages(error.body))]
    if (texts.length) return texts.join(' ')
  }
  return 'Algo correu mal. Tenta de novo.'
}
