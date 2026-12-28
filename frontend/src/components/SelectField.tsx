import { type ComponentProps, useId } from 'react'

import { input } from '../lib/styles'

type Props = ComponentProps<'select'> & { label: string; options: [string, string][] }

export function SelectField({ label, options, ...select }: Props) {
  const id = useId()
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[15px] text-soft">
        {label}
      </label>
      <select
        id={id}
        className={input}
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
