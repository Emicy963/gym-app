import { readdirSync, readFileSync } from 'node:fs'

import { expect, type Page, test } from '@playwright/test'

const PASSWORD = 'percurso-de-teste-5531'

async function register(page: Page, email: string) {
  await page.goto('/')
  await page.getByRole('button', { name: 'Criar conta' }).click()
  await expect(page.getByText('Faltam três discos.')).toBeVisible()
  await page.getByLabel('Email do convite').fill(email)
  await page.getByLabel('Palavra-passe').fill(PASSWORD)
  await expect(page.getByText('Falta um disco.')).toBeVisible()
  await page.getByRole('checkbox').check()
  await expect(page.getByText('Barra pronta.')).toBeVisible()
  await page.getByRole('button', { name: 'Criar conta' }).click()
  await expect(page.getByRole('heading', { name: 'Hoje' })).toBeVisible()
}

/** O último email enviado para este endereço. */
function mailTo(email: string) {
  const folder = 'test-results/emails'
  return readdirSync(folder)
    .toSorted()
    .map((name) => readFileSync(`${folder}/${name}`, 'utf8'))
    .findLast((text) => text.includes(`To: ${email}`))
}

async function useTemplate(page: Page, name: string) {
  await page.getByRole('link', { name: 'Plano', exact: true }).click()
  const template = page.getByRole('region', { name: `Template ${name}` })
  const more = page.getByRole('button', { name: /^(Ver \d+ planos|Mostrar mais)$/ })
  await expect(more).toBeVisible()
  while (!(await template.isVisible())) await more.click()
  await template.getByRole('button', { name: 'Usar este plano' }).click()
  await expect(page.getByRole('region', { name, exact: true }).first()).toBeVisible()
}

/** Pull ou Push: um deles pode ser o de hoje, que não aparece em "outro dia". */
async function startOtherDay(page: Page) {
  await page.getByRole('link', { name: 'Hoje' }).click()
  await page.getByRole('button', { name: 'Treinar outro dia' }).click()
  await page.getByRole('button', { name: /^(Pull|Push)/ }).first().click()
  await expect(page.getByRole('button', { name: 'Terminar' }).first()).toBeVisible()
}

const setOf = (page: Page, name: string) =>
  page.getByRole('list', { name: 'Séries' }).getByRole('button', { name, exact: true })

/** Regista a série que está no ecrã, sem saltar o descanso. */
async function fillSet(page: Page, number: number, kg: string, reps: string) {
  await page.getByLabel(`Série ${number}, carga em kg`).fill(kg)
  await page.getByLabel(`Série ${number}, repetições`).fill(reps)
  // O botão ignora toques no primeiro meio segundo, contra toques a dobrar.
  await page.waitForTimeout(600)
  await page.getByRole('button', { name: `Série ${number} feita` }).click()
}

async function logSet(page: Page, number: number, kg: string, reps: string) {
  await fillSet(page, number, kg, reps)
  await page.getByRole('button', { name: 'Saltar descanso' }).click()
  await expect(setOf(page, `Série ${number}, ${kg} kg, ${reps} reps`)).toBeVisible()
}

