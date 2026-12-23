import { useEffect, useRef, useState } from 'react'

import type { Session, SetLog } from '../db/db'
import { addSet, deleteSet, updateSet } from '../db/records'
import { useApp } from '../lib/context'
import { formatDecimal } from '../lib/decimal'
import { PARSERS } from '../lib/workout'

type FieldName = keyof typeof PARSERS
type Draft = Partial<Record<FieldName, string>>

type Props = {
  session: Session
  exercise: number
  number: number
  log?: SetLog
  warmup?: boolean
  load?: number
  lastReps?: number
  targetRir?: number
}

const show = (value: number | null | undefined) => (value == null ? '' : formatDecimal(value))

/** Uma série. Só existe na base de dados quando está marcada como feita. */
export function SetRow(props: Props) {
  const { session, exercise, number, log, warmup = false, load, lastReps, targetRir } = props
  const { db } = useApp()
  const [draft, setDraft] = useState<Draft>({})
  const [invalid, setInvalid] = useState<FieldName>()
  const adding = useRef(false)
  const row = useRef<HTMLTableRowElement>(null)
  const label = `${warmup ? 'Aquecimento' : 'Série'} ${number}`

  // Um segundo toque antes de a série aparecer não pode criar outra.
  useEffect(() => {
    adding.current = false
  }, [log?.id])

  const valueOf = (field: FieldName) =>
    draft[field] ?? (log ? show(log[field]) : field === 'load_kg' ? show(load) : '')

  function reject(field: FieldName) {
    setInvalid(field)
    row.current?.querySelector<HTMLInputElement>(`[name=${field}]`)?.focus()
  }

  async function toggle() {
    if (log) {
      // Os valores ficam no ecrã, para um toque por engano se desfazer com outro.
      setDraft({ load_kg: show(log.load_kg), reps: show(log.reps), rir: show(log.rir) })
      await deleteSet(db, log.id)
      return
    }
    const load_kg = PARSERS.load_kg(valueOf('load_kg'))
    const reps = PARSERS.reps(valueOf('reps'))
    const rirText = valueOf('rir').trim()
    const rir = rirText ? PARSERS.rir(rirText) : null
    if (load_kg === null) return reject('load_kg')
    if (reps === null) return reject('reps')
    if (rirText && rir === null) return reject('rir')
    if (adding.current) return
    adding.current = true
    setInvalid(undefined)
    try {
      await addSet(db, {
        session: session.id,
        exercise,
        set_number: number,
        load_kg,
        reps,
        rir,
        is_warmup: warmup,
        performed_at: session.ended_at ?? new Date().toISOString(),
      })
      setDraft({})
    } catch (error) {
      adding.current = false
      throw error
    }
  }

  /** Numa série já feita, sair do campo grava a correção; um valor inválido é desfeito. */
  async function commit(field: FieldName) {
    const text = draft[field]
    if (!log || text === undefined) return
    const value = PARSERS[field](text)
    if (field === 'rir' && !text.trim()) await updateSet(db, log.id, { rir: null })
    else if (value !== null && value !== log[field]) await updateSet(db, log.id, { [field]: value })
    setDraft((current) =>
      current[field] === text ? { ...current, [field]: undefined } : current,
    )
  }

  const input = (field: FieldName, name: string, placeholder = '—') => (
    <input
      name={field}
      type="text"
      inputMode={field === 'load_kg' ? 'decimal' : 'numeric'}
      autoComplete="off"
      enterKeyHint="done"
      aria-label={`${label}, ${name}`}
      aria-invalid={invalid === field}
      placeholder={placeholder}
      value={valueOf(field)}
      onFocus={(event) => event.target.select()}
      onChange={(event) => {
        setDraft({ ...draft, [field]: event.target.value })
        setInvalid(undefined)
      }}
      onBlur={() => commit(field)}
      onKeyDown={(event) => {
        if (event.key === 'Enter') event.currentTarget.blur()
      }}
      className="num min-h-11 w-full rounded-md border border-edge bg-ground text-center text-lg font-semibold text-ink placeholder:text-muted focus:outline-2 focus:outline-accent aria-invalid:border-accent"
    />
  )

  return (
    <>
      <tr ref={row} className="*:border-b *:border-line *:px-1 *:py-2">
        <th
          scope="row"
          className={`text-left ${warmup ? 'text-[13px] font-medium text-muted' : 'text-[15px] font-semibold'}`}
        >
          {warmup ? 'Aquec.' : number}
        </th>
        <td>{input('load_kg', 'carga em kg')}</td>
        <td>{input('reps', 'repetições', lastReps?.toString())}</td>
        <td className="text-center text-xs text-muted">
          {warmup ? 'não conta' : input('rir', 'RIR', targetRir?.toString())}
        </td>
        <td className="text-center">
          <button
            type="button"
            aria-pressed={Boolean(log)}
            aria-label={`Marcar ${label.toLowerCase()} como ${warmup ? 'feito' : 'feita'}`}
            onClick={toggle}
            className="size-11 rounded-[10px] border border-edge text-lg text-muted aria-pressed:border-accent aria-pressed:bg-accent aria-pressed:text-ground"
          >
            ✓
          </button>
        </td>
      </tr>
      {log?.sync === 'rejected' && (
        <tr>
          <td colSpan={5} className="pb-2 text-sm text-accent">
            O servidor recusou esta série. Corrige os valores.
          </td>
        </tr>
      )}
    </>
  )
}
