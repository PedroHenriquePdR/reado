# ReaDo — instruções para agentes

App desktop de tarefas local-first no estilo do Todoist (Electron 45, React 19,
TypeScript, SQLite com better-sqlite3 e Drizzle, Zustand). Repositório público.
Documentação, mensagens ao mantenedor e textos da interface em português do Brasil.

Antes de trabalhar, leia:
- [docs/PLANO.md](docs/PLANO.md): etapas (E1–E39), regras de execução, migrações
  reservadas e a seção “Progresso da execução”, que diz o que já foi feito e qual é a próxima etapa.
- [docs/DESENVOLVIMENTO.md](docs/DESENVOLVIMENTO.md): ambiente, comandos,
  convenções, armadilhas e o roteiro de publicação.

Regras:
- Mesclar, criar tag e publicar release só com o OK explícito do mantenedor.
- Uma etapa do plano = um commit na branch da release, com a entrada no
  `CHANGELOG.md`; ao terminar, atualize o “Progresso da execução” do `docs/PLANO.md`.
- Antes do commit, rode a bateria completa: `npm run typecheck`, `npm test`,
  `npm run check:i18n`, `npm run audit:offline`, `npm run package:linux` e `npm run test:e2e`.
- Não apague arquivos nem pastas do mantenedor sem pedir; liste o que pode ser removido.
- Nunca grave tokens ou senhas em arquivos, commits ou mensagens. Para o GitHub,
  use `gh auth login --web`.
- Registre validação manual só pelo que foi de fato comprovado (ex.: “só teste rápido”).
