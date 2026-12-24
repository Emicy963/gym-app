/** Programas e exercícios: gravam-se no servidor e só depois na base local. */
import { api } from '../lib/api'
import type { ProgramInput } from '../lib/program'
import type { Exercise, GymDb, Program } from './db'

export async function activateProgram(db: GymDb, id: number) {
  await api('POST', `programs/${id}/activate/`)
  await db.programs.toCollection().modify((program) => {
    program.is_active = program.id === id
  })
}

/** O primeiro programa fica logo ativo: é o que se vai treinar. */
async function addProgram(db: GymDb, program: Program) {
  const isFirst = !(await db.programs.filter((p) => p.is_active).count())
  await db.programs.put(program)
  // Já foi criado: se a ativação falhar, repetir tudo criaria um duplicado.
  if (isFirst) await activateProgram(db, program.id).catch(console.warn)
}

export async function saveProgram(db: GymDb, id: number | undefined, body: ProgramInput) {
  if (id === undefined) await addProgram(db, await api<Program>('POST', 'programs/', { body }))
  else await db.programs.put(await api<Program>('PUT', `programs/${id}/`, { body }))
}

export async function cloneTemplate(db: GymDb, id: number) {
  await addProgram(db, await api<Program>('POST', `templates/${id}/clone/`))
}

export async function deleteProgram(db: GymDb, id: number) {
  await api('DELETE', `programs/${id}/`)
  await db.programs.delete(id)
}

export type ExerciseInput = Omit<Exercise, 'id' | 'is_archived' | 'is_global'>

export async function saveExercise(db: GymDb, id: number | undefined, body: ExerciseInput) {
  const saved =
    id === undefined
      ? await api<Exercise>('POST', 'exercises/', { body })
      : await api<Exercise>('PATCH', `exercises/${id}/`, { body })
  await db.exercises.put(saved)
}

export async function setArchived(db: GymDb, id: number, is_archived: boolean) {
  const saved = await api<Exercise>('PATCH', `exercises/${id}/`, { body: { is_archived } })
  await db.exercises.put(saved)
}
