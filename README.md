# Stelty Engine

Engine de jogos 2D em Electron + Next.js + TypeScript. Editor e runtime no mesmo app. O jogo é
escrito em TypeScript com HUD em HTML sobre o canvas, ou em blocos estilo Scratch. Somente 2D.

```bash
npm install
npm run dev        # editor no navegador, em http://localhost:3000
npm run desktop    # editor na janela Electron
npm run check      # typecheck, lint e testes; roda também no pre-commit
```

Requisitos: Node 24 ou superior, npm e git.

Rode `npm run dev` uma vez após o `npm install`. Ele gera o `next-env.d.ts`, sem o qual o
typecheck acusa erro no import de CSS.

## Documentação

- Para o Claude Code: [CLAUDE.md](CLAUDE.md)
- Especificação técnica e pendências: [spec.md](spec.md)
- Roteiro por fases: [plan.md](plan.md)
- Decisões e estado: [memory.md](memory.md)
- Para quem usa a engine, em pt-BR: [docs/INDICE.md](docs/INDICE.md)
