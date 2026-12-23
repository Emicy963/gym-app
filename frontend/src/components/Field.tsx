import { type ComponentProps, useId } from 'react'

type Props = ComponentProps<'input'> & { label: string; errors?: string[] }

export function Field({ label, errors, ...input }: Props) {
  const id = useId()
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm text-muted">
        {label}
      </label>
      <input
        id={id}
        aria-invalid={Boolean(errors)}
        aria-describedby={errors && `${id}-error`}
        className="min-h-12 rounded-lg border border-line bg-surface px-3 text-base focus:outline-2 focus:outline-accent"
        {...input}
      />
      {errors && (
        <p id={`${id}-error`} className="text-sm text-accent">
          {errors.join(' ')}
        </p>
      )}
    </div>
  )
}
