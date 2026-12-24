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
  await page
    .getByRole('region', { name: `Template ${name}` })
    .getByRole('button', { name: 'Usar este template' })
    .click()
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
