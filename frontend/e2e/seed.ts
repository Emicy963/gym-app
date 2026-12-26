import { execFileSync } from 'node:child_process'

/** Corre depois de o servidor arrancar: enche a base que o `testserver` acabou de criar. */
export default function seed() {
  const python = process.platform === 'win32' ? '.venv/Scripts/python' : '.venv/bin/python'
  execFileSync(`../backend/${python}`, ['manage.py', 'seed'], {
    cwd: '../backend',
    env: { ...process.env, DATABASE_URL: 'postgresql://gym:gym@127.0.0.1:5433/test_gym_e2e' },
    stdio: 'inherit',
  })
}
