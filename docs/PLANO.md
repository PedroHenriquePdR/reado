# Plano de desenvolvimento do ReaDo

> Plano de trabalho das versões v0.3.1 a v0.6.0, com as etapas (E1–E39), as regras de execução e o progresso. Foi escrito a partir da análise de 04/12/2026 e atualizado a cada etapa. Para preparar o ambiente e seguir as convenções, veja [DESENVOLVIMENTO.md](DESENVOLVIMENTO.md).

## Contexto

- Projeto: ReaDo, clone local-first do Todoist ( Electron 45 + React 19 + TypeScript + SQLite/Drizzle + Zustand; Vitest em node; Playwright só no app empacotado).
- Base: v0.3.0 (tag `f75e9fe`). O HEAD `8f2c02a` só mudou docs e scripts; o `src/` é o da tag.
- Origem: a análise de 04/12/2026 listou 28 itens (5 pendências do roadmap, 5 bugs, 18 lacunas em relação ao Todoist). Três agentes de exploração varreram o código em paralelo e acharam mais problemas, alguns graves (perda de dados, travamento, segurança). Um agente de planejamento desenhou as fundações e a sequência. Os achados graves foram conferidos no código.
- Resultado esperado: tudo corrigido em 4 releases (v0.3.1 → v0.6.0). Uma etapa por item, um subitem por subitem, e cada subitem com o teste que prova a correção (T unit, T db, E2E, M7 manual).

## Decisões

Do Pedro:
- i18n completo: infraestrutura, tradução para inglês e seletor de idioma.
- Menções e colaboração ficam fora do escopo.
- Uma release por grupo, com um hotfix v0.3.1 antes.
- Tarefas P1 antigas: assistente opcional.
- macOS adiado: só há Windows disponível, e nenhum certificado.

