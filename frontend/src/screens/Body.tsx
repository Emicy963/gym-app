import { useLiveQuery } from 'dexie-react-hooks'
import { type FormEvent, useState } from 'react'
import { Link } from 'react-router'

import { Field } from '../components/Field'
import { LineChart } from '../components/LineChart'
import { MacroList, PaceText } from '../components/Nutrition'
import { SelectField } from '../components/SelectField'
import { type BodyMetric, type Measure, MEASURES, type Measures } from '../db/db'
import { bodyHistory, nutritionStatus } from '../db/queries'
import { saveMetrics } from '../db/records'
import {
  MIN_WEIGHINGS,
  oneDecimal,
  parseMeasure,
  signed,
  valuesOf,
  weekAverage,
  weekOf,
} from '../lib/body'
import { useApp } from '../lib/context'
import { addDays, localDate, shortDate } from '../lib/dates'
import { formatDecimal } from '../lib/decimal'
import { MEASURE_NAMES, PHASES } from '../lib/labels'
import { card, page, primary, quiet, secondary, title } from '../lib/styles'

const PAGE = 10
const CHART_DAYS = 90
const unitOf = (measure: Measure) => (measure === 'weight_kg' ? 'kg' : 'cm')
const SIZES: Measure[] = MEASURES.filter((measure) => measure !== 'weight_kg')

/** Com muitas medidas mostra só quantas são: os valores veem-se ao tocar. */
function summary(day: BodyMetric): string {
  const sizes = SIZES.filter((measure) => day[measure] !== null)
  return [
    ...(day.weight_kg === null ? [] : [`${formatDecimal(day.weight_kg)} kg`]),
    ...(sizes.length > 3
      ? [`${sizes.length} medidas`]
      : sizes.map((measure) => `${MEASURE_NAMES[measure]} ${formatDecimal(day[measure]!)}`)),
  ].join(' · ')
}

export function Body() {
  const { db } = useApp()
  const [today] = useState(() => localDate(new Date()))
  const [date, setDate] = useState(today)
  const [shown, setShown] = useState(PAGE)
  const days = useLiveQuery(() => bodyHistory(db), [db])
  if (!days) return null

  const current = days.find((day) => day.date === date)

  function edit(day: string) {
    setDate(day)
    window.scrollTo(0, 0)
  }

  return (
    <main className={page}>
      <h1 className={title}>Corpo</h1>
      <EntryForm
        key={`${date} ${current?.client_updated_at}`}
        date={date}
        today={today}
        current={current}
        onDate={setDate}
      />
      <PhaseCard today={today} />
      <Weight days={days} today={today} />
      <Sizes days={days} />
      <section aria-labelledby="photos" className={card}>
        <h2 id="photos" className="font-semibold">
          Fotos de progresso
        </h2>
        <p className="text-sm text-muted">Compara duas datas, de frente, de lado e de costas.</p>
        <Link to="/corpo/fotos" className={secondary}>
          Ver fotos
        </Link>
      </section>

      {days.length > 0 && (
        <section aria-labelledby="entries" className="flex flex-col gap-2">
          <h2 id="entries" className="font-semibold">
            Registos
          </h2>
          <ul className="divide-y divide-line">
            {days
              .toReversed()
              .slice(0, shown)
              .map((day) => (
                <li key={day.id}>
                  <button
                    type="button"
                    onClick={() => edit(day.date)}
                    className="flex min-h-12 w-full items-center justify-between gap-3 py-2 text-left"
                  >
                    <span className="shrink-0">{shortDate(day.date)}</span>
                    <span className="text-right text-sm text-muted">
                      {summary(day)}
                    </span>
                  </button>
                </li>
              ))}
          </ul>
          {days.length > shown && (
            <button type="button" onClick={() => setShown(shown + PAGE)} className={secondary}>
              Mostrar mais
            </button>
          )}
        </section>
      )}
    </main>
  )
}

function PhaseCard({ today }: { today: string }) {
  const { db } = useApp()
  const status = useLiveQuery(() => nutritionStatus(db, today), [db, today])
  if (!status) return null
  const { phase, target, due } = status
  return (
    <section aria-labelledby="phase" className={card}>
      <h2 id="phase" className="font-semibold">
        {phase ? PHASES[phase.kind] : 'Calorias e proteína'}
      </h2>
      {phase && target ? (
        <>
          <MacroList target={target} />
          <PaceText status={status} phase={phase} />
        </>
      ) : (
        <p className="text-sm text-muted">
          Escolhe construção, definição ou manutenção e a app calcula as tuas metas.
        </p>
      )}
      <Link to="/corpo/fase" className={due ? primary : secondary}>
        {due ? 'Rever as calorias' : phase ? 'Ver a fase' : 'Escolher fase'}
      </Link>
    </section>
  )
}

type FormProps = {
  date: string
  today: string
  current?: BodyMetric
  onDate: (date: string) => void
}

