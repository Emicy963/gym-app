import { NavLink, Outlet, ScrollRestoration } from 'react-router'

import { Icon, type IconName } from './Icon'

const LINKS: [string, string, IconName][] = [
  ['/', 'Hoje', 'today'],
  ['/programas', 'Plano', 'plan'],
  ['/historico', 'Progresso', 'progress'],
  ['/corpo', 'Corpo', 'body'],
]

export function Layout() {
  return (
    <>
      <div className="pb-24">
        <Outlet />
      </div>
      <nav
        aria-label="Principal"
        className="fixed inset-x-0 bottom-0 z-10 bg-surface pb-[env(safe-area-inset-bottom)]"
      >
        <ul className="mx-auto grid h-18 max-w-md grid-cols-4 px-3">
          {LINKS.map(([to, text, icon]) => (
            <li key={to}>
              <NavLink
                to={to}
                className="press flex h-full flex-col items-center justify-center gap-1 text-sm font-medium text-soft aria-[current=page]:font-bold aria-[current=page]:text-mark"
              >
                <Icon name={icon} />
                {text}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <ScrollRestoration />
    </>
  )
}
