# Sópeso

App de treino e nutrição para musculação: regista as séries no ginásio, mesmo sem rede, diz a carga do treino seguinte e ajusta as calorias pela média do peso.

- App: https://sopeso.vercel.app
- Apresentação: https://sopeso.vercel.app/conhece
- O que mudou em cada versão: [CHANGELOG.md](CHANGELOG.md)

## Como está feita

| Pasta | O que tem |
|---|---|
| `backend/` | API em Django e Django REST Framework, com PostgreSQL |
| `frontend/` | App instalável (PWA) em React e TypeScript, com base local em Dexie |
| `identidade-visual/` | Logo, cores, letra e os desenhos dos exercícios |

As decisões, as regras de treino e de calorias, e a forma de trabalhar estão em [CLAUDE.md](CLAUDE.md).

## Correr no computador

Precisas de Docker, Python 3.13 e Node 24. Os comandos para preparar, ligar e testar estão em [CLAUDE.md, secção Comandos](CLAUDE.md#comandos).

## Ramos e versões

O trabalho faz-se em ramos criados a partir de `develop`. `main` é o que está publicado, e cada versão tem a sua tag (`vx.y.z`). Os testes correm no GitHub em cada envio para `develop` e `main`.

## Autor

Anderson Cafurica