Adotadas por padrão (recomendação do planejamento; dá para vetar na aprovação):
1. O Em breve mostra no topo as Atrasadas (recolhíveis, com "Reagendar") e o Hoje.
2. "próximos 7 dias" = de hoje até hoje+6, e `due:week` vira apelido disso. "esta semana" = semana do calendário (respeita `startOfWeek`).
3. `overdue` considera a hora, no filtro e na cor. Os grupos do Hoje continuam separados por dia.
4. A próxima data da recorrência é a primeira ocorrência depois de max(vencimento, hoje). Concluir adiantado avança um passo.
5. Uma tarefa restaurada de projeto arquivado vai para a Caixa de entrada, com a ação "Restaurar projeto".
6. Filtros salvos com `,` `/` `*` `##` passam a ter a nova semântica. Um aviso único no upgrade lista os filtros afetados.
7. Idioma: instalações existentes ficam em pt-BR; instalações novas seguem o sistema.
8. Profundidade máxima: subprojetos até 3 níveis, subtarefas até 5.
9. O painel de detalhe vira um diálogo modal lateral.
10. Duplicar tarefa ou projeto não copia comentários nem anexos.
11. Notas do Todoist (JSON) viram comentários. Reimportar pula o que já existe.
12. Excluir comentário ou lembrete mostra um toast "Desfazer". Só comentário com anexo pede confirmação.
13. Lembrete automático vem desligado; quando ligado, o padrão é 30 min.
14. Retenção: undo guarda 500 entradas ou 64 MB; atividade guarda 100 mil linhas.
15. `autoInstallOnAppQuit=false` até haver assinatura.
16. Teclas da lista:

    | Tecla | Ação |
    |---|---|
    | Enter | abrir |
    | E | editar |
    | Ctrl+Enter | concluir |
    | 1–4 | prioridade |
    | D | data |
    | M | mover |
    | Delete | excluir |
    | Espaço | selecionar |
    | Ctrl+] / Ctrl+[ | recuar / promover |
    | Shift+F10 | menu |

17. E2E no Windows só em tags. `dueTimezone` fica só informativo.

Recurso que só o Pedro pode fornecer: um export real do Todoist (CSV + JSON), para validar a ordem de prioridade do CSV (E35b).

## Regras de execução

- Um agente por vez no repositório. Cada release tem uma branch (`release/vX.Y.Z`) com um commit por etapa e uma entrada no CHANGELOG por etapa; o PR da release roda o CI. Mesclar, criar tag e publicar só com o OK do mantenedor. (A v0.5.0 saiu sem PR, por fast-forward da main, porque o token da época não podia criar PRs.)
- Migrações só aditivas (`ADD COLUMN` com NULL ou DEFAULT, `CREATE TABLE/INDEX`), com as versões reservadas abaixo e um teste que garante a sequência contínua.
- Toda coluna, tabela ou setting nova segue o checklist de propagação, que vira `.github/pull_request_template.md`:
  - **Coluna:**
    - migração (com backfill quando necessário), `schema.ts` e o mapper;
    - upserts com colunas explícitas (`tasks.ts:93-141`, `project-snapshots.ts:88-143`, `labels.ts:72-95`);
    - normalizers de payload antigo (`history-payload.ts`);
    - types, api e zod;
    - create, update, reorder, move e duplicate;
    - archive, templates e Todoist;
    - fixtures (perf, merge, builder, `scripts/capture-screenshots.mjs`), factories e ordenação do store;
    - teste de migração.
  - **Tabela:** tudo de coluna, mais o registro `TABLES` do backup, `BackupMergeSummary` e o resumo na UI e na CLI.
  - **Setting:** `AppSettings`, `DEFAULT_SETTINGS`, `getSettings`, zod e a classificação local ou portável.
- Lógica nova vai em funções puras (`lib/`, `shared/`), porque o Vitest não tem DOM. A UI é provada por E2E depois de `package:linux`.
- A partir da v0.4.0, todo texto novo de interface nasce no catálogo de i18n.

Migrações reservadas:

| v | release | conteúdo |
|---|---|---|
| 8 | 0.4.0 | `change_log`: `undoable`, `action`, `action_args`, `seq` + índices + backfill |
| 9 | 0.4.0 | `task_completions` + backfill |
| 10 | 0.4.0 | `tasks.recurrence_mode` |
| 11 | 0.4.0 | `settings.language` |
| 12 | 0.5.0 | `tasks.day_order` |
| 13 | 0.6.0 | `reminders`: `relative_minutes`, `source`, `deleted_at` |
| 14 | 0.6.0 | `comments.search_text` |
| 15 | 0.6.0 | `external_refs` (reimportação do Todoist) |
| 16 | 0.6.0 | `sections.archived_at` |
| 17 | 0.6.0 | `activity_log` |

## Releases e ordem

**v0.3.1 — hotfix** (sem migração e sem mudança no formato do backup):
1. CI em PR (E37d mínimo).
2. E4b (allowlist do updater) e E4d.
3. E29.1 (undo de etiqueta).
4. E29.2 (ciclos).
5. E29.3 (prioridade padrão).
6. Docs: E4a e E5.
7. M7 no Windows.
8. Release.

Recomendo incluir no mesmo hotfix (se quiser só os 4 bugs, estes vão para a v0.4.0):
- E27b-hotfix:
  - a rotação apaga backups manuais;
  - "Restaurar padrões" zera a pasta e desliga o backup;
  - salvar as Preferências envia tudo.
- E29.5–7 (restaurar arquivados e contêiner morto).

**v0.4.0 — bugs e lacunas do dia a dia:**
1. E37 (base de testes)
2. E4c (CSP)
3. E1
4. E9
5. E30
6. E27c1 (infra de i18n)
7. E8
8. E7
9. E29.4 e o assistente de P1
10. E6
11. Infra de UI: camadas, Dialog, Toast, Popover/Menu, `schedule`/`due`, `parseDue`/DueDatePicker, QuickAddPreview, useClock
12. E31
13. E14
14. E11
15. E12 com E23b
16. E13
17. E15
18. E32
19. E33
20. E34a
21. E35a
22. E21 (robustez)
23. E10
24. E36
25. E2 (logger, roteiro e M7)
26. Release

**v0.5.0 — publicada em 05/12/2026 com escopo reduzido** (a pedido do mantenedor):
1. E16 ✅
2. E17 ✅
3. E18 ✅
4. E39 ✅ (etapa nova: esquema de cores do original)
5. Release ✅ (M7 no Windows ainda não feito)

O restante da v0.5.0 (E22, E21a–c, E20, E19 com E24c, E34b, E35b e o passe de E36 e de acessibilidade) passou para o começo da v0.6.0, nessa ordem.

**v0.6.0 — acabamento** (começa pelo que veio da v0.5.0: E22, E21a–c, E20, E19 com E24c, E34b, E35b, passe de E36/a11y):
1. E24
2. E25
3. E28b
4. E23
5. E26
6. E27a/b
7. E28a
8. E27c2 (inglês)
9. E10 final
10. Preparo de E3
11. M7
12. Release

## Etapas

### Grupo 1 — Pendências do roadmap

**E1 — Backup e merge** (o M5 foi entregue na v0.3.0; aqui ele é endurecido) · v0.4.0
- **a.** Formato v2: `formatVersion 2` com `schemaVersion` e `appVersion`. Lê a v1 e recusa schema mais novo.
  - Dividir `backup.ts` em `backup-core` (sem Electron) e diálogos.
  - Atualizar os 3 smoke tests do `build.yml`.
  - T db: round-trip; backup real da v0.3.0; schema 999 recusado sem tocar nos dados.
- **b.** Whitelist de colunas via `PRAGMA table_info`, nomes entre aspas, INSERT pela assinatura de cada linha. Acaba o "colunas da 1ª linha" (`backup.ts:203`) e a interpolação de nomes vindos do JSON.
  - T db: linhas heterogêneas; nome de coluna malicioso é recusado.
- **c.** Booleanos viram 0/1; objeto ou array é recusado. T db.
- **d.** Pós-import, na mesma transação: backfills por `schemaVersion`, saneamento (contêiner morto, ciclos) e `foreign_key_check`.
  - T db: backup schema 7 → `task_completions` preenchida.
- **e.** Registro único `TABLES` (export, ordens, regra de merge, contador) e teste "nenhuma tabela esquecida".
- **f.** Guarda de downgrade: `user_version` > LATEST → diálogo e saída; na CLI, código 3. `VACUUM INTO` antes de migrar, guardando 3 cópias.
- **g.** Merge: filhos só entram se o pai foi inserido neste merge. Hoje ele adiciona vínculos a tarefas existentes e anexos a comentários excluídos.
  - T db: idempotência.
- **h.** Escrita atômica (`.tmp` + rename) e leitura de anexos assíncrona.
- **i.** Settings: o import preserva as chaves locais (`windowState`, `backupFolder`, `autoBackup`, `openAtLogin`, updater, atalho). Depois do commit, reaplica loginItem, backup automático e atalho.
  - E2E: o import não liga o updater.
- **j.** `normalizeText` no merge de etiquetas (Café = cafe; nada de `toLocaleLowerCase` sem locale).
- **k.** `parent_id` cíclico é recusado no import e no merge.
- **l.** Backup automático em `userData/backups/pre-import` antes de importar ou mesclar.

**E2 — M7 validação manual** · roteiro na v0.4.0; Windows a cada release
- **a.** Reescrever `docs/manual-test-matrix.md` como roteiro executável.
  - Perfis por SO.
  - Massa demo extraída de `scripts/capture-screenshots.mjs`, mais o CSV.
  - Passos com resultado esperado e evidência:
    - SmartScreen;
    - instalação limpa e upgrade v0.2 → atual;
    - tray;
    - Ctrl+Space vs IME e PowerToys;
    - notificação e AUMID;
    - badge;
    - deep links (cold start e second-instance);
    - abrir no login;
    - diálogos com acento e OneDrive;
    - HiDPI;
    - Narrador;
    - fuso;
    - updater.
  - Modelo de issue.
- **b.** Windows: executar no host deste WSL a cada release; manter uma tabela "validado em".
- **c.** macOS: registrar como bloqueado (sem Mac).
- **d.** Log em arquivo: `main/logger.ts`, em `userData/logs/main.log`, rotação de 1 MB × 3, captura `console` e exceções. Botão "Abrir pasta de logs".
  - T unit da rotação; E2E: o arquivo é criado.

**E3 — M8 assinatura** · preparo na v0.6.0; conclusão bloqueada por certificados
- **a.** macOS: entitlements versionado; identidade e notarização só por variável de ambiente.
- **b.** Windows: `signtoolOptions`/`azureSignOptions` por env. `publisherName` só quando houver assinatura; sem ela, o updater passaria a recusar updates.
- **c.** CI: tirar `CSC_IDENTITY_AUTO_DISCOVERY=false` do job inteiro; secrets só em tag; smoke condicional (`codesign`/`spctl`/`stapler`; `signtool verify /pa`).
- **d.** Reativar `autoInstallOnAppQuit` só com assinatura.
- **e.** Documentar renovação e expiração.

**E4 — M10 segurança**
- **a. PAT** (ação do mantenedor):
  - ✅ PAT exposto revogado em 05/12/2026; o `gh` passou a usar login pelo navegador (`gh auth login --web`);
  - revisar o audit log, os assets das releases contra os SHA256SUMS, tags, secrets e deploy keys;
  - devolver a pendência ao `security-audit.md` e ao MILESTONES até a revogação ser confirmada. O commit `8f2c02a` a removeu, e o repositório agora é público.
- **b. (v0.3.1) Allowlist no lugar certo.**
  - Criar `main/network-policy.ts`. O `defaultSession` bloqueia tudo.
  - A allowlist dos 4 hosts vai em `session.fromPartition('electron-updater', {cache:false})`, antes de `initUpdates`.
  - Hoje ela está em `main/index.ts:515-538`: libera o GitHub para a interface e não restringe o updater.
  - T unit; E2E: o `fetch` do renderer para `api.github.com` falha e a partition recusa `example.com`.
- **c. (v0.4.0) CSP** injetada só no build, por plugin do Vite.
  - E2E: a meta está presente e uma imagem externa gera violação.
- **d. (v0.3.1)** `autoInstallOnAppQuit=false`. E2E: só instala pelo botão.

**E5 — Menções e colaboração** · v0.3.1 (só docs)
- **a.** Registrar "fora do escopo: local-first, sem multiusuário" no MILESTONES (corrigindo a linha 46, que fala de "M5 sync") e no README.

### Grupo 2 — Bugs da primeira análise

**E6 — Filtros** · v0.4.0
- Dividir `filter.ts` em tokenize e compile, usando `shared/text`, `shared/date`, `shared/due` e `i18n/keywords`.
- **a.** "próximos 7 dias"/"next 7 days" = hoje..hoje+6; "esta semana"/"this week" pela `startOfWeek`; adicionar "next week".
  - Hoje essas frases são aceitas como válidas e retornam vazio (confirmado executando).
  - T unit em 3 fusos e com 2 inícios de semana.
- **b.** Aliases em português (hoje, amanhã, ontem, atrasadas/vencidas…). Remover `'concluida.'`.
- **c.** `due:week` passa a ter 7 dias (hoje são 8).
- **d.** `overdue` considera a hora (`isOverdue` em `shared/due.ts`), no filtro e no `dueTone`.
- **e.** Frases normalizadas só fora de aspas; aceitar `#"Meu Projeto"`, `@"x y"`, `search:"a b"`.
- **f.** Avisos para prefixo desconhecido e `@`/`#` inexistente, no FilterDialog e no cabeçalho.
- **g.** Compilar a consulta uma vez, com cache invalidado pela versão de etiquetas, projetos e seções.
  - T perf: 20 filtros.
- **h.** `normalizeText` único (hoje há 3 cópias).
- Suíte de compatibilidade com as consultas de exemplo existentes.

**E7 — Conclusões (recorrente na Produtividade)** · v0.4.0 (v9)
- **a.** Tabela `task_completions`: guarda conteúdo e prioridade, `completed_day` local, sem FK.
  - Backfill: tarefas concluídas (inclusive arquivadas e excluídas) e as entradas "Avançar recorrência" do `change_log`.
- **b.** `toggleTask` registra a conclusão nos dois ramos; reabrir remove. O undo usa `completions {added, removed}` no payload.
- **c.** Arquivar ou excluir não mexe mais nas estatísticas.
- **d.** IPC `productivity.stats` agregado em SQL e `completions.list`. A `key` do React vira `completion.id`; os pontos usam a prioridade gravada.
- **e.** A seção "Concluídas" do Hoje inclui as recorrentes concluídas hoje.
- **f.** Reabrir uma recorrente não gera entrada vazia no histórico.
- T db: recorrente concluída 2 vezes = 2 linhas; undo coerente. E2E.

**E8 — Motor de recorrência** (`shared/recurrence.ts`) · v0.4.0 (v10)
- **a.** Cálculo em "UTC flutuante". Corrige o dia errado por fuso: em SP, "seg 22h" vai para domingo; em Tóquio, segunda vai para terça (reproduzido).
- **b.** Próxima ocorrência depois de max(vencimento, hoje). Hoje, uma diária vencida em 29/11 e concluída em 04/12 vai para 30/11.
- **c.** Coluna `recurrence_mode` (`due`/`completion`). Não usar propriedade X- na RRULE: o `parseString` lança erro.
- **d.** COUNT decrementa (hoje nunca termina); UNTIL encerra. Os dois registram a conclusão.
- **e.** Dias 29–31 com `BYMONTHDAY=28..31;BYSETPOS=-1`.
- **f.** RRULE validada no zod e no `createTask`. As inválidas que já existem aparecem como "Recorrência inválida".
- **g.** Recorrência sem data → primeira ocorrência a partir de hoje.
- **h.** `dueTimezone` documentado como informativo.
- **i.** O avanço reabre subtarefas, desloca lembretes e registra a conclusão numa única `mutation`.
- T: `recurrence.test.ts` na matriz de fusos (SP, Tóquio, UTC, Nova York com DST, Kiritimati, Pago Pago) e T db do `toggleTask`.

**E9 — Histórico (change_log v2)** · v0.4.0 (v8)
- **a.** Colunas `undoable`/`action`/`action_args`/`seq`, índices e backfill dos rótulos em português para códigos. O status passa a usar `EXISTS` indexado, sem o `LIKE` no payload e sem o UPDATE que varre a tabela a cada mutação.
- **b.** `mutation(action, args, fn)` em `main/db/mutation.ts`: transação e uma entrada por ação (lote, template, importação, mover, duplicar, recuar, reparo de P1). Entrega o E24d.
- **c.** Apply transacional com `defer_foreign_keys`, sem `foreign_key_check` global.
- **d.** Entrada "veneno" é marcada como inválida e não trava o undo.
- **e.** Poda em 500 entradas ou 64 MB, sem tocar no que foi desfeito. Roda no boot e a cada 100 `seq`.
- **f.** Envelope IPC `meta.history`/`changed`/`createdLabels`. Corrige o "Refazer" desatualizado.
- **g.** `HistoryResult` com códigos, para o i18n.
- T db:
  - lote de 100 = 1 entrada;
  - falha injetada reverte tudo;
  - payload corrompido não trava;
  - 600 ações → 500;
  - custo constante com 50 mil linhas.

**E10 — Textos desatualizados** · v0.4.0 (final na v0.6.0)
- **Código:**
  - "Filtros em breve" (`selectors.ts:268-275`, código morto);
  - badge "100% offline" (`Sidebar.tsx:524-529`);
  - onboarding "Um Todoist offline…" (`MainView.tsx:1105` e `app.spec.ts:32`);
  - "Desfazer última ação de tarefa" (`shortcuts.ts:35` e `app.spec.ts:281`);
  - a busca promete encontrar por seção (`SearchDialog.tsx:151`);
  - "(M8)" nas Preferências;
  - "Ctrl + Espaço" fixo;
  - avatar "P" fixo;
  - rodapé da ajuda sobre o Esc;
  - "Cor charcoal";
  - exemplos do FilterDialog;
  - rótulo "Esta semana".
- **Docs:**
  - README, linhas 80 e 85;
  - MILESTONES, linhas 46, 62, 136/138, 221, 269, 271–285 e 292;
  - matriz manual (E2);
  - screenshots regeneradas (`npm run screenshots`) ao fim da v0.4.0 e da v0.6.0.

### Grupo 3 — Lacunas

**E11 — Menu da tarefa** · v0.4.0
- **Infra:** Menu acessível em portal (setas, Home/End, busca por letra, submenus, Esc/Tab devolvem o foco). T unit `menuNavigation`.
- **a.** Agendar rápido: Hoje, Amanhã, Fim de semana, Próxima semana, Sem data, Escolher data…
  - Passa por `normalizeDuePatch`, porque hoje enviar só `dueDate` mantém o `dueDatetime` antigo (`tasks.ts:352-361`).
- **b.** Mover (seletor com busca) → `tasks.move`, que leva os descendentes. Nunca via `updateTask`, que não os leva.
- **c.** Duplicar → `tasks.duplicate`: copia descendentes, etiquetas e lembretes relativos e coloca a cópia logo abaixo, numa única entrada de histórico.
- **d.** Copiar o link `reado://task/<id>` via IPC `desktop.copyText` (o renderer não tem clipboard).
- **e.** Adicionar acima/abaixo: `childOrder`/`parentId`/`sectionId` em `CreateTaskInput`, zod, `createTask` e `useTaskCreation`.
- **f.** Clique direito e Shift+F10/tecla Menu.
- **g. (novo)** O mesmo menu no quadro, no calendário e em Arquivados.
- T: E2E (clique direito → Amanhã; clipboard lido via `app.evaluate`) e T db.

**E12 — Reagendar** · v0.4.0
- **a.** Botão "Reagendar" no grupo Atrasadas → lote `schedule` numa única entrada, mantendo a hora.
- **b.** Arrastar entre dias no Em breve: os grupos de dia, inclusive os vazios do E23b, aceitam soltar. Hoje o arrasto entre grupos é bloqueado (`MainView.tsx:169`).
- **c.** Arrastar no calendário com dnd-kit; pelo teclado, usa o menu "Agendar".
- **d.** Botão "Data" na barra de ações em lote.
- T db e E2E.

**E13 — Recorrência e data no painel** · v0.4.0
- **a.** RecurrenceEditor: frequência, intervalo, dias, dia do mês/último/n-ésimo, término, modo, e prévia das 3 próximas datas. Substitui o selo que mostra a RRULE crua (`TaskDetailPanel.tsx:319-358`).
- **b.** `parseDue(text, {now, baseDate})`, extraído de `parser.ts:463-541`, mais o DueDatePicker: texto com prévia, atalhos, minicalendário e hora. "sem data" limpa a data.
- Esc no popover não fecha o painel (camadas, E31).
- T unit (round-trip spec↔rrule e `parseDue`) e E2E.

**E14 — Subtarefas** · v0.4.0
- **Base:**
  - `shared/tree.ts`.
  - `moveTasks`:
    - recusa ciclo e pai inativo;
    - herda projeto/seção do pai e propaga aos descendentes;
    - gera uma entrada no histórico.
  - `createTask` com `parentId` herda do pai.
- **a.** Recuar e promover: Ctrl+]/Ctrl+[, menu e arrasto horizontal (padrão de árvore do dnd-kit).
- **b.** Recolher/expandir: `collapsedTaskIds` em localStorage, podado ao carregar. "Selecionar tudo" e a navegação pulam as ocultas.
- **c. (novo)** O painel mostra a árvore completa (hoje só um nível).
- T db e E2E (Ctrl+] seguido de undo).

