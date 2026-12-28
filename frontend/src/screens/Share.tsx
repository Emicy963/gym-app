import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useMemo, useState } from 'react'
import { Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router'

import { trainingHistory } from '../db/queries'
import { useApp } from '../lib/context'
import { mondayOf, shortDate } from '../lib/dates'
import { doneInWeek, plateLetters, splitName, toneOf } from '../lib/days'
import { groupHistory } from '../lib/history'
import { heaviest, loadProgress, summarize } from '../lib/progress'
import {
  canShareImages,
  drawShare,
  type ShareContent,
  shareFile,
  type ShareForm,
  type ShareGround,
  shareImage,
} from '../lib/share'
import { back, page, primary, secondary, title } from '../lib/styles'
import { useTone } from '../lib/theme'
import { TONES } from '../lib/tones'

const FORMS: [ShareForm, string][] = [
  ['treino', 'Treino feito'],
  ['coluna', 'Em coluna'],
  ['carga', 'Carga'],
  ['evolucao', 'Evolução'],
]
const GROUNDS: [ShareGround, string][] = [
  ['cor', 'Cor'],
  ['escuro', 'Escuro'],
  ['foto', 'Foto'],
  ['transparente', 'Autocolante'],
]

/** Escolher a imagem de um treino. Nada disto se guarda: nem na base local, nem no servidor. */
export function Share() {
  const { db } = useApp()
  const navigate = useNavigate()
  const opened = useLocation().key === 'default'
  const { sessionId = '' } = useParams()
  const [params] = useSearchParams()
  const picked = Number(params.get('exercicio'))
  const [form, setForm] = useState<ShareForm>(
    () => FORMS.find(([value]) => value === params.get('forma'))?.[0] ?? 'treino',
  )
  const [ground, setGround] = useState<ShareGround>('cor')
  const [photo, setPhoto] = useState<ImageBitmap>()
  const [made, setMade] = useState<{ file: File; url: string }>()
  const [problem, setProblem] = useState<string>()

  const data = useLiveQuery(async () => {
    const [history, programs, exercises] = await Promise.all([
      trainingHistory(db),
      db.programs.toArray(),
      db.exercises.toArray(),
    ])
    return { history, programs, names: new Map(exercises.map((e) => [e.id, e.name])) }
  }, [db])
  const content = useMemo(() => data && contentOf(data, sessionId, picked), [data, sessionId, picked])
  useTone(content?.tone, false)

  const forms = FORMS.filter(
    ([value]) => (value !== 'carga' || content?.top) && (value !== 'evolucao' || content?.progress),
  )
  const shown = forms.some(([value]) => value === form) ? form : 'treino'
  const waiting = ground === 'foto' && !photo

  // Faz-se logo, e não ao tocar: o iPhone só abre a partilha se ela vier colada ao toque.
  useEffect(() => {
    if (!content || waiting) return
    let current = true
    let url: string | undefined
    drawShare(shown, ground, content, photo).then(
      (blob) => {
        if (!current) return
        url = URL.createObjectURL(blob)
        setMade({ file: shareFile(blob), url })
        setProblem(undefined)
      },
      () => current && setProblem('Não foi possível criar a imagem.'),
    )
    return () => {
      current = false
      setMade(undefined)
      if (url) URL.revokeObjectURL(url)
    }
  }, [content, shown, ground, photo, waiting])

  if (!data) return null
  if (!content) return <Navigate to="/" replace />

  async function choosePhoto(file?: File) {
    if (!file) return
    try {
      setPhoto(await createImageBitmap(file, { imageOrientation: 'from-image' }))
      setGround('foto')
      setProblem(undefined)
    } catch {
      setProblem('Não foi possível abrir essa foto. Experimenta outra.')
    }
  }

  return (
    <main className={page}>
      <header className="flex flex-col">
        <button type="button" onClick={() => (opened ? navigate('/') : navigate(-1))} className={back}>
          ‹ Voltar
        </button>
        <h1 className={title}>Partilhar</h1>
      </header>

      <div className="flex h-[46dvh] min-h-72 items-center justify-center">
        {made ? (
          <img
            src={made.url}
            alt={`Imagem para partilhar: ${FORMS.find(([value]) => value === shown)![1]}`}
            className={`max-h-full max-w-full rounded-[18px] ${ground === 'transparente' ? 'bg-[#3a3d45] p-4' : ''}`}
          />
        ) : (
          <p role="status" className="text-center text-soft">
            {waiting ? 'Escolhe uma foto para o fundo.' : !problem && 'A desenhar…'}
          </p>
        )}
      </div>

      <Choice legend="Imagem" options={forms} value={shown} onChange={setForm} />
      <Choice legend="Fundo" options={GROUNDS} value={ground} onChange={setGround} />
      {ground === 'foto' && (
        <label className={`${secondary} cursor-pointer focus-within:outline-2 focus-within:outline-offset-2`}>
          {photo ? 'Trocar de foto' : 'Escolher foto'}
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={(event) => choosePhoto(event.target.files?.[0])}
          />
        </label>
      )}
      {ground === 'transparente' && (
        <p className="text-[15px] text-soft">
          Sem fundo, para pores por cima de uma foto tua. No Instagram: guarda a imagem, abre uma
          story e junta-a como autocolante de foto.
        </p>
      )}

      {problem && (
        <p role="alert" className="text-alert">
          {problem}
        </p>
      )}
      <div className="flex flex-col gap-2">
        {canShareImages() && (
          <button
            type="button"
            disabled={!made}
            onClick={() => shareImage(made!.file).catch(() => setProblem('Não foi possível abrir a partilha. Guarda a imagem.'))}
            className={primary}
          >
            Partilhar
          </button>
        )}
        <a
          href={made?.url}
          download={made?.file.name}
          aria-disabled={!made}
          className={canShareImages() ? secondary : primary}
        >
          Guardar imagem
        </a>
        <p className="text-center text-[15px] text-soft">
          A imagem e a foto ficam só no teu telemóvel.
        </p>
      </div>
    </main>
  )
}

interface ChoiceProps<T extends string> {
  legend: string
  options: [T, string][]
  value: T
  onChange: (value: T) => void
}

function Choice<T extends string>({ legend, options, value, onChange }: ChoiceProps<T>) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-[15px] text-soft">{legend}</legend>
      <div className="grid grid-cols-2 gap-1.5 rounded-[20px] bg-surface p-1.5">
        {options.map(([each, text]) => (
          <button
            key={each}
            type="button"
            aria-pressed={value === each}
            onClick={() => onChange(each)}
            className="press min-h-12 rounded-2xl font-bold text-soft aria-pressed:bg-ink aria-pressed:text-ground"
          >
            {text}
          </button>
        ))}
      </div>
    </fieldset>
  )
}