test('treinar sem rede, fechar a app e sincronizar depois', async ({ page, context, browser }) => {
  page.on('dialog', (dialog) => dialog.accept())
  // Sem partilha nativa, a imagem é descarregada e pode ser verificada.
  await page.addInitScript(() => Object.assign(Navigator.prototype, { canShare: undefined }))
  const blocked: string[] = []
  page.on('console', (message) => {
    if (message.text().includes('Content Security Policy')) blocked.push(message.text())
  })
  await register(page, 'offline@example.com')
  await useTemplate(page, 'Alto volume · 5 dias')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.getByRole('link', { name: 'Hoje' }).click()
  await expect(page.getByText('Sincronizado')).toBeVisible()

  await context.setOffline(true)
  // Abrir de novo, já sem rede, é o caso do ginásio.
  await page.goto('/')
  await startOtherDay(page)
  await logSet(page, 1, '47,5', '10')

  // O telemóvel fechou a app a meio do treino.
  await page.reload()
  await expect(setOf(page, 'Série 1, 47,5 kg, 10 reps')).toBeVisible()
  // O descanso continua a contar desde a série, por isso volta a aparecer.
  await page.getByRole('button', { name: 'Saltar descanso' }).click()
  await expect(page.getByLabel('Série 2, carga em kg')).toHaveValue('47,5')
  await logSet(page, 2, '47,5', '9')
  await page.getByRole('button', { name: 'Terminar' }).first().click()
  await expect(page.getByRole('heading', { name: 'Mais um disco na barra.' })).toBeVisible()
  await expect(page.getByRole('img', { name: '1 de 5 treinos feitos esta semana' })).toBeVisible()
  // A imagem para partilhar faz-se no telemóvel, por isso também sai sem rede.
  const download = page.waitForEvent('download')
  await page.getByRole('link', { name: 'Partilhar o treino' }).click()
  for (const form of ['Treino feito', 'Em coluna', 'Carga']) {
    await page.getByRole('button', { name: form }).click()
    for (const ground of ['Cor', 'Escuro', 'Autocolante']) {
      await page.getByRole('button', { name: ground, exact: true }).click()
      await expect(page.getByRole('img', { name: `Imagem para partilhar: ${form}` })).toBeVisible()
    }
  }
  await page.getByRole('button', { name: 'Foto', exact: true }).click()
  await page.getByLabel('Escolher foto').setInputFiles('public/icon-512.png')
  await expect(page.getByRole('img', { name: 'Imagem para partilhar: Carga' })).toBeVisible()
  await page.getByRole('link', { name: 'Guardar imagem' }).click()
  expect((await download).suggestedFilename()).toBe('sopeso.jpg')
  await page.getByRole('button', { name: '‹ Voltar' }).click()
  await page.getByRole('link', { name: 'Voltar a Hoje' }).click()
  await expect(page.getByText(/Por enviar: 3/)).toBeVisible()

  await context.setOffline(false)
  await page.getByRole('button', { name: 'Sincronizar agora' }).click()
  await expect(page.getByText('Sincronizado')).toBeVisible()
  await expect(page.getByText(/Por enviar/)).toBeHidden()

  // Outro aparelho recebe o treino.
  const other = await browser.newContext()
  const second = await other.newPage()
  await second.goto('/')
  await second.getByRole('button', { name: 'Já tenho conta' }).click()
  await second.getByLabel('Email', { exact: true }).fill('offline@example.com')
  await second.getByLabel('Palavra-passe').fill(PASSWORD)
  await second.getByRole('button', { name: 'Entrar' }).click()
  await second.getByRole('link', { name: 'Progresso' }).click()
  await second.getByRole('link', { name: 'Treinos' }).click()
  await second.getByRole('link', { name: /2 séries/ }).click()
  await setOf(second, 'Série 2, 47,5 kg, 9 reps').click()
  await expect(second.getByLabel('Série 2, repetições')).toHaveValue('9')
  await other.close()
  expect(blocked).toEqual([])
})

test('trocar de programa ativo e apagar o antigo', async ({ page }) => {
  page.on('dialog', (dialog) => dialog.accept())
  await register(page, 'programas@example.com')
  await useTemplate(page, 'Alto volume · 5 dias')
  await useTemplate(page, 'Baixo volume · 4 dias')

  const oldOne = page.getByRole('region', { name: 'Alto volume · 5 dias', exact: true })
  const newOne = page.getByRole('region', { name: 'Baixo volume · 4 dias', exact: true })
  await expect(oldOne).toContainText('Plano ativo')
  await newOne.getByRole('button', { name: 'Ativar' }).click()
  await expect(newOne).toContainText('Plano ativo')
  await expect(oldOne).not.toContainText('Plano ativo')

  await oldOne.getByRole('link', { name: 'Editar' }).click()
  await page.getByRole('button', { name: 'Apagar plano' }).click()
  await expect(newOne).toBeVisible()
  await expect(oldOne).toHaveCount(0)

  // Uma rota interna aberta diretamente também tem de chegar à app.
  await page.goto('/programas')
  await expect(newOne).toBeVisible()
  await expect(oldOne).toHaveCount(0)
})

test('é instalável', async ({ page, request }) => {
  await page.goto('/')
  const href = await page.locator('link[rel=manifest]').getAttribute('href')
  const manifest = await (await request.get(href!)).json()
  expect(manifest).toMatchObject({ display: 'standalone', start_url: '/' })
  for (const icon of manifest.icons) {
    expect((await request.get(icon.src)).headers()['content-type']).toBe('image/png')
  }
})