**E15 — Teclado** · v0.4.0
- **a.** ↑/↓ (e J/K) com roving tabindex: uma só parada de Tab por lista. Ao fechar o painel, o foco volta à linha.
- **b.** Ações na linha focada (decisão 16), ignoradas quando o evento já foi tratado, durante arrasto, com modal aberto ou em campo de texto.
- **c. (novo)** Registro único de comandos, que alimenta a paleta (navegação completa e ações da tarefa), os atalhos e a ajuda.
- T unit (ordem de navegação; conflito de teclas entre grupos) e E2E.

**E16 — Subprojetos** · v0.5.0
- **a.** Árvore na Sidebar, com recolher.
- **b.** `parentId` em `UpdateProjectInput`/`ReorderProjectItem` e `projects.move`, com checagem de ciclo e profundidade 3.
- **c.** Excluir, arquivar e restaurar em cascata; restaurar só o que foi arquivado junto.
- **d.** Favoritos continuam na lista de Projetos, e a reordenação usa a lista completa. Hoje eles somem da lista e colidem no `childOrder` (`Sidebar.tsx:227-260`).
- **e.** Seletores de projeto em árvore e breadcrumb no cabeçalho.
- T db e E2E (backup semeado com `parent_id`).

**E17 — Opções de visão** · v0.5.0 (v12)
- **a.** Ordenar e agrupar por visão (`shared/sort.ts` com Collator; `viewOptions` em settings). A alça de arrasto só aparece no modo manual.
- **b.** `day_order` no Hoje e nos dias do Em breve. Zera ao mudar a data e entra na detecção do reorder (`tasks.ts:570-587`).
- **c. (novo)** Sem arrasto nas visões de etiqueta e filtro, onde hoje ele bagunça a ordem do projeto.
- **d. (novo)** Alternar lista/quadro deixa de gerar histórico (`projects.setViewStyle`).
- T unit e E2E (reordenar no Hoje não altera o projeto).

**E18 — Etiquetas e filtros** · v0.5.0
- **a.** Favoritar etiqueta e filtro pelos menus, com seção Favoritos mista. O backend já suporta.
- **b.** `filters.reorder` e SortableFilterRow; `sortFilters` no initialize/refresh.
- T db e E2E (a ordem persiste após reiniciar).

