import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router'

import { Drawing } from '../components/Drawing'
import { LineChart } from '../components/LineChart'
import { exerciseHistory } from '../db/queries'
import { useApp } from '../lib/context'
import { shortDate } from '../lib/dates'
import { formatDecimal } from '../lib/decimal'
import { drawingOf } from '../lib/drawings'
import { EQUIPMENT, MUSCLES } from '../lib/labels'
import { oneRepMax } from '../lib/progression'
import { back, card, page, secondary, title } from '../lib/styles'
import { describeSets } from '../lib/workout'

const PAGE = 10

export function ExerciseHistory() {
  const { db } = useApp()
  const navigate = useNavigate()
  const opened = useLocation().key === 'default'
  const [shown, setShown] = useState(PAGE)
  const id = Number(useParams().exerciseId)
  const data = useLiveQuery(async () => {
    const [exercise, history] = await Promise.all([
      db.exercises.get(id || 0),
      exerciseHistory(db, id || 0),
    ])
    return {
      exercise,
      history: history.map((each) => ({ ...each, max: oneRepMax(each.sets) })),
    }
  }, [db, id])

  if (!data) return null
  const { exercise, history } = data
  if (!exercise) return <Navigate to="/exercicios" replace />
  const drawing = drawingOf(exercise)

  const points = history
    .flatMap(({ session, max }) =>
      max === null ? [] : [{ id: session.id, date: session.date, value: max }],
    )
    .reverse()
  // Em caso de empate, a data em que o recorde foi feito primeiro.
  const record = points.reduce<(typeof points)[number] | undefined>(
    (best, point) => (best && best.value >= point.value ? best : point),
    undefined,
  )

  return (
    <main className={page}>
      <header className="flex flex-col">
        <button
          type="button"
          onClick={() => (opened ? navigate('/exercicios') : navigate(-1))}
          className={back}
        >
          ‹ Voltar
        </button>
        <h1 className={title}>{exercise.name}</h1>
        <p className="text-[15px] text-soft">
          {MUSCLES[exercise.primary_muscle]}, {EQUIPMENT[exercise.equipment]}
        </p>
      </header>

      {drawing && (
        <div className={card}>
          <Drawing src={drawing} name={exercise.name} />
        </div>
      )}
      {record && (
        <section aria-label="1RM estimado" className={card}>
          <div>
            <p className="text-[15px] text-soft">Recorde de 1RM estimado</p>
            <p className="num text-[44px] leading-none font-bold tracking-tight text-mark">
              {formatDecimal(record.value)} kg{' '}
              <span className="text-xl text-soft">{shortDate(record.date)}</span>
            </p>
          </div>
          {points.length > 1 && <LineChart points={points} label="Por sessão" unit="kg" />}
          <p className="text-sm text-soft">
            O máximo que levantarias uma vez, calculado pela melhor série até 12 reps.
          </p>
        </section>
      )}

      {history.length ? (
        <section aria-labelledby="sessions" className="flex flex-col gap-2">
          <h2 id="sessions" className="text-[22px] leading-tight font-bold">
            Sessões
          </h2>
          <ul className="flex flex-col divide-y divide-line">
            {history.slice(0, shown).map(({ session, sets, max }) => (
              <li key={session.id}>
                <Link to={`/treino/${session.id}`} className="flex min-h-14 flex-col gap-0.5 py-2">
                  <span className="flex justify-between gap-3 text-[15px] text-soft">
                    <span>
                      {shortDate(session.date)}, {session.name}
                    </span>
                    {max !== null && (
                      <span className="shrink-0">1RM {formatDecimal(max)} kg</span>
                    )}
                  </span>
                  <span className="num text-[17px] font-bold">{describeSets(sets)}</span>
                </Link>
              </li>
            ))}
          </ul>
          {history.length > shown && (
            <button type="button" onClick={() => setShown(shown + PAGE)} className={secondary}>
              Mostrar mais
            </button>
          )}
        </section>
      ) : (
        <p className="text-soft">Ainda não há séries de trabalho deste exercício.</p>
      )}
    </main>
  )
}
