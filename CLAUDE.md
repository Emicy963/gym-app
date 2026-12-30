# CLAUDE.md — Sópeso, app de treino e nutrição

> Ficheiro de contexto do projeto. Lê-o por inteiro antes de qualquer tarefa.
> Idioma: português (variante europeia/angolana) na UI, nos commits e na documentação. Código, nomes de modelos e de variáveis em inglês.

## 0. Estado atual

- Fase 1 aprovada. Feito: 1 monorepo; 2 auth, perfis e base de permissões; 3 catálogo, programas, templates e clone; 4 sessões e `sync/`; 5 login, base local (Dexie) e sincronização do cliente; 6 Hoje e registo do treino; 7 programas, editor, exercícios e perfil; 8 PWA, testes E2E e imagem Docker. App publicada.
- Fase 2 aprovada e feita: progressão, estagnação, histórico por exercício e 1RM.
- Fase 3 aprovada e feita: volume semanal por músculo, peso e medidas, e fotos de progresso.
- Fase 4 aprovada e feita: fases, calorias e proteína com revisão a cada 2 semanas, e templates por experiência, dias e foco.
- Fase 5 aprovada (design, versão C) e feita. Regras em `identidade-visual/README.md`; cores e movimento em `frontend/src/index.css`, botões e títulos em `frontend/src/lib/styles.ts`.
- A cor de um dia é a sua posição no programa (`toneOf`, em `lib/days.ts`). Um ecrã pede-a com `useTone` (`lib/theme.ts`), que escreve `data-tone` no `<html>`. No claro a cor é o fundo; no escuro é a tinta. Os ecrãs usam só os nomes (`field`, `act`, `mark`...), nunca o valor da cor.
- Claro ou escuro segue o telemóvel, ou fica fixo no Perfil (`localStorage`, por aparelho). `frontend/public/theme.js` repete essa escolha antes do primeiro desenho: mudar os dois.
- O registo mostra uma série de cada vez (`components/SetPanel.tsx`), já preenchida (`defaultReps`, em `lib/workout.ts`), e o descanso ocupa o ecrã (`components/Rest.tsx`). Terminar leva a `/treino/:id/feito`.
- Tutorial de quem é novo em `components/Tip.tsx`: um balão por passo, encostado ao botão a tocar. Desaparece com o primeiro treino terminado, ou ao saltar (`meta` do Dexie, por aparelho). O resumo fica em Perfil, "Como usar a app".
- Entrada em `screens/AuthScreen.tsx`: boas-vindas, criar conta, entrar e recuperar, com a barra de `components/EntryBar.tsx`. O Perfil mostra os totais (`totals`, em `lib/progress.ts`); os dados do atleta editam-se em `/perfil/dados`.
- As imagens para partilhar (`/treino/:id/partilhar`) desenham-se no telemóvel (`lib/share.ts`), para sair sem rede. São 4 formas em 4 fundos (cor, escuro, foto e autocolante transparente), e nem a imagem nem a foto se guardam ou chegam ao servidor. O site não pode escolher a app que recebe a imagem: abre a partilha do telemóvel.
- Página de apresentação em `frontend/public/conhece/` (`/conhece`): HTML simples, sem React, só para atletas e sem a história do fundador (decisão dele). Os emails vão para `WaitingEmail` (`waiting-list/`) e leem-se no admin. Sair confirma-se com uma ligação assinada, enviada para o próprio email (`waiting-list/leave/`). `planos.json` repete o catálogo de templates; um teste compara os dois.
- A app chama-se **Sópeso** (com acento; `sopeso` em endereços e ficheiros). O logo, em todos os formatos, sai de `identidade-visual/logo/gerar.cjs`. O endereço é `sopeso.vercel.app`; `gym-app-emicy.vercel.app` continua a funcionar, para quem já tinha a app instalada. O repositório e o serviço no Render continuam `gym-app`: ninguém os vê.
- Menu: Hoje, Plano, Progresso, Corpo. O Perfil abre-se em Hoje; os exercícios, em Plano; o histórico, em Progresso.
- Volume em `frontend/src/lib/volume.ts`: semana de segunda a domingo, comparada com o que o programa ativo pede. Mostra-se em `/historico` e em `/historico?ver=musculos`.
- Medições (`BodyMetric`, app `body`) seguem no `sync/` e gravam-se com `saveMetrics` (`db/records.ts`). O cálculo da média de 7 dias está em `frontend/src/lib/body.ts` e exige 3 pesagens.
- Os membros medem-se de cada lado (`arm_right_cm`, `arm_left_cm`, ...). Uma medida nova entra em `BodyMetric` (servidor), em `MEASURES` (`db/db.ts`) e em `MEASURE_NAMES` (`labels.ts`).
- `manage.py demo` cria de novo uma conta com 12 semanas de dados fictícios, só em desenvolvimento. O email e a palavra-passe estão em `backend/training/management/commands/demo.py`.
- Calorias em `frontend/src/lib/nutrition.ts`, no cliente, para rever sem rede. `nutritionStatus` (`db/queries.ts`) diz a fase, a meta em vigor e se há revisão. `Phase` e `NutritionTarget` (app `nutrition`) seguem no `sync/`. Uma meta nunca se altera: cada decisão, mesmo recusada, é uma linha nova.
- Na app as fases chamam-se Bulking, Cutting e Manutenção (`PHASES` e `PHASE_HINTS`, em `labels.ts`), a pedido do fundador. Escolhem-se em Hoje ou em Corpo, e `/corpo/fase?tipo=cut` abre já no tipo certo.
- Templates (66): o catálogo do fundador está em `backend/training/template_catalog.py`, em blocos com séries por nível, e os 2 primeiros em `seed.py`. Uma combinação nova é uma linha em `PROGRAMS`. Um template já criado não se altera pelo `seed`: muda-se no admin.
- Os exercícios têm os nomes que mais se ouvem no ginásio (Leg press, Mesa flexora, Panturrilha), a pedido do fundador. A pesquisa também aceita os antigos (`SYNONYMS`, em `lib/text.ts`).
- Desenhos animados dos exercícios: cada um é um ficheiro em `identidade-visual/exercicios/desenhos/`, com o nome do exercício do catálogo, e `node identidade-visual/exercicios/gerar.mjs` cria os SVG em `frontend/src/exercises/`. A app encontra-os pelo nome (`lib/drawings.ts`): mudar o nome de um exercício obriga a mudar o do ficheiro. A miniatura (`DrawingThumb`) aparece no treino, em Hoje e nas listas de exercícios, parada, e ao tocar abre em grande e a mexer; sem desenho, não aparece nada. Todos os 85 do catálogo têm desenho; o fundador confirma a técnica dos novos.
- `PlannedExercise.notes` é a indicação de execução ("Começa pela perna mais fraca"): escreve-se no editor e aparece no treino.
- Uma tabela nova no `sync/` tem de entrar em `SYNCED` e no `post` (`backend/training/sync.py`) e em `GymDb.synced`, numa versão nova do Dexie que apague o `cursor`: a versão anterior deitava fora o que não conhecia.
- Fotos (`ProgressPhoto`) só com rede. O telemóvel redu-las e tira-lhes os metadados (`lib/photo.ts`). O ficheiro fica no Cloudflare R2 (`STORAGES["photos"]`), num bucket privado que só o servidor lê; em desenvolvimento, em `backend/media/`. `move_photos` corre em cada arranque e passa as que ainda estão na base de dados; a coluna antiga (`image`) só se apaga com o sim do fundador. Mudar o texto da autorização obriga a mudar `PHOTO_CONSENT_VERSION`.
- Motor de progressão em `frontend/src/lib/progression.ts`, no cliente, para sugerir sem rede. Um método novo é uma função em `METHODS`, o seu nome em `PROGRESSION_STRATEGIES` (servidor) e em `STRATEGIES` (`labels.ts`), e os seus parâmetros em `ProgressionParamsSerializer`. Só se comparam sessões de dias com a mesma faixa de reps (`sameRange`, em `db/queries.ts`).
- Progresso em `/historico`: subida de carga, recordes e barras das semanas (`lib/progress.ts`). Com `?ver=`, as listas por treino, por músculo primário e por exercício (`trainingHistory` em `db/queries.ts`, `groupHistory` em `lib/history.ts`). Só conta treinos terminados e séries de trabalho.
- Filtragem por dono em `backend/core/ownership.py`: cada modelo com dono define `OWNER_PATH`. Um modelo ou endpoint novo tem de entrar em `me/export/` e em `OWNED` (`tests/test_isolation.py`), senão os testes falham.
- Sincronização: protocolo descrito em `backend/training/sync.py`. No cliente, sessões e séries só se escrevem por `frontend/src/db/records.ts`, que marca o que falta enviar e faz crescer o `client_updated_at`; os ecrãs leem do Dexie, nunca da API.
- Exceção: programas, exercícios e perfil só se alteram com rede. Gravam-se na API e depois no Dexie (`frontend/src/db/catalog.ts`). O editor lê o programa da API e devolve os `id` dos dias, que os ligam aos treinos já feitos.
- PWA: o service worker só guarda a app (`vite.config.ts`), nunca respostas da API. Uma versão nova entra na abertura seguinte, sem recarregar a meio de um treino.
- Produção: Vercel (frontend, `frontend/vercel.json`), Render (backend, `Dockerfile` + `render.yaml`) Neon (PostgreSQL) e Cloudflare R2 (fotos, variáveis `R2_*` no Render). O Vercel reencaminha `/api/` para o Render, para o browser ver um só domínio, como a sessão + CSRF exige. Se um dos endereços mudar, mudar os dois ficheiros. O contentor serve também a app compilada, que funciona sozinha no endereço do Render.
- Segurança: `backend/config/middleware.py` limita o tamanho dos pedidos à API, marca as respostas como `private, no-store` e aplica a CSP, que se repete em `frontend/vercel.json` (um teste compara as duas). A CSP não aceita scripts dentro do HTML nem nada vindo de outro domínio.
- Emails em `backend/core/mail.py`, pela API do Brevo (`BREVO_API_KEY` e `EMAIL_FROM` no Render; sem elas, nada se envia). Criar conta envia o de boas-vindas (`WELCOME_EMAIL`, em `accounts/views.py`). Recuperar a palavra-passe é com um código de 6 algarismos, e não um link, que abriria fora da app instalada. A lista de espera convida-se no admin (ação "Convidar por email"). Em desenvolvimento, os emails aparecem no terminal.
- O registo só aceita os emails em `DJANGO_REGISTRATION_EMAILS` (variável no Render) e os convidados da lista de espera. `DJANGO_NUM_PROXIES` tem de bater certo com o alojamento.
- Cópias de segurança: todos os dias, no repositório privado `Emicy963/sopeso-copias`, que também experimenta repor cada uma. Lê o Neon com o segredo `DATABASE_URL`.
- `DELETE` de um exercício arquiva-o sempre: outro dispositivo pode ter séries dele por enviar.

