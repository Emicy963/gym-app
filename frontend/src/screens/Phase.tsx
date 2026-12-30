import { useLiveQuery } from 'dexie-react-hooks'
import { type FormEvent, useState } from 'react'
import { Link, useSearchParams } from 'react-router'

import { ErrorMessage } from '../components/ErrorMessage'
import { Field } from '../components/Field'
import { MacroList, PaceText } from '../components/Nutrition'
import type { NutritionTarget, Phase as PhaseRow, PhaseKind } from '../db/db'
import { type NutritionStatus, nutritionStatus } from '../db/queries'
import { addTarget, endPhase, startPhase } from '../db/records'
import { MIN_WEIGHINGS, signed, weekAverage, weekOf, type Weighing } from '../lib/body'
import { useApp } from '../lib/context'
import { addDays, localDate, longDate, shortDate } from '../lib/dates'
import { PHASE_HINTS, PHASES, reasonText } from '../lib/labels'
import {
  ADULT,
  ageOn,
  type Athlete,
  carbsFor,
  missingFields,
  type Pace,
  planPhase,
  review,
  weighingsFor,
} from '../lib/nutrition'
import { useRemote } from '../lib/remote'
import { back, card, page, primary, quiet, secondary, title } from '../lib/styles'

/** undefined = não é um número inteiro entre os limites. */
function whole(text: FormDataEntryValue | null, min: number, max: number): number | undefined {
  const value = Number(text)
  return /^\d+$/.test(String(text).trim()) && value >= min && value <= max ? value : undefined
}

export function Phase() {
  const { db } = useApp()
  const [today] = useState(() => localDate(new Date()))
  const status = useLiveQuery(() => nutritionStatus(db, today), [db, today])
  if (!status) return null
  const { phase, target } = status

  return (
    <main className={page}>
      <header className="flex flex-col">
        <Link to="/corpo" className={back}>
          ‹ Corpo
        </Link>
        <h1 className={title}>{phase ? PHASES[phase.kind] : 'Fase'}</h1>
        {phase && (
          <p className="text-[15px] text-soft">
            Desde {longDate(phase.start_date)}
            {phase.end_date && `, até ${longDate(phase.end_date)}`}
          </p>
        )}
      </header>
      {phase && target ? (
        <Current key={target.id} status={status} phase={phase} target={target} today={today} />
      ) : (
        <StartForm status={status} today={today} />
      )}
      <History status={status} />
      <p className="text-sm text-soft">
        São estimativas para adultos saudáveis e não substituem um nutricionista.
      </p>
    </main>
  )
}

type CurrentProps = {
  status: NutritionStatus
  phase: PhaseRow
  target: NutritionTarget
  today: string
}

function Current({ status, phase, target, today }: CurrentProps) {
  const { db } = useApp()
  const [open, setOpen] = useState<'edit' | 'change'>()

  async function finish() {
    if (!confirm('Terminar esta fase? As metas deixam de aparecer em Hoje.')) return
    await endPhase(db, addDays(today, -1))
  }

  return (
    <>
      {status.due && <Review status={status} phase={phase} target={target} today={today} />}
      <section aria-label="Metas diárias" className={card}>
        <p className="text-[15px] text-soft">Metas por dia</p>
        <MacroList target={target} />
        <PaceText status={status} phase={phase} />
        {open === 'edit' ? (
          <EditForm phase={phase} target={target} today={today} onClose={() => setOpen(undefined)} />
        ) : (
          <button type="button" onClick={() => setOpen('edit')} className={secondary}>
            Mudar as metas
          </button>
        )}
      </section>
      {open === 'change' ? (
        <StartForm status={status} today={today} />
      ) : (
        <button type="button" onClick={() => setOpen('change')} className={secondary}>
          Mudar de fase
        </button>
      )}
      <button type="button" onClick={finish} className={quiet}>
        Terminar a fase
      </button>
    </>
  )
}

function Review({ status, phase, target, today }: CurrentProps) {
  if (status.pace) {
    return <Proposal phase={phase} target={target} today={today} pace={status.pace} />
  }
  const { now, before, needed } = weighingsFor(status.weighings, today)
  return (
    <section aria-label="Revisão" className={card}>
      <h2 className="text-[22px] leading-tight font-bold">Faltam pesagens para a revisão</h2>
      <p className="text-[15px] text-soft">
        Preciso de {needed} nos últimos 7 dias e de {needed} na mesma semana, 14 dias antes. Tens{' '}
        {now} e {before}.
      </p>
      <Link to="/corpo" className={secondary}>
        Registar o peso
      </Link>
    </section>
  )
}

type ProposalProps = Omit<CurrentProps, 'status'> & { pace: Pace }

