import { useEffect, useRef, useState } from 'react'

import type { Session, SetLog, SetType } from '../db/db'
import { addSet, deleteSet, updateSet } from '../db/records'
import { useApp } from '../lib/context'
import { formatDecimal } from '../lib/decimal'
import { act, quiet } from '../lib/styles'
import { PARSERS } from '../lib/workout'
import { LoadBar } from './LoadBar'

type FieldName = 'load_kg' | 'reps'

type Props = {
  session: Session
  exercise: number
  /** "Série 2" ou "Aquecimento 1". */
  label: string
  number: number
  type: SetType
  log?: SetLog
  /** O que se espera hoje: vem preenchido, e um toque chega para registar. */
  load?: number
  reps?: number
  targetRir?: number
  /** Quanto a carga sobe ou desce em cada toque. */
  step: number
  barbell: boolean
  onDone: () => void
  onOptions: () => void
}

const show = (value: number | null | undefined) => (value == null ? '' : formatDecimal(value))
const RIRS = [0, 1, 2, 3, 4, 5]
/** Um segundo toque sem querer não pode registar a série seguinte. */
const SETTLE_MS = 500

/** Uma série de cada vez. Só existe na base de dados quando está marcada como feita. */
export function SetPanel(props: Props) {
  const { session, exercise, label, number, type, log, step, barbell, onDone, onOptions } = props
  const { db } = useApp()
  const [draft, setDraft] = useState({
    load_kg: show(log ? log.load_kg : props.load),
    reps: show(log ? log.reps : props.reps),
  })
  const [rir, setRir] = useState(log?.rir ?? null)
  const [invalid, setInvalid] = useState<FieldName>()
  const [moved, setMoved] = useState<Partial<Record<FieldName, 'up' | 'down'>>>({})
  const fields = useRef<HTMLDivElement>(null)
  const busy = useRef(true)

  useEffect(() => {
    const timer = setTimeout(() => (busy.current = false), SETTLE_MS)
    return () => clearTimeout(timer)
  }, [])

  const change = (field: FieldName, text: string) => {
    setDraft({ ...draft, [field]: text })
    setInvalid(undefined)
  }

  function nudge(field: FieldName, by: number) {
    const value = Math.max(0, (PARSERS[field](draft[field]) ?? 0) + by)
    change(field, formatDecimal(Math.round(value * 100) / 100))
    setMoved({ ...moved, [field]: by > 0 ? 'up' : 'down' })
  }

  async function save() {
    if (busy.current) return
    const load_kg = PARSERS.load_kg(draft.load_kg)
    const reps = PARSERS.reps(draft.reps)
    const wrong = load_kg === null ? 'load_kg' : reps === null ? 'reps' : undefined
    if (load_kg === null || reps === null) {
      setInvalid(wrong)
      fields.current?.querySelector<HTMLInputElement>(`[name=${wrong}]`)?.focus()
      return
    }
    busy.current = true
    try {
      if (log) await updateSet(db, log.id, { load_kg, reps, rir })
      else
        await addSet(db, {
          session: session.id,
          exercise,
          set_number: number,
          load_kg,
          reps,
          rir,
          set_type: type,
          performed_at: session.ended_at ?? new Date().toISOString(),
        })
      navigator.vibrate?.(15)
      onDone()
    } finally {
      busy.current = false
    }
  }

  const field = (name: FieldName, unit: string, spoken: string, by: number) => {
    const text = draft[name]
    const size = text.length <= 4 ? 88 : text.length === 5 ? 72 : 56
    const button = (sign: string, amount: number, action: string) => (
      <button
        type="button"
        aria-label={`${action} ${spoken}`}
        onClick={() => nudge(name, amount)}
        className="press size-15 shrink-0 rounded-full bg-step text-3xl leading-none font-semibold"
      >
        {sign}
      </button>
    )
    return (
      <div className="flex items-center justify-between gap-1">
        {button('−', -by, 'Menos')}
        <label className="flex min-w-0 flex-1 items-baseline justify-center gap-1.5 leading-none font-bold">
          <input
            // Muda de valor pelos botões: a chave volta a correr a animação do número.
            key={moved[name] ? `${moved[name]} ${text}` : 'typed'}
            name={name}
            type="text"
            inputMode={name === 'load_kg' ? 'decimal' : 'numeric'}
            autoComplete="off"
            enterKeyHint="done"
            aria-label={`${label}, ${name === 'load_kg' ? 'carga em kg' : 'repetições'}`}
            aria-invalid={invalid === name}
            placeholder="0"
            value={text}
            onFocus={(event) => event.target.select()}
            onChange={(event) => {
              change(name, event.target.value)
              setMoved({ ...moved, [name]: undefined })
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') event.currentTarget.blur()
            }}
            style={{
              fontSize: `min(${size}px, ${(size / 3.9).toFixed(1)}vw)`,
              width: `${Math.max(1, text.length) * 0.56 + 0.12}em`,
            }}
            className={`num min-w-0 rounded-lg bg-transparent p-0 text-right tracking-[-0.045em] placeholder:text-onfield/40 aria-invalid:underline aria-invalid:decoration-dashed ${moved[name] === 'up' ? 'animate-up' : moved[name] ? 'animate-down' : ''}`}
          />
          <span className="text-2xl">{unit}</span>
        </label>
        {button('+', by, 'Mais')}
      </div>
    )
  }

  return (
    <>
      {barbell && <LoadBar load={PARSERS.load_kg(draft.load_kg)} />}
      {/* Preso ao fundo: num telemóvel baixo desliza o texto de cima, e isto está sempre à vista. */}
      <div className="sticky bottom-0 z-10 -mb-3 flex flex-1 flex-col gap-3 bg-field pb-3">
        <div ref={fields} className="my-auto flex flex-col gap-4 py-2 short:[zoom:0.75]">
          {field('load_kg', 'kg', 'carga', step)}
          {field('reps', 'reps', 'repetições', 1)}
        </div>
        {invalid && (
          <p role="alert" className="text-center font-bold">
            {invalid === 'load_kg' ? 'Escreve a carga.' : 'Escreve as repetições.'}
          </p>
        )}

        {type === 'work' && (
          <fieldset>
            <legend className="text-[15px]">
              Quantas ainda fazias? RIR, opcional
              {props.targetRir !== undefined && `. Alvo: ${props.targetRir}`}
            </legend>
            <div className="mt-1.5 grid grid-cols-6 gap-1.5">
              {RIRS.map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-label={`RIR ${value}`}
                  aria-pressed={rir === value}
                  onClick={() => setRir(rir === value ? null : value)}
                  className="press min-h-11 rounded-xl bg-step text-lg font-bold aria-pressed:bg-act aria-pressed:text-onact"
                >
                  {value}
                </button>
              ))}
            </div>
          </fieldset>
        )}

        <div className="flex flex-col">
          <button type="button" onClick={save} className={`${act} min-h-18 text-2xl short:min-h-14`}>
            {log ? 'Guardar' : `${label} ${type === 'warmup' ? 'feito' : 'feita'}`}
          </button>
          <div className="flex justify-between">
            <button type="button" onClick={onOptions} className={quiet}>
              {`Opções: ${label.toLowerCase()}`}
            </button>
            {log && (
              <button
                type="button"
                onClick={async () => {
                  await deleteSet(db, log.id)
                  onDone()
                }}
                className={quiet}
              >
                Não a fiz
              </button>
            )}
          </div>
        </div>
        {log?.sync === 'rejected' && (
          <p role="alert" className="font-bold">
            O servidor recusou esta série. Corrige os valores.
          </p>
        )}
      </div>
    </>
  )
}