**E19 — Comentários e textos** · v0.5.0 (v14)
- **a.** Editar comentário: `comments.update`, edição inline, marca "editado".
- **b.** Arrastar e colar anexos:
  - o preload usa `webUtils.getPathForFile` e o main emite um token;
  - imagem colada → `stageClipboardImage` (até 50 MB, TTL de 1 h);
  - `createComment` só aceita tokens.
- **c.** Busca em comentários e filtros salvos: `comments.search_text` e IPC `search.query` assíncrono com debounce.
- **d.** Markdown e links:
  - `shared/markdown.ts` gera elementos React, sem `innerHTML`.
  - `RichText` tem três modos:
    - `inline`, sem `<a>`, porque a linha da tarefa é um `<button>`;
    - `block`, com `<a>` aberto via `desktop.openExternal` (http, https, mailto);
    - `plain`.
  - Imagem vira link.
  - O E2E "bloqueia rede" passa a verificar só elementos que carregam recursos.
- T unit (strings maliciosas viram texto), T db e E2E.

**E20 — Quick add** · v0.5.0
- **a.** `/Seção`: as seções entram no contexto; não herdar `defaults.sectionId` quando o projeto muda.
- **b.** `//descrição`: exige espaço antes, para ignorar URLs.
- **c.** Lembrete `!30min`/`!1h`/`!9h`: unidade obrigatória para não colidir com `!1-4`. Depende do E21a.
- **d.** `every!`/`a cada!` → modo "a partir da conclusão".
- **e.** `até`/`until`/`por N vezes` → UNTIL/COUNT, só quando há recorrência.
- QuickAddPreview único (hoje são 3 cópias); nomes com espaço via aspas.
- T: `parser.test.ts` com casos positivos e negativos.

**E21 — Lembretes**
- **Robustez (v0.4.0)**:
  - ignorar tarefas arquivadas;
  - um resumo único para lembretes atrasados há mais de 15 min no boot ou ao voltar da suspensão;
  - com as notificações desligadas, marcar como disparados em vez de acumular;
  - guardar referências às Notification (evita o GC);
  - deslocar os lembretes e zerar `fired_at` quando a data muda ou a recorrência avança;
  - checar ao voltar da suspensão ou desbloqueio (`powerMonitor`);
  - usar `EVENTS.remindersChanged`;
  - scheduler extraído para `main/reminder-scheduler.ts`.
- **a.** Relativos (v13): `relative_minutes`, recalculado quando o vencimento muda.
- **b.** Automáticos: `autoReminderMinutes` cria e remove lembretes `source='auto'`.
- **c.** Ações Concluir/Adiar:
  - macOS: `actions`;
  - Windows: `toastXml` com `reado://reminder-action/<token>/<ação>` (token de uso único, válido por 24 h);
  - Linux: só o clique.
- T unit com relógio falso, T db, E2E (Notification mockada) e M7.

**E22 — Sintaxe de filtros** · v0.5.0
- **a.** `due before/after`, `vence antes/depois`, `created before/after`, via `parseDue`.
- **b.** `##Projeto` incluindo subprojetos.
- **c.** `/Seção`: `FilterContext.sections` nos 3 chamadores (Sidebar, FilterDialog, selectors).
- **d.** `no labels` / `sem etiqueta`.
- **e.** Curingas `*` em `@`, `#` e `/`.
- **Extras:**
  - vírgula separa a consulta em grupos;
  - `sem hora`, `sem prioridade`, `próximos N dias`;
  - aviso no upgrade para filtros salvos afetados.
- T unit em pt e en, e E2E.

**E23 — Calendário e Em breve** · v0.6.0 (b na v0.4.0)
- **a.** Visão semanal, com o modo escolhido persistido.
- **b.** Em breve contínuo de 14 dias, com "Adicionar tarefa" por dia já com a data do grupo.
- **c.** "+N mais" abre a lista do dia (hoje abre a 4ª tarefa).
- **d.** Grade acessível: grid/gridcell, rótulos e navegação por teclado.
- **e.** Criar tarefa direto num dia.
- **f.** Atrasadas e Hoje no topo do Em breve.
- **g.** Títulos como "Amanhã · 5 dez"; `withYear` respeitado (`format.ts:63-66`). Criar `format.test.ts`.

**E24 — Desfazer** · v0.6.0 (c na v0.5.0)
- **a.** Seções: criar, renomear, reordenar e excluir junto com as tarefas.
- **b.** Filtros: criar, editar, excluir, reordenar e favoritar.
- **c.** Comentários: excluir não apaga o arquivo do disco na hora; limpeza no boot após 30 dias.
- **d.** Lote: entregue no E9.
- **Extras:** lembretes (exclusão lógica) e templates; toast "Desfazer"; confirmação só para comentário com anexo.
- T db por entidade e E2E.

**E25 — Seções e projetos** · v0.6.0
- **a.** Arquivar seção (v16), com timestamp comum à seção e às tarefas; `ArchiveSnapshot.sections`.
- **b.** Mover seção para outro projeto com tarefas e descendentes, numa única entrada.
- **c.** Duplicar projeto remapeando os IDs, sem comentários.
- **d.** Atividade:
  - `activity_log` (v17), derivada no fechamento de cada `mutation`;
  - visão "Atividade" paginada e com filtros;
  - deep link.
- T db e E2E.

**E26 — Produtividade** · v0.6.0
- **a.** Metas diária e semanal com progresso; exibir `completedToday`; "esta semana" do calendário nos cards.
- **b.** Férias e dias de folga (`vacationPeriods`, `daysOff`) sem quebrar a sequência; laço limitado.
- T unit e E2E.

**E27 — Preferências**
- **a. (v0.6.0) Atalho global configurável.**
  - `quickAddShortcut` e gravador de atalho (`lib/accelerator.ts`).
  - `applyShortcut` devolve `{ok, active, error}`.
  - A UI mostra o atalho efetivo e o fallback (hoje fixo em Ctrl+Space, `main/index.ts:344-363`).
- **b. Backup automático.**
  - **Hotfix:**
    - a rotação só apaga os automáticos (hoje a regex `^ReaDo-backup-.*\.json$` também apaga os manuais);
    - "Restaurar padrões" preserva a pasta e o backup automático;
    - as Preferências salvam só o que mudou.
  - **v0.6.0:**
    - intervalo e retenção configuráveis;
    - timers reiniciados ao mudar;
    - pular o backup quando nada mudou.
- **c1. (v0.4.0) Infra de i18n.**
  - `shared/i18n`: pt-BR como fonte; en parcial.
  - `t()` com plural.
  - Formatadores por locale.
  - Palavras-chave em pt e en sempre ativas.
  - Setting `language` (v11).
  - `AppError` com códigos.
  - O main traduz tray, menus, notificações, diálogos e CLI.
  - `READO_LANGUAGE` no E2E.
  - Ratchet `scripts/check-i18n.mjs` no CI, com `@babel/parser`, porque o TypeScript 7 não tem API.
  - Inventário: cerca de 640 ocorrências, 425 strings únicas, em 51 arquivos.
- **c2. (v0.6.0)** Tradução completa para inglês, seletor de idioma e smoke E2E em inglês.

**E28 — Desktop** · v0.6.0
- **a.** Contador no Windows: `setOverlayIcon` com selo desenhado no renderer (1–9, 9+). M7.
- **b.** Deep links:
  - `shared/deeplink.ts` com `filter`, `productivity`, `archive`, `activity`, `search`, `add` e `reminder-action`;
  - destino inexistente mostra um toast.
  - T unit e E2E second-instance.

### Grupo 4 — Achados novos da exploração

**E29 — Integridade de dados** · v0.3.1 (exceto o 4)
1. **Undo de etiqueta apagava vínculos.**
   - `updateLabel`/`reorderLabels` gravam `taskIds: []`, e o restore apaga todos os vínculos.
   - Correção:
     - update e reorder não mexem em vínculos;
     - `planHistory` ignora `taskIds` nessas ações, o que protege as entradas antigas;
     - o restore só mexe em vínculos em create/delete.
   - T: payload legado, T db e E2E com tarefa vinculada.
2. **Ciclos travam o app:** as CTEs com `UNION ALL` (`tasks.ts:64-69, 496-503, 677-685`) passam a usar `UNION`; `updateTask` recusa um descendente como pai.
   - T db: A→B→A não trava.