test('tipos de série, remover linhas e saltar o descanso', async ({ page }) => {
  page.on('dialog', (dialog) => dialog.accept())
  await register(page, 'series@example.com')
  await useTemplate(page, 'Alto volume · 5 dias')
  await startOtherDay(page)
  const rows = page
    .getByRole('list', { name: 'Séries' })
    .getByRole('button', { name: /^Série/ })
  await expect(rows.first()).toBeVisible()
  const planned = await rows.count()

  const add = async (type: RegExp) => {
    await page.getByRole('button', { name: 'Adicionar série' }).click()
    await page.getByRole('dialog').getByRole('button', { name: type }).click()
  }
  await add(/^Preparatória/)
  await add(/^Série de trabalho/)
  await expect(rows).toHaveCount(planned + 1)
  // A preparatória faz-se antes, por isso passa a ser a do ecrã.
  await expect(page.getByLabel('Preparatória 1, repetições')).toBeVisible()
  await setOf(page, 'Série 2, por fazer').click()
  await page.getByRole('button', { name: 'Opções: série 2' }).click()
  await page.getByRole('button', { name: 'Remover esta série' }).click()
  await expect(rows).toHaveCount(planned)

  await setOf(page, 'Série 1, por fazer').click()
  await logSet(page, 1, '40', '10')
  await setOf(page, 'Série 2, por fazer').click()
  await fillSet(page, 2, '40', '7')
  const rest = page.getByRole('region', { name: 'Descanso' })
  await rest.getByRole('button', { name: 'Ver o treino' }).click()
  await expect(rest).toBeHidden()
  await page.getByRole('button', { name: /^A descansar/ }).click()
  await rest.getByRole('button', { name: 'Saltar descanso' }).click()
  await expect(rest).toBeHidden()

  // Os botões mudam a carga pelo incremento do plano, e corrigir grava.
  await setOf(page, 'Série 2, 40 kg, 7 reps').click()
  await page.getByRole('button', { name: 'Mais repetições' }).click()
  await page.getByRole('button', { name: 'RIR 2' }).click()
  await page.waitForTimeout(600)
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(setOf(page, 'Série 2, 40 kg, 8 reps')).toBeVisible()

  // Uma série já feita também muda de tipo, e a seguinte recua.
  await setOf(page, 'Série 1, 40 kg, 10 reps').click()
  await page.getByRole('button', { name: 'Opções: série 1' }).click()
  await page.getByRole('dialog').getByRole('button', { name: /^Aquecimento/ }).click()
  await expect(setOf(page, 'Aquecimento 1, 40 kg, 10 reps')).toBeVisible()
  await expect(setOf(page, 'Série 1, 40 kg, 8 reps')).toBeVisible()
  await expect(rows).toHaveCount(planned - 1)

  await page.reload()
  await expect(setOf(page, 'Aquecimento 1, 40 kg, 10 reps')).toBeVisible()
  await setOf(page, 'Série 1, 40 kg, 8 reps').click()
  await expect(page.getByRole('button', { name: 'RIR 2' })).toHaveAttribute('aria-pressed', 'true')
})

test('o descanso para quando chega ao tempo', async ({ page }) => {
  await page.clock.install()
  await register(page, 'descanso@example.com')
  await useTemplate(page, 'Alto volume · 5 dias')
  await startOtherDay(page)
  await fillSet(page, 1, '40', '10')
  const rest = page.getByRole('region', { name: 'Descanso' })
  await expect(rest).toContainText('A seguir, série 2')
  await rest.getByRole('button', { name: 'Mais 30 segundos' }).click()
  await expect(rest).toBeVisible()
  await page.clock.fastForward('10:00')
  await expect(page.getByText('Descanso feito. Próxima série.')).toBeVisible()
  await expect(rest).toBeHidden()
})

