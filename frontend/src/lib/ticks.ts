/** Até 5 valores redondos que cobrem o intervalo. */
export function ticksFor(min: number, max: number): number[] {
  const steps = [1, 2, 5, 10, 20, 50, 100, 200, 500]
  const covers = (step: number) => Math.ceil(max / step) - Math.floor(min / step)
  const step = steps.find((each) => covers(each) <= 4) ?? 1000
  const first = Math.floor(min / step)
  return Array.from({ length: Math.max(1, covers(step)) + 1 }, (_, i) => (first + i) * step)
}
