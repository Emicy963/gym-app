/** Dia da semana com segunda = 0, como no servidor. */
export const weekday = (date: Date) => (date.getDay() + 6) % 7

/** AAAA-MM-DD no fuso do telemóvel (toISOString daria o dia em UTC). */
export function localDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function mondayOf(date: Date): string {
  return localDate(new Date(date.getFullYear(), date.getMonth(), date.getDate() - weekday(date)))
}

export function addDays(date: string, days: number): string {
  // Ao meio-dia, para uma mudança de hora não saltar um dia.
  const at = new Date(`${date}T12:00`)
  at.setDate(at.getDate() + days)
  return localDate(at)
}

export function clock(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

export const shortDate = (date: string) =>
  new Date(`${date}T12:00`).toLocaleDateString('pt-PT', { day: 'numeric', month: 'short' })

/** Com o ano: as fotos comparam-se a meses de distância. */
export const longDate = (date: string) =>
  new Date(`${date}T12:00`).toLocaleDateString('pt-PT', { dateStyle: 'short' })
