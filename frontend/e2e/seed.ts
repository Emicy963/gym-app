import { execFileSync } from 'node:child_process'

/** Corre depois de o servidor arrancar: enche a base que o `testserver` acabou de criar. */
export default function seed() {
  const python = process.platform === 'win32' ? '.venv/Scripts/python' : '.venv/bin/python'
  execFileSync(`../backend/${python}`, ['manage.py', 'seed'], {
    cwd: '../backend',
    env: { ...process.env, POSTGRES_DB: 'test_gym_e2e' },
    stdio: 'inherit',
  })
}
