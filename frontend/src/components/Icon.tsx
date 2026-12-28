const PATHS = {
  today: <path d="M3 12h18M7 6v12M17 6v12M4 9v6M20 9v6" />,
  plan: <path d="M5 6h14M5 12h14M5 18h9" />,
  progress: <path d="M4 18l5-6 4 3 7-9M15 6h5v5" />,
  body: (
    <>
      <circle cx="12" cy="6" r="3" />
      <path d="M6 21v-5a6 6 0 0 1 12 0v5" />
    </>
  ),
}

export type IconName = keyof typeof PATHS

export function Icon({ name }: { name: IconName }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="size-6"
    >
      {PATHS[name]}
    </svg>
  )
}