**Desvios aprovados no plano da fase 1** (prevalecem sobre as secções 5 e 7):
- `ProgramTemplate` não é um modelo: é um `Program` com `owner = null`.
- `PlannedExercise` tem também `rest_seconds` e `target_rir_last`.
- `Session` e `SetLog` têm também `client_updated_at` e `deleted_at` (apagar é marcar).
- `SetLog.set_type` substitui `is_warmup` (pedido do fundador, depois de testar a fase 1).
- Inputs do ecrã de registo com 44 px (o mockup tem 40).
- Auth: sessão + CSRF, com o frontend servido no mesmo domínio.

**Desvios aprovados no plano da fase 2** (prevalecem sobre as secções 4 e 6):
- O motor corre no cliente, em TypeScript, com funções em vez de classes.
- O RIR não bloqueia a subida de carga.
- Só se desce a carga se todas as séries ficarem abaixo de `rep_min`, ou se alguma ficar em 2 sessões seguidas.
- Um incremento acima de 10% da carga pede 2 reps além de `rep_max` em todas as séries.

**Desvios aprovados no plano da fase 3** (prevalecem sobre a secção 5):
- As fotos são um modelo à parte, por data e posição (frente, lado, costas), com autorização própria (`User.photo_consent_at`).
- `BodyMetric` tem braço, antebraço, coxa e panturrilha, direitos e esquerdos (pedido do fundador).

