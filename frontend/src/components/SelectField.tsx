import { type ComponentProps, useId } from 'react'

type Props = ComponentProps<'select'> & { label: string; options: [string, string][] }

export function SelectField({ label, options, ...select }: Props) {
  const id = useId()
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm text-muted">
        {label}
      </label>
      <select
        id={id}
        className="min-h-12 w-full rounded-lg border border-line bg-surface px-3 text-base focus:outline-2 focus:outline-accent"
        {...select}
      >
        {options.map(([value, text]) => (
          <option key={value} value={value}>
            {text}
          </option>
        ))}
      </select>
    </div>
  )
}