3. **Prioridade padrão P4** em `createTask`, `toTask` e no schema do drizzle.
   - Hoje toda tarefa sem prioridade nasce P1, com bandeira vermelha; `p1` casa com tudo e o karma fica inflado.
   - T db.
4. **(v0.4.0) Undo de "Criar projeto"** apaga só o bundle. Hoje apaga toda tarefa com aquele `project_id`.
5. **Restaurar projeto** traz só as tarefas arquivadas junto (mesmo `archived_at`). **5b:** o mesmo vale para os descendentes ao restaurar uma tarefa.
6. **Tarefa restaurada de projeto arquivado** vai para a Caixa de entrada, com a ação "Restaurar projeto". Hoje fica invisível.
7. **Contêiner morto no undo:** seção excluída vira NULL; projeto excluído ou arquivado vira Caixa de entrada.
- **Assistente de P1 (v0.4.0, depois do E9):**
  - lista as P1 sem edição de prioridade registrada no `change_log` (depois de importar um backup, o histórico some e todas aparecem);
  - permite seleção individual;
  - converte para P4 numa única entrada desfazível;
  - sugere fazer backup antes.

**E30 — Transações e validação** · v0.4.0
- **a.** `mutation()` em todo módulo que escreve: projects, sections, labels, filters, reminders, comments, toggle/delete/reorder, archive, bulk, templates e Todoist.
  - T db: uma falha no meio não deixa resto.
- **b.** Zod estrito:
  - `z.iso.datetime` em `dueDatetime`/`remindAt`;
  - `validateRRule`;
  - cor restrita à paleta;
  - limites de tamanho;
  - mapa de erros com códigos.
- **c.** Interpolação de colunas: coberta pelo E1b.
- **d.** Anexos só por token emitido pelo main. Hoje o main aceita qualquer caminho (`validation.ts:68-75`).
- **e.** `AppError` com códigos. Hoje o lote compara a mensagem em português (`tasks.ts:655-658`).

**E31 — Painel, diálogos e foco** · v0.4.0
- **Infra:**
  - pilha de camadas (`lib/layers.ts` + `useLayer`) com um único listener de Esc;
  - `Dialog.tsx`: portal, `aria-modal`, `useId`, trap, `inert`, devolução de foco;
  - Toast em fila.
- **a.** Esc no título descarta a edição sem fechar o painel. Hoje ele grava a edição.
- **b.** Fechar com Esc ou clicando no fundo salva as edições (`flushPanelEdits`). Hoje elas se perdem.
- **c.** Com modal ou popover aberto, ficam bloqueados os atalhos de tecla única e o Ctrl+Z. Hoje `i` descarta o rascunho das Preferências.
- **d.** Esc fecha só o diálogo do topo (Confirm sobre Preferências/Template).
- **e.** Trap e `inert` nos 13 diálogos; o painel vira diálogo e recebe o foco.
- **f.** Rótulos com `htmlFor`, `aria-haspopup` no menu da seção, `aria-expanded` no recolher.
- **g.** ConfirmDialog com `useId` e `aria-describedby`.
- **h.** Toast com "Desfazer" (`expectedSeq`) e `role=alert` para erros.
- **i.** Anúncios do dnd-kit em pt/en pelo catálogo (hoje em inglês).
- T: E2E por subitem e axe.

**E32 — Consistência entre store e visões** · v0.4.0
1. Etiqueta criada pelo quick add ou pelo painel entra no store (`meta.createdLabels`).
2. A seção padrão só vale se o projeto final for o padrão. Hoje, com `#Outro`, a tarefa "vaza" com a seção errada e some.
3. Refazer correto (`meta.history`).
4. Filtros ordenados no initialize/refresh.
5. Tarefa criada no Em breve nasce com a data do grupo. Num filtro, recebe os padrões da consulta, ou um toast "Criada na Caixa de entrada · Abrir".
6. Alternar lista/quadro fora do undo (E17d).
7. Um `useClock` único (hoje há três `useNow`).
8. Concluídas: "50 de N" com "Mostrar mais".
9. Busca: o nome sintético "Caixa de entrada" não pontua como texto da tarefa.
10. "Restaurar padrões": hotfix (E27b).
11. A hora do comentário respeita 12/24 h.
12. Esc sai do modo de seleção.
13. `dueString` zerado ao mudar a data (`normalizeDuePatch`).
14. O undo grava `updated_at` = agora.
15. Recorrente reabre as subtarefas (E8i).
16. Código morto: `taskLabels` no snapshot, `countOpenTasksByProject/ByLabel`, `listTasksByIds`, `useAutoFocus(false)`.
17. **(novo)** "Concluídas" aceita seleção.
18. **(novo)** O painel deixa de criar `new Date()` a cada render.

**E33 — Precisão do parser** · v0.4.0
- **Fronteiras de palavra Unicode** no lugar de `\b`. Hoje "toda terça" e "depois de amanhã" quebram.
- **Recorrência só com marcador explícito:** "viagem de 2 semanas" deixa de ser recorrência.
- **Hora só em forma explícita:** "Lavar as 2 toalhas" e "2h de leitura" deixam de virar hora.
- **Formas que faltam:** plurais ("todas as segundas") e "próximo/no/neste sábado".
- **chrono filtrado:**
  - rejeitar "café da manhã", "à noite", "Ter paciência" e "1/2";
  - usar a hora do chrono quando ela for certa ("amanhã ao meio-dia").
- **Projetos e etiquetas:**
  - `#42` não cria projeto;
  - aspas para nomes com espaço;
  - `@cafe` encontra "café" (`normalizeText` também em `findLabelByName`).
- **"todo mês dia 31"** via BYSETPOS.
- **Data base:** um composer com data padrão e "às 15h" usa a data padrão (`baseDate`), não hoje.
- T: tabela de casos positivos e negativos em `parser.test.ts`, em 3 fusos.

**E34 — Quadro e seções**
- **a. (v0.4.0)** Card solto vai para o fim da coluna (hoje vai para o topo, `BoardView.tsx:90`); contagem de subtarefas por mapa (hoje O(n²)); `aria-label` na bandeira.
- **b. (v0.5.0)** dnd-kit por coluna e entre colunas, com teclado; seções ordenáveis pelo teclado; renderização progressiva.
- T: E2E e perf com 2 mil cartões.

**E35 — Importação do Todoist**
- **a. (v0.4.0) Robustez:**
  - uma `mutation` só: atômica e com um único undo;
  - `due.date` com hora é separado em data e hora;
  - fim do `new Date(text)` ("Dec 10" vira 2001);
  - recorrência do CSV via `parseDue`, ou aviso;
  - pular `is_deleted`/`is_archived`, com contagem;
  - Map no lugar do O(n²);
  - remover o ramo morto.
- **b. (v0.5.0) Novos mapeamentos:**
  - `parent_id` de projetos e `inbox_project`;
  - favoritos, `view_style`, `collapsed`;
  - `due.string` e `every!`;
  - `day_order`;
  - concluídas → `task_completions`;
  - notas → comentários;
  - lembretes e filtros;
  - etiquetas com cor, ordem e favorito;
  - `deadline` e `duration` geram aviso;
  - reimportar não duplica (`external_refs`, v15);
  - validar a prioridade do CSV com um export real.
- Criar `fixtures/todoist-sync-sample.json`. Não alterar o CSV do smoke test.

**E39 — Esquema de cores igual ao original** · v0.5.0 (decidido pelo Pedro em 05/12/2026: paleta oficial atual; valores conferidos no Todoist instalado)