type Data = {
  history: Awaited<ReturnType<typeof trainingHistory>>
  programs: Parameters<typeof toneOf>[0]
  names: Map<number, string>
}

function contentOf({ history, programs, names }: Data, sessionId: string, picked: number): ShareContent | undefined {
  const own = history.find(({ session }) => session.id === sessionId)
  if (!own) return
  const { session, sets } = own
  // Só até este treino: a imagem de um treino antigo não conta o que veio depois.
  const until = history.slice(history.indexOf(own))
  const groups = groupHistory(until, (set) => set.exercise)
  const { minutes, raised, best } = summarize(session, groups)
  const program = programs.find((each) => each.is_active && each.days.some((day) => day.id === session.training_day))
  const monday = mondayOf(new Date(`${session.date}T12:00`))
  const done = program ? doneInWeek(program, until.map((each) => each.session), monday) : new Set<number>()
  const letters = plateLetters(program?.days.map((day) => day.name) ?? [])
  const top = heaviest(sets)
  const loads = loadProgress(groups, '')
  const progress = loads.find((each) => each.exercise === picked) ?? loads[0]
  const exercises = new Set(sets.map((set) => set.exercise)).size
  return {
    tone: toneOf(programs, session.training_day) ?? 2,
    name: splitName(session.name)[0],
    minutes,
    stats: [
      ...(minutes > 0 ? [{ label: minutes === 1 ? 'Minuto' : 'Minutos', value: String(minutes) }] : []),
      { label: sets.length === 1 ? 'Série' : 'Séries', value: String(sets.length) },
      raised
        ? { label: raised === 1 ? 'Carga a subir' : 'Cargas a subir', value: String(raised), up: true }
        : { label: exercises === 1 ? 'Exercício' : 'Exercícios', value: String(exercises) },
    ],
    plates: letters.map((letter, i) => ({
      letter,
      tone: done.has(program!.days[i].id) ? i % TONES : undefined,
    })),
    top: top && {
      exercise: names.get(top.exercise) ?? '',
      load: top.load_kg,
      reps: top.reps,
      record: top.id === best?.id,
    },
    progress:
      progress && progress.gain > 0
        ? {
            exercise: names.get(progress.exercise) ?? '',
            gain: progress.gain,
            points: progress.points,
            from: shortDate(progress.points[0].date),
            to: shortDate(progress.points.at(-1)!.date),
          }
        : undefined,
  }
}
