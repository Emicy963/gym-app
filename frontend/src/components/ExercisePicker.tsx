import { useEffect, useRef, useState } from 'react'

import type { Exercise } from '../db/db'
import { DrawingThumb } from './Drawing'
import { MUSCLES } from '../lib/labels'
import { input, quiet } from '../lib/styles'
import { matches } from '../lib/text'

type Props = {
  title: string
  exercises: Exercise[]
  current?: Exercise
  onPick: (id: number) => void
  onClose: () => void
}

export function ExercisePicker({ title, exercises, current, onPick, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [search, setSearch] = useState('')

  useEffect(() => dialog.current?.showModal(), [])

  const sameMuscle = (e: Exercise) => Number(e.primary_muscle === current?.primary_muscle)
  const found = exercises
    .filter((e) => !e.is_archived && e.id !== current?.id && matches(e.name, search))
    // Os do mesmo músculo primeiro: é o que se procura quando a máquina está ocupada.
    .toSorted((a, b) => sameMuscle(b) - sameMuscle(a) || a.name.localeCompare(b.name, 'pt'))

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-label={title}
      className="m-0 sheet h-dvh max-h-none w-full max-w-none bg-ground text-ink"
    >
      <div className="mx-auto flex h-full max-w-md flex-col gap-3 px-4.5 py-5">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold">{title}</h2>
          <button
            type="button"
            onClick={() => dialog.current?.close()}
            className={quiet}
          >
            Cancelar
          </button>
        </div>
        <input
          type="search"
          aria-label="Procurar exercício"
          placeholder="Procurar"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className={input}
        />
        <ul className="flex-1 divide-y divide-line overflow-y-auto pr-3">
          {found.map((exercise) => (
            <li key={exercise.id} className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => onPick(exercise.id)}
                className="flex min-h-14 flex-1 flex-col justify-center py-2 text-left"
              >
                <span>{exercise.name}</span>
                <span className="text-[15px] text-soft">
                  {MUSCLES[exercise.primary_muscle]}
                </span>
              </button>
              <DrawingThumb exercise={exercise} />
            </li>
          ))}
          {!found.length && <li className="py-4 text-soft">Nenhum exercício encontrado.</li>}
        </ul>
      </div>
    </dialog>
  )
}
