import { expect, type Page, test } from '@playwright/test'

const PASSWORD = 'percurso-de-teste-5531'

async function register(page: Page, email: string) {
  await page.goto('/')
  await page.getByRole('button', { name: 'Ainda não tenho conta' }).click()
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Palavra-passe').fill(PASSWORD)
  await page.getByRole('checkbox').check()
  await page.getByRole('button', { name: 'Criar conta' }).click()
  await expect(page.getByRole('heading', { name: 'Hoje' })).toBeVisible()
}

async function useTemplate(page: Page, name: string) {
  await page.getByRole('link', { name: 'Programas' }).click()
  const template = page.getByRole('region', { name: `Template ${name}` })
  const more = page.getByRole('button', { name: 'Mostrar mais' })
  await expect(more).toBeVisible()
  while (!(await template.isVisible())) await more.click()
  await template.getByRole('button', { name: 'Usar este template' }).click()
  await expect(page.getByRole('region', { name, exact: true }).first()).toBeVisible()
}

/** Pull ou Push: um deles pode ser o de hoje, que não aparece em "outro dia". */
async function startOtherDay(page: Page) {
  await page.getByRole('link', { name: 'Hoje' }).click()
  await page.getByText('Treinar outro dia').click()
  await page.getByRole('button', { name: /^(Pull|Push)/ }).first().click()
  await expect(page.getByRole('button', { name: 'Terminar' }).first()).toBeVisible()
}

async function logSet(page: Page, number: number, kg: string, reps: string) {
  await page.getByLabel(`Série ${number}, carga em kg`).fill(kg)
  await page.getByLabel(`Série ${number}, repetições`).fill(reps)
  const done = page.getByRole('button', { name: `Marcar série ${number} como feita` })
  await done.click()
  await expect(done).toHaveAttribute('aria-pressed', 'true')
}