**Desvios aprovados no plano da fase 4** (prevalecem sobre as secções 5 e 6):
- Primeira revisão 3 semanas depois do início da fase; as outras, 2 semanas depois da última decisão.
- Antes de propor, a app pergunta se as calorias foram cumpridas. Se não, a meta fica igual.
- Partida: construção +10%, definição −20%, manutenção 0%. Alvo da manutenção: ±0,25% do peso por semana.
- Proteína: 2,2 g/kg na definição e 1,8 g/kg nas outras. Gordura: 25% das calorias. Uma revisão só mexe nos hidratos.
- A app nunca propõe menos do que o gasto em repouso, e não calcula metas para menores de 18 anos.
- O ritmo alvo guarda-se em % do peso.

### Testes no GitHub

Cada envio para `develop` ou `main`, e cada pull request, corre todos os testes, incluindo os do browser (`.github/workflows/testes.yml`). Só se lança `main` com `develop` a verde.

### Comandos

Preparação, a partir da raiz (o `python` do terminal pode ser o do MSYS2, que não serve; usar `py -3.13`):

```powershell
docker compose up -d --wait
py -3.13 -m venv backend/.venv
backend/.venv/Scripts/python -m pip install -r backend/requirements-dev.txt
backend/.venv/Scripts/python backend/manage.py migrate
backend/.venv/Scripts/python backend/manage.py seed
backend/.venv/Scripts/python backend/manage.py createsuperuser
npm --prefix frontend install
```