test('a sugestão sobe a carga no treino seguinte, sem rede, e o histórico mostra o 1RM', async ({
  page,
  context,
}) => {
  page.on('dialog', (dialog) => dialog.accept())
  await register(page, 'progressao@example.com')
  await useTemplate(page, 'Alto volume · 5 dias')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.getByRole('link', { name: 'Hoje' }).click()
  await expect(page.getByText('Sincronizado')).toBeVisible()
  await context.setOffline(true)

  await startOtherDay(page)
  const suggestion = page.getByRole('region', { name: 'Sugestão' })
  await expect(suggestion).toContainText('Ainda não há registos')
  const rows = page
    .getByRole('list', { name: 'Séries' })
    .getByRole('button', { name: /^Série/ })
  await expect(rows.first()).toBeVisible()
  const planned = await rows.count()
  // Halteres sobem 2 kg e a barra 2,5; o exercício depende do dia da semana. As 12 reps do topo da faixa ainda contam para o 1RM.
  for (let n = 1; n <= planned; n++) await logSet(page, n, '60', '12')
  await page.getByRole('button', { name: 'Terminar' }).first().click()
  await page.getByRole('link', { name: 'Voltar a Hoje' }).click()

  await startOtherDay(page)
  await expect(suggestion).toContainText('Sobe a carga')
  await expect(suggestion).toContainText(/62(,5)? kg/)
  await expect(page.getByLabel('Série 1, carga em kg')).toHaveValue(/^62(,5)?$/)

  await page.getByRole('link', { name: 'Histórico' }).click()
  await expect(page.getByRole('region', { name: '1RM estimado' })).toContainText('84 kg')
  await page.getByRole('button', { name: '‹ Voltar' }).click()
  await expect(suggestion).toBeVisible()

  // O mesmo histórico, a partir de Hoje: o treino, o músculo e o exercício.
  await page.getByRole('link', { name: 'Sair' }).click()
  await page.getByRole('link', { name: 'Progresso' }).click()
  await page.getByRole('link', { name: 'Músculos' }).click()
  const trained = page.getByRole('list', { name: 'Músculos' }).getByRole('link', { name: /Último/ })
  await expect(trained).toHaveCount(1)
  await expect(trained).toContainText(new RegExp(`${planned} de \\d+`))
  await trained.click()
  await expect(page.getByRole('region', { name: 'Volume semanal' })).toContainText(/(Push|Pull): \d/)
  await expect(page.getByRole('list', { name: 'Sessões' })).toContainText('60 kg × 12')
  await page.getByRole('list', { name: 'Sessões' }).getByRole('link').click()
  await expect(page.getByRole('region', { name: '1RM estimado' })).toContainText('84 kg')
  await page.getByRole('button', { name: '‹ Voltar' }).click()
  const views = page.getByRole('navigation', { name: 'Ver histórico por' })
  await views.getByRole('link', { name: 'Exercícios' }).click()
  await expect(page.getByRole('list', { name: 'Exercícios' })).toContainText('60 kg × 12')
  await views.getByRole('link', { name: 'Treinos' }).click()
  await expect(page.getByRole('list', { name: 'Treinos' }).getByRole('link')).toHaveCount(1)

  // Com a carga a subir em dois treinos, já há evolução para partilhar.
  await page.getByRole('link', { name: 'Hoje' }).click()
  await page.getByRole('link', { name: 'Continuar treino' }).click()
  await logSet(page, 1, '62,5', '10')
  await page.getByRole('button', { name: 'Terminar' }).first().click()
  await page.getByRole('link', { name: 'Voltar a Hoje' }).click()
  await page.getByRole('link', { name: 'Progresso' }).click()
  await page.getByRole('link', { name: 'Partilhar a evolução' }).click()
  await expect(page.getByRole('img', { name: 'Imagem para partilhar: Evolução' })).toBeVisible()
})

test('ver a execução de um exercício no treino e na sua página, sem rede', async ({
  page,
  context,
}) => {
  await register(page, 'execucao@example.com')
  await useTemplate(page, 'Alto volume · 5 dias')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.getByRole('link', { name: 'Hoje' }).click()
  await expect(page.getByText('Sincronizado')).toBeVisible()
  await context.setOffline(true)
  await startOtherDay(page)

  await page.getByRole('button', { name: 'Trocar' }).click()
  await page.getByLabel('Procurar exercício').fill('leg press')
  await page.getByRole('button', { name: /^Leg press\s*Quadríceps$/ }).click()
  const drawing = page.getByRole('img', { name: 'Execução de Leg press' })
  const loaded = () => drawing.evaluate((img: HTMLImageElement) => img.naturalWidth)
  await page.getByRole('button', { name: 'Ver execução de Leg press', exact: true }).click()
  await expect(drawing).toBeVisible()
  await expect.poll(loaded).toBeGreaterThan(0)
  await page.getByRole('button', { name: 'Fechar' }).click()
  await expect(drawing).toBeHidden()

  await page.getByRole('link', { name: 'Histórico' }).click()
  await expect(drawing).toBeVisible()
  await expect.poll(loaded).toBeGreaterThan(0)
})

test('escolher top set no editor grava a descida do back-off', async ({ page }) => {
  page.on('dialog', (dialog) => dialog.accept())
  await register(page, 'topset@example.com')
  await useTemplate(page, 'Alto volume · 5 dias')
  const edit = async () => {
    await page.getByRole('link', { name: 'Editar' }).first().click()
    await page.locator('li > button[aria-expanded]').first().click()
  }
  await edit()
  await page.getByLabel('Método de progressão').selectOption('top_set')
  await page.getByLabel(/^Baixar nas séries/).fill('15')
  await page.getByRole('button', { name: 'Guardar plano' }).click()
  await expect(page.getByText('Plano ativo')).toBeVisible()
  await edit()
  await expect(page.getByLabel(/^Baixar nas séries/)).toHaveValue('15')
})

