import { useEffect, useRef, useState } from 'react'

import type { Exercise } from '../db/db'
import { MUSCLES } from '../lib/labels'

type Props = {
  exercises: Exercise[]
  current?: Exercise
  onPick: (id: number) => void
  onClose: () => void
}

const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()

export function ExercisePicker({ exercises, current, onPick, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [search, setSearch] = useState('')

  useEffect(() => dialog.current?.showModal(), [])

  const sameMuscle = (e: Exercise) => Number(e.primary_muscle === current?.primary_muscle)
  const found = exercises
    .filter((e) => !e.is_archived && e.id !== current?.id && plain(e.name).includes(plain(search)))
    // Os do mesmo músculo primeiro: é o que se procura quando a máquina está ocupada.
    .toSorted((a, b) => sameMuscle(b) - sameMuscle(a) || a.name.localeCompare(b.name, 'pt'))

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-label="Trocar exercício"
      className="m-0 h-dvh max-h-none w-full max-w-none bg-ground text-ink"
    >
      <div className="mx-auto flex h-full max-w-md flex-col gap-3 px-4.5 py-5">
        <div className="flex items-center justify-between">
          <h2 className="num text-2xl font-bold uppercase">Trocar exercício</h2>
          <button
            type="button"
            onClick={() => dialog.current?.close()}
            className="min-h-11 text-sm text-soft underline"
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
          className="min-h-12 rounded-lg border border-edge bg-surface px-3 text-base placeholder:text-muted focus:outline-2 focus:outline-accent"
        />
        <ul className="flex-1 divide-y divide-line overflow-y-auto pr-3">
          {found.map((exercise) => (
            <li key={exercise.id}>
              <button
                type="button"
                onClick={() => onPick(exercise.id)}
                className="flex min-h-12 w-full items-center justify-between gap-3 text-left"
              >
                <span>{exercise.name}</span>
                <span className="shrink-0 text-sm text-muted">
                  {MUSCLES[exercise.primary_muscle]}
                </span>
              </button>
            </li>
          ))}
          {!found.length && <li className="py-4 text-muted">Nenhum exercício encontrado.</li>}
        </ul>
      </div>
    </dialog>
  )
}
