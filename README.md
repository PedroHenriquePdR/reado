# ReaDo

Clone local-first do Todoist feito com **Electron + React + TypeScript + SQLite**.

O objetivo é recriar a experiência do Todoist desktop (Inbox, Hoje, Em breve, projetos, etiquetas, quick add com linguagem natural, prioridades, recorrência e detalhes da tarefa) sem depender da nuvem. Todos os dados ficam em um banco SQLite local.

> **Status:** M1–M6 concluídos e Release `v0.3.0` publicada (merge incremental + updater opt-in). M7 aguarda teste manual em Windows/macOS; M9 concluído (undo/redo, lote, arquivamento, importação Todoist, atalhos, acessibilidade, onboarding, E2E e performance); M10 em andamento com auditoria/Dependabot concluídos e rotação do PAT pendente; M8 aguarda certificados.

## Download — v0.3.0

[Release v0.3.0](https://github.com/PedroHenriquePdR/reado/releases/tag/v0.3.0)

| Plataforma | Arquivo |
|---|---|
| Windows x64 | [`ReaDo-0.3.0-x64.exe`](https://github.com/PedroHenriquePdR/reado/releases/download/v0.3.0/ReaDo-0.3.0-x64.exe) |
| macOS arm64 | [`ReaDo-0.3.0-arm64.dmg`](https://github.com/PedroHenriquePdR/reado/releases/download/v0.3.0/ReaDo-0.3.0-arm64.dmg) |
| Linux x86_64 | [`ReaDo-0.3.0-x86_64.AppImage`](https://github.com/PedroHenriquePdR/reado/releases/download/v0.3.0/ReaDo-0.3.0-x86_64.AppImage) |

Checksums: [`SHA256SUMS-v0.3.0.txt`](https://github.com/PedroHenriquePdR/reado/releases/download/v0.3.0/SHA256SUMS-v0.3.0.txt)

Arquivos de atualização (`latest.yml`, `latest-mac.yml`, `latest-linux.yml`, `.zip` e blockmaps) também estão anexados à release.

> Os instaladores ainda não são assinados/notarizados; Windows SmartScreen e macOS Gatekeeper podem avisar. Isso é tratado no M8.

---

## Por que Electron + React + TypeScript?

Essa é uma escolha natural para o projeto por três motivos:

1. **O Todoist desktop original também é Electron.** O instalador analisado (`Todoist-win32-9.37.0`) contém `electron.js`, `preload.js`, `app.asar` e o bridge IPC do desktop. Ou seja: recriar em Electron nos coloca na mesma plataforma e permite copiar os padrões de integração (tray, atalhos globais, quick add, notificações, auto-update).
2. **A interface original é uma aplicação web React + Redux.** Os bundles públicos de `app.todoist.com` usam React, Redux, CSS Modules e tokens de design próprios. React + TypeScript é o caminho mais direto para reproduzir a UI e o comportamento.
3. **Multiplataforma de verdade.** Um único código roda em Windows, macOS e Linux. Tauri seria uma alternativa menor e mais leve, mas exigiria Rust e teria mais atrito para atingir paridade visual/comportamental com o app original.

### Stack escolhida

| Camada | Tecnologia |
|---|---|
| Shell desktop | Electron 45 |
| UI | React 19 + TypeScript 7 + Vite 8 |
| Build | electron-vite + electron-builder |
| Estado | Zustand |
| Banco local | SQLite via better-sqlite3 + Drizzle ORM |
| Validação IPC | Zod |
| Datas naturais | chrono-node + parser próprio de recorrência (RRULE) |
| Ícones | lucide-react |
| Fontes | Ubuntu (via @fontsource) |
| Testes | Vitest + Playwright (E2E no app empacotado) |

---

## O que já funciona

- [x] Janela Electron com persistência de tamanho/posição
- [x] SQLite local com migrações versionadas (`PRAGMA user_version`)
- [x] API IPC tipada entre main e renderer, com validação Zod
- [x] CRUD de tarefas, projetos, seções, etiquetas e filtros
- [x] Caixa de entrada, Hoje, Em breve e visão por projeto/etiqueta
- [x] Quick add com linguagem natural em português:
  - `amanhã`, `hoje`, `sexta`, `próxima segunda`, `em 3 dias`
  - `às 18h`, `15:30`
  - `@etiqueta`, `#Projeto`, `p1`–`p4`
  - `todo dia`, `toda sexta`, `a cada 2 semanas`, `todo mês`
- [x] Criação automática de projeto/etiqueta citados no quick add
- [x] Conclusão/reabertura de tarefas
- [x] Recorrência: concluir uma tarefa recorrente avança o vencimento para a próxima ocorrência (RRULE)
- [x] Detalhes da tarefa: descrição, projeto, seção, vencimento, hora, prioridade, etiquetas e subtarefas
- [x] Comentários nas tarefas (criar, listar e excluir) com anexos locais
- [x] Drag & drop com `@dnd-kit`: reordenar tarefas, mover entre seções e reordenar projetos
- [x] Reordenar seções por arrastar e soltar
- [x] Editar projeto (nome e cor), favoritos e CRUD de seções
- [x] Busca global (`Ctrl/Cmd+K` ou `/`) em tarefas, projetos, seções e etiquetas
- [x] Paleta de comandos (`Ctrl/Cmd+Shift+P`) com ações rápidas
- [x] Filtros com sintaxe Todoist e filtros salvos com preview ao vivo
- [x] Visão board por seções, com drag & drop entre colunas
- [x] Visão calendário mensal em “Em breve”
- [x] Produtividade: karma, sequência, gráfico de 7 dias e histórico de conclusões
- [x] Templates de projeto (salvar estrutura e criar projeto a partir de um template)
- [x] Lembretes de tarefas com notificações nativas
- [x] Tray + “ficar na bandeja”, menu de navegação e reabertura da janela
- [x] Quick add global em janela própria (`Ctrl+Space`, fallback `Ctrl+Shift+Space`)
- [x] Deep links `reado://` para tarefas, projetos, views e quick add
- [x] Preferências (tema, hora, semana, tray, startup e notificações)
- [x] Badge de tarefas de hoje e tooltip do tray
- [x] Offline por padrão: sem nuvem, telemetria ou sync; única rede opcional é a atualização via GitHub
- [x] Backup JSON local com anexos, importação transacional, mesclagem incremental e backup automático
- [x] Tema claro/escuro/sistema
- [x] Atalhos `Q` (quick add), `T` (Hoje), `I` (Inbox), `U` (Em breve), `/`/`Ctrl+K` (busca), `Ctrl+Shift+P` (comandos), `Ctrl+,` (preferências), `Ctrl+Space` (quick add global), `Esc`
- [x] Undo/redo de tarefas, reordenação, projetos e etiquetas (criar, editar, excluir, arquivar, restaurar e reordenar) com snapshots completos
- [x] Seleção múltipla e ações em lote (concluir, prioridade, etiquetas, mover, excluir)
- [x] Arquivar/restaurar tarefas e projetos, com visão “Arquivados”
- [x] Importação do Todoist em CSV/JSON, com mapeamento e CLI offline
- [x] Ajuda de atalhos (`?`), auditoria de acessibilidade e onboarding de primeiro uso
- [x] Verificação manual e auto-update opt-in via GitHub Releases
- [x] E2E Playwright no app empacotado: tarefa, importação Todoist, arquivamento e atalhos
- [x] Testes de parser, seletores, busca, filtros, produtividade, histórico, lote, importação, atalhos, contraste e reordenação (59 testes) + 16 E2E + benchmark de 10 mil tarefas

---

## Como rodar

Pré-requisitos: Node.js 24+, npm 11+ e ferramentas de build para o better-sqlite3 (Python, make, g++).

```bash
npm install
npm run dev
```

No Linux/WSL, o Electron precisa de bibliotecas de sistema. Em Ubuntu:

```bash
sudo apt install libasound2t64
```

### CI multiplataforma

O workflow `.github/workflows/build.yml` roda em pushes para `main` e valida:

- testes unitários;
- build e empacotamento em Ubuntu, Windows e macOS;
- smoke test do binário empacotado, exportando e importando um backup local;
- E2E Playwright no app Linux empacotado, com perfil SQLite isolado por teste;
- benchmark de carga, busca e reordenação com 10 mil tarefas.

Release `v0.3.0` validada pelo run `47457682814`: Linux, Windows e macOS arm64 verdes, 59 testes unitários, 16 E2E e benchmark de 10 mil tarefas. Detalhes: [`docs/performance.md`](docs/performance.md).

### Scripts

```bash
npm run dev          # desenvolvimento com HMR
npm run build        # typecheck + build de produção
npm start            # preview do build
npm test             # testes unitários
npm run test:e2e     # E2E Playwright (requer pacote em release/linux-unpacked)
npm run test:perf    # benchmark de 10 mil tarefas no app empacotado
npm run typecheck    # TypeScript
npm run package      # instalador da plataforma atual (sem publicar release)
npm run package:win  # instalador Windows (rodar no Windows/CI)
npm run package:mac  # instalador macOS (rodar no macOS)
npm run package:linux
```

> O `better-sqlite3` é um módulo nativo. O `postinstall` roda `electron-builder install-app-deps` para recompilá-lo contra o ABI do Electron. Para gerar instaladores de outra plataforma, faça o build na plataforma de destino ou em CI com matriz Windows/macOS/Linux.

### Offline por design

O ReaDo não usa nuvem, telemetria, sync ou atualização automática. Cada instalação cria seu próprio banco em `userData/reado.db`; o download do app entrega um banco local vazio. Para levar os dados a outro computador, use **Preferências → Dados → Exportar/Importar backup**. Para unir dois bancos sem apagar o atual, use **Mesclar**. O backup inclui tarefas, projetos, seções, etiquetas, filtros, templates, comentários, lembretes, preferências e os arquivos de anexos (em base64).

O backup automático pode ser ativado nas preferências: ele roda ao iniciar e a cada 6 horas, mantendo os 30 backups mais recentes na pasta escolhida.

Para migrar dados do Todoist, use **Preferências → Dados → Importar do Todoist** (CSV de projeto ou JSON de sync). A importação também pode ser feita por CLI:

```bash
./node_modules/.bin/electron . --import-todoist=/caminho/export.csv
```

Também é possível operar o backup pela linha de comando (o app precisa estar fechado):

```bash
./node_modules/.bin/electron . --export-backup=/caminho/rea-do.json
./node_modules/.bin/electron . --import-backup=/caminho/rea-do.json
./node_modules/.bin/electron . --merge-backup=/caminho/rea-do.json
```

### Atalho global

O quick add global usa `Ctrl+Space` e, se o sistema já tiver esse atalho ocupado, tenta `Ctrl+Shift+Space` automaticamente. O log do processo principal informa qual atalho foi registrado.

---

## Arquitetura

```
src/
  main/                 # processo principal (Node/Electron)
    db/                 # SQLite, schema Drizzle, migrações e repositórios
    ipc/                # handlers IPC + validação Zod
    index.ts            # janela, menu, ciclo de vida
  preload/              # contextBridge -> window.rea (API tipada)
  renderer/             # React
    src/
      components/       # Sidebar, MainView, TaskRow, modais, detalhe
      lib/              # seletores, datas, parser, atalhos, cores
      store/            # Zustand (cache local + ações)
      styles/           # tokens de design e CSS global
  shared/               # tipos, contrato da API, parser, utilitários de data
```

### Fluxo de dados

```
React (Zustand)
   │  window.rea.tasks.create(...)
   ▼
preload (contextBridge)
   │  ipcRenderer.invoke
   ▼
main (Zod -> repositório)
   │  better-sqlite3 / Drizzle
   ▼
SQLite (userData/reado.db)
```

O renderer nunca acessa o SQLite diretamente. O `contextIsolation` fica ligado e o `sandbox` também.

### Modelo de dados

- `projects` — projetos (a Caixa de entrada é `project_id = NULL`)
- `sections` — seções dentro de projetos
- `tasks` — tarefas e subtarefas (`parent_id`), prioridade, vencimento, recorrência, conclusão
- `labels` + `task_labels` — etiquetas N:N
- `filters` — filtros salvos (CRUD pronto; avaliação de consultas no roadmap)
- `settings` — tema, formato de hora, início da semana, estado da janela
- `change_log` — log de mutações, base para undo/sync futuro

Datas com hora são armazenadas em UTC (`due_datetime`) e exibidas no fuso local. Datas sem hora usam `YYYY-MM-DD` (`due_date`).

---

## O que o REA revelou sobre o Todoist original

Análise do instalador Windows `Todoist-win32-9.37.0-latest.exe` e do `app.asar`:

- `package.json` interno: `todoist-electron@9.37.0`, `main: ./webpack/electron/electron.js`, Electron com Node >= 24.
- O app desktop é um **shell Electron** que carrega a web app em `https://app.todoist.com` (não há bundle React dentro do `app.asar`).
- O bridge desktop tem ~90 métodos IPC: tray, quick add global, notificações, badge, tema, atalhos, OAuth (`com.todoist://`), auto-update, múltiplas janelas, widgets macOS, drag-and-drop de imagem etc.
- A web app pública usa React + Redux, CSS Modules e tokens de design. Cores de referência: `#dc4c3e` (accent), `#202020` (texto), `#fafafa` (fundo), `#246fe0` (azul), `#058527` (verde), `#692ec2` (roxo).
- Fonte: Ubuntu (a UI usa `--td-ui-font-family`).

Esses achados guiaram a UI (tokens, layout, fonte) e a arquitetura (shell + web app + bridge tipado).

---

## Roadmap sugerido

1. **Milestone 2 — organização (concluído)**
   - [x] Arrastar e soltar tarefas entre seções (`@dnd-kit`)
   - [x] Reordenar projetos e seções por drag & drop
   - [x] Renomear/editar projeto, favoritos e CRUD de seções
   - [x] Comentários com anexos locais
   - [x] Busca global
   - [x] Paleta de comandos com ações rápidas
   - [ ] Menções e notificações de menção: fora do escopo local-first; exigiriam multiusuário

2. **Milestone 3 — produtividade (concluído)**
   - [x] Filtros com sintaxe Todoist (`today & @trabalho`, `p1`, `overdue`)
   - [x] Filtros salvos com nome, cor e preview
   - [x] Visão board por seções com drag & drop
   - [x] Visão calendário mensal
   - [x] Karma/produtividade e histórico
   - [x] Templates de projeto

3. **Milestone 4 — desktop parity (concluído)**
   - [x] Tray + “stay in tray”
   - [x] Quick add global (`Ctrl+Space`) em janela própria
   - [x] Lembretes e notificações nativas
   - [x] Badge e deep links `reado://`
   - [x] Preferências e inicialização com o sistema
   - [x] Atualizações opcionais via GitHub Releases; desligadas por padrão

4. **Milestone 5 — dados locais (concluído)**
   - [x] Exportar backup JSON completo
   - [x] Importar backup com validação e transação
   - [x] Mesclar backup sem substituir os dados atuais
   - [x] Exportar/importar anexos
   - [x] Backup automático em pasta local com retenção
   - [x] CLI offline para exportar/importar/mesclar backup

5. **Milestone 6 — releases (concluído)**
   - v0.1.0 publicada com tag, changelog e checksums
   - v0.2.0 com undo/redo, importação Todoist, E2E, performance e segurança

6. **Milestone 7 — validação manual (planejado)**
   - Instalação, tray, quick add, notificações e backup em Windows/macOS/Linux

7. **Milestone 8 — assinatura e distribuição (planejado)**
   - Code signing no Windows, Developer ID/notarização no macOS e documentação de renovação

8. **Milestone 9 — paridade e qualidade (concluído)**
   - [x] Undo/redo de tarefas, reordenação e ações de projeto
   - [x] Seleção múltipla e ações em lote
   - [x] Arquivar/restaurar tarefas e projetos com visão dedicada
   - [x] Importação do Todoist em CSV/JSON
   - [x] Ajuda de atalhos e auditoria de acessibilidade
   - [x] E2E Playwright no app empacotado
   - [x] Performance com 10 mil tarefas (startup, busca e reordenação)
   - [x] Undo/redo de etiquetas
   - [x] Revisão de textos, estados vazios e onboarding

9. **Milestone 10 — segurança e manutenção (em andamento; Dependabot PR #1 mesclado)**
   - [x] `npm audit` de produção (0 vulnerabilidades) e Dependabot
   - [x] Auditoria offline, bloqueio de rede e restore inválido
   - [ ] Rotação do PAT exposto (ação do usuário)

Detalhes e critérios de conclusão: [`docs/MILESTONES.md`](docs/MILESTONES.md).

---

## Atualizações

A seção **Preferências → Atualizações** permite:

- **Abrir releases**: abre a página do GitHub no navegador (funciona sempre).
- **Verificar agora**: usa o `electron-updater` para comparar a versão instalada com o último release.
- **Baixar atualização** e **Instalar e reiniciar** quando houver uma versão disponível.
- **Verificar ao iniciar** e **Baixar automaticamente**: desligados por padrão.

O app continua offline por padrão. A única rede permitida é para os endpoints do GitHub usados pelo updater; nenhuma verificação acontece sem ação do usuário ou sem habilitar a opção.

> A v0.3.0 é a primeira versão com updater. Quem está na v0.2.0 precisa instalá-la manualmente uma vez; a partir da v0.3.0, os releases seguintes podem ser atualizados pelo app. No macOS, a instalação automática exige assinatura/notarização (M8).
>
> **Requisito atual:** o repositório `reado` está privado. O GitHub Releases não é acessível sem autenticação, então o auto-update ainda não funciona para os usuários. É necessário tornar o repositório público ou usar um host público de releases.

Ao publicar uma release compatível com auto-update, inclua também os metadados `latest.yml`, `latest-mac.yml` ou `latest-linux.yml`, o `.zip` do macOS e os arquivos `.blockmap`. Eles são gerados pelo `electron-builder` e já fazem parte dos artefatos do CI.

## Segurança e privacidade

- Auditoria completa em [`docs/security-audit.md`](docs/security-audit.md).
- `npm audit --omit=dev`: 0 vulnerabilidades.
- O app empacotado bloqueia `http(s)`/`ws(s)`, exceto os endpoints do GitHub usados pelo updater opt-in.
- Restore de backup corrompido ou de versão incompatível é rejeitado sem alterar os dados.
- Dependabot monitora npm e GitHub Actions semanalmente.

---

## Nota legal

Este é um projeto de estudo/reimplementação. Não distribua o app usando a marca, o logotipo ou os assets proprietários do Todoist. A UI aqui é inspirada no produto original, mas implementada do zero. “Todoist” é marca da Doist.
