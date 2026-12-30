# Identidade visual do Sópeso

Guia para quem for desenhar para a app, dentro ou fora da equipa. A versão com imagens é o [guia.html](guia.html): abre-se no browser, sem rede.

O nome escreve-se **Sópeso**, com acento. Em endereços e nomes de ficheiro, `sopeso`.

## A ideia

**A tua semana é uma barra, e cada treino feito põe um disco nela.** Tudo o resto sai daqui: o símbolo, as cores, o ecrã de Hoje, o fim do treino e a imagem que se partilha.

## Regras

1. **A cor é o dia.** O primeiro dia do plano é violeta, o segundo azul, e assim por diante. A cor nunca é decoração, nem quer dizer bom ou mau.
2. **Claro e escuro são o mesmo desenho.** No claro, a cor do dia é o fundo. No escuro, é a tinta do título e do botão. Nada muda de sítio nem de tamanho.
3. **Uma cor de dia por ecrã.** As cores só aparecem juntas na barra da semana, na barra da entrada, na lista de dias do plano e na barra dos macros.
4. **Fora de um dia de treino, a cor é a lima.**
5. **Texto sobre um disco é sempre noite** (`#0D0F1A`), menos sobre o disco preto, onde é claro.
6. **Uma só letra**, Familjen Grotesk. A hierarquia faz-se com tamanho e peso. Os números têm todos a mesma largura.
7. **Um número grande por ecrã**, o que a pessoa veio ver.
8. **Contornos finos escuros nos discos** no modo claro, para a lima se ver sobre fundos claros. No escuro não têm contorno.

## Logo

A barra com três discos, violeta, azul e lima, é o logo oficial. Está em `logo/`, uma pasta por formato:

| Pasta | Para quê |
|---|---|
| `icone/` | app, favicon e perfis; `icone-quadrado` para as lojas, `perfil-redondo` para as redes |
| `simbolo/` | onde o nome já aparece ao lado, ou não cabe |
| `horizontal/` | o uso normal: site, documentos, assinaturas |
| `vertical/` | espaços altos ou quadrados: t-shirts, autocolantes |
| `comprido/` | cabeçalhos, faixas e rodapés |
| `nome/` | só o nome, onde o símbolo já está por perto |
| `imagens/` | partilha, capa, história e publicação, já com fundo |

Cada formato tem quatro versões, com fundo transparente:

| Versão | Fundo |
|---|---|
| `fundo-claro` | branco ou claro |
| `fundo-escuro` | noite ou quase preto |
| `preto` | cores vivas, como a lima, e impressão a uma cor (é a cor noite, `#0D0F1A`) |
| `branco` | fotografias e cores escuras |

- **SVG** para ecrã e designers, **PDF** para gráficas, **PNG** para o resto. O número no fim do nome é a largura em píxeis.
- À volta, deixa livre pelo menos a largura de dois discos.
- Largura mínima: 16 px o ícone, 100 px o horizontal, 160 px o comprido.
- Não esticar, não escrever o nome noutra letra e não pôr a versão a cores sobre uma cor de dia.
- Para mudar alguma coisa, edita `logo/gerar.cjs` e corre `node identidade-visual/logo/gerar.cjs`: refaz tudo.

## Exercícios

Cada exercício tem um boneco animado a fazer a execução, em `exercicios/`.

- O corpo é cinzento, com a cara simples; só o músculo trabalhado tem a cor do dia. No dia preto, o músculo é lima, porque a preto não se via.
- Subida em cerca de 1 segundo, descida em 2. Os ossos não mudam de comprimento, e pés e mãos não deslizam.
- Os discos à frente das mãos são só um aro, para se ver a pega.
- Para um novo: um ficheiro em `exercicios/desenhos/`, a partir de um parecido, e `node identidade-visual/exercicios/gerar.mjs`. Vê as fases com `node identidade-visual/exercicios/fases.mjs leg-press fases.png`.

## Movimento

Cada animação mostra o que mudou; nenhuma é só enfeite.

| Momento | O que acontece |
|---|---|
| Criar conta | entra um disco por cada passo certo |
| Abrir Hoje | os discos entram pela ponta da barra, um a um |
| Acabar uma série | a cor do dia sobe e enche o ecrã |
| Descanso | a cor esvazia com o tempo que falta |
| Acabar o treino | o disco de hoje entra por último e encosta |
| Mudar a carga | o número sobe ou desce no sentido do toque |
| Mudar de modo ou de dia | as cores passam em 0,45 s |

Quem pede menos movimento no telemóvel não vê nenhuma. Só se animam posição, opacidade e recorte, para correr bem em telemóveis modestos. Nada vem da rede.

## Palavras

- Trata por tu, com verbos simples: "Série 2 feita", "Saltar", "Mais um disco na barra."
- O botão diz o que faz. Um erro diz o que fazer a seguir.
- Só a primeira letra em maiúscula. Sem emojis. Vírgula decimal: 47,5 kg.

## Não fazer

- Gradientes, sombras, brilhos ou fotografias de banco.
- Cartões com risca colorida ao lado, ou etiquetas em maiúsculas por cima dos títulos.
- Rodar, inclinar ou mudar a ordem dos discos do símbolo, ou usá-lo a menos de 16 px.
- Verde para "bom" e vermelho para "mau". O vermelho é só para erros.

## Acessibilidade

- Contraste mínimo de 4,5:1 para o texto, nos dois modos e sobre todos os discos.
- O vermelho de erro só sobre o fundo e os cartões. Sobre a cor do dia não se lê: aí o erro vai em noite e a negrito.
- Alvos de toque de 44 px ou mais; o botão principal tem 60.
- A cor nunca é a única pista: os discos têm letra e as séries têm texto.

## Ficheiros

| | |
|---|---|
| `guia.html`, `guia.pdf` | o guia com imagens; o PDF é para enviar |
| `tokens.json` | cores, letra, medidas e tempos |
| `logo/` | o logo em todos os formatos e o programa que os cria |
| `letra/` | Familjen Grotesk e a sua licença, que permite uso comercial |
| `ecras/` | a app, em claro e escuro |

A fonte da verdade é o código: `frontend/src/index.css` (cores e movimento) e `frontend/src/lib/styles.ts` (botões, campos e títulos). Quem mudar um valor lá muda-o também em `tokens.json`.
