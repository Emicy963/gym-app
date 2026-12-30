import { type ComponentProps, useId, useState } from 'react'

import { input as style } from '../lib/styles'

type Props = ComponentProps<'input'> & { label: string; hint?: string; errors?: string[] }

export function Field({ label, hint, errors, type, ...input }: Props) {
  const id = useId()
  const [shown, setShown] = useState(false)
  const secret = type === 'password'
  return (
    <div className="flex flex-col gap-1.5">
      <label id={`${id}-label`} htmlFor={id} className="text-[15px] text-soft">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={secret && shown ? 'text' : type}
          aria-invalid={Boolean(errors)}
          aria-describedby={errors ? `${id}-error` : hint && `${id}-hint`}
          className={`${style} ${secret ? 'pr-25' : ''}`}
          {...input}
        />
        {secret && (
          <button
            type="button"
            aria-describedby={`${id}-label`}
            onClick={() => setShown(!shown)}
            className="absolute inset-y-1 right-1 min-h-11 px-3 text-[15px] font-bold underline underline-offset-4"
          >
            {shown ? 'Esconder' : 'Mostrar'}
          </button>
        )}
      </div>
      {errors ? (
        <p id={`${id}-error`} className="text-sm text-alert">
          {errors.join(' ')}
        </p>
      ) : (
        hint && (
          <p id={`${id}-hint`} className="text-[15px] text-soft">
            {hint}
          </p>
        )
      )}
    </div>
  )
}