/** Um JPEG verdadeiro, com um bloco Exif como o que as câmaras usam para a localização. */
async function jpegWithExif(page: Page) {
  const encoded = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    ;[canvas.width, canvas.height] = [1500, 2000]
    canvas.getContext('2d')!.fillRect(0, 0, 900, 900)
    return canvas.toDataURL('image/jpeg').split(',')[1]
  })
  const jpeg = Buffer.from(encoded, 'base64')
  const exif = Buffer.from('Exif\0\0MM\0*\0\0\0\b\0\0GPS-SECRETO', 'latin1')
  const header = Buffer.from([0xff, 0xe1, 0, exif.length + 2])
  return Buffer.concat([jpeg.subarray(0, 2), header, exif, jpeg.subarray(2)])
}

test('registar peso e medidas sem rede, e guardar uma foto sem a localização', async ({
  page,
  context,
}) => {
  page.on('dialog', (dialog) => dialog.accept())
  await register(page, 'corpo@example.com')
  await expect(page.getByText('Sincronizado')).toBeVisible()
  await context.setOffline(true)
  await page.getByRole('link', { name: 'Corpo' }).click()
  await page.getByLabel('Peso (kg)').fill('8')
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByText('Valor inválido.')).toBeVisible()

  const date = page.getByLabel('Data')
  const today = await date.inputValue()
  const back = (days: number) => {
    const day = new Date(`${today}T12:00:00Z`)
    day.setUTCDate(day.getUTCDate() - days)
    return day.toISOString().slice(0, 10)
  }
  await date.fill(back(2))
  await expect(page.getByLabel('Peso (kg)')).toHaveValue('8')
  for (const [days, kg] of [[2, '82,4'], [1, '82,0'], [0, '82,5']] as const) {
    await date.fill(back(days))
    await page.getByLabel('Peso (kg)').fill(kg)
    await page.getByRole('button', { name: /^Guardar/ }).click()
    await expect(page.getByRole('button', { name: 'Guardar alterações' })).toBeVisible()
  }
  await expect(page.getByRole('region', { name: 'Peso' })).toContainText('82,3 kg')
  await page.getByRole('button', { name: 'Juntar medidas' }).click()
  await page.getByLabel('Cintura (cm)').fill('81,5')
  await page.getByLabel('Panturrilha esq. (cm)').fill('38,2')
  await page.getByRole('button', { name: 'Guardar alterações' }).click()
  await expect(page.getByRole('region', { name: 'Medidas' })).toContainText('81,5 cm')
  await page.getByLabel('Medida', { exact: true }).selectOption('Panturrilha esq.')
  await expect(page.getByRole('region', { name: 'Medidas' })).toContainText('38,2 cm')

  await context.setOffline(false)
  await page.getByRole('link', { name: 'Hoje' }).click()
  await page.getByRole('button', { name: 'Sincronizar agora' }).click()
  await expect(page.getByText('Sincronizado')).toBeVisible()
  await expect(page.getByText(/Por enviar/)).toBeHidden()

  await page.getByRole('link', { name: 'Corpo' }).click()
  await page.getByRole('link', { name: 'Ver fotos' }).click()
  const original = await jpegWithExif(page)
  expect(original.includes('GPS-SECRETO')).toBe(true)
  await page
    .getByLabel('Foto', { exact: true })
    .setInputFiles({ name: 'foto.jpg', mimeType: 'image/jpeg', buffer: original })
  await page.getByRole('checkbox').check()
  await page.getByRole('button', { name: 'Guardar foto' }).click()
  const image = page.getByRole('img', { name: /^Frente/ })
  await expect(image).toHaveJSProperty('naturalHeight', 1280)
  const url = new URL((await image.getAttribute('src'))!, page.url()).href
  const saved = await (await page.request.get(url)).body()
  expect(saved.includes('Exif') || saved.includes('GPS-SECRETO')).toBe(false)

  // Quem autorizou um texto antigo volta a ser perguntado.
  await expect(page.getByRole('checkbox')).toBeHidden()
  await page.route('**/api/v1/photos/', (route) =>
    route.fulfill({ status: 400, json: { consent: ['Falta autorizares.'] } }),
  )
  await page
    .getByLabel('Foto', { exact: true })
    .setInputFiles({ name: 'foto.jpg', mimeType: 'image/jpeg', buffer: original })
  await page.getByRole('button', { name: 'Guardar foto' }).click()
  await expect(page.getByRole('checkbox')).toBeVisible()

  await page.getByRole('button', { name: /^Apagar Frente/ }).click()
  await expect(image).toHaveCount(0)
  expect((await page.request.get(url)).status()).toBe(404)
})