| | Backend (em `backend/`) | Frontend (em `frontend/`) |
|---|---|---|
| Servidor | `.venv/Scripts/python manage.py runserver` | `npm run dev` |
| Testes | `.venv/Scripts/python -m pytest` | `npm test` |
| E2E | — | `npm run test:e2e` (precisa do PostgreSQL ligado e do Chrome instalado) |
| Lint | `.venv/Scripts/python -m ruff check .` | `npm run lint` |
| Formatação | `.venv/Scripts/python -m ruff format .` | — |
| Build | — | `npm run build` (inclui tipos) |

O PostgreSQL usa a porta 5433. `seed` cria o catálogo global e os templates; pode repetir-se, porque nunca altera o que já existe. `config.settings` é produção e exige variáveis de ambiente; `config.settings_dev` é desenvolvimento e testes.

## 1. O produto

Web app (PWA) para atletas de musculação registarem e gerirem o treino, a progressão de cargas, as métricas corporais e as metas nutricionais. É **multi-utilizador** desde o início.

O primeiro utilizador é o próprio fundador, em preparação para a sua primeira competição de Classic Physique (2027). Por isso, todas as funcionalidades do MVP têm de ser úteis no ginásio desde a fase 1.

## 2. Âmbito

### MVP (por fases, nesta ordem)

| Fase | Âmbito |
|---|---|
| 1 | Auth + perfis + roles; catálogo de exercícios; programas e templates (clonar, editar); registo de séries no ginásio com funcionamento **offline** (PWA) |
| 2 | Estratégias de progressão (3 métodos) + sugestão do dia + alerta de estagnação + histórico por exercício + 1RM estimado |
| 3 | Métricas corporais (peso, medidas, fotos) + média móvel de 7 dias + gráficos |
| 4 | Fases (construção / definição / manutenção) + calorias e proteína adaptativas + templates por experiência, dias e foco |
| 5 | Aprimoramento do design de toda a app, a partir de apps de referência escolhidas pelo fundador |

### Fora do MVP (não implementar, mas não bloquear no modelo de dados)

- **v2:** área do personal trainer (acesso aos dados dos alunos através de grants, painel de alunos, subscrição) + assistente de IA em texto (Claude Haiku por defeito, Sonnet para tarefas complexas).
- **v3:** marketplace de personais + IA com imagem (estimativa nutricional por foto) e vídeo (análise de execução com estimação de pose + LLM).

## 3. Stack

