/** Minúsculas e sem acentos, para pesquisar. */
export const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()

/** Os nomes de hoje e os que a app usou antes, ou que se usam em Portugal. */
const SYNONYMS: [string, string][] = [
  ['panturrilha', 'gemeos'],
  ['leg press', 'prensa de pernas'],
  ['cadeira extensora', 'extensao de pernas'],
  ['mesa flexora', 'flexao de pernas deitado'],
  ['cadeira flexora', 'flexao de pernas sentado'],
  ['levantamento terra', 'peso morto'],
  ['stiff', 'peso morto romeno'],
  ['elevacao pelvica', 'hip thrust'],
  ['cadeira abdutora', 'abducao da anca'],
  ['coice de gluteo', 'extensao da anca'],
  ['avanco', 'afundos'],
  ['barra fixa', 'elevacoes'],
  ['paralelas', 'fundos nas paralelas'],
  ['peck deck', 'aberturas na maquina'],
  ['crossover', 'aberturas na polia'],
  ['crucifixo', 'aberturas'],
  ['desenvolvimento', 'press'],
  ['rosca', 'curl'],
  ['triceps', 'extensao de triceps'],
  ['supino fechado', 'supino com pegada fechada'],
  ['subida ao banco', 'step up'],
  ['abdominal', 'crunch'],
]

/** Se um exercício corresponde à pesquisa, pelo nome de hoje ou por outro conhecido. */
export function matches(name: string, search: string): boolean {
  const today = plain(name)
  const others = SYNONYMS.filter(([word]) => today.includes(word)).map((pair) => today.replace(...pair))
  return [today, ...others].some((text) => text.includes(plain(search)))
}