test('começar uma fase e aceitar uma revisão sem rede', async ({ page, context }) => {
  await register(page, 'fase@example.com')
  await page.getByRole('link', { name: 'Perfil' }).click()
  await page.getByRole('link', { name: 'Editar' }).click()
  await page.getByText('Masculino').click()
  await page.getByLabel('Data de nascimento').fill('2001-01-01')
  await page.getByLabel('Altura (cm)').fill('180')
  await page.getByLabel('Moderado').check()
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByText('Dados guardados.')).toBeVisible()
  await page.getByRole('link', { name: '‹ Perfil' }).click()
  await expect(page.getByText('180 cm')).toBeVisible()
  await expect(page.getByText('Moderado')).toBeVisible()

  await page.getByRole('link', { name: 'Corpo' }).click()
  await page.getByRole('link', { name: 'Bulking' }).click()
  await expect(page.getByText('Preciso de 3 pesagens nos últimos 7 dias. Tens 0.')).toBeVisible()
  await page.getByRole('link', { name: 'Registar o peso' }).click()

  const date = page.getByLabel('Data')
  const today = await date.inputValue()
  const back = (days: number) => {
    const day = new Date(`${today}T12:00:00Z`)
    day.setUTCDate(day.getUTCDate() - days)
    return day.toISOString().slice(0, 10)
  }
  // O peso não mexeu entre as duas semanas comparadas.
  for (const days of [16, 15, 14, 2, 1, 0]) {
    await date.fill(back(days))
    await page.getByLabel('Peso (kg)').fill('84')
    await page.getByRole('button', { name: 'Guardar' }).click()
    await expect(page.getByRole('button', { name: 'Guardar alterações' })).toBeVisible()
  }

  // O botão escolhido em Corpo já vem marcado.
  await page.getByRole('link', { name: 'Cutting' }).click()
  await expect(page.getByRole('button', { name: /^Cutting/ })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: /^Bulking/ }).click()
  await page.getByLabel('Início').fill(back(21))
  await page.getByLabel(/^Calorias que te mantêm/).fill('2850')
  await page.getByRole('button', { name: 'Calcular e começar' }).click()
  await expect(page.getByRole('region', { name: 'Metas diárias' })).toContainText('3150 kcal')

  await context.setOffline(true)
  await page.getByRole('button', { name: 'Sim' }).click()
  await page.getByRole('button', { name: 'Mudar para 3300 kcal' }).click()
  await expect(page.getByRole('region', { name: 'Metas diárias' })).toContainText('3300 kcal')
  await expect(page.getByRole('region', { name: 'Histórico' })).toContainText(
    'O peso subiu menos do que o alvo',
  )
  await page.getByRole('link', { name: '‹ Corpo' }).click()
  await page.getByRole('link', { name: 'Hoje' }).click()
  await expect(page.getByRole('region', { name: 'Metas de hoje' })).toContainText(/3300\s*kcal/)

  await context.setOffline(false)
  await page.getByRole('button', { name: 'Sincronizar agora' }).click()
  await expect(page.getByText('Sincronizado')).toBeVisible()
  await expect(page.getByText(/Por enviar|Recusado/)).toBeHidden()

  // Mudar de fase a meio: propõe a contrária e fica ativa a nova.
  await page.getByRole('link', { name: /Bulking: ver ou mudar/ }).click()
  await page.getByRole('button', { name: 'Mudar de fase' }).click()
  await page.getByLabel(/^Calorias que te mantêm/).fill('2850')
  await page.getByRole('button', { name: 'Calcular e começar' }).click()
  await expect(page.getByRole('heading', { name: 'Cutting', level: 1 })).toBeVisible()
})