function EntryForm({ date, today, current, onDate }: FormProps) {
  const { db } = useApp()
  const [invalid, setInvalid] = useState<Measure[]>([])
  const [open, setOpen] = useState(() => SIZES.some((measure) => (current?.[measure] ?? null) !== null))
  const [empty, setEmpty] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    // Com as medidas fechadas, os campos não existem: fica o que já estava guardado.
    const values = Object.fromEntries(
      MEASURES.map((measure) => [
        measure,
        form.has(measure)
          ? parseMeasure(measure, form.get(measure) as string)
          : (current?.[measure] ?? null),
      ]),
    ) as Record<Measure, number | null | undefined>
    const wrong = MEASURES.filter((measure) => values[measure] === undefined)
    setInvalid(wrong)
    const nothing = MEASURES.every((measure) => values[measure] === null)
    setEmpty(nothing && !current)
    if (wrong.length || (nothing && !current)) return
    if (nothing && !confirm('Apagar este registo?')) return
    await saveMetrics(db, date, values as Measures)
  }

  const field = (measure: Measure) => (
    <Field
      label={`${MEASURE_NAMES[measure]} (${unitOf(measure)})`}
      name={measure}
      inputMode="decimal"
      autoComplete="off"
      defaultValue={current?.[measure] == null ? '' : formatDecimal(current[measure])}
      errors={invalid.includes(measure) ? ['Valor inválido.'] : undefined}
    />
  )

  return (
    <form onSubmit={submit} aria-label="Registar" className={card}>
      <div className="grid grid-cols-2 items-end gap-3">
        <Field
          label="Data"
          type="date"
          required
          max={today}
          value={date}
          onChange={(event) => event.target.value && onDate(event.target.value)}
        />
        {field('weight_kg')}
        {open &&
          SIZES.map((measure) => (
            // Ocupa a linha toda, para o lado direito e o esquerdo ficarem a par.
            <div key={measure} className={measure === 'shoulders_cm' ? 'col-span-2' : undefined}>
              {field(measure)}
            </div>
          ))}
      </div>
      {!open && (
        <button type="button" onClick={() => setOpen(true)} className={quiet}>
          Juntar medidas
        </button>
      )}
      {empty && (
        <p role="alert" className="text-sm text-accent">
          Escreve pelo menos um valor.
        </p>
      )}
      <button type="submit" className={primary}>
        {current ? 'Guardar alterações' : 'Guardar'}
      </button>
    </form>
  )
}

function Weight({ days, today }: { days: BodyMetric[]; today: string }) {
  const weighings = valuesOf(days, 'weight_kg')
  if (!weighings.length) return null
  const average = weekAverage(weighings, today)
  const before = weekAverage(weighings, addDays(today, -7))
  const recent = weekOf(weighings, today).length
  const points = weighings
    .filter((w) => w.date > addDays(today, -CHART_DAYS))
    .map((w) => ({ ...w, trend: weekAverage(weighings, w.date) }))

  return (
    <section aria-label="Peso" className={card}>
      <div>
        <p className="text-sm text-muted">Peso, média de 7 dias</p>
        {average === null ? (
          <p>
            Aparece com {MIN_WEIGHINGS} pesagens em 7 dias. Tens {recent}.
          </p>
        ) : (
          <>
            <p className="num text-4xl font-semibold">{formatDecimal(oneDecimal(average))} kg</p>
            {before !== null && (
              <p className="text-sm text-muted">
                {signed(average - before)} kg em relação à semana anterior
              </p>
            )}
          </>
        )}
      </div>
      {points.length > 1 && (
        <>
          <LineChart points={points} label={`Últimos ${CHART_DAYS} dias`} unit="kg" />
          <p className="text-xs text-muted">
            Os pontos são as pesagens e a linha é a média de 7 dias.
          </p>
        </>
      )}
    </section>
  )
}

function Sizes({ days }: { days: BodyMetric[] }) {
  const [picked, setPicked] = useState<Measure>()
  const available = SIZES.filter((measure) => valuesOf(days, measure).length)
  if (!available.length) return null
  const measure = picked && available.includes(picked) ? picked : available[0]
  const points = valuesOf(days, measure)
  const last = points.at(-1)!
  const previous = points.at(-2)

  return (
    <section aria-label="Medidas" className={card}>
      <SelectField
        label="Medida"
        value={measure}
        onChange={(event) => setPicked(event.target.value as Measure)}
        options={available.map((each): [string, string] => [each, MEASURE_NAMES[each]])}
      />
      <div>
        <p className="num text-4xl font-semibold">
          {formatDecimal(last.value)} cm{' '}
          <span className="text-xl text-muted">· {shortDate(last.date)}</span>
        </p>
        {previous && (
          <p className="text-sm text-muted">
            {signed(last.value - previous.value)} cm em relação a {shortDate(previous.date)}
          </p>
        )}
      </div>
      {previous && <LineChart points={points} label="Por medição" unit="cm" />}
    </section>
  )
}
