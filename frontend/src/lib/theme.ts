import { useLayoutEffect } from 'react'

export type ThemeChoice = 'auto' | 'light' | 'dark'

const KEY = 'theme'
const dark = matchMedia('(prefers-color-scheme: dark)')
/** Só para a barra de estado do telemóvel, que não lê o CSS. Os mesmos valores do index.css. */
const GROUNDS = { light: '#e9ebf4', dark: '#0d0f1a' }
export const HUES = ['#9478ff', '#5b9bff', '#c8f031', '#35d07f', '#0d0f1a', '#ffb020', '#ff7ab6']
/** As mesmas, sobre fundo escuro: aí o disco preto é branco. */
export const HUES_ON_NIGHT = HUES.with(4, '#f3f4fa')
let field: number | undefined


/** A cor da marca, nos ecrãs que não são de um dia de treino. */
export const BRAND = 2

export function readTheme(): ThemeChoice {
  const saved = localStorage.getItem(KEY)
  return saved === 'light' || saved === 'dark' ? saved : 'auto'
}

export function applyTheme() {
  const choice = readTheme()
  const theme = choice === 'auto' ? (dark.matches ? 'dark' : 'light') : choice
  document.documentElement.dataset.theme = theme
  document
    .querySelector('meta[name=theme-color]')
    ?.setAttribute('content', theme === 'light' && field !== undefined ? HUES[field] : GROUNDS[theme])
}

export function saveTheme(choice: ThemeChoice) {
  if (choice === 'auto') localStorage.removeItem(KEY)
  else localStorage.setItem(KEY, choice)
  applyTheme()
}

export function watchTheme() {
  applyTheme()
  dark.addEventListener('change', applyTheme)
}

/** Dá ao ecrã a cor do dia. `filled`: a cor chega ao topo, por isso a barra de estado segue-a. */
export function useTone(tone: number | undefined, filled = true) {
  useLayoutEffect(() => {
    // A entrada abre por cima de outro ecrã: ao fechar, volta a cor dele.
    const before = [document.documentElement.dataset.tone ?? String(BRAND), field] as const
    document.documentElement.dataset.tone = String(tone ?? BRAND)
    field = filled ? (tone ?? BRAND) : undefined
    applyTheme()
    return () => {
      document.documentElement.dataset.tone = before[0]
      field = before[1]
      applyTheme()
    }
  }, [tone, filled])
}