test('encontrar um template pela experiência, pelos dias e pelo foco', async ({ page }) => {
  await register(page, 'iniciante@example.com')
  await page.getByRole('link', { name: 'Plano', exact: true }).click()
  const templates = page.getByRole('region', { name: /^Template / })
  // A lista mostra 10 de cada vez.
  await page.getByRole('button', { name: 'Ver 66 planos' }).click()
  await expect(templates).toHaveCount(10)
  await page.getByRole('button', { name: 'Mostrar mais' }).click()
  await expect(templates).toHaveCount(20)
  await page.getByLabel('Experiência').selectOption('Iniciante')
  await page.getByLabel('Dias por semana').selectOption('6 dias')
  await expect(templates).toHaveCount(0)
  await expect(page.getByText(/^Nenhum junta estas escolhas/)).toBeVisible()
  await page.getByLabel('Dias por semana').selectOption('5 dias')
  await expect(templates).toHaveCount(5)
  await page.getByLabel('Foco').selectOption('Glúteos e pernas')
  await expect(templates).toHaveCount(1)
  await page.getByRole('button', { name: 'Usar este plano' }).click()
  await expect(
    page.getByRole('region', { name: 'Glúteos 5x — Iniciante', exact: true }),
  ).toContainText('Plano ativo')
  // A nota do exercício acompanha o treino.
  await page.getByRole('link', { name: 'Hoje' }).click()
  await page.getByRole('button', { name: 'Treinar outro dia' }).click()
  await expect(page.getByRole('button', { name: /^Upper/ }).first()).toBeVisible()
  const lower = page.getByRole('button', { name: /^Lower Glúteos B/ })
  // Às quartas é o treino de hoje, e não aparece em "outro dia".
  if (await lower.isVisible()) await lower.click()
  else await page.getByRole('button', { name: 'Começar treino' }).click()
  await expect(page.getByText('Pés à frente da barra')).toBeVisible()
})

test('o modo escuro fica guardado e aplica-se antes de a app abrir', async ({ page }) => {
  await register(page, 'modo@example.com')
  const theme = () => page.evaluate(() => document.documentElement.dataset.theme)
  expect(await theme()).toBe('light')
  await page.getByRole('link', { name: 'Perfil' }).click()
  await page.getByRole('button', { name: 'Escuro' }).click()
  expect(await theme()).toBe('dark')
  await page.reload({ waitUntil: 'commit' })
  await expect.poll(theme).toBe('dark')
  await page.getByRole('button', { name: 'Automático' }).click()
  await page.emulateMedia({ colorScheme: 'dark' })
  await expect.poll(theme).toBe('dark')
  await page.emulateMedia({ colorScheme: 'light' })
  await expect.poll(theme).toBe('light')
})

test('mudar a palavra-passe obriga os outros aparelhos a entrar de novo', async ({ page, browser }) => {
  const email = 'palavra-passe@example.com'
  await register(page, email)
  const other = await browser.newPage()
  await other.goto('/')
  await other.getByRole('button', { name: 'Já tenho conta' }).click()
  await other.getByLabel('Email', { exact: true }).fill(email)
  await other.getByLabel('Palavra-passe').fill(PASSWORD)
  await other.getByRole('button', { name: 'Mostrar' }).click()
  await expect(other.getByLabel('Palavra-passe')).toHaveAttribute('type', 'text')
  await other.getByRole('button', { name: 'Entrar' }).click()
  await expect(other.getByText('Sincronizado')).toBeVisible()

  await page.getByRole('link', { name: 'Perfil' }).click()
  await page.getByRole('button', { name: 'Mudar a palavra-passe' }).click()
  await page.getByLabel('Palavra-passe atual').fill('errada')
  await page.getByLabel('Palavra-passe nova').fill('outra-palavra-longa-7')
  await page.getByRole('button', { name: 'Guardar palavra-passe' }).click()
  await expect(page.getByText('Palavra-passe incorreta.')).toBeVisible()
  await page.getByLabel('Palavra-passe atual').fill(PASSWORD)
  await page.getByRole('button', { name: 'Guardar palavra-passe' }).click()
  await expect(page.getByText('Palavra-passe mudada.')).toBeVisible()

  await other.getByRole('button', { name: 'Sincronizar agora' }).click()
  await expect(other.getByText('A sessão expirou.')).toBeVisible()
  await other.close()
})

test('o tutorial acompanha o primeiro treino e não volta', async ({ page }) => {
  page.on('dialog', (dialog) => dialog.accept())
  const tip = page.getByRole('complementary', { name: 'Tutorial' })
  await register(page, 'tutorial@example.com')
  await expect(tip).toContainText('Passo 1 de 5')
  await page.getByRole('link', { name: 'Escolher plano' }).click()
  await expect(tip).toContainText('Passo 2 de 5')
  await useTemplate(page, 'Alto volume · 5 dias')
  await expect(tip).toContainText('Passo 3 de 5')
  await startOtherDay(page)
  await expect(tip).toContainText('Passo 4 de 5')
  await logSet(page, 1, '40', '10')
  await expect(tip).toContainText('Passo 5 de 5')
  await page.getByRole('button', { name: 'Terminar' }).first().click()
  await expect(tip).toContainText('Fim do tutorial')
  await page.getByRole('link', { name: 'Voltar a Hoje' }).click()
  await expect(page.getByText('Sincronizado')).toBeVisible()
  await expect(tip).toHaveCount(0)
})

