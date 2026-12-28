import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link, Navigate, useParams } from 'react-router'

import { Tip } from '../components/Tip'
import { WeekBar } from '../components/WeekBar'
import { trainingHistory } from '../db/queries'
import { useApp } from '../lib/context'
import { mondayOf, weekday } from '../lib/dates'
import { doneInWeek, nextDay, plateLetters, splitName, toneOf } from '../lib/days'
import { formatDecimal } from '../lib/decimal'
import { groupHistory } from '../lib/history'
import { WEEKDAYS } from '../lib/labels'
import { summarize } from '../lib/progress'
import { drawBar, shareImage } from '../lib/share'
import { card, primary } from '../lib/styles'
import { HUES_ON_NIGHT, useTone } from '../lib/theme'
import { TONES } from '../lib/tones'

const LEFT = ['', 'Falta um treino', 'Faltam dois', 'Faltam três', 'Faltam quatro', 'Faltam cinco']

/** O fim do treino: entra mais um disco na barra da semana. */
export function Finished() {
  const { db } = useApp()
  const { sessionId = '' } = useParams()
  const [problem, setProblem] = useState(false)
  const data = useLiveQuery(async () => {
    const [history, programs, exercises] = await Promise.all([
      trainingHistory(db),
      db.programs.toArray(),
      db.exercises.toArray(),
    ])
    const own = history.find(({ session }) => session.id === sessionId)
    return { own, history, programs, names: new Map(exercises.map((e) => [e.id, e.name])) }
  }, [db, sessionId])
  useTone(data?.own && toneOf(data.programs, data.own.session.training_day), false)
  if (!data) return null
  if (!data.own) return <Navigate to="/" replace />

  const { session, sets } = data.own
  const date = new Date(`${session.date}T12:00`)
  const { minutes, raised, best } = summarize(
    session,
    groupHistory(data.history, (set) => set.exercise),
  )
  // Um treino de outro programa não entra nesta barra.
  const program = data.programs.find(
    (each) => each.is_active && each.days.some((day) => day.id === session.training_day),
  )
  const done = program
    ? doneInWeek(program, data.history.map((each) => each.session), mondayOf(date))
    : new Set<number>()
  const left = program ? program.days.length - done.size : 0
  const title = !program ? 'Treino feito.' : left ? 'Mais um disco na barra.' : 'Barra cheia.'
  const next = program && nextDay(program, done, weekday(date))

  async function share() {
    setProblem(false)
    const { days } = program!
    const letters = plateLetters(days.map((day) => day.name))
    const plates = days.map((day, i) => ({
      letter: letters[i],
      color: done.has(day.id) ? HUES_ON_NIGHT[i % TONES] : undefined,
    }))
    try {
      await shareImage(
        await drawBar(title, `${done.size} de ${days.length} treinos esta semana`, plates),
      )
    } catch {
      setProblem(true)
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-5 px-6 pt-7 pb-6">
      <h1 className="text-[min(66px,17vw)] leading-[0.94] font-bold tracking-[-0.045em] text-mark">
        {title}
      </h1>
      {program && (
        <>
          <WeekBar program={program} done={done} added={session.training_day ?? undefined} />
          <p className="text-lg leading-snug">
            {left
              ? `${LEFT[left] ?? `Faltam ${left}`} para fechar a semana.`
              : 'Fizeste todos os treinos da semana.'}
            {next &&
              ` O próximo é ${splitName(next.name)[0]}${next.weekday === null ? '' : `, ${WEEKDAYS[next.weekday].toLowerCase()}`}.`}
          </p>
        </>
      )}
      <dl className="grid grid-cols-3 gap-3">
        {(
          [
            [sets.length, 'séries', 'série'],
            [minutes, 'minutos', 'minuto'],
            [raised, 'cargas subiram', 'carga subiu'],
          ] as const
        ).map(([value, many, one]) => (
          <div key={many} className="flex flex-col-reverse justify-end">
            <dt className="leading-tight">{value === 1 ? one : many}</dt>
            <dd className="num text-[44px] leading-none font-bold tracking-[-0.03em]">{value}</dd>
          </div>
        ))}
      </dl>
      {best && (
        <section aria-label="Recorde" className={card}>
          <p>O teu melhor de sempre</p>
          <p className="num -mt-2 text-2xl leading-tight font-bold">
            {data.names.get(best.exercise)}
            <span className="block">
              {formatDecimal(best.load_kg)} kg, {best.reps} reps
            </span>
          </p>
        </section>
      )}
      <Tip>
        É só isto. Da próxima vez a app diz-te que carga usar, e em <strong>Progresso</strong> vês a
        tua evolução.
      </Tip>
      <div className="mt-auto flex flex-col gap-2 pt-2">
        {problem && (
          <p role="alert" className="text-center text-alert">
            Não foi possível criar a imagem.
          </p>
        )}
        {program && (
          <button type="button" onClick={share} className={primary}>
            Partilhar a barra
          </button>
        )}
        <Link
          to="/"
          replace
          className="press flex min-h-14 items-center justify-center text-xl font-bold"
        >
          Voltar a Hoje
        </Link>
      </div>
    </main>
  )
}
