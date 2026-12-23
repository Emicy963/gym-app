/** Lê um número escrito com vírgula ou ponto decimal; devolve null se não for válido. */
export function parseDecimal(text: string): number | null {
  const value = text.trim()
  return /^\d+([.,]\d+)?$/.test(value) ? Number(value.replace(',', '.')) : null
}

export function formatDecimal(value: number): string {
  return String(value).replace('.', ',')
}
