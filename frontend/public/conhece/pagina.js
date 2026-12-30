// Os discos: um por secção já lida.
const discos = document.querySelectorAll('#barra i')
const seccoes = [...document.querySelectorAll('[data-disco]')]
function encher() {
  const linha = innerHeight * 0.6
  seccoes.forEach((seccao, i) =>
    discos[i].classList.toggle('posto', seccao.getBoundingClientRect().top < linha),
  )
}
addEventListener('scroll', encher, { passive: true })
addEventListener('resize', encher)
encher()

// Os planos. planos.json sai do catálogo da app; um teste do servidor compara os dois.
const filtro = document.querySelector('#planos')
const MOSTRAR = 6
fetch('/conhece/planos.json')
  .then((resposta) => resposta.json())
  .then((planos) => {
    function mostrar() {
      const { level, days, focus } = Object.fromEntries(new FormData(filtro))
      const certos = planos.filter(
        ([, nivel, foco, dias]) =>
          (!level || nivel === level) && (!focus || foco === focus) && (!days || dias === Number(days)),
      )
      document.querySelector('#quantos').textContent = !certos.length
        ? 'Nenhum plano com esta combinação. Experimenta outros dias.'
        : certos.length === 1
          ? '1 plano'
          : `${certos.length} planos`
      const linhas = certos.slice(0, MOSTRAR).map(([nome]) => nome.replace(' — ', ', '))
      if (certos.length > MOSTRAR) linhas.push(`E mais ${certos.length - MOSTRAR}.`)
      document.querySelector('#resultado').replaceChildren(
        ...linhas.map((texto) => Object.assign(document.createElement('li'), { textContent: texto })),
      )
    }
    filtro.addEventListener('change', mostrar)
    mostrar()
  })
  .catch(() => (document.querySelector('#quantos').textContent = 'Não foi possível abrir os planos.'))

// A lista. O servidor adormece: acorda-se quando a pessoa começa a escrever.
let acordar
const cookie = () => document.cookie.match(/(?:^|; )csrftoken=([^;]+)/)?.[1]
const preparar = () =>
  (acordar ??= fetch('/api/v1/auth/csrf/').then((resposta) => {
    if (!resposta.ok) throw new Error()
  }).catch((erro) => {
    acordar = undefined
    throw erro
  }))

async function enviar(method, dados, caminho = '') {
  await preparar()
  return fetch(`/api/v1/waiting-list/${caminho}`, {
    method,
    headers: { 'Content-Type': 'application/json', 'X-CSRFToken': cookie() ?? '' },
    body: JSON.stringify(dados),
  })
}

for (const form of document.querySelectorAll('.lista, .sair')) {
  const sair = form.classList.contains('sair')
  const recado = form.querySelector('.recado')
  const botao = form.querySelector('button')
  form.addEventListener('focusin', () => preparar().catch(() => {}), { once: true })
  form.addEventListener('submit', async (evento) => {
    evento.preventDefault()
    const { email, consent } = form.elements
    if (!email.validity.valid) {
      recado.textContent = 'Escreve um email válido.'
      return email.focus()
    }
    if (consent && !consent.checked) {
      recado.textContent = 'Falta autorizares o envio dos emails.'
      return consent.focus()
    }
    botao.disabled = true
    recado.textContent = 'A enviar. Pode demorar até um minuto.'
    try {
      const resposta = await enviar('POST', { email: email.value.trim(), consent: consent?.checked }, sair ? 'leave/' : '')
      if (resposta.ok) {
        recado.textContent = sair ? 'Se o email estiver na lista, recebes uma mensagem com a ligação para sair. Vê também o spam.' : 'Estás na lista. Avisamos-te em primeira mão.'
        form.reset()
      } else {
        recado.textContent =
          resposta.status === 400
            ? 'Este email não foi aceite. Confirma se está bem escrito.'
            : 'Agora não deu. Tenta de novo daqui a um minuto.'
      }
    } catch {
      recado.textContent = 'Sem ligação. Verifica a internet e tenta de novo.'
    }
    botao.disabled = false
  })
}

// A ligação para sair, recebida por email. Pede um toque: há programas de email que abrem as ligações sozinhos.
const token = new URLSearchParams(location.hash.slice(1)).get('sair')
if (token) {
  const form = document.querySelector('.confirmar')
  const recado = form.querySelector('.recado')
  const botao = form.querySelector('button')
  form.hidden = false
  form.scrollIntoView({ block: 'center' })
  preparar().catch(() => {})
  form.addEventListener('submit', async (evento) => {
    evento.preventDefault()
    botao.disabled = true
    recado.textContent = 'A retirar. Pode demorar até um minuto.'
    try {
      const resposta = await enviar('DELETE', { token })
      recado.textContent = resposta.ok
        ? 'O teu email já não está na lista.'
        : resposta.status === 400
          ? 'Esta ligação não é válida. Pede outra em "Sair da lista".'
          : 'Agora não deu. Tenta de novo daqui a um minuto.'
      botao.hidden = resposta.ok
    } catch {
      recado.textContent = 'Sem ligação. Verifica a internet e tenta de novo.'
    }
    botao.disabled = false
  })
}
