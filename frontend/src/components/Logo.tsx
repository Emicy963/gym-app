/** O símbolo, na cor do texto, e o nome da app. */
export function Logo() {
  return (
    <p className="flex items-center gap-2.5 text-2xl leading-none font-bold tracking-[-0.03em]">
      <svg aria-hidden="true" viewBox="0 0 492 288" fill="currentColor" className="h-7">
        <path d="M0 124h492v40H0z" />
        <rect x="82" y="84" width="34" height="120" rx="10" />
        <rect x="135" y="3" width="72" height="282" rx="16" />
        <rect x="225" y="3" width="72" height="282" rx="16" />
        <rect x="315" y="3" width="72" height="282" rx="16" />
      </svg>
      Sópeso
    </p>
  )
}