function Proposal({ phase, target, today, pace }: ProposalProps) {
  const { db } = useApp()
  const [followed, setFollowed] = useState(false)
  const next = review(phase, target, pace)
  const changes = next.kcal !== target.kcal
  const { kcal, protein_g, fat_g, carbs_g } = target

  const decide = (row: Partial<NutritionTarget> & Pick<NutritionTarget, 'reason'>) =>
    addTarget(db, phase.id, {
      ...{ kcal, protein_g, fat_g, carbs_g },
      ...row,
      accepted: row.accepted ?? true,
      date: today,
      weekly_change_kg: Number(pace.change.toFixed(2)),
    })

  if (!followed) {
    return (
      <section aria-label="Revisão" className={card}>
        <h2 className="text-[22px] leading-tight font-bold">Revisão das calorias</h2>
        <p>Nas últimas 2 semanas, cumpriste as {kcal} kcal na maioria dos dias?</p>
        <div className="grid grid-cols-2 gap-3">
          <button type="button" onClick={() => decide({ reason: 'not_followed' })} className={secondary}>
            Não
          </button>
          <button type="button" onClick={() => setFollowed(true)} className={secondary}>
            Sim
          </button>
        </div>
        <p className="text-[15px] text-soft">
          Se não, a meta fica igual: o peso não diz nada sobre ela. Volto a ver daqui a 2 semanas.
        </p>
      </section>
    )
  }
  return (
    <section aria-label="Revisão" className={card}>
      <h2 className="text-[22px] leading-tight font-bold">{reasonText(phase.kind, next.reason)}</h2>
      <p className="text-[15px] text-soft">Mudou {signed(pace.change, 2)} kg por semana.</p>
      <p className="num text-[44px] leading-none font-bold tracking-tight">
        {changes && <span className="text-xl text-soft">{kcal} → </span>}
        {next.kcal} kcal
      </p>
      {changes && (
        <p className="text-[15px] text-soft">
          Hidratos: {carbs_g} → {next.carbs_g} g. A proteína e a gordura ficam iguais.
        </p>
      )}
      <button type="button" onClick={() => decide(next)} className={primary}>
        {changes ? `Mudar para ${next.kcal} kcal` : `Manter ${kcal} kcal`}
      </button>
      {changes && (
        <button type="button" onClick={() => decide({ ...next, accepted: false })} className={quiet}>
          Recusar e ficar nas {kcal}
        </button>
      )}
    </section>
  )
}

type EditProps = Omit<CurrentProps, 'status'> & { onClose: () => void }

function EditForm({ phase, target, today, onClose }: EditProps) {
  const { db } = useApp()
  const [errors, setErrors] = useState<Record<string, string[]>>({})

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const kcal = whole(form.get('kcal'), 800, 10000)
    const protein_g = whole(form.get('protein_g'), 0, 1000)
    const fat_g = whole(form.get('fat_g'), 0, 1000)
    if (kcal === undefined || protein_g === undefined || fat_g === undefined) {
      setErrors({
        ...(kcal === undefined && { kcal: ['Entre 800 e 10000.'] }),
        ...(protein_g === undefined && { protein_g: ['Valor inválido.'] }),
        ...(fat_g === undefined && { fat_g: ['Valor inválido.'] }),
      })
      return
    }
    const carbs_g = carbsFor(kcal, protein_g, fat_g)
    if (carbs_g < 0) {
      setErrors({ kcal: ['A proteína e a gordura já passam destas calorias.'] })
      return
    }
    const low = kcal < phase.resting_kcal
    if (
      low &&
      !confirm(`O teu corpo gasta cerca de ${phase.resting_kcal} kcal em repouso. Ficar abaixo?`)
    )
      return
    await addTarget(db, phase.id, {
      ...{ kcal, protein_g, fat_g, carbs_g },
      date: today,
      reason: 'manual',
      accepted: true,
      weekly_change_kg: null,
    })
  }

  return (
    <form onSubmit={submit} aria-label="Mudar as metas" className="flex flex-col gap-3">
      <Field label="Calorias (kcal)" name="kcal" inputMode="numeric" autoComplete="off" defaultValue={target.kcal} errors={errors.kcal} />
      <div className="grid grid-cols-2 gap-3">
        <Field label="Proteína (g)" name="protein_g" inputMode="numeric" autoComplete="off" defaultValue={target.protein_g} errors={errors.protein_g} />
        <Field label="Gordura (g)" name="fat_g" inputMode="numeric" autoComplete="off" defaultValue={target.fat_g} errors={errors.fat_g} />
      </div>
      <p className="text-[15px] text-soft">
        Os hidratos levam o resto das calorias. A próxima revisão passa para daqui a 2 semanas ou mais.
      </p>
      <button type="submit" className={primary}>
        Guardar metas
      </button>
      <button type="button" onClick={onClose} className={quiet}>
        Cancelar
      </button>
    </form>
  )
}

function StartForm({ status, today }: { status: NutritionStatus; today: string }) {
  const me = useRemote<Athlete>('me/')
  if (!me.data) return <ErrorMessage error={me.error} onRetry={me.retry} />
  return <StartFields status={status} today={today} athlete={me.data} />
}

type StartProps = { status: NutritionStatus; today: string; athlete: Athlete }

