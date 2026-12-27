/** A barra olímpica. Com outra barra a conta muda, por isso o ecrã diz sempre "barra de 20". */
export const BAR_KG = 20
const PLATES = [25, 20, 15, 10, 5, 2.5, 1.25]

/** Os discos de cada lado, do maior para o mais pequeno; null se a carga não se faz com eles. */
export function platesFor(load: number): number[] | null {
  let side = (load - BAR_KG) / 2
  if (side < 0) return null
  const plates: number[] = []
  for (const plate of PLATES)
    while (side >= plate) {
      plates.push(plate)
      side -= plate
    }
  return side === 0 ? plates : null
}
