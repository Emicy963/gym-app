import { NavLink, Outlet, ScrollRestoration } from 'react-router'

const LINKS = [
  ['/', 'Hoje'],
  ['/programas', 'Programas'],
  ['/corpo', 'Corpo'],
  ['/exercicios', 'Exercícios'],
  ['/perfil', 'Perfil'],
]

export function Layout() {
  return (
    <>
      <div className="pb-20">
        <Outlet />
      </div>
      <nav
        aria-label="Principal"
        className="fixed inset-x-0 bottom-0 border-t border-line bg-ground pb-[env(safe-area-inset-bottom)]"
      >
        <ul className="mx-auto grid max-w-md grid-cols-5">
          {LINKS.map(([to, text]) => (
            <li key={to}>
              <NavLink
                to={to}
                className="flex min-h-14 items-center justify-center text-[13px] font-medium text-muted aria-[current=page]:text-accent"
              >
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
