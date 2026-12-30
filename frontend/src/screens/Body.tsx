import { useLiveQuery } from 'dexie-react-hooks'
import { type FormEvent, useState } from 'react'
import { Link } from 'react-router'

import { Field } from '../components/Field'
import { LineChart } from '../components/LineChart'
import { MacroList, PaceText, PhaseLinks } from '../components/Nutrition'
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
  ].join(', ')
}

export function Body() {
  const { db } = useApp()
  const [today] = useState(() => localDate(new Date()))
  const [date, setDate] = useState(today)
  const [shown, setShown] = useState(PAGE)
  const [adding, setAdding] = useState(false)
  const days = useLiveQuery(() => bodyHistory(db), [db])
  if (!days) return null

  const current = days.find((day) => day.date === date)

  function edit(day: string) {
    setDate(day)
    setAdding(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <main className={page}>
      <Weight days={days} today={today} />
      {adding || !days.length ? (
        <EntryForm
          // Sem a data: mudar de dia não pode apagar o que já se escreveu.
          key={`${current?.id} ${current?.client_updated_at}`}
          date={date}
          today={today}
          current={current}
          onDate={setDate}
          // Na primeira pesagem, continua aberto para se juntarem as medidas.
          onSave={() => setAdding(true)}
        />
      ) : (
        <button type="button" onClick={() => setAdding(true)} className={primary}>
          Registar peso ou medidas
        </button>
      )}
      <PhaseCard today={today} />
      <Sizes days={days} />
      <section aria-labelledby="photos" className={card}>
        <h2 id="photos" className="text-[22px] leading-tight font-bold">
          Fotos de progresso
        </h2>
        <p className="text-[15px] text-soft">Compara duas datas, de frente, de lado e de costas.</p>
        <Link to="/corpo/fotos" className={secondary}>
          Ver fotos
        </Link>
      </section>

      {days.length > 0 && (
        <section aria-labelledby="entries" className="flex flex-col gap-2">
          <h2 id="entries" className="text-[22px] leading-tight font-bold">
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
                    <span className="text-right text-[15px] text-soft">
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
      <h2 id="phase" className="text-[22px] leading-tight font-bold">
        {phase ? PHASES[phase.kind] : 'Calorias e proteína'}
      </h2>
      {phase && target ? (
        <>
          <MacroList target={target} />
          <PaceText status={status} phase={phase} />
        </>
      ) : (
        <p className="text-[15px] text-soft">
          Estás a ganhar músculo ou a perder gordura? Escolhe e a app calcula as tuas metas.
        </p>
      )}
      {phase ? (
        <Link to="/corpo/fase" className={due ? primary : secondary}>
          {due ? 'Rever as calorias' : 'Ver ou mudar de fase'}
        </Link>
      ) : (
        <PhaseLinks />
      )}
    </section>
  )
}

type FormProps = {
  date: string
  today: string
  current?: BodyMetric
  onDate: (date: string) => void
  onSave: () => void
}

function EntryForm({ date, today, current, onDate, onSave }: FormProps) {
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
    onSave()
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
        <p role="alert" className="text-sm text-alert">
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
  const average = weekAverage(weighings, today)
  const before = weekAverage(weighings, addDays(today, -7))
  const recent = weekOf(weighings, today).length
  const points = weighings
    .filter((w) => w.date > addDays(today, -CHART_DAYS))
    .map((w) => ({ ...w, trend: weekAverage(weighings, w.date) }))

  return (
    <section aria-label="Peso" className="flex flex-col gap-4">
      {average === null ? (
        <div>
          <h1 className={title}>Corpo</h1>
          <p className="mt-2 text-lg leading-snug text-soft">
            A média do peso aparece com {MIN_WEIGHINGS} pesagens em 7 dias. Tens {recent}.
          </p>
        </div>
      ) : (
        <div>
          <h1 className="num text-[min(100px,25vw)] leading-[0.9] font-bold tracking-[-0.05em]">
            {formatDecimal(oneDecimal(average))}
            <span className="text-[0.3em] tracking-normal"> kg</span>
          </h1>
          <p className="mt-3 text-lg leading-snug text-soft">
            Média de 7 dias
            {before !== null &&
              `, ${signed(average - before)} kg em relação à semana anterior`}
            .
          </p>
        </div>
      )}
      {points.length > 1 && (
        <LineChart points={points} label={`Últimos ${CHART_DAYS} dias`} unit="kg" />
      )}
    </section>
  )
}

/** Cada medida com os seus lados, a última de cada uma, em cm. */
const PAIRS: [string, Measure, Measure?][] = [
  ['Ombros', 'shoulders_cm'],
  ['Peito', 'chest_cm'],
  ['Cintura', 'waist_cm'],
  ['Braço', 'arm_left_cm', 'arm_right_cm'],
  ['Antebraço', 'forearm_left_cm', 'forearm_right_cm'],
  ['Coxa', 'thigh_left_cm', 'thigh_right_cm'],
  ['Panturrilha', 'calf_left_cm', 'calf_right_cm'],
]

function SizeTable({ days }: { days: BodyMetric[] }) {
  const latest = (measure?: Measure) => measure && valuesOf(days, measure).at(-1)?.value
  const rows = PAIRS.map(([name, left, right]) => ({
    name,
    left: latest(left),
    right: latest(right),
    single: !right,
  })).filter((each) => each.left !== undefined || each.right !== undefined)
  const cell = 'num py-2.5 text-right font-bold'
  const text = (value?: number) => (value === undefined ? '' : formatDecimal(value))
  return (
    <table className="w-full text-[17px]">
      <thead>
        <tr className="text-[15px] text-soft *:font-medium">
          <th scope="col" className="text-left">
            cm
          </th>
          <th scope="col" className="w-18 text-right">
            esq.
          </th>
          <th scope="col" className="w-18 text-right">
            dir.
          </th>
        </tr>
      </thead>
      <tbody className="divide-y divide-line">
        {rows.map(({ name, left, right, single }) => (
          <tr key={name}>
            <th scope="row" className="py-2.5 text-left font-medium">
              {name}
            </th>
            {single ? (
              <td colSpan={2} className={cell}>
                {text(left)}
              </td>
            ) : (
              <>
                <td className={cell}>{text(left)}</td>
                <td className={cell}>{text(right)}</td>
              </>
            )}
          </tr>
        ))}
      </tbody>
    </table>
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
    <section aria-labelledby="sizes" className={card}>
      <h2 id="sizes" className="text-[22px] leading-tight font-bold">
        Medidas
      </h2>
      <SizeTable days={days} />
      <SelectField
        label="Medida"
        value={measure}
        onChange={(event) => setPicked(event.target.value as Measure)}
        options={available.map((each): [string, string] => [each, MEASURE_NAMES[each]])}
      />
      <div>
        <p className="num text-[44px] leading-none font-bold tracking-tight">
          {formatDecimal(last.value)} cm{' '}
          <span className="text-xl text-soft">{shortDate(last.date)}</span>
        </p>
        {previous && (
          <p className="text-[15px] text-soft">
            {signed(last.value - previous.value)} cm em relação a {shortDate(previous.date)}
          </p>
        )}
      </div>
      {previous && <LineChart points={points} label="Por medição" unit="cm" />}
    </section>
  )
}
