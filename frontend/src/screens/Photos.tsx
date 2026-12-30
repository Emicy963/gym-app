import { type FormEvent, useState } from 'react'
import { Link } from 'react-router'

import { ErrorMessage } from '../components/ErrorMessage'
import { Field } from '../components/Field'
import { SelectField } from '../components/SelectField'
import { api, ApiError } from '../lib/api'
import { localDate, longDate } from '../lib/dates'
import { POSES } from '../lib/labels'
import { shrinkPhoto } from '../lib/photo'
import { useAction, useRemote } from '../lib/remote'
import { back, card, page, primary, quiet, secondary, title } from '../lib/styles'

interface Photo {
  id: number
  date: string
  pose: string
}

export function Photos() {
  const { data: photos, error, retry } = useRemote<Photo[]>('photos/')
  // Substituir uma foto mantém o endereço: muda-se a versão, para a imagem voltar a ser pedida.
  const [version, setVersion] = useState(0)

  function changed() {
    setVersion(version + 1)
    retry()
  }

  return (
    <main className={page}>
      <header className="flex flex-col">
        <Link to="/corpo" className={back}>
          ‹ Corpo
        </Link>
        <h1 className={title}>Fotos</h1>
      </header>
      {photos ? (
        <>
          {photos.length > 0 && <Compare photos={photos} version={version} onChange={changed} />}
          <Upload first={!photos.length} onChange={changed} />
        </>
      ) : (
        <ErrorMessage error={error} onRetry={retry} />
      )}
    </main>
  )
}

type CompareProps = { photos: Photo[]; version: number; onChange: () => void }

function Compare({ photos, version, onChange }: CompareProps) {
  const [wanted, setPose] = useState<string>()
  const [picked, setPicked] = useState<{ before?: string; after?: string }>({})
  const poses = Object.keys(POSES).filter((pose) => photos.some((photo) => photo.pose === pose))
  const pose = wanted && poses.includes(wanted) ? wanted : poses[0]
  // A API devolve por data. Por defeito, compara a primeira com a mais recente.
  const same = photos.filter((photo) => photo.pose === pose)
  const find = (date?: string) => same.find((photo) => photo.date === date)
  const after = find(picked.after) ?? same.at(-1)!
  const before = find(picked.before) ?? same[0]
  const options = same.map((photo): [string, string] => [photo.date, longDate(photo.date)])

  return (
    <section aria-label="Comparar" className="flex flex-col gap-3">
      <div className="grid grid-cols-3 gap-2">
        {poses.map((each) => (
          <button
            key={each}
            type="button"
            aria-pressed={each === pose}
            onClick={() => setPose(each)}
            className={`${secondary} px-2 aria-pressed:bg-ink aria-pressed:text-ground`}
          >
            {POSES[each]}
          </button>
        ))}
      </div>
      {same.length > 1 ? (
        <div className="grid grid-cols-2 gap-3">
          <Side
            label="Antes"
            photo={before}
            onPick={(date) => setPicked({ ...picked, before: date })}
            {...{ options, version, onChange }}
          />
          <Side
            label="Depois"
            photo={after}
            onPick={(date) => setPicked({ ...picked, after: date })}
            {...{ options, version, onChange }}
          />
        </div>
      ) : (
        <Side photo={after} {...{ options, version, onChange }} />
      )}
    </section>
  )
}

type SideProps = {
  label?: string
  photo: Photo
  options: [string, string][]
  version: number
  onChange: () => void
  onPick?: (date: string) => void
}

function Side({ label, photo, options, version, onChange, onPick }: SideProps) {
  const { run, busy, error } = useAction()
  const name = `${POSES[photo.pose]}, ${longDate(photo.date)}`

  async function remove() {
    if (!confirm(`Apagar a foto "${name}"? Não é possível recuperá-la.`)) return
    if (await run(() => api('DELETE', `photos/${photo.id}/`))) onChange()
  }

  return (
    <div className="flex min-w-0 flex-col gap-2">
      {label && onPick ? (
        <SelectField
          label={label}
          value={photo.date}
          onChange={(event) => onPick(event.target.value)}
          options={options}
        />
      ) : (
        <p className="text-[15px] text-soft">{longDate(photo.date)}</p>
      )}
      <img
        src={`/api/v1/photos/${photo.id}/image/?v=${version}`}
        alt={name}
        className="aspect-3/4 w-full rounded-2xl bg-surface object-contain"
      />
      <button
        type="button"
        disabled={busy}
        aria-label={`Apagar ${name}`}
        onClick={remove}
        className={quiet}
      >
        Apagar
      </button>
      <ErrorMessage error={error} />
    </div>
  )
}

function Upload({ first, onChange }: { first: boolean; onChange: () => void }) {
  const { run, busy, error } = useAction()
  const [today] = useState(() => localDate(new Date()))
  const [unreadable, setUnreadable] = useState(false)
  // Também se volta a perguntar a quem autorizou um texto mais antigo.
  const [outdated, setOutdated] = useState(false)
  if (!outdated && error instanceof ApiError && error.fields.consent) setOutdated(true)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const target = event.currentTarget
    const form = new FormData(target)
    setUnreadable(false)
    let image: string
    try {
      image = await shrinkPhoto(form.get('file') as File)
    } catch {
      setUnreadable(true)
      return
    }
    const body = {
      date: form.get('date'),
      pose: form.get('pose'),
      consent: form.get('consent') === 'on',
      image,
    }
    if (await run(() => api('POST', 'photos/', { body }))) {
      target.reset()
      setOutdated(false)
      onChange()
    }
  }

  return (
    <form onSubmit={submit} aria-label="Juntar foto" className={card}>
      <h2 className="text-[22px] leading-tight font-bold">Juntar foto</h2>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Data" name="date" type="date" required max={today} defaultValue={today} />
        <SelectField label="Posição" name="pose" options={Object.entries(POSES)} />
      </div>
      <Field
        label="Foto"
        name="file"
        type="file"
        accept="image/*"
        required
        className="min-h-12 w-full text-[15px] text-soft file:mr-3 file:min-h-11 file:rounded-xl file:border-2 file:border-solid file:border-ink file:bg-transparent file:px-4 file:font-bold file:text-ink"
      />
      {(first || outdated) && (
        <label className="flex items-start gap-3 text-[15px] text-soft">
          <input type="checkbox" name="consent" required className="size-6 shrink-0 accent-mark" />
          <span>
            Autorizo a app a guardar as minhas fotos de progresso no Cloudflare, na União Europeia.
            Nenhum outro utilizador as pode ver, e posso apagá-las ou descarregá-las quando quiser.
            As que apagar saem das cópias de segurança em 30 dias.
          </span>
        </label>
      )}
      <p className="text-sm text-soft">
        A foto é reduzida no telemóvel e segue sem a localização. Outra com a mesma data e posição
        substitui a que lá estava.
      </p>
      {unreadable && (
        <p role="alert" className="text-sm text-alert">
          Não foi possível abrir esta imagem. Experimenta uma foto em JPEG.
        </p>
      )}
      <ErrorMessage error={error} />
      <button type="submit" disabled={busy} className={primary}>
        {busy ? 'A enviar' : 'Guardar foto'}
      </button>
    </form>
  )
}
