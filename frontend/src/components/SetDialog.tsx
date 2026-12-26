import { useEffect, useRef } from 'react'

import type { SetType } from '../db/db'
import { SET_TYPES } from '../lib/labels'
import { quiet } from '../lib/styles'

type Props = {
  title: string
  current?: SetType
  onPick: (type: SetType) => void
  onRemove?: () => void
  onClose: () => void
}

/** Escolher o tipo de uma série, nova ou já no ecrã, ou removê-la. */
export function SetDialog({ title, current, onPick, onRemove, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => dialog.current?.showModal(), [])

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-label={title}
      className="mx-auto mt-auto mb-0 w-full max-w-md rounded-t-2xl border border-line bg-surface p-4.5 text-ink backdrop:bg-black/60"
    >
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between">
          <h2 className="num text-2xl font-bold uppercase">{title}</h2>
          <button type="button" onClick={() => dialog.current?.close()} className={quiet}>
            Cancelar
          </button>
        </div>
        {(Object.keys(SET_TYPES) as SetType[]).map((type) => (
          <button
            key={type}
            type="button"
            aria-pressed={current && type === current}
            onClick={() => onPick(type)}
            className="flex min-h-14 flex-col justify-center rounded-lg border border-edge px-3.5 py-2.5 text-left aria-pressed:border-accent"
          >
            <span className="font-semibold">{SET_TYPES[type].name}</span>
            <span className="text-sm text-muted">{SET_TYPES[type].help}</span>
          </button>
        ))}
        {onRemove && (
          <button
            type="button"
            onClick={onRemove}
            className="min-h-13 rounded-lg border border-edge font-semibold text-accent"
          >
            Remover esta série
          </button>
        )}
      </div>
    </dialog>
  )
}
