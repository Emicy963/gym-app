import { useEffect, useRef, useState } from 'react'

import type { Exercise } from '../db/db'
import { drawingOf } from '../lib/drawings'
import { MUSCLES } from '../lib/labels'
import { quiet } from '../lib/styles'
import { BRAND } from '../lib/theme'

type Props = { src: string; name: string; tone?: number }

/** O boneco a fazer o exercício. A parte do endereço depois de # escolhe a cor: `t` a mexer, `p` parado. */
export function Drawing({ src, name, tone = BRAND }: Props) {
  return (
    <picture>
      <source media="(prefers-reduced-motion: reduce)" srcSet={`${src}#p${tone}`} />
      <img
        src={`${src}#t${tone}`}
        alt={`Execução de ${name}`}
        width={320}
        height={256}
        className="h-auto w-full"
      />
    </picture>
  )
}

type ThumbProps = { exercise: Exercise | undefined; tone?: number; className?: string }

/** Em pequeno, parado, para não distrair; ao tocar, abre em grande e a mexer. */
export function DrawingThumb({ exercise, tone = BRAND, className = 'w-16' }: ThumbProps) {
  const [open, setOpen] = useState(false)
  const src = drawingOf(exercise)
  if (!exercise || !src) return null
  return (
    <>
      <button
        type="button"
        aria-label={`Ver execução de ${exercise.name}`}
        onClick={() => setOpen(true)}
        className={`press shrink-0 overflow-hidden rounded-xl bg-surface ${className}`}
      >
        <img
          src={`${src}#p${tone}`}
          alt=""
          loading="lazy"
          width={320}
          height={256}
          className="h-auto w-full"
        />
      </button>
      {open && (
        <DrawingDialog
          src={src}
          name={exercise.name}
          muscle={MUSCLES[exercise.primary_muscle]}
          tone={tone}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  )
}

type DialogProps = Props & { muscle: string; onClose: () => void }

function DrawingDialog({ onClose, muscle, ...drawing }: DialogProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => dialog.current?.showModal(), [])

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-label="Execução"
      className="sheet mx-auto mt-auto mb-0 w-full max-w-md rounded-t-[28px] bg-surface p-6 text-ink backdrop:bg-black/50"
    >
      <div className="flex flex-col gap-2.5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-2xl leading-tight font-bold">{drawing.name}</h2>
            <p className="text-[15px] text-soft">{muscle}</p>
          </div>
          <button type="button" onClick={() => dialog.current?.close()} className={quiet}>
            Fechar
          </button>
        </div>
        <Drawing {...drawing} />
      </div>
    </dialog>
  )
}