test('saltar o tutorial tira-o de todos os ecrãs', async ({ page }) => {
  const tip = page.getByRole('complementary', { name: 'Tutorial' })
  await register(page, 'saltar@example.com')
  await page.getByRole('button', { name: 'Saltar tutorial' }).click()
  await expect(tip).toHaveCount(0)
  await page.getByRole('link', { name: 'Plano', exact: true }).click()
  await expect(page.getByRole('button', { name: /^Ver \d+ planos$/ })).toBeVisible()
  await expect(tip).toHaveCount(0)
})

test('a página de apresentação mostra os planos e recebe o email', async ({ page }) => {
  // Em produção é /conhece (vercel.json).
  await page.goto('/conhece/index.html')
  await expect(page.locator('#quantos')).toHaveText('8 planos')
  await page.getByLabel('Foco').selectOption('glutes')
  await expect(page.locator('#resultado')).toHaveText('Glúteos 4x, Intermédio')

  const form = page.locator('.lista').first()
  await form.getByRole('button').click()
  await expect(form.getByRole('status')).toHaveText('Escreve um email válido.')
  await form.getByLabel('O teu email').fill('curioso@example.com')
  await form.getByRole('button').click()
  await expect(form.getByRole('status')).toHaveText('Falta autorizares o envio dos emails.')
  await form.getByRole('checkbox').check()
  await form.getByRole('button').click()
  await expect(form.getByRole('status')).toHaveText('Estás na lista. Avisamos-te em primeira mão.')

  await page.getByText('Sair da lista', { exact: true }).first().click()
  const leave = page.locator('.sair')
  await leave.getByLabel('O email a retirar').fill('curioso@example.com')
  await leave.getByRole('button').click()
  await expect(leave.getByRole('status')).toContainText('recebes uma mensagem')
  const link = () => mailTo('curioso@example.com')?.match(/#sair=\S+/)?.[0]
  await expect.poll(link).toBeTruthy()
  await expect(page.locator('.confirmar')).toBeHidden()
  await expect(page.locator('#barra .posto')).toHaveCount(7)

  await page.goto('about:blank')
  await page.goto(`/conhece/index.html${link()}`)
  await page.getByRole('button', { name: 'Confirmar: sair da lista' }).click()
  await expect(page.locator('.confirmar').getByRole('status')).toHaveText(
    'O teu email já não está na lista.',
  )
})

test('recuperar a palavra-passe com o código do email', async ({ page, browser }) => {
  const email = 'esqueci@example.com'
  await register(page, email)
  const other = await browser.newPage()
  await other.goto('/')
  await other.getByRole('button', { name: 'Já tenho conta' }).click()
  await other.getByLabel('Email', { exact: true }).fill(email)
  await other.getByRole('button', { name: 'Esqueci-me da palavra-passe' }).click()
  await expect(other.getByLabel('Email', { exact: true })).toHaveValue(email)
  await other.getByRole('button', { name: 'Enviar código' }).click()
  await expect(other.getByText(`Se ${email} tiver conta`)).toBeVisible()

  await expect(other.getByLabel('Código de 6 algarismos')).toHaveValue('')

  // Antes do código chegou o email de boas-vindas.
  const sent = () => mailTo(email)?.match(/^(\d{6})\r?$/m)?.[1]
  await expect.poll(sent).toBeTruthy()
  const code = sent()!

  await other.getByLabel('Código de 6 algarismos').fill(code === '000000' ? '111111' : '000000')
  await other.getByLabel('Palavra-passe nova').fill('outra-palavra-longa-7')
  await other.getByRole('button', { name: 'Guardar e entrar' }).click()
  await expect(other.getByText('Código errado ou fora do prazo.')).toBeVisible()
  await other.getByLabel('Código de 6 algarismos').fill(code)
  await other.getByRole('button', { name: 'Guardar e entrar' }).click()
  await expect(other.getByText('Sincronizado')).toBeVisible()

  // O aparelho que já lá estava descobre, ao voltar a abrir a app, que tem de entrar de novo.
  await page.reload()
  await page.getByRole('link', { name: 'Perfil' }).click()
  await expect(page.getByText('A sessão expirou.')).toBeVisible()
  await page.getByRole('button', { name: 'Entrar de novo' }).click()
  await expect(page.getByLabel('Email', { exact: true })).toHaveValue(email)
  await page.getByRole('button', { name: '‹ Continuar sem sincronizar' }).click()
  await expect(page.getByRole('heading', { name: 'Os teus dados' })).toBeVisible()
  await other.close()
})