Fonte: Todoist desktop 9.37.0 instalado no Windows (`%LOCALAPPDATA%\Programs\todoist`). O `app.asar` é só a casca Electron (REA, evidência `ev_e45b371b…`), que carrega `app.todoist.com`; a interface vem do cache do service worker em `AppData\Roaming\Todoist`. Lidos de lá os tokens dos temas claro e escuro e o código que liga cada nome de cor a um token. Só valores de cor foram copiados, nada de código nem de ativos.
- **Achados:**
  - cada cor tem `tint` (ícones e texto: ícone de projeto, etiqueta, filtro e amostra do seletor) e `fill` (áreas: barras da produtividade, fundo de etiqueta, calendário). Os hex da documentação da API misturam os dois;
  - no tema escuro várias cores usam uma variante mais clara (berry #d62b6f, blue #5c91ff, grape #8758ce, taupe #e3ad82…);
  - prioridades: claro #d1453b/#eb8909/#246fe0/#999, escuro #ff7066/#ff9a13/#5297ff/#a9a9a9;
  - datas: atrasada #d1453b/#ff7066, hoje #058527/#25b84c, amanhã #ad6200/#ff9a14, até 7 dias corridos #692ec2/#a970ff, depois cinza (regra do original: diferença em dias de calendário ≤ 7);
  - os ícones de Hoje e Em breve só ficam verde e roxo no tema "old school"; no padrão usam a cor de destaque;
  - superfícies: barra lateral #fcfaf8/#262626, hover #f2efed/#322f2a, selecionado #ffefe5/#472525, texto escuro #fff.
- **Feito** (a–h): paleta oficial com apelidos para os nomes antigos (olive, mint, sky, purple, pink→salmon, peach→orange), sem migração; validação grava o nome oficial; seletor com as 20 cores e nome no `title`; importação por nome, grafia e id 30–49; tokens `--color-*` gerados de `@shared/palette` (injetados no `<head>`), `--priority-1…4` e `--date-*` por tema; `dueTone` com `tomorrow` e `nextWeek`; 27 `#fff` → `--accent-contrast`.
- **Diferença mantida de propósito:** a superfície principal no escuro continua #282828 (no original é #1f1f1f com diálogos em #282828): trocar exige revisão visual de cada diálogo; fica para o passe de a11y.
- **Contraste:** 3 cores ficam abaixo de 3:1 no claro (olive_green, salmon, grey) e 1 no escuro (violet), exatamente como no original; o teste fixa essa lista. P2 e P4 como ícone também ficam abaixo de 3:1, igual ao original e ao ReaDo de antes.

**E36 — Desempenho com 10 mil tarefas** · v0.4.0, com um passe a cada release
- **a.** Seleção em `Set`.
- **b.** Contagens numa única passada (`computeCounts` por dia).
- **c.** `React.memo(TaskRow)` com mapas por id.
- **d.** Contagem dos filtros com cache.
- **e.** Reorder, move e bulk devolvem só o que mudou (hoje devolvem as 10 mil, `tasks.ts:604`).
- **f.** Snapshot sem `taskLabels`.
- **g.** Busca com debounce.
- **h.** Perf-fixture rica:
  - conteúdo: projetos aninhados, seções, etiquetas, 20 filtros, datas de −30 a +60 dias, recorrentes, 2 mil comentários, 5 mil conclusões e 500 lembretes;
  - orçamentos:

    | Operação | Limite |
    |---|---|
    | toggle | < 150 ms |
    | lote de 500 | < 1,5 s |
    | contagens | < 50 ms |
    | estatísticas | < 200 ms |
    | troca de visão | < 300 ms |

**E37 — Testes e CI** · parte na v0.3.1, completo na v0.4.0
- **a.** Vitest com TZ fixo (America/Sao_Paulo) e projeto `unit-tz` (Tóquio, UTC, Nova York).
- **b.** Factories compartilhadas (`src/test/factories.ts`, `clock.ts`) no lugar das 5 cópias.
- **c.** `format.test.ts`.
- **d.** CI em `pull_request` (`ci.yml`):
  - typecheck, unit, unit-tz, db, audit, i18n, `package:linux`, E2E e a11y;
  - no Windows, unit e db.
- **e.** Projeto `db`:
  - devDependency `better-sqlite3-node` (alias npm no ABI do Node), porque o `install-app-deps` recompila o original para o Electron;
  - `withTestDb()`;
  - mock de electron;
  - fixture de DB v7.
- **f.** axe automatizado (`@axe-core/playwright`), bloqueando violações serious/critical, nos temas claro e escuro.
- **g.** Helpers de E2E (`openTaskMenu`, `schedule`, `openPanel`, `expectToast`, `withLanguage`) e um builder de backup v2 que substitui as fixtures de merge e de perf.
- **h.** O `audit-offline` ignora comentários, varre `out/main` e `out/preload` e verifica que só `updates.ts` importa o updater.
- **i.** Subconjunto de E2E no Windows em tags.
- **j.** `check-i18n` (E27c1).
- **k.** Teste de migração v7 → LATEST.
- **l.** Teste "nenhuma tabela esquecida".
- **m.** Perf-fixture rica (E36h).

## Verificação

Gate de cada release (tudo verde antes de criar a tag):
1. `npm run typecheck`, `npm test` (unit, unit-tz, db), `npm run audit:offline` e `node scripts/check-i18n.mjs`.
2. `npm run package:linux && npm run test:e2e` (inclui a11y), e `npm run test:perf` dentro dos orçamentos.
3. Upgrade: backups reais da v0.1/v0.2/v0.3 e o banco da versão anterior migram sem perda (T db e smoke da CLI nos 3 SOs).
4. M7 no Windows, seguindo o roteiro do E2.
5. Notas de release, CHANGELOG, SHA256SUMS e `latest*.yml`; screenshots quando a UI mudar.

Prova específica do hotfix v0.3.1:
- editar uma etiqueta vinculada e desfazer mantém o vínculo;
- A→B→A não trava;
- tarefa nova sem prioridade nasce P4;
- o renderer não alcança `api.github.com`, e "Verificar atualizações" continua funcionando no Windows;
- backups manuais são preservados.

## Arquivos críticos

- **Main:**
  - `src/main/db/database.ts`
  - `src/main/db/helpers.ts`, mais o novo `src/main/db/mutation.ts`
  - `src/main/history.ts`, `src/main/history-payload.ts`
  - `src/main/db/{tasks,labels,backup,archive,reminders}.ts`
  - `src/main/index.ts` (rede, lembretes, deep links, atalho)
  - `src/main/updates.ts`
- **Shared:**
  - `src/shared/parser.ts`
  - novos: `src/shared/{recurrence,due,text,tree,markdown,deeplink}.ts` e `src/shared/i18n/`
- **Renderer:**
  - `src/renderer/src/lib/filter.ts`, `src/renderer/src/store/appStore.ts`
  - `src/renderer/src/components/{MainView,TaskRow,TaskDetailPanel,Sidebar,CalendarView,BoardView,PreferencesDialog}.tsx`
- **CI e E2E:**
  - `.github/workflows/build.yml`, mais o novo `ci.yml`
  - `e2e/app.spec.ts`, `e2e/helpers.ts`

---

## Progresso da execução (atualizado a cada etapa)

v0.3.1 (hotfix):
- [x] E37d mínimo (ci.yml), E4b, E4d, E29.1, E29.2, E29.3, E27b-hotfix, E29.5/5b/6/7, docs E4a/E5, versão 0.3.1, CHANGELOG, notas — commits b89867d, 83346bd, ce5803f, c0091dd.
- [x] PR #2 aberto; CI do PR verde (77 unit, 21 E2E); build.yml manual na branch verde nos 3 SOs (run 47470676688).
- [x] Publicada em 05/12/2026 com OK do Pedro: PR #2 mesclado (fc0a518), tag v0.3.1, build da tag 47513867743, release com 10 arquivos + SHA256SUMS. M7 no Windows: só teste rápido (registrado em docs/manual-test-matrix.md).
- [x] E4a: PAT revogado e `gh auth login --web` (05/12/2026); falta a revisão pós-revogação.

v0.4.0 (branch `release/v0.4.0`, um commit por etapa, PR único em rascunho):
- [x] E37 base: a (5 fusos), b (fábricas/relógio em src/shared/testing), c (format.test), e (SQLite real em memória: better-sqlite3 13 é N-API e carrega no Node — sem alias), h (audit-offline). Achado: archiveTasks regravava archived_at de subtarefas já arquivadas → corrigido e portado ao hotfix (PR #2, commits 607e0be/ce9801d). Pendentes do E37 para depois: d completo, f (axe, com E31), g (helpers/builder, com E1), i, j (com E27c1), k/l (com E1/E9), m (com E36).
- [x] E4c CSP (plugin Vite só no build; E2E de violação img-src) — f3e4dad
- [x] E1 backup v2 — 5639b56 (backup-core.ts testável; TABLES; RowWriter; formato 2 + schemaVersion; backfills por schemaVersion; ciclos; saneamento; settings locais; merge só filhos de tarefas inseridas; cópia pre-import; NewerSchemaError → exit 3; VACUUM INTO pre-migration; normalizeText em src/shared/text.ts). Leitura assíncrona de anexos (E1h) não feita — mantida síncrona.
- [x] E9 histórico — 35247f8 (migração v8: seq/undoable/action/action_args + índices + backfill; helpers.logChange/mutation()/pruneHistory; history.ts transacional c/ defer_foreign_keys, batch, entrada inválida descartada; evento history:status-changed em todo IPC; bulkTasks e template = 1 passo (E24d)). PR #3 em rascunho (base hotfix/v0.3.1).
- [x] E30 — (a) registerWrite→atomic() em todo IPC de escrita; (b) zod estrito c/ @shared/palette e @shared/recurrence.rruleProblem; (d) anexos por token (src/main/attachment-staging.ts); (e) AppError em @shared/errors + ApiResult.code. Também: renderer usa @shared/palette (pink).
- [x] E27c1 i18n infra — src/shared/i18n (pt-BR fonte, en parcial, createTranslator, resolveLanguage), setting language (padrão pt-BR, SEM migração; migração/“system” p/ instalações novas fica para E27c2), READO_LANGUAGE, main/i18n.ts, renderer lib/i18n.ts + lib/useT.ts, check-i18n ratchet (baseline 360) no CI. REGRA: texto novo de UI vai ao catálogo; arquivo tocado → migrar textos e rodar `node scripts/check-i18n.mjs --update`.
- [x] E8 recorrência — src/shared/recurrence.ts (nextOccurrence flutuante, modo completion, COUNT/UNTIL, monthlyDayRule BYSETPOS, firstOccurrenceOnOrAfter); MIGRAÇÃO v9 = tasks.recurrence_mode (renumerado: v8 change_log, v9 recurrence_mode; próximas seguem a ordem real); toggleTask reabre subtarefas e desloca lembretes. E8f (UI “Recorrência inválida”) fica com E13; E8h documentado (dueTimezone informativo).
- [x] E7 conclusões — MIGRAÇÃO v10 = task_completions (sem FK) + backfill em 2 partes: tarefas concluídas (idempotente por tarefa+instante; roda também em import/merge de backup antigo) e avanços do change_log (SÓ dentro da migração, para não duplicar no merge). toggleTask grava/remove; payload `completions {added, removed}`; entradas antigas derivam a linha pelos ids determinísticos (task:<id>:<completed_at>, log:<entrada>). productivity:stats agregado em SQL; `completions.list` dispensado (o histórico de 30 dias vem em stats.recent). Hoje mostra as recorrentes concluídas hoje. ProductivityView migrada para o catálogo (baseline i18n 347). Resumo do merge na UI/CLI segue só com as entidades principais.
- [x] E29.4 + assistente de P1 — 7eff0c0. softDeleteProjectBundles (só o bundle; sobras → Caixa de entrada; seções fora do bundle ficam com o projeto). MIGRAÇÃO v11 = sem DDL; backfill grava setting `priorityReviewCutoff` se ausente (upgrade, banco novo, restore de backup < v11; merge mantém o local). IPC tasks:priority-review / tasks:reset-priorities (ação task.priorityReview, 1 passo). PriorityReviewDialog em Preferências › Dados (pré-marcado; sugere backup). Mini-E31d: Esc/foco das Preferências pausam com diálogo filho aberto. Karma de conclusões antigas NÃO é reescrito (registro guarda a prioridade da época).
- [x] E6 filtros — tokenize/parse/compile/run; @shared/i18n/keywords (pt+en); @shared/due (taskDueDateKey, isOverdue c/ hora; dueTone usa); avisos como códigos (catálogo filters.issues) no FilterDialog e no cabeçalho; cache compileFilter por consulta + identidade de labels/projects (seções entram com E22c); contagens da Sidebar memoizadas; normalizeText único. Sem `7 dias`/`7 days` soltos (capturariam texto). Aviso de upgrade de filtros fica com E22.
- [x] Infra de UI (próxima migração livre: v12). Em partes:
  - [x] 1/6 useClock (lib/clock.ts) + fila de toasts (lib/toasts.ts, ação opcional, erro = alert) + camadas (lib/layers.ts, Esc único instalado no boot, #root inert, atalhos bloqueados com modal/popover) + Dialog.tsx (ConfirmDialog e assistente de P1 já usam) — 4b694bc. Os outros diálogos migram no E31. useFocusTrap devolve o foco com setTimeout(0) (o diálogo de baixo ainda está inert no cleanup).
  - [x] 2/6 Menu (portal, setas/Home/End/letra, submenus = camada própria, Tab/Esc devolvem foco) + Popover + lib/menuNavigation + lib/popoverPosition; menus de projeto/etiqueta/filtro/seção do MainView migrados. PENDENTE p/ E31: EditProjectDialog (e demais) sem devolução de foco — recolocar no E2E 'menu do projeto' a asserção de foco no gatilho após fechar o diálogo.
  - [x] 3/6 @shared/due normalizeDuePatch (só o dia mantém a hora; data nova descarta dueString; main updateTask usa) + @shared/schedule quickScheduleDate (fim de semana = próximo sábado; próxima semana = 1º dia da semana seguinte conforme startOfWeek).
  - [x] 4/6 parseDue (baseDate, "sem data" limpa; no quick add segue título) + lib/calendarGrid + DueDatePicker (Popover; texto c/ prévia, atalhos, grade c/ setas/PageUp/PageDown, hora) — JÁ ADOTADO no painel (E13b entregue aqui; E13 fica com RecurrenceEditor + E8f).
  - [x] 5/6 QuickAddPreview único (diálogo, janela rápida e composer) + CHANGELOG da infra. (6/6 = useClock, entregue na 1/6.)
- [x] E31 painel, diálogos e foco — ef24c4a (12 diálogos no Dialog, htmlFor/useId, aria-expanded), 5fd80f3 (painel = Dialog lateral modal; Esc no campo descarta; fechar salva; foco volta à linha; toasts em portal; Esc global removido), 10c804c (toast Desfazer c/ expectedSeq → 'history.stale'; undoSeq no status), 888656b (anúncios dnd pt/en), + axe E37f (@axe-core/playwright 4.14.1, legacy mode; 0 violações nas 5 telas × 2 temas).
- [x] E14 subtarefas — 4611c5b (main: task-tree.ts regras pai ativo/ciclo/5 níveis; moveTasks/tasks:move 1 passo; create herda contêiner; update leva subárvore e destaca subtarefa movida; bulk move via moveTasks), + renderer (lib/taskTree; linhas achatadas c/ profundidade; arrasto em árvore só em projeto/Caixa de entrada; Ctrl+]/[ na linha focada; recolher em localStorage podado; painel c/ árvore). Itens "Recuar/Promover" no menu da tarefa ficam p/ o E11 (menu reconstruído).
- [x] E11 menu da tarefa — TaskMenu (agendar/prioridade submenus, Mover p/ MoveTaskDialog c/ busca, Recuar/Promover, Duplicar, Copiar link, Adicionar acima/abaixo, Arquivar, Excluir); clique direito/Shift+F10/Menu; quadro e calendário via TaskMenuArea; Arquivados c/ Restaurar/Excluir. Main: duplicateTask, childOrder no create, desktop.copyText. LIÇÃO: montar menus/diálogos por linha só quando usados (perf 10k).
- [x] E12 + E23b — bulk 'schedule' (task.schedule, mantém hora); ViewGroup.dueDate/kind; Em breve 14 dias contínuos a partir de amanhã (+ datas posteriores c/ tarefas) com "Adicionar tarefa" por dia; soltar em outro dia reagenda; Reagendar nas Atrasadas; "Data" no lote; calendário com dnd-kit (pointer; teclado via menu). E23f (Atrasadas/Hoje no topo do Em breve) segue p/ v0.6.0.
- [x] E13 — @shared/recurrence-spec (spec↔RRULE, descrição, prévia) + RecurrenceEditor (Popover) + campo "Repetir" no painel; E8f (Recorrência inválida) entregue. (E13b DueDatePicker já veio na infra.)
- [x] E15 teclado — lib/commands.ts (registro único + conflitos), roving tabindex, ↑↓/JK/Home/End, teclas da decisão 16 na linha, paleta c/ navegação completa e ações da tarefa focada (requestRowAction). src/renderer/src/lib/shortcuts.ts ficou sem uso (pode ser removido).
- [x] E32 — 1,2,5,8,9,11,12,14,16,17 nesta etapa; 3,7,10,13,15,18 já vinham de etapas anteriores; 4 já ok (main ordena filtros); 6 (lista/quadro fora do undo) fica com E17d (v0.5.0).
- [x] E33 parser — words() Unicode; recorrência só c/ marcador (listas de dias, "de N em N"); hora explícita e extraída depois das datas; "dia 15"; "até/para" sai junto; chrono só c/ dia/dia da semana certo; #42; aspas; findLabelByName c/ normalizeText. Testes de sondagem viraram testes reais (chrono-quirks, chrono-weekdays).
- [x] E34a quadro — drop via tasks.move (fim da coluna, subtarefas, 1 passo); contagens/etiquetas por mapa; colunas = regiões; bandeira c/ rótulo; quadro no axe. Perf c/ 2 mil cartões fica com E34b (renderização progressiva). Recuar/Promover seguem só nas listas (decisão do E11).
- [x] E35a Todoist — mutation('todoist.import') (1 transação, 1 passo); núcleo em main/todoist-import-core.ts; parseTodoistDueValue (data/flutuante/instante); DATE do CSV e due.string recorrente via parseDue; skipped {completed, deleted, archived}; avisos como códigos + relatório nas Preferências + CLI via mainT; AppError todoist.*; aceita lista da API REST; profundidade iterativa e >5 níveis com aviso; fixtures/todoist-sync-sample.json. LIMITAÇÃO conhecida: seção criada pela importação não sai no Desfazer (seções não são desfazíveis até o E24a); fica presa ao projeto excluído, invisível, e volta no Refazer.
- [x] E21 robustez — reminder-scheduler.ts (puro) + reminder-notifications.ts (Electron); resumo >15 min e >3 simultâneos; desligado = marca; referências vivas; powerMonitor; remindersChanged → painel; arquivadas fora; shiftReminders no updateTask/lote c/ before/after no payload (corrige undo do E8i); check imediato ao criar lembrete. 21a–c (relativos/automáticos/ações) seguem p/ v0.5.0.
- [x] E10 textos (v0.4.0) — onboarding sem a marca, selo “Local”, atalho global efetivo nas Preferências (IPC desktop:quick-add-shortcut), sem “(M8)”, fallback “Filtros em breve”, card “Últimos 7 dias”, nomes de cores, avatar sem “P”, dica da busca; README/MILESTONES. Screenshots ficam para o passo de release. lib/shortcuts.ts segue sem uso.
- [x] E36 desempenho — montagem em fatias (60 + 80/transição), TaskChanges em move/reorder/bulk, nós estáveis + memo(SortableTask), seleção em Set, computeCounts, busca c/ useDeferredValue, formatadores fixos; fixture rico (formato 2) e orçamentos medidos dentro da página: concluir ~70 ms, visões ~30–40 ms, estatísticas < 70 ms, lote 500 ~400 ms, busca ~26 ms. Filtros: 20 × 10k ≈ 6 ms (sem cache extra). Undo segue com refresh completo (~260 ms). Perf do quadro c/ 2 mil cartões fica no E34b.
- [x] E2 (v0.4.0) — logger.ts (logs/main.log, 1 MB × 3, console + erros), botão Registros do app, roteiro M7 em docs/manual-test-matrix.md (15 grupos, Validado em, modelo de issue), --demo-backup no script de capturas. M7 no Windows = Pedro.
- [x] Preparo da release v0.4.0 — 14f94c1 (versão 0.4.0, docs/release-notes-v0.4.0.md, capturas, README) + 8145c9a (E37d: job Windows no ci.yml; teste do backup com path.join). Build 3 SOs verde (run 47494353952; a 1ª tentativa 47493813309 falhou no Windows pelo teste e no macOS por binding opcional não baixado — passou ao rodar de novo). CI do PR verde em Linux e Windows (47494359739).
- [x] v0.4.0 publicada em 05/12/2026 com OK do Pedro: E2E locais 47/47 (v0.4.0) e 21/21 (v0.3.1, uma cópia de trabalho com node_modules em symlink empacota um app que não abre janela); PR #3 rebaseado para main via REST (`gh pr edit` quebra com Projects classic), mesclado (a4e3593), tag v0.4.0, build 47514679069, release Latest com 10 arquivos + SHA256SUMS (digests do GitHub conferidos). PR #4 = checksums em docs/. Script de release: `scripts/publish-release.sh`.
- [x] PAT revogado e `gh auth login --web` (05/12/2026). Roteiro M7 completo no Windows segue pendente.
- [ ] Próximo: v0.5.0 (E16, E17, E18, E22, E21a–c, E20, E19+E24c, E34b, E35b — precisa do export real do Todoist —, passe E36/a11y, M7, release).

### v0.5.0 (branch `release/v0.5.0`)
- [x] E16 subprojetos — b325d57. @shared/project-tree (buildProjectRows, effectiveParents tolerante a ciclo/pai ausente, projectMoveProblem, parentCandidates, indentedName); main: assertProjectParent em create/update/reorder (reorder valida a árvore final antes de gravar; ReorderProjectItem.parentId), projectSubtreeIds (CTE), delete/archive em cascata num passo, restore só do co-arquivado e subprojeto com pai inativo volta à raiz; ação de histórico 'project.move' (history-payload aceita 'move'); Sidebar em árvore (recolher em localStorage 'reado.collapsedProjects', arrasto lateral com projectDrop genérico, prévia de nível durante o arraste, favoritos também na árvore) e textos no catálogo (i18n 265→229); EditProjectDialog com "Projeto pai" e modo criar; menu "Adicionar subprojeto"; breadcrumb; seletores em árvore (painel, lote, Mover para com kind/depth). E2E novo de subprojetos (12/12 estável). LIÇÕES: dnd-kit engole cliques por 50 ms após um arraste (esperar 150 ms no E2E antes de clicar); no WSLg o deslocamento horizontal do arraste não bate com os px do Playwright — testar nível pelo limite (pai recolhido), não por px exatos.
- [x] docs PAT revogado (M10) — 3f0b651 (revogação confirmada pelo Pedro em 05/12; falta revisão pós-revogação com login).
- [x] E17 opções de visão — 7ea2ef9. @shared/view-options (SortBy/GroupBy por visão, chave `project:<id>` etc., normalize, taskComparator c/ Collator pt-BR, sem data sempre por último, compareDayOrder, isManualOrder, withViewOptions); setting portátil `viewOptions` (zod, getSettings normaliza; "Restaurar padrões" mantém); MIGRAÇÃO v12 = tasks.day_order REAL (schema, mapper, upsert do undo c/ `?? null` p/ payload antigo, factories, perf-fixture); ReorderTaskItem.childOrder opcional + dayOrder; reorder detecta dayOrder; data nova (updateTask) e avanço da recorrência zeram dayOrder (só hora no mesmo dia mantém); selectors: buildTaskTree(compare), regroup (none/dueDate/priority/project/label; 1ª etiqueta), Hoje/Em breve por dayOrder; MainView: ViewOptionsButton (Popover), canDrag = manual + agrupamento padrão e nunca em etiqueta/filtro, soltar no mesmo dia renumera dayOrder 1..n; E17d: updateProject só viewStyle não loga, restoreProjectBundles não restaura view_style. Testes: 2.030 unit, 49 E2E. LIÇÃO: hora em teste de banco sempre com localIso (UTC quebra em Tóquio/Kiritimati).
- [x] E18 etiquetas e filtros — f639aa8. Favoritar etiqueta/filtro no menu da visão (labels já undoable; filtro não); Favoritos mistos (projetos em ordem de árvore, filtros, etiquetas; ícone do tipo); filters:reorder (transação, entrada informativa não-undoable, não apaga redo) + SortableFilterRow; store ordena filtros no initialize/refresh. 2.045 unit, 50 E2E (o novo 5×/5 estável, com reinício do app).
- [x] E39 esquema de cores — 1ba118a. Paleta oficial atual (decisão do Pedro em 05/12), valores do Todoist 9.37.0 instalado. 2.085 unit, 50 E2E, screenshots regeradas.
- [x] Release v0.5.0 (pedido do Pedro em 05/12, escopo reduzido: E16, E17, E18, E39) — 037f5dc; main por fast-forward e tag v0.5.0; Build 47530843297 ✅; release publicada (Latest, 11 assets, 10/10 conferidos contra SHA256SUMS); docs/SHA256SUMS-v0.5.0.txt em 3d4ee84. M7 Windows da v0.5.0 não feito. Sem PR (o token da época não podia criar PRs).
- [ ] v0.6.0 recebe o que sobrou da v0.5.0: E22, E21a–c, E20, E19+E24c, E34b, E35b, passe E36/a11y; mais o escopo original da v0.6.0.
- [ ] Próximo do plano: E22 sintaxe de filtros (agora na v0.6.0).
- [x] Pacote .deb (fora do plano, pedido do mantenedor em 05/12/2026) — d1aa6fb: alvo `deb` ao lado do AppImage, dependências do Electron (ALSA, GBM), ícones 16–512 px, CI envia `release/*.deb`. O .deb da v0.5.0 foi anexado à release depois (gerado pelo CI da main, run 47534802272, com o mesmo código da tag); SHA256SUMS da release e de docs/ atualizados.
- [x] Documentação para continuar em outra máquina: este plano em `docs/PLANO.md`, `docs/DESENVOLVIMENTO.md`, `scripts/publish-release.sh` e `CLAUDE.md`.
