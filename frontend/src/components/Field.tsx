import { type ComponentProps, useId } from 'react'

import { input as style } from '../lib/styles'

type Props = ComponentProps<'input'> & { label: string; errors?: string[] }

export function Field({ label, errors, ...input }: Props) {
  const id = useId()
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[15px] text-soft">
        {label}
      </label>
      <input
        id={id}
        aria-invalid={Boolean(errors)}
        aria-describedby={errors && `${id}-error`}
        className={style}
        {...input}
      />
      {errors && (
        <p id={`${id}-error`} className="text-sm text-alert">
          {errors.join(' ')}
        </p>
      )}
    </div>
  )
}
