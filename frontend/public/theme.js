// Antes do primeiro desenho, para o modo escuro não piscar em claro. Igual a lib/theme.ts.
{
  const saved = localStorage.getItem('theme')
  const dark = saved ? saved === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'
}