function StartFields({ status, today, athlete }: StartProps) {
  const { db } = useApp()
  const [params, setParams] = useSearchParams()
  const asked = params.get('tipo')
  // Ao mudar de fase, propõe a contrária.
  const [kind, setKind] = useState<PhaseKind>(
    asked === 'bulk' || asked === 'cut' ? asked : status.phase?.kind === 'bulk' ? 'cut' : 'bulk',
  )
  const [problem, setProblem] = useState<string>()
  const weight = weekAverage(status.weighings, today)
  const minor = athlete.birth_date && ageOn(athlete.birth_date, today) < ADULT
  const missing = missingFields(athlete, 1)

  if (minor) {
    return <p className={card}>A app só calcula calorias para maiores de {ADULT} anos.</p>
  }
  if (missing.length || weight === null) {
    return <Missing fields={missing} weighings={status.weighings} today={today} />
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const typed = String(form.get('maintenance')).trim()
    const maintenance = typed ? whole(typed, 1000, 8000) : undefined
    if (typed && maintenance === undefined) {
      setProblem('As calorias têm de estar entre 1000 e 8000.')
      return
    }
    if (missingFields(athlete, maintenance).length) {
      setProblem('Falta o nível de atividade no Perfil, ou então as calorias que te mantêm o peso.')
      return
    }
    setParams({}, { replace: true })
    const start_date = String(form.get('start_date'))
    const { rate_min, rate_max, resting_kcal, ...macros } = planPhase(
      kind,
      athlete,
      weight!,
      today,
      maintenance,
    )
    await startPhase(
      db,
      {
        ...{ kind, start_date, rate_min, rate_max, resting_kcal },
        end_date: String(form.get('end_date')) || null,
      },
      { ...macros, date: start_date, reason: 'start', accepted: true, weekly_change_kg: null },
    )
  }

  return (
    <form onSubmit={submit} aria-label="Começar uma fase" className={card}>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 text-[15px] text-soft">Fase</legend>
        {(Object.keys(PHASES) as PhaseKind[]).map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={kind === value}
            onClick={() => setKind(value)}
            className="press rounded-2xl border border-edge px-4 py-3 text-left aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-ground"
          >
            <span className="block text-lg font-bold">{PHASES[value]}</span>
            <span className="text-[15px]">{PHASE_HINTS[value]}</span>
          </button>
        ))}
      </fieldset>
      <div className="grid grid-cols-2 items-end gap-3">
        <Field
          label="Início"
          name="start_date"
          type="date"
          required
          min={status.earliestStart}
          max={today}
          defaultValue={today}
        />
        <Field label="Fim (opcional)" name="end_date" type="date" min={today} />
      </div>
      <Field
        label="Calorias que te mantêm o peso (opcional)"
        name="maintenance"
        inputMode="numeric"
        autoComplete="off"
      />
      <p className="text-[15px] text-soft">
        Se não souberes, a app estima pelo teu perfil. Só mudes o início se já comes assim desde esse
        dia: é a partir dele que o peso conta.
      </p>
      {problem && (
        <p role="alert" className="text-sm text-alert">
          {problem}
        </p>
      )}
      <button type="submit" className={primary}>
        Calcular e começar
      </button>
    </form>
  )
}

type MissingProps = { fields: string[]; weighings: Weighing[]; today: string }

function Missing({ fields, weighings, today }: MissingProps) {
  const recent = weekOf(weighings, today).length
  return (
    <section aria-label="O que falta" className={card}>
      <h2 className="text-[22px] leading-tight font-bold">Antes de começar</h2>
      {fields.length > 0 && (
        <>
          <p className="text-[15px] text-soft">Falta nos teus dados: {fields.join(', ')}.</p>
          <Link to="/perfil/dados" className={secondary}>
            Completar os teus dados
          </Link>
        </>
      )}
      {recent < MIN_WEIGHINGS && (
        <>
          <p className="text-[15px] text-soft">
            Preciso de {MIN_WEIGHINGS} pesagens nos últimos 7 dias. Tens {recent}.
          </p>
          <Link to="/corpo" className={secondary}>
            Registar o peso
          </Link>
        </>
      )}
    </section>
  )
}

function History({ status }: { status: NutritionStatus }) {
  if (!status.history.length) return null
  return (
    <section aria-labelledby="changes" className="flex flex-col gap-2">
      <h2 id="changes" className="text-[22px] leading-tight font-bold">
        Histórico
      </h2>
      <ul className="divide-y divide-line">
        {status.history.map(({ phase, target }) => (
          <li key={target.id} className="flex items-center justify-between gap-3 py-3">
            <span className="flex flex-col">
              <span>{reasonText(phase.kind, target.reason)}</span>
              <span className="text-[15px] text-soft">
                {PHASES[phase.kind]}, {shortDate(target.date)}
                {target.weekly_change_kg !== null &&
                  `, ${signed(target.weekly_change_kg, 2)} kg/semana`}
              </span>
            </span>
            <span className="num shrink-0 text-right text-xl font-semibold">
              {target.kcal} kcal
              {!target.accepted && <span className="block text-[15px] text-soft">Recusada</span>}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}