- **Backend:** Python, Django, Django REST Framework, PostgreSQL.
- **Frontend:** React + Tailwind, PWA (service worker, IndexedDB para a fila offline).
- **Auth:** JWT (SimpleJWT) ou sessão + CSRF se o frontend for servido no mesmo domínio. Decide e justifica no plano da fase 1.
- **Fuso horário por defeito:** `Africa/Luanda`. **Unidades:** kg e cm. **Formato numérico na UI:** vírgula decimal (47,5).

## 4. Decisões de arquitetura (não mudar sem discutir)

1. **Isolamento de dados por utilizador.** Todos os dados pertencem a um `user`. A filtragem por dono é feita num ViewSet/queryset base comum, nunca endpoint a endpoint. Testes obrigatórios que provem que um utilizador não lê nem escreve dados de outro.
2. **Roles no modelo desde já:** `athlete`, `trainer`, `admin`. Só `athlete` e `admin` têm funcionalidades no MVP.
3. **Partilha futura via `AccessGrant`** (atleta → trainer, âmbito, `granted_at`, `revoked_at`). Os dados nunca são copiados; o acesso é concedido e revogado. Não implementar no MVP, mas as permissões têm de ser escritas de forma a encaixar isto sem reescrita.
4. **Progressão como Strategy pattern.** Cada método é uma classe com a interface `suggest_next(history, params) -> Suggestion`. Os parâmetros ficam em JSON no `PlannedExercise`. Adicionar um método = nova classe registada, sem migração.
5. **Estilo de programa ≠ método de progressão.** "Alto volume" / "baixo volume" são templates (número de séries, divisão); a progressão é escolhida por exercício.
6. **Offline-first no registo de séries.** O cliente gera UUIDs para `Session` e `SetLog`; o servidor faz upsert idempotente por UUID. Conflitos: o último a escrever ganha, por série.
7. **Dados de saúde e de corpo são sensíveis** (Lei n.º 22/11, de Proteção de Dados Pessoais, Angola): consentimento explícito no registo, exportação e eliminação de conta.

## 5. Modelo de dados (ponto de partida)

- `User` (+ `Profile`: sexo, data de nascimento, altura, role, nível de atividade)
- `Exercise`: nome, grupo muscular primário, secundários, equipamento, `owner` (null = catálogo global)
- `Program` → `TrainingDay` (dia da semana, nome, ordem) → `PlannedExercise` (exercício, ordem, séries, `rep_min`, `rep_max`, `target_rir`, `progression_strategy`, `progression_params` JSON, incremento de carga)
- `ProgramTemplate`: programas públicos clonáveis
- `Session` (UUID, data, `TrainingDay`, início, fim) → `SetLog` (UUID, exercício, nº da série, carga, reps, RIR, `set_type`)
- `BodyMetric`: data, peso, cintura, peito, braço, coxa, ombros, fotos opcionais
- `Phase`: tipo, início, fim, ritmo alvo
- `NutritionTarget`: kcal, proteína, hidratos, gordura por fase/semana, com histórico de ajustes e o motivo de cada um

## 6. Regras de domínio

**Tipo de série** (`set_type`): `warmup` (aquecimento), `feeder` (preparatória, ou *feeder set*: poucas reps, a subir até à carga de trabalho) e `work` (de trabalho). Só as de trabalho contam para o motor de progressão, o volume e o 1RM.

**Dupla progressão** (por defeito):
- Carga fixa em todas as séries de trabalho.
- Quando TODAS as séries atingem `rep_max`, sugerir carga + incremento na sessão seguinte.
- Se todas as séries ficarem abaixo de `rep_min`, ou alguma em 2 sessões seguidas, sugerir reduzir a carga.
- Se o incremento disponível for grande demais, permitir passar 1–2 reps acima de `rep_max` antes de subir.

**Progressão linear:** + incremento fixo por sessão enquanto todas as séries forem completadas; 2 falhas seguidas → reduzir ~10%.

**Top set + back-off:** uma série pesada até RIR alvo; as séries seguintes a −10–15% da carga. Progride a top set por dupla progressão.