test('treinar sem rede, fechar a app e sincronizar depois', async ({ page, context, browser }) => {
  page.on('dialog', (dialog) => dialog.accept())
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
  await expect(page.getByLabel('Série 1, carga em kg')).toHaveValue('47,5')
  await expect(page.getByRole('button', { name: 'Marcar série 1 como feita' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await logSet(page, 2, '47,5', '9')
  await page.getByRole('button', { name: 'Terminar' }).first().click()
  await expect(page.getByText(/Por enviar: 3/)).toBeVisible()

  await context.setOffline(false)
  await page.getByRole('button', { name: 'Sincronizar agora' }).click()
  await expect(page.getByText('Sincronizado')).toBeVisible()
  await expect(page.getByText(/Por enviar/)).toBeHidden()

  // Outro aparelho recebe o treino.
  const other = await browser.newContext()
  const second = await other.newPage()
  await second.goto('/')
  await second.getByLabel('Email').fill('offline@example.com')
  await second.getByLabel('Palavra-passe').fill(PASSWORD)
  await second.getByRole('button', { name: 'Entrar' }).click()
  await second.getByRole('link', { name: /2 séries/ }).click()
  await expect(second.getByLabel('Série 2, repetições')).toHaveValue('9')
  await other.close()
})

test('trocar de programa ativo e apagar o antigo', async ({ page }) => {
  page.on('dialog', (dialog) => dialog.accept())
  await register(page, 'programas@example.com')
  await useTemplate(page, 'Alto volume · 5 dias')
  await useTemplate(page, 'Baixo volume · 4 dias')

  const oldOne = page.getByRole('region', { name: 'Alto volume · 5 dias', exact: true })
  const newOne = page.getByRole('region', { name: 'Baixo volume · 4 dias', exact: true })
  await expect(oldOne.getByText('Ativo', { exact: true })).toBeVisible()
  await newOne.getByRole('button', { name: 'Ativar' }).click()
  await expect(newOne.getByText('Ativo', { exact: true })).toBeVisible()
  await expect(oldOne.getByText('Ativo', { exact: true })).toBeHidden()

  await oldOne.getByRole('link', { name: 'Editar' }).click()
  await page.getByRole('button', { name: 'Apagar programa' }).click()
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
  const rows = page.getByRole('button', { name: /^Opções: série/ })
  await expect(rows.first()).toBeVisible()
  const planned = await rows.count()

  const add = async (type: RegExp) => {
    await page.getByRole('button', { name: '+ Adicionar série' }).click()
    await page.getByRole('dialog').getByRole('button', { name: type }).click()
  }
  await add(/^Preparatória/)
  await add(/^Série de trabalho/)
  await expect(rows).toHaveCount(planned + 1)
  await expect(page.getByLabel('Preparatória 1, repetições')).toBeVisible()

  // Remover a 2 não pode mexer no que está escrito na 3.
  await page.getByLabel('Série 3, repetições').fill('7')
  await page.getByRole('button', { name: 'Opções: série 2' }).click()
  await page.getByRole('button', { name: 'Remover esta série' }).click()
  await expect(rows).toHaveCount(planned)
  await expect(page.getByLabel('Série 2, repetições')).toHaveValue('7')

  await logSet(page, 1, '40', '10')
  await logSet(page, 2, '40', '7')
  const rest = page.getByRole('region', { name: 'Descanso' })
  await rest.getByRole('button', { name: 'Saltar descanso' }).click()
  await expect(rest).toBeHidden()

  // Uma série já feita também muda de tipo, e a seguinte recua.
  await page.getByRole('button', { name: 'Opções: série 1' }).click()
  await page.getByRole('dialog').getByRole('button', { name: /^Aquecimento/ }).click()
  await expect(page.getByLabel('Aquecimento 1, carga em kg')).toHaveValue('40')
  await expect(page.getByLabel('Série 1, repetições')).toHaveValue('7')
  await expect(rows).toHaveCount(planned - 1)

  await page.reload()
  await expect(page.getByLabel('Aquecimento 1, repetições')).toHaveValue('10')
  await expect(page.getByLabel('Série 1, repetições')).toHaveValue('7')
})

test('o descanso para quando chega ao tempo', async ({ page }) => {
  await page.clock.install()
  await register(page, 'descanso@example.com')
  await useTemplate(page, 'Alto volume · 5 dias')
  await startOtherDay(page)
  await logSet(page, 1, '40', '10')
  const rest = page.getByRole('region', { name: 'Descanso' })
  await page.clock.fastForward('10:00')
  await expect(rest).toContainText('Descanso feito. Próxima série.')
  const [shown, target] = (await rest.locator('.num').innerText()).split(' / ')
  expect(shown).toBe(target)
  await expect(rest.getByRole('button')).toHaveCount(0)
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
  const rows = page.getByRole('button', { name: /^Opções: série/ })
  await expect(rows.first()).toBeVisible()
  const planned = await rows.count()
  // Halteres: sobe 2 kg. As 12 reps do topo da faixa ainda contam para o 1RM.
  for (let n = 1; n <= planned; n++) await logSet(page, n, '60', '12')
  await page.getByRole('button', { name: 'Terminar' }).first().click()

  await startOtherDay(page)
  await expect(suggestion).toContainText('Sobe a carga')
  await expect(suggestion).toContainText('62 kg')
  await expect(page.getByLabel('Série 1, carga em kg')).toHaveValue('62')

  await page.getByRole('link', { name: 'Histórico' }).click()
  await expect(page.getByRole('region', { name: '1RM estimado' })).toContainText('84 kg')
  await page.getByRole('button', { name: '‹ Voltar' }).click()
  await expect(suggestion).toBeVisible()

  // O mesmo histórico, a partir de Hoje: o treino, o músculo e o exercício.
  await page.getByRole('link', { name: '‹ Hoje' }).click()
  await page.getByRole('link', { name: 'Músculos' }).click()
  const trained = page.getByRole('list', { name: 'Músculos' }).getByRole('link', { name: /Último/ })
  await expect(trained).toHaveCount(1)
  await expect(trained).toContainText(new RegExp(`${planned} / \\d+`))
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
  await page.getByRole('button', { name: 'Guardar programa' }).click()
  await expect(page.getByRole('heading', { name: 'Programas' })).toBeVisible()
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
  for (const [days, kg] of [[2, '82,4'], [1, '82,0'], [0, '82,5']] as const) {
    await date.fill(back(days))
    await page.getByLabel('Peso (kg)').fill(kg)
    await page.getByRole('button', { name: 'Guardar' }).click()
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

  await page.getByRole('button', { name: /^Apagar Frente/ }).click()
  await expect(image).toHaveCount(0)
  expect((await page.request.get(url)).status()).toBe(404)
})

test('começar uma fase e aceitar uma revisão sem rede', async ({ page, context }) => {
  await register(page, 'fase@example.com')
  await page.getByRole('link', { name: 'Perfil' }).click()
  await page.getByLabel('Sexo').selectOption('male')
  await page.getByLabel('Data de nascimento').fill('2001-01-01')
  await page.getByLabel('Altura (cm)').fill('180')
  await page.getByLabel('Nível de atividade').selectOption('moderate')
  await page.getByRole('button', { name: 'Guardar perfil' }).click()
  await expect(page.getByText('Perfil guardado.')).toBeVisible()

  await page.getByRole('link', { name: 'Corpo' }).click()
  await page.getByRole('link', { name: 'Escolher fase' }).click()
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

  await page.getByRole('link', { name: 'Escolher fase' }).click()
  await page.getByLabel('Fase', { exact: true }).selectOption('bulk')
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
  await expect(page.getByRole('region', { name: 'Metas de hoje' })).toContainText('3300 kcal')

  await context.setOffline(false)
  await page.getByRole('button', { name: 'Sincronizar agora' }).click()
  await expect(page.getByText('Sincronizado')).toBeVisible()
  await expect(page.getByText(/Por enviar|Recusado/)).toBeHidden()
})

test('encontrar um template pela experiência, pelos dias e pelo foco', async ({ page }) => {
  await register(page, 'iniciante@example.com')
  await page.getByRole('link', { name: 'Programas' }).click()
  const templates = page.getByRole('region', { name: /^Template / })
  // A lista mostra 10 de cada vez.
  await expect(page.getByText(/^67 de 67 templates/)).toBeVisible()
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
  await page.getByRole('button', { name: 'Usar este template' }).click()
  await expect(
    page.getByRole('region', { name: 'Glúteos 5x — Iniciante', exact: true }),
  ).toContainText('Ativo')
  // A nota do exercício acompanha o treino.
  await page.getByRole('link', { name: 'Hoje' }).click()
  await page.getByText('Treinar outro dia').click()
  await expect(page.getByRole('button', { name: /^Upper/ }).first()).toBeVisible()
  const lower = page.getByRole('button', { name: /^Lower Glúteos B/ })
  // Às quartas é o treino de hoje, e não aparece em "outro dia".
  if (await lower.isVisible()) await lower.click()
  else await page.getByRole('button', { name: 'Começar treino' }).click()
  await expect(page.getByText('Pés à frente da barra')).toBeVisible()
})