**Estagnação:** as reps de um exercício (à mesma carga) descem em 2 sessões seguidas → alerta. Não sugerir mais volume automaticamente.

**1RM estimado (Epley):** `carga × (1 + reps / 30)` (com 1 rep, a própria carga), a partir da melhor série de trabalho da sessão. Ignorar séries com mais de 12 reps.

**Volume semanal:** séries de trabalho diretas por grupo muscular primário.

**Peso corporal:** usar sempre a média móvel de 7 dias para decisões, nunca a pesagem isolada. O IMC é mostrado como informação, nunca usado para decidir.

**Calorias:**
- Ponto de partida: Mifflin-St Jeor × fator de atividade, + ou − conforme a fase.
- A cada 2 semanas, comparar a tendência real do peso com o alvo da fase (construção: +0,25 a +0,4 kg/sem; definição: −0,5% a −1% do peso/sem) e propor ±150 kcal. O utilizador aceita ou rejeita o ajuste.
- Proteína: 1,6–2,2 g/kg (por defeito 1,8 g/kg).

## 7. Design

A referência é a pasta `identidade-visual/` (guia, cores, símbolo e letra), que vem da versão C aprovada pelo fundador: https://claude.ai/artifact/VuwSFfXjUgNBg5q4ybtQgj. Substitui o mockup inicial.

- A ideia: a semana é uma barra, e cada treino feito põe um disco nela.
- Claro e escuro têm o mesmo desenho. A cor é o dia do programa, nunca decoração.
- Uma só letra, **Familjen Grotesk**, com algarismos tabulares nos números (`num`).
- Animações só para mostrar o que mudou, sem nada vindo da rede, e desligadas para quem pede menos movimento.
- Proibido: gradientes decorativos, cartões com borda colorida à esquerda, emojis, ícones genéricos de templates. **A interface não pode parecer gerada por IA.**
- O ecrã de registo é pensado para uma mão, no ginásio: alvos de toque ≥ 44 px, teclado numérico, sem passos desnecessários.
- Acessibilidade: contraste ≥ 4,5:1, elementos interativos reais (`button`, `input` + `label`).

## 8. Forma de trabalhar

1. **Nenhum código antes de um plano aprovado.** Para cada fase: apresenta o plano (modelos, endpoints, permissões, ecrãs, testes) e espera aprovação ("Bora!" = aprovado).
2. Justifica cada decisão que não esteja neste ficheiro. Se discordares de algo aqui, diz porquê antes de implementar.
3. Testes: permissões e isolamento de dados, cada estratégia de progressão, cálculo de 1RM e de calorias, sincronização offline (idempotência).
4. Commits pequenos, mensagens em português. O único autor é o fundador: é proibido o Claude pôr-se como co-autor ou autor, em commits, pull requests ou no projeto.
5. **Modelos recomendados:** Claude Opus 5.6 para o modelo de dados, as permissões, o motor de progressão, as calorias adaptativas e a sincronização offline. Claude Sonnet 5.6 para endpoints e componentes. Claude Haiku 5.5 para boilerplate, seeds e estilos.
6. **Ramos:** `main` é a produção (publica-se sozinha no Vercel e no Render) e só recebe versões prontas a lançar. O trabalho faz-se em ramos auxiliares (`feature/...`, `fix/...`, `docs/...`), criados a partir de `develop`, e volta a `develop` depois de testado.
7. **Documentação:** cada mudança atualiza, no mesmo trabalho, o que a descreve: este ficheiro, `identidade-visual/README.md` e o `CHANGELOG.md` (em "Por lançar").
8. **Versões:** `x.y.z`. Lançar é dar número e data a "Por lançar" no `CHANGELOG.md`, pôr o mesmo número em `frontend/package.json` (`npm version x.y.z --no-git-tag-version`), juntar `develop` a `main` e criar a tag `vx.y.z`.

## 9. Primeira tarefa

Apresentar o plano detalhado da **fase 1**: estrutura do monorepo, modelos Django com campos e constraints, endpoints DRF, estratégia de auth, permissões base, estratégia offline do registo de séries, ecrãs React e plano de testes. Sem código até à aprovação.
