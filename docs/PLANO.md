# Plano de desenvolvimento do ReaDo

> Plano de trabalho das versões v0.3.1 a v0.9.0, com as etapas (E1–E51), as regras de execução e o progresso. Foi escrito a partir da análise de 04/12/2026, revisto com o estudo do Todoist original de 05/12/2026 ([ESTUDO-TODOIST.md](ESTUDO-TODOIST.md)) e atualizado a cada etapa. Para preparar o ambiente e seguir as convenções, veja [DESENVOLVIMENTO.md](DESENVOLVIMENTO.md). **Estado atual:** ver [PLANO-CONTINUACAO.md](PLANO-CONTINUACAO.md) (11/12/2026).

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
8. Profundidade máxima: subprojetos até 3 níveis, subtarefas até 5. *(Subprojetos: substituída pela 19.)*
9. O painel de detalhe vira um diálogo modal lateral.
10. Duplicar tarefa ou projeto não copia comentários nem anexos.
11. Notas do Todoist (JSON) viram comentários. Reimportar pula o que já existe.
12. Excluir comentário ou lembrete mostra um toast "Desfazer". Só comentário com anexo pede confirmação.
13. Lembrete automático vem desligado; quando ligado, o padrão é 30 min.
14. Retenção: undo guarda 500 entradas ou 64 MB; atividade guarda 100 mil linhas.
15. `autoInstallOnAppQuit=false` até haver assinatura.
16. Teclas da lista *(substituída pela 18; a tabela fica como registro)*:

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

Do Pedro, em 05/12/2026, depois do estudo do Todoist ([ESTUDO-TODOIST.md](ESTUDO-TODOIST.md)); em todas ele escolheu a opção recomendada:
18. **Teclas do original** (substitui a decisão 16): o mapa de teclas do Todoist vira o padrão (`e` concluir, `Ctrl+E` editar, `t` data, `v` mover, `x` selecionar, `y` prioridade, `l` etiquetas, `c` comentar, `d` prazo, `Shift+Delete` excluir, `m` barra lateral, `g`+letra para navegar). As teclas antigas do ReaDo que não colidem ficam como apelidos (`Enter`, `Ctrl+Enter`, `Delete`, `Espaço`, `Shift+F10`); `E` deixa de editar e `M`, `D`, `I`, `T`, `U` mudam de sentido.
19. **Profundidade de subprojetos** (substitui a parte de projetos da decisão 8): raiz + 3 níveis, como no original. Subtarefas continuam com 5 níveis.
20. **`!` no quick add:** `!` é sempre lembrete (relativo com `a`/`b` = antes, "daqui a N" com unidade, horário com `:`, `pm` ou `às`, e os presets); prioridade é `p1`–`p4` ou `!!1`–`!!4`; `!1`–`!4` sozinhos continuam prioridade, como apelido.
21. **Subtarefas de recorrente:** preferência "Reabrir subtarefas ao concluir uma recorrente", ligada por padrão (mantém o comportamento atual; no original vem desligada).
22. **Arquivar seção:** as tarefas ativas da seção são arquivadas junto, com o mesmo timestamp, e voltam ativas ao desarquivar (no original, pela doc, elas aparecem como concluídas e continuam concluídas ao desarquivar).
23. **Limites de texto:** o ReaDo mantém os limites atuais onde são maiores que os do original (nada existente fica inválido), sobe os menores (etiquetas por tarefa 100, comentário 15.000, consulta 1.024) e ganha contador e transbordo do texto colado do título para a descrição.
24. **Karma e sequências:** os pontos continuam por prioridade (P1 = 4 … P4 = 1), com os níveis do original por cima e opção de desligar; não há perda de pontos por atraso. As sequências passam a contar dias (e semanas) com a meta cumprida; com meta 1, o resultado é o mesmo de hoje.
25. **Quick Find:** `Ctrl+K` abre um menu único de busca e comandos, como no original; `Ctrl+Shift+P` abre o mesmo menu já filtrado em comandos.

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
| 9 | 0.4.0 | `tasks.recurrence_mode` (aplicada; a reserva original era `task_completions`) |
| 10 | 0.4.0 | `task_completions` + backfill (aplicada; a reserva original era `recurrence_mode`) |
| 11 | 0.4.0 | sem DDL: backfill do setting `priorityReviewCutoff` (`language` ficou sem migração) |
| 12 | 0.5.0 | `tasks.day_order` |
| 13 | 0.6.0 | `reminders`: `relative_minutes`, `source`, `deleted_at` (E21a, E24) |
| 14 | 0.6.0 | `comments.search_text` + backfill (E19c) |
| 15 | 0.7.0 | `tasks.deadline` (TEXT `AAAA-MM-DD`, NULL) + índice (E42) |
| 16 | 0.7.0 | `tasks.duration_amount` (INTEGER, NULL), `tasks.duration_unit` (TEXT `minute`/`day`, NULL) (E43) |
| 17 | 0.8.0 | `sections.archived_at` (E25a) |
| 18 | 0.8.0 | `activity_log` + índices por data, projeto e tipo (E25e) |
| 19 | 0.8.0 | `external_refs` (reimportação do Todoist, E35b) |
| 20 | 0.11.0 | `projects.description` (TEXT, `''` por padrão) (E55) |
| 21 | 0.15.0 | `comments` reconstruída: `task_id` opcional e `project_id` novo (E71) |

Settings novos sem migração (checklist de setting): `smartDateRecognition` (E20h), `autoReminderMinutes` (E21b), `resetRecurringSubtasks` (E40g), `viewOptions.viewMode`/`filterBy`/`showCompleted` (E44, E45), `dailyGoal`, `weeklyGoal`, `daysOff`, `vacationMode`, `vacationPeriods`, `karmaEnabled`, `celebrations` (E26), `quickAddShortcut`, `showAppShortcut`, intervalo e retenção do backup (E27), `dateFormat`, `nextWeekDay`, `weekendStartDay`, `startPage`, `navigation`, `completedSound` (E50), zoom, janela no topo e iniciar minimizado (E51, locais), `quickAddBar` (E101, portável).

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

Com o estudo do Todoist original ([ESTUDO-TODOIST.md](ESTUDO-TODOIST.md), 05/12/2026), o trabalho a partir da v0.6.0 foi redistribuído em releases menores, com no máximo 8 etapas cada, na ordem de valor para o uso no dia a dia. M7, o passe de E36/a11y, o preparo do E3, o E10 final e a publicação são itens de processo. Toda release segue o gate de [Verificação](#verificação).

**v0.6.0 — captura e rotina do dia** (v13, v14):
1. E37 restante (d completo, g, i, k, l)
2. E22 (sintaxe de filtros)
3. E21a–d (lembretes relativos, automáticos, ações na notificação e lembrete de teste)
4. E20 (quick add; depende do E21a)
5. E40 (ações da tarefa do original: adiar, concluir para sempre, não concluível, colar várias linhas)
6. E23 restante (calendário semanal, Em breve com Atrasadas e Hoje no topo)
7. E19 com o E24c (comentários, anexos, Markdown, busca em comentários)
8. ~~E41~~ e ~~passe de E36 e de acessibilidade~~: passaram para a v0.7.0 (a v0.6.0 foi publicada antes, a pedido do mantenedor)
9. M7 no Windows
10. Release

Critério de conclusão: filtros, quick add e lembretes com a sintaxe do original (dentro das decisões 3, 6 e 20), ações de adiar e concluir para sempre, calendário semanal, comentários editáveis com Markdown e o mapa de teclas novo, tudo com testes e o gate verde.

**v0.7.0 — planejamento e visões** (v15, v16):
0. E41 (teclado do original; vindo da v0.6.0)
1. E42 (prazo)
2. E24 (desfazer de seções, filtros, lembretes e templates)
3. E44 (opções de visão do original e visão Concluídas)
4. E43 (duração)
5. E46 (busca e Quick Find; depende do E19c)
6. E34b (quadro pelo teclado, colunas recolhíveis)
7. E45 (layouts em todas as visões; depende do E23a e do E34b)
8. Passe de E36 e de acessibilidade
9. M7 no Windows
10. Release

Critério de conclusão: prazo e duração em toda a cadeia (painel, quick add, filtros, visões, backup), desfazer cobrindo seções, filtros, comentários e lembretes, "filtrar por" e "mostrar concluídas" por visão, quadro e calendário fora dos projetos e a busca única com comandos.

**v0.8.0 — organização, histórico e dados** (v17, v18, v19):
1. E25 (arquivar e mover seção, duplicar projeto e seção, Atividade)
2. E26 (metas, sequências, folga e férias, níveis de karma)
3. E47 (limites e profundidade; decisões 19 e 23)
4. E48 (datas e recorrências que faltam)
5. E35b (importação completa do Todoist; precisa do export real)
6. E49 (CSV por projeto e modelos)
7. Passe de E36 e de acessibilidade
8. M7 no Windows
9. Release

Critério de conclusão: seções arquiváveis e móveis, registro de atividades navegável, produtividade com metas e níveis, parser cobrindo as formas de data do original, importação do Todoist sem perda dos campos estudados (validada com o export real) e CSV de ida e volta.

**v0.9.0 — preferências, desktop e idioma** (sem migração prevista):
1. E50 (preferências gerais do original)
2. E27a/b (atalhos globais configuráveis, backup automático configurável)
3. E28 (contador no Windows, deep links)
4. E51 (menus da aplicação, zoom, impressão, janela no topo, autostart no Linux, bandeja)
5. E27c2 (inglês completo e seletor de idioma; por último, para traduzir os textos novos de todas as etapas)
6. E10 final (textos, docs e screenshots)
7. Preparo do E3 (assinatura; conclusão bloqueada por certificados)
8. Passe de E36 e de acessibilidade
9. M7 no Windows
10. Release

Critério de conclusão: preferências do original disponíveis, atalhos globais configuráveis, menus e bandeja no Linux e no Windows, interface completa em inglês com seletor de idioma e docs atualizadas.

Fica sem release o [Backlog](#backlog-sem-release) do Grupo 5 (tabela, comentários de projeto, ícones, insights, várias janelas, outros idiomas de sintaxe e afins).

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

**E19 — Comentários e textos** · v0.6.0 (v14)
- **a.** Editar comentário: `comments.update`, edição inline e a marca "editado" (quando `updated_at` difere de `posted_at`).
  - `Ctrl+Enter` salva o comentário, como no original; `Esc` descarta só a edição.
  - Os comentários seguem em ordem cronológica, sem reordenação (igual ao original).
- **b.** Arrastar e colar anexos:
  - o preload usa `webUtils.getPathForFile` e o main emite um token;
  - imagem colada → `stageClipboardImage` (até 50 MB, TTL de 1 h);
  - `createComment` só aceita tokens;
  - **(novo)** colar um arquivo (`Ctrl+V`) com a lista de um projeto em foco cria uma tarefa com o nome do arquivo e o anexo num comentário, numa única entrada de histórico (no original, o arquivo colado vira tarefa com anexo);
  - **(novo)** arquivo aberto pelo sistema com o ReaDo (`open-file`/`second-instance`) abre o quick add com o anexo, como no original.
- **c.** Busca em comentários: `comments.search_text` (v14), preenchido na migração e a cada escrita, e IPC `search.query` assíncrono com debounce.
  - A busca global encontra a tarefa pelo texto dos comentários e mostra o trecho.
  - **Mudança:** `search:` em filtros salvos continua só em conteúdo e descrição. O original não pesquisa comentários em filtros.
- **d.** Markdown e links:
  - `shared/markdown.ts` gera elementos React, sem `innerHTML`.
  - Elementos por campo, como no original:
    - nome da tarefa: negrito, itálico, tachado, código e links;
    - descrição e comentários: tudo isso mais títulos (H1 e H2), citação, bloco de código e listas com marcadores e numeradas.
  - Link com `[texto](url)`; URL entre crases não vira link.
  - `RichText` tem três modos:
    - `inline`, sem `<a>`, porque a linha da tarefa é um `<button>`;
    - `block`, com `<a>` aberto via `desktop.openExternal` (http, https, mailto);
    - `plain`.
  - Imagem vira link.
  - O E2E "bloqueia rede" passa a verificar só elementos que carregam recursos.
- **e. (novo)** Limites: comentário até 15.000 caracteres (hoje 10.000); anexos por comentário continuam 5 (o original aceita 1). Ver decisão 23.
- **f. (era E24c)** Excluir comentário não apaga o arquivo do disco na hora; a limpeza roda no boot para anexos excluídos há mais de 30 dias. Toast "Desfazer"; só comentário com anexo pede confirmação (decisão 12).
- T: unit (strings maliciosas viram texto; elementos permitidos por modo; `search_text` normalizado), db (migração v14 com backfill; editar e desfazer; colar arquivo = 1 passo; exclusão lógica e limpeza de 30 dias com relógio falso) e E2E (editar comentário; colar imagem; busca acha texto de comentário; filtro `search:` não acha).

**E20 — Quick add** · v0.6.0
- **a.** Gatilhos com seletor: ao digitar `#`, `/` ou `@`/`%`, abre um seletor com busca e a opção "Criar …", como no original.
  - `/Seção` procura no projeto indicado por `#` antes dela ou, sem `#`, no projeto padrão do composer (a doc do original exige o projeto antes).
  - As seções entram no contexto do parser; não herdar `defaults.sectionId` quando o projeto muda.
  - Criar pelo seletor gera o projeto, a seção ou a etiqueta junto com a tarefa, numa única entrada de histórico.
- **b.** Descrição: campo de descrição no quick add, aberto pela seta para baixo no fim do título, como no original. Substitui o `//descrição` planejado antes (o original não tem sintaxe para descrição).
- **c.** Lembrete com `!` (depende do E21a), na forma da decisão 20:
  - relativo ao vencimento: `!30ma`, `!1ha`, `!1da`, `!1sa` (pt, `a` = antes) e `!30mb`, `!1hb`, `!1db`, `!1wb` (en); exige tarefa com hora;
  - daqui a N: `!15m`, `!2h`, `!em 30 min`, `!in 30 min`;
  - horário: `!15:00`, `!3pm`, `!às 15h`;
  - presets: `!depois`/`!later` (agora + 4 h, arredondado), `!amanhã`/`!tomorrow` (amanhã às 9h), `!próxima semana`/`!nextweek` (próxima semana às 9h);
  - lembrete absoluto sem hora é recusado, com aviso na prévia (igual ao original).
- **d.** Prioridade: `p1`–`p4` e `!!1`–`!!4` (original). `!1`–`!4` sozinhos continuam como apelido de prioridade, porque o lembrete sempre exige unidade ou palavra.
- **e.** `every!`/`a cada!` (palavra de recorrência terminada em `!`) → modo "a partir da conclusão". `after N days`/`depois de N dias` vira `every! N days` (doc).
- **f.** Início e fim da recorrência, só quando há recorrência:
  - `starting X`/`a partir de X`/`começando X` → DTSTART;
  - `until X`/`ending X`/`até X`/`terminando em X` → UNTIL;
  - `for N months`/`por N meses`/`durante N meses` → UNTIL calculado; `por N vezes` → COUNT.
- **g.** `%etiqueta` como apelido de `@etiqueta` (o original aceita os dois). Só vale no início de palavra e seguido de letra, para "50%" não virar etiqueta.
- **h.** Desligar o reconhecimento:
  - setting `smartDateRecognition` (portável, padrão ligado): desligado, data e prazo só pelo seletor, como no original;
  - por ocorrência: clicar na data destacada na prévia, ou Backspace logo depois dela, devolve o trecho ao título.
- **i.** Teclas do editor, como no original: `Enter` salva e abre outra logo abaixo; `Shift+Enter` salva e cria abaixo; `Ctrl+Enter` salva e cria acima (hoje "acima/abaixo" só existe no menu).
- QuickAddPreview único (feito na infra de UI); nomes com espaço via aspas (feito no E33).
- `{prazo}` e `for 30min` (duração) entram com o E42 e o E43.
- T: `parser.test.ts` com casos positivos e negativos de cada marcador (inclusive `50%`, `!1` contra `!1h`, `!15h` contra `!às 15h`), em pt e en e em 3 fusos; unit do seletor (busca, criar novo); db (criar com projeto e etiqueta novos = 1 passo); E2E (quick add com `/Seção`, `%etiqueta` e `!30ma` cria tarefa com lembrete relativo).

**E21 — Lembretes**
- **Robustez (v0.4.0, feito)**:
  - ignorar tarefas arquivadas;
  - um resumo único para lembretes atrasados há mais de 15 min no boot ou ao voltar da suspensão;
  - com as notificações desligadas, marcar como disparados em vez de acumular;
  - guardar referências às Notification (evita o GC);
  - deslocar os lembretes e zerar `fired_at` quando a data muda ou a recorrência avança;
  - checar ao voltar da suspensão ou desbloqueio (`powerMonitor`);
  - usar `EVENTS.remindersChanged`;
  - scheduler extraído para `main/reminder-scheduler.ts`.
- **a.** Relativos (v13): `relative_minutes`, `source` e `deleted_at`.
  - Só em tarefa com hora, como no original. Se a tarefa perde a hora, o relativo fica suspenso (não dispara) e volta a valer quando a hora volta (regra do ReaDo).
  - `remind_at` é recalculado quando o vencimento muda ou a recorrência avança.
  - Painel com duas abas, "Data e hora" e "Antes da tarefa" (doc), com as antecedências do original: na hora, 10 min, 30 min, 45 min, 1 h, 2 h, 3 h, 1 dia, 2 dias, 3 dias e 1 semana.
- **b.** Automáticos: `autoReminderMinutes` cria e remove lembretes `source='auto'` em tarefas com hora. Desligado por padrão; ao ligar, 30 min (decisão 13). O original usa 0 (na hora) como padrão.
- **c.** Ações na notificação, como no original: Concluir, Adiar 30 min, Adiar 3 h e Adiar para amanhã às 9h (texto em 12 h ou 24 h conforme a preferência).
  - macOS: `actions`;
  - Windows: `toastXml` com `reado://reminder-action/<token>/<ação>` (token de uso único, válido por 24 h);
  - Linux: só o clique, que abre a tarefa (igual ao original).
- **d. (novo)** Botão "Enviar lembrete de teste" nas Preferências, como no original.
- T: unit com relógio falso (relativo recalculado; suspenso sem hora; adiar 3 h e amanhã 9h em 3 fusos), db (migração v13; automático criado e removido; undo), E2E (Notification mockada; lembrete de teste) e M7 (ações no Windows).

**E22 — Sintaxe de filtros** · v0.6.0
- **a.** Critérios de data, via `parseDue`:
  - `date: X`, `date before: X`, `date after: X` (pt: `vencimento:`, `vencimento antes de:`, `vencimento depois de:`);
  - `due: X`, `due before: X`, `due after: X` (pt: `com vencimento em:`, `para fazer:`, `com vencimento antes de:`, `para fazer antes de:`, `com vencimento depois de:`); `due:` mantém os valores atuais (`none`, `week`…);
  - `created: X`, `created before: X`, `created after: X` e `added:` (pt: `criada em:`, `criado em:`, `adicionada em:`, `criada antes de:`, `criada depois de:`);
  - um termo inteiro que o `parseDue` reconhece como data (`segunda`, `3 maio`) vira critério de data, como no original; senão segue a regra atual (texto). `-2 dias` não é data: é a janela do item h (lexer `WITHIN_DAYS` do app e documentação; conferido na execução);
  - com hora em X (`today at 2pm`), a comparação usa a hora.
- **b.** `##Projeto` e `p: X` incluem os subprojetos; `#Projeto` e `project:`/`projeto:` não.
- **c.** `/Seção` (seção com esse nome em qualquer projeto) e `!/*` (fora de seção): `FilterContext.sections` nos 3 chamadores (Sidebar, FilterDialog, selectors).
- **d.** `no labels`/`no label`/`sem etiqueta(s)`, `no time`/`sem horário`/`sem hora`, `no priority`/`sem prioridade` (= p4) e `no due date`/`sem data de vencimento` (igual a `no date` até o E42).
- **e.** Curingas `*` em `#`, `##`, `@`, `%`, `/`, `project:`, `label:`. `*` sozinho continua "todas", com aviso no upgrade (decisão 6).
- **f. (novo)** Barra invertida escapa `( ) | & ! ,` dentro de um nome (`#One \& Two`), além das aspas do ReaDo.
- **g. (novo)** Períodos: `this/next/last week|month|quarter|year` e as formas pt (`esta semana`, `semana que vem`, `semana passada`, `este mês`, `mês que vem`, `mês passado`, `este trimestre`, `próximo trimestre`, `trimestre passado`, `este ano`, `ano que vem`, `ano passado`, e as variantes com `próximo`/`anterior`). Semana pela `startOfWeek` (decisão 2); mês, trimestre e ano do calendário.
- **h.** `next N days`/`within N days`/`próximos N dias`/`dentro de N dias`/`em N dias`, com N negativo contando para trás. `N days`/`N dias` solto só vale como termo inteiro, para não capturar texto (regra do E6).
- **i. (novo)** Apelidos do original: `od`, `over due`, `q:`, `pesquisar:`, `buscar:`, `%etiqueta`, `label:`/`etiqueta:`, `priority: N`/`prioridade: N`, `view all`/`ver todas`/`ver tudo`, `added:`.
- **j.** Vírgula separa a consulta em listas, uma por parte, cada uma com o próprio título; vírgula escapada (`\,`) ou entre aspas não separa.
- **Extras:**
  - aviso único no upgrade para filtros salvos com `,` `/` `*` `##` `\` (decisão 6);
  - `overdue` continua considerando a hora (decisão 3; o avaliador do original não foi achado);
  - a consulta aceita até 1.024 caracteres (decisão 23).
- Tokens de prazo (`deadline:`, `{X}`, `no deadline`) ficam no E42; `uncompletable` no E40c; colaboração e `workspace:` ficam fora do escopo.
- T: unit em pt e en, em 3 fusos e com 2 inícios de semana (cada token; escape; vírgula; N negativo; períodos na virada de mês, trimestre e ano), a suíte de compatibilidade com as consultas de exemplo e E2E (filtro com vírgula mostra duas listas; aviso de upgrade aparece uma vez).

**E23 — Calendário e Em breve** · v0.6.0 (b na v0.4.0)
- **a.** Visão semanal, com o modo (semana ou mês) persistido.
  - Navegação como no original: `Shift+→`/`Shift+←` para a semana ou o mês seguinte e anterior, `T` volta a hoje, e um botão "Hoje".
  - Na semana, uma faixa "dia inteiro" no topo para tarefas sem hora e as tarefas com hora na grade; a duração (E43) define a altura quando existir.
  - Barra lateral "Sem data": soltar uma tarefa nela remove a data, com anúncio para leitor de tela.
  - No Em breve em lista, `Shift+→`/`Shift+←` rolam uma semana e `T` volta a hoje.
- **b. (feito na v0.4.0)** Em breve contínuo de 14 dias, com "Adicionar tarefa" por dia já com a data do grupo.
- **c.** "+N mais" abre a lista do dia (hoje abre a 4ª tarefa).
- **d.** Grade acessível: grid/gridcell, rótulos e navegação por teclado.
- **e.** Criar tarefa direto num dia.
- **f.** Atrasadas (com "Reagendar") e Hoje no topo do Em breve (decisão 1; no original, as atrasadas também vêm antes).
- **g.** Títulos como "Amanhã · 5 dez"; `withYear` respeitado (`format.ts:63-66`). Criar `format.test.ts`.
- **h. (novo)** Recorrentes: em lista e quadro, só a próxima ocorrência; no calendário, a opção "Ocorrências futuras" mostra as seguintes, sem ação (doc).
- T: unit (`calendarGrid` semanal com 2 inícios de semana; ocorrências futuras de RRULE em 3 fusos; títulos), db (soltar na barra "Sem data" = 1 passo) e E2E (alternar semana/mês persiste; `Shift+→` e `T`; soltar sem data; "+N mais").

**E24 — Desfazer** · v0.7.0 (c na v0.6.0, com o E19)
- **a.** Seções: criar, renomear, reordenar e excluir junto com as tarefas. Fecha a limitação do E35a (seção criada pela importação sai no Desfazer).
- **b.** Filtros: criar, editar, excluir, reordenar e favoritar (hoje favoritar e reordenar são informativos).
- **c.** Comentários: entregue com o E19f.
- **d.** Lote: entregue no E9.
- **Extras:**
  - lembretes com exclusão lógica (`deleted_at`, v13) e templates;
  - toast "Desfazer" em toda exclusão desfazível; confirmação só para comentário com anexo (decisão 12);
  - o ReaDo continua indo além do original (que não desfaz exclusão de tarefa nem de seção).
- A tecla `z` para desfazer, como no original, entra com o E41.
- T: db por entidade (fazer, desfazer, refazer; payload antigo sem os campos novos) e E2E (excluir seção com tarefas e desfazer; excluir filtro e desfazer).

**E25 — Seções e projetos** · v0.8.0 (v17, v18)
- **a.** Arquivar seção (v17: `sections.archived_at`), na forma da decisão 22: as tarefas ativas são arquivadas com o mesmo timestamp da seção; desarquivar traz de volta só as que foram arquivadas junto.
  - Confirmação antes de arquivar, como no original.
  - `ArchiveSnapshot.sections`; a seção arquivada aparece em Arquivados e, com "Mostrar concluídas" ligado (E44b), acinzentada no fim do projeto com a ação "Desarquivar".
- **b.** Mover seção para outro projeto (com confirmação, como no original), levando tarefas e descendentes, numa única entrada.
- **c.** Duplicar projeto, como no original: "Cópia de <nome>", logo abaixo do original; leva cor, layout, opções de visão, seções e tarefas ativas com datas, prioridades e etiquetas.
  - Não leva comentários (decisão 10), lembretes, tarefas concluídas, seções arquivadas, favorito nem subprojetos (doc).
  - IDs remapeados; uma entrada no histórico.
- **d. (novo, só pela doc)** Duplicar seção ("Cópia de <nome>", com as tarefas ativas) e copiar o link da seção (`reado://section/<id>`, resolvido no E28b).
- **e.** Atividade:
  - `activity_log` (v18), derivada no fechamento de cada `mutation`;
  - tipos de evento do original: adicionada, atualizada, concluída, reaberta, excluída, arquivada, desarquivada e movida, para tarefas, projetos, seções e comentários (comentário: adicionado e excluído);
  - visão "Atividade" paginada, com filtros por projeto, tipo de evento e intervalo de datas;
  - histórico da tarefa no painel (só os eventos dela);
  - exportar a visão filtrada em Markdown (doc);
  - retenção de 100 mil linhas (decisão 14);
  - deep link `reado://activity`.
- T: db (arquivar e desarquivar seção com subtarefas; mover seção entre projetos com undo; duplicar projeto sem comentários, lembretes e concluídas; evento gerado em cada ação; poda em 100 mil) e E2E (arquivar seção e restaurar; visão Atividade filtrada por projeto).

**E26 — Produtividade** · v0.8.0
- **a.** Metas diária e semanal com progresso; meta 0 desliga.
  - Padrões: diária 5 (doc); semanal 25 (doc, não confirmado no app).
  - Exibir `completedToday`; "esta semana" do calendário nos cards.
  - Sequências diária e semanal, com a atual e a maior, contando dias ou semanas em que a meta foi cumprida (decisão 24).
- **b.** Dias de folga e modo férias, sem quebrar a sequência:
  - `daysOff` com os dias da semana (1 = segunda … 7 = domingo, como no original);
  - modo férias é um interruptor, como no original; cada vez que liga e desliga grava um período em `vacationPeriods`, para o cálculo do passado;
  - laço limitado.
- **c. (novo)** Níveis de karma do original sobre os pontos do ReaDo (decisão 24): Iniciante (0), Novato (500), Intermediário (2.500), Profissional (5.000), Especialista (7.500), Mestre (10.000), Grão-mestre (20.000) e Iluminado (50.000).
- **d. (novo)** Desligar o karma (`karmaEnabled`) e as comemorações ao bater a meta (`celebrations`), como no original.
- **e. (novo)** Gráfico das últimas 4 semanas, além do de 7 dias, com as barras na cor do projeto e a linha da meta.
- Settings novos (portáveis): `dailyGoal`, `weeklyGoal`, `daysOff`, `vacationMode`, `vacationPeriods`, `karmaEnabled`, `celebrations`.
- T: unit (sequência com folga, férias e virada de ano; níveis nos cortes; 4 semanas com `startOfWeek`) e E2E (bater a meta; ligar férias não quebra a sequência; desligar o karma esconde os pontos).

**E27 — Preferências**
- **a. (v0.9.0) Atalhos globais configuráveis.**
  - `quickAddShortcut` e gravador de atalho (`lib/accelerator.ts`).
  - **(novo)** `showAppShortcut`: atalho global para mostrar ou ocultar a janela, como o "activate" do original. Sem padrão (o original também não tem no Linux).
  - `applyShortcut` devolve `{ok, active, error}`.
  - A UI mostra o atalho efetivo e o fallback (hoje fixo em Ctrl+Space, `main/index.ts:344-363`). O ReaDo mantém o padrão `Ctrl+Space` também no Linux, onde o original não tem padrão.
- **b. Backup automático.**
  - **Hotfix (feito na v0.3.1):**
    - a rotação só apaga os automáticos;
    - "Restaurar padrões" preserva a pasta e o backup automático;
    - as Preferências salvam só o que mudou.
  - **v0.9.0:**
    - intervalo (6 h, 12 h, diário) e retenção configuráveis; o original faz um por dia e guarda 21;
    - timers reiniciados ao mudar;
    - pular o backup quando nada mudou (o original também só faz backup nos dias com atividade);
    - botão "Fazer backup agora".
- **c1. (v0.4.0, feito)** Infra de i18n: `shared/i18n` (pt-BR fonte, en parcial), `t()` com plural, formatadores por locale, palavras-chave pt e en sempre ativas, `AppError` com códigos, ratchet `check-i18n` no CI.
- **c2. (v0.9.0)** Tradução completa para inglês, seletor de idioma e smoke E2E em inglês.
  - Instalações novas seguem o sistema; as existentes ficam em pt-BR (decisão 7).
  - **(novo)** Menu da bandeja, menus da aplicação (E51), notificações e diálogos do main no idioma escolhido; hoje o menu da bandeja está fixo em português (`main/index.ts:299-330`).
- T: unit (`accelerator` e conflitos; agenda do backup com relógio falso; catálogo en sem chaves faltando), db (backup pulado sem mudança) e E2E (gravar atalho; trocar idioma muda a interface e o menu da bandeja).

**E28 — Desktop** · v0.9.0
- **a.** Contador no Windows: `setOverlayIcon` com selo desenhado no renderer (1–9, 9+), com a dica "tarefas para hoje", como no original. M7.
- **b.** Deep links:
  - `shared/deeplink.ts` com `filter`, `label` (já existe), `section`, `search?query=`, `productivity`, `completed`, `archive`, `activity`, `add` e `reminder-action`;
  - **(novo)** `reado://quick-add` aceita `content`, `description`, `date` e `priority`, como o `openquickadd` do original;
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
- **a. (v0.4.0, feito)** Card solto vai para o fim da coluna; contagem de subtarefas por mapa; `aria-label` na bandeira.
- **b. (v0.7.0)** dnd-kit por coluna e entre colunas, com teclado; seções ordenáveis pelo teclado; renderização progressiva.
  - **(novo)** Colunas recolhíveis (estado por projeto em localStorage) e a coluna "Sem seção" sempre primeiro, como no original.
  - **(novo)** `←`/`→` levam o foco à coluna vizinha, como no original.
- T: E2E (mover card entre colunas pelo teclado; recolher coluna persiste) e perf com 2 mil cartões.

**E35 — Importação do Todoist**
- **a. (v0.4.0, feito)** Robustez: uma `mutation` só; `due.date` com hora separado em data e hora; fim do `new Date(text)`; recorrência do CSV via `parseDue`, ou aviso; pular `is_deleted`/`is_archived`, com contagem; Map no lugar do O(n²); ramo morto removido.
- **b. (v0.8.0) Novos mapeamentos:**
  - `parent_id` de projetos (até a profundidade da decisão 19; um projeto mais fundo sobe para o último nível permitido, com aviso, vindo do E47a) e `inbox_project`;
  - favoritos, `view_style` (`calendar` e `table` viram lista, com aviso), `collapsed`;
  - `due.string`, `every!` (`from_completion`) e `due.date` em fuso fixo (vira hora local, com `dueTimezone` informativo, decisão 17);
  - `day_order` (`-1` vira nulo);
  - concluídas → `task_completions`;
  - notas de tarefa → comentários (decisão 11); notas de projeto → aviso com contagem;
  - lembretes `absolute` e `relative` (`minute_offset`); `location` é pulado e contado;
  - filtros, com aviso para tokens fora do escopo (`assigned`, `shared`, `workspace:`);
  - etiquetas com cor, ordem e favorito; tarefa aponta etiqueta pelo nome;
  - seções arquivadas → `archived_at` (E25a);
  - **mudança:** `deadline` → prazo (E42) e `duration` → duração (E43), em vez de aviso;
  - `icon` de projeto ignorado com aviso;
  - reimportar não duplica (`external_refs`, v19);
  - CSV: `PRIORITY` com 1 = p1 (o inverso da API, segundo a doc), `DEADLINE`, `DURATION`/`DURATION_UNIT`, `DATE_LANG`; validar tudo com um export real.
- Criar `fixtures/todoist-sync-sample.json` (feito no E35a; ampliar com prazo, duração, lembrete relativo e seção arquivada). Não alterar o CSV do smoke test.
- T: unit (cada mapeamento; prioridade do CSV contra a da API), db (migração v19; reimportar 2 vezes = sem duplicata; undo único) e E2E (importar o fixture e ver prazo, duração e seção arquivada).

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

### Grupo 5 — Paridade com o Todoist

**E40 — Ações da tarefa do original** · v0.6.0
- **a.** Adiar: ação "Adiar" no menu da tarefa, no lote e no bloco de Atrasadas, com o toast "N tarefas adiadas".
  - Recorrente vai para a próxima ocorrência futura; atrasada vai para amanhã (regra da doc do original). Mantém a hora.
  - Uma entrada de histórico por ação.
- **b.** Concluir para sempre: no menu de uma recorrente, conclui e encerra a recorrência (a tarefa sai da lista e conta nas estatísticas uma vez). Desfazer devolve a recorrência.
- **c.** Tarefa não concluível: conteúdo que começa com `* ` (asterisco e espaço) aparece sem a caixa de conclusão.
  - Não pode ser concluída pela linha, pelo teclado, pelo lote nem pela notificação; como subtarefa de uma tarefa comum, é concluída junto com a mãe (doc).
  - Recorrente não concluível nunca avança.
  - Apagar o prefixo volta ao normal. O prefixo aparece no título editável e some na exibição.
  - Filtro `uncompletable`/`incompletable`/`não completável`/`incompletável` (tokenizer do E22).
- **d.** Duplicar leva só as subtarefas ativas, como no original (hoje copia também as concluídas). Continua sem comentários nem anexos (decisão 10) e sem lembretes absolutos.
- **e.** Copiar como texto: copia a tarefa em Markdown, com o nome como título e a descrição abaixo, sem etiquetas, datas nem subtarefas (doc). `Shift+Ctrl+C` copia o link da tarefa em foco ou, sem tarefa, o da visão.
- **f.** Colar várias linhas no título (quick add, composer e janela global): pergunta "Adicionar N tarefas?" com Cancelar, Uma tarefa só e Uma por linha. Data, prioridade, etiquetas e projeto já escritos valem para todas; tudo numa única entrada de histórico.
- **g.** Preferência "Reabrir subtarefas ao concluir uma recorrente" (`resetRecurringSubtasks`, portável), na forma da decisão 21. Hoje a reabertura é sempre ligada (E8i).
- T: unit (próxima data do Adiar em 3 fusos; prefixo `* `; texto copiado; divisão das linhas coladas), db (adiar em lote = 1 passo; concluir para sempre e desfazer; não concluível recusa `toggleTask`; duplicar sem concluídas; colar 5 linhas = 1 passo) e E2E (adiar atrasada; colar 3 linhas e escolher "Uma por linha"; clipboard lido via `app.evaluate`).

**E41 — Teclado do original** · v0.6.0
- Na forma da decisão 18: o mapa de teclas do original vira o padrão, e as teclas do ReaDo que não colidem ficam como apelidos. Tudo pelo registro único de comandos (`lib/commands.ts`), que já alimenta a paleta e a ajuda.
- **a.** Tarefa em foco: `e` concluir, `Ctrl+E` editar, `t`/`Shift+T` definir e remover data, `y` prioridade, `l` etiquetas, `c` comentar, `Shift+!` lembretes, `v` mover, `Shift+G` abrir no projeto, `Shift+E` expandir ou recolher, `.` mais ações, `Shift+Delete` excluir, `Ctrl+↑`/`Ctrl+↓` editar a de cima ou a de baixo; `d`/`Shift+D` (prazo) chegam com o E42.
  - Apelidos mantidos: `Enter` abrir, `Ctrl+Enter` concluir na lista, `Delete` excluir (com confirmação), `Shift+F10` e tecla Menu.
- **b.** Seleção: `x` seleciona, `Ctrl+clique` e `Shift+clique`, `Shift+↑`/`Shift+↓` estendem, `Ctrl+A` seleciona todas, `,` leva o foco à barra de lote. `Espaço` continua selecionando.
- **c.** Navegação: sequências `g i`, `g t`, `g u`, `g c`, `g h` (ou `h`), `g p`, `g l`, `g /` (as três últimas abrem um seletor com busca), `o p` (Produtividade) e `o s` (Preferências). `I`, `T` e `U` sozinhos deixam de navegar, porque `t` passa a ser data na tarefa em foco.
- **d.** Global: `m` mostra ou oculta a barra lateral, `F6`/`Shift+F6` alternam o foco entre barra lateral e visão, `a`/`Shift+A` criam tarefa no fim ou no topo da lista, `f` e `Shift+/` abrem a busca, `z` desfaz, `Alt+P` cria projeto, `Ctrl+Home`/`Ctrl+End` e `Ctrl+Alt+0` (recolher ou expandir tudo).
- **e.** Projeto: `s` nova seção, `Shift+V` troca o layout, `d`/`p`/`n` ordenam por data, prioridade e nome (sem tarefa em foco), `w` abre as ações do projeto.
- **f.** Arrasto pelo teclado como no original: `Shift+Espaço` pega a tarefa, a seção ou o projeto; setas movem; `F6` leva à barra lateral (soltar num projeto move; no Em breve, soltar na barra "Sem data" tira a data); `Espaço` solta; `Esc` cancela. Anúncios pelo catálogo.
- **g.** Ajuda de atalhos (`?`) e paleta regeradas a partir do registro, agrupadas como no original (global, navegação, tarefa, seleção, projeto, calendário); a ajuda mostra também os apelidos.
- Os atalhos de uma tecla continuam suspensos em campo de texto, com modal aberto e durante arrasto (E15b, E31c).
- **(do E20i)** Teclas do editor de Adicionar tarefa: Enter salva e abre outra abaixo; Shift+Enter salva e cria abaixo; Ctrl+Enter salva e cria acima.
- T: unit (sequências `g`/`o` com tempo-limite; conflitos por escopo; nenhum comando sem tecla na ajuda) e E2E (`e` conclui e `z` desfaz; `x` + `Shift+↓` + `,`; `g u` abre o Em breve; arrasto com `Shift+Espaço` entre seções).

**E42 — Prazo (deadline)** · v0.7.0 (v15)
- **a.** Coluna `tasks.deadline` (v15, `AAAA-MM-DD`, só dia, nulo por padrão), com o checklist de propagação completo (upserts, history-payload, zod, create/update/move/duplicate, archive, templates, backup, fixtures).
  - Prazo com hora é recusado, como no original.
  - Independente do vencimento: a tarefa pode ter os dois.
- **b.** Painel e menu: campo "Prazo" com o DueDatePicker em modo só dia; "Sem prazo" remove. Teclas `d` e `Shift+D` (E41).
- **c.** Quick add: `{data}` define e `{sem prazo}`/`{no deadline}` remove; prévia mostra o prazo.
- **d.** Filtros: `deadline: X`, `deadline before: X`, `deadline after: X`, `{X}`, `no deadline` e as formas pt (`prazo:`, `prazo antes de:`, `prazo depois de:`, `sem prazo`). `no due date` passa a diferir de `no date` só se o estudo manual confirmar a diferença; até lá, os dois continuam iguais.
- **e.** Opções de visão: ordenar e agrupar por prazo (E17 ganha a chave `deadline`).
- **f.** Exibição na linha da tarefa: selo do prazo, com a cor de atrasado quando o dia passou. O jeito exato do original (contagem regressiva) não foi estudado; ver lacunas.
- **g.** Templates guardam o prazo como deslocamento relativo, igual às datas de vencimento (hoje elas não são copiadas: segue a mesma regra).
- T: unit (parser `{…}` em pt e en; tokens de filtro; ordenação), db (migração v15; prazo com hora recusado; undo; duplicar copia o prazo; backup round-trip) e E2E (definir prazo com `d`; filtro `deadline before: today`).

**E43 — Duração** · v0.7.0 (v16)
- **a.** Colunas `tasks.duration_amount` (inteiro) e `tasks.duration_unit` (`minute` ou `day`) (v16), com o checklist de propagação.
  - Em minutos, de 1 a 1.439 (igual ao original); `day` só aparece pela importação.
  - Remover a data não remove a duração (doc).
- **b.** Painel: campo "Duração" no seletor de data, disponível com ou sem data e hora (como no original); selo na linha (por exemplo, "1h30").
- **c.** Quick add: `for 30min`, `for 1h 30m`, `por 30min`, `por 2 horas`, `[45m]`, intervalo `9:30-10:00` e `das 21:00 às 22:00` (hora de início e duração); `sem duração`/`no duration` remove. Duração colada logo depois de `!` não conta (regra do original).
- **d.** Calendário semanal (E23a): a altura do bloco segue a duração; arrastar a borda muda a duração; soltar uma tarefa sem hora num horário cria 30 min (doc).
- **e.** Importação e exportação: `duration` do JSON e `DURATION`/`DURATION_UNIT` do CSV (E35b, E49).
- A duração vale com ou sem data e hora (artigo "Set a task duration", conferido em 05/12/2026: "Write paper for 1h" cria uma tarefa de 1 h sem data). Sem hora, ela aparece só como selo; o bloco no calendário semanal exige hora.
- T: unit (parser em pt e en; limites 1–1.439; intervalo `9:30-10:00` em 3 fusos), db (migração v16; undo; duplicar e backup) e E2E (criar com `for 45min` e ver o bloco na semana).

**E44 — Opções de visão do original** · v0.7.0
- **a.** "Filtrar por" dentro da visão, com os presets do original: data (atrasadas ou hoje; até o fim da semana; até o fim do mês; atrasadas ou próximos 7 dias; atrasadas ou próximos 30 dias; sem data), prazo (antes de amanhã; antes de daqui a 7 dias; sem prazo, com o E42), data de criação, prioridade e etiqueta. Cada critério uma vez; guardado em `viewOptions` e avaliado pelo motor de filtros.
- **b.** "Mostrar concluídas" por visão (desligado por padrão, como no original): as concluídas aparecem no fim de cada seção ou abaixo da tarefa-mãe, e é ali que se reabre.
- **c.** Ordenar também por projeto e por prazo (E42); hoje há manual, data, prioridade, nome e criação.
- **d.** Agrupar também por data de criação e por prazo.
- **e.** Resumo da visão: um ponto no botão quando a visão difere do padrão, o rótulo "Ordenado por …"/"Agrupado por …" no topo e "Redefinir tudo", com toast "Desfazer" local (fora do histórico, como o E17d).
- **f.** Visão "Concluídas" (`g c`): lista das conclusões por dia a partir de `task_completions`, com filtro por projeto; as recorrentes aparecem uma vez por conclusão; não reabre (igual ao original).
- T: unit (presets viram consultas; normalize de `viewOptions` antigo; agrupamento por criação) e E2E (filtrar por "sem data"; mostrar concluídas e reabrir; redefinir e desfazer; `g c`).

**E45 — Layouts em todas as visões** · v0.7.0
- **a.** O layout passa a ser por visão (`viewOptions.viewMode`): lista, quadro e calendário em projetos, etiquetas, filtros, Hoje e Em breve, como no original. `projects.view_style` continua valendo para projetos (migração de settings, sem DDL).
- **b.** Quadro fora de projeto: as colunas são os grupos do agrupamento ativo (por exemplo, prioridade ou etiqueta) ou, no Hoje e no Em breve, os dias. Soltar numa coluna aplica o valor do grupo (data, prioridade, projeto). Regra do ReaDo; o original não foi observado nesse ponto.
- **c.** Calendário em projeto, etiqueta e filtro, reaproveitando o E23 (semana e mês, barra "Sem data").
- **d.** `Shift+V` alterna o layout (E41e); trocar o layout não gera histórico (E17d).
- **e.** Board, Calendar e Table ocupam a largura toda no original; o ReaDo faz o mesmo com quadro e calendário. A tabela fica no Backlog.
- T: unit (colunas por agrupamento; valor aplicado ao soltar) e E2E (quadro no Hoje e soltar muda a prioridade; calendário num filtro; perf com 2 mil cartões no quadro de filtro).

**E46 — Busca e Quick Find** · v0.7.0 (depende do E19c)
- **a.** Quick Find num menu só, na forma da decisão 25: `Ctrl+K` abre a busca com os comandos misturados nos resultados; `Ctrl+Shift+P` abre o mesmo menu já filtrado em comandos.
- **b.** Resultados em abas, como na doc do original: "Principais" e uma aba por tipo (tarefas, projetos, seções, etiquetas, filtros, comentários).
- **c.** A busca aceita a sintaxe de filtros (`#`, `##`, `/`, `@`, `%`, `*`, `&`, `|`, `!`), avaliada pelo motor do E22.
- **d.** Buscar concluídas: uma ação "Buscar nas concluídas" que procura só por nome e descrição nas tarefas concluídas (doc).
- **e.** Buscas recentes (5) e "Salvar como filtro".
- **f.** Teclas `f`, `/` e `Shift+/` abrem a busca (E41d).
- T: unit (ranking com sintaxe de filtro; recentes), E2E (`Ctrl+K` → digitar comando e executar; busca com `#Projeto & p1`; buscar nas concluídas) e perf (busca em 10 mil tarefas + 2 mil comentários < 50 ms).

**E47 — Limites e profundidade** · v0.8.0
- **a.** Subprojetos até a profundidade da decisão 19 (`MAX_PROJECT_LEVELS` em `shared/project-tree.ts`), com teste do arrasto e da importação.
- **b.** Limites de texto na forma da decisão 23:
  - etiquetas por tarefa: 100 (hoje 50);
  - comentário: 15.000 (E19e);
  - contador perto do limite no título, na descrição e nos nomes;
  - texto colado que passa do limite do título vai para a descrição, com toast;
  - um único módulo `shared/limits.ts` usado pelo zod, pela UI e pela importação.
- **c.** Limites que o ReaDo não impõe continuam sem limite (seções por projeto, tarefas por projeto, número de projetos, filtros e etiquetas), porque no original vêm do plano comercial.
- T: unit (limites por campo; transbordo do texto colado), db (subprojeto no nível máximo; importação acima do limite gera aviso) e E2E (colar texto longo no título).

**E48 — Datas e recorrências: formas que faltam** · v0.8.0
- Formas do dateist do original que o parser do ReaDo ainda não aceita, em pt e en:
- **a.** Datas: fim do mês (`end of month`/`fim do mês`), meio do mês (`mid January`/`meados de janeiro`), último dia (`last day of may`/`último dia de maio`), n-ésimo dia da semana (`3rd monday in may`/`3ª segunda de maio`), n-ésimo dia útil (`3rd workday`/`3º dia útil`), `someday`/`algum dia` (sem data), `later this week`/`ainda esta semana`, partes do dia (`de manhã` 9h, `à tarde` 12h, `à noite` 19h, segundo a doc). Hora que já passou hoje agenda para amanhã (doc).
- **b.** Recorrências: `every N hours`/`a cada N horas` (FREQ=HOURLY no motor e no RecurrenceEditor), `every quarter`/`todo trimestre`, `every other …`/`dia sim, dia não`, `every last day of the month`/`todo último dia do mês`, `every 3rd workday`/`todo 3º dia útil`, `every mon, fri at 20:00`.
- **c.** O que o original recusa fica recusado com aviso na prévia: horários diferentes por dia, "todo dia exceto", dois padrões `every` combinados.
- **d.** Preferências que mudam o sentido das palavras chegam com o E50 ("próxima semana" e "fim de semana").
- T: `parser.test.ts` e `recurrence.test.ts` com tabelas de casos positivos e negativos, em 3 fusos e na matriz de fusos do E8 para a recorrência por hora.

**E49 — CSV por projeto e modelos** · v0.8.0
- **a.** Exportar projeto em CSV no formato do original: colunas `TYPE`, `CONTENT`, `DESCRIPTION`, `PRIORITY` (1 = p1), `INDENT`, `AUTHOR`, `RESPONSIBLE`, `DATE`, `DATE_LANG`, `TIMEZONE`, `DURATION`, `DURATION_UNIT`, `DEADLINE`, `DEADLINE_LANG`, a linha meta do layout e as notas como comentários; opção "datas relativas" (amanhã vira "+1 dia", como no original). UTF-8. Também pela CLI (`--export-csv=<projeto>`).
- **b.** Importar CSV para um projeto existente ou como projeto novo (hoje a importação traz tudo de uma vez), com prévia e contagem. Formato errado recusa tudo, como no original; importar é desfazível (o ReaDo vai além).
- **c.** Modelo a partir de CSV: importar um CSV como template (`templates`), além de "Salvar como modelo".
- **d.** O CSV gerado pelo ReaDo volta igual pela importação (round-trip).
- T: unit (escrita e leitura do CSV; datas relativas; prioridade), db (importar para projeto existente = 1 passo e desfazível) e E2E (exportar e reimportar um projeto com seções, subtarefas, prazo e duração).

**E50 — Preferências gerais do original** · v0.9.0
- Settings novos (portáveis, com o checklist de setting):
- **a.** Formato de data: `DD-MM-AAAA` ou `MM-DD-AAAA` (`dateFormat`), aplicado a `format.ts` e ao parser de datas numéricas (`27/1` contra `1/27`).
- **b.** Dia da "próxima semana" (`nextWeekDay`, 1–7) e início do fim de semana (`weekendStartDay`, 1–7), como no original; `quickScheduleDate` e o parser passam a usá-los. Os padrões mantêm o comportamento atual.
- **c.** Visão inicial (`startPage`): Entrada, Hoje, Em breve ou qualquer projeto, etiqueta ou filtro; padrão Hoje (doc). `g h`/`h` vão para ela.
- **d.** Barra lateral configurável: mostrar ou ocultar cada visão fixa (Entrada, Hoje, Em breve, Concluídas, Produtividade, Arquivados, Atividade) e os contadores (`navigation`), como no original.
- **e.** Som ao concluir (`completedSound`), local, sem arquivo de som do original (som próprio).
- **f.** Reconhecimento inteligente de datas (`smartDateRecognition`) entra no diálogo de Preferências (a lógica vem do E20h).
- T: unit (formatos; próxima semana e fim de semana com cada valor; visão inicial inexistente cai no Hoje) e E2E (trocar o formato de data muda a lista; ocultar o Em breve da barra lateral).

**E51 — Desktop: menus, janela, zoom e bandeja** · v0.9.0
- **a.** Menu da aplicação também no Linux e no Windows (hoje só no macOS), como no original: Arquivo, Editar (padrões), Exibir (recarregar, tela cheia, zoom, voltar e avançar), Janela (minimizar, manter no topo) e Ajuda (atalhos, registros do app, sobre). Textos pelo catálogo (E27c2).
- **b.** Zoom `Ctrl+=` (no Linux também `Ctrl+Shift+=`), `Ctrl+-` e `Ctrl+0`, persistido em settings locais.
- **c.** Imprimir a visão atual (`Ctrl+P`), com folha de estilo de impressão; o quadro não imprime (igual ao original).
- **d.** Voltar e avançar entre visões (`Alt+←`/`Alt+→`), com histórico de navegação na memória.
- **e.** Manter a janela no topo (`Ctrl+F11`), persistido.
- **f.** Iniciar com o sistema também no Linux: o ReaDo grava um `.desktop` em `~/.config/autostart` (o `setLoginItemSettings` do Electron só funciona no macOS e no Windows) e, nos três sistemas, a opção "Iniciar minimizado" (`--hidden`), como no original.
- **g.** Menu da bandeja como o do original no Linux: Mostrar o ReaDo, Adicionar tarefa (já existe), tarefas de hoje (título truncado em 50 caracteres, com ícone por prioridade), atalhos para Entrada, Hoje, Em breve e Concluídas, Favoritos, Preferências, "Manter na bandeja" e Sair; textos pelo catálogo.
- T: unit (montagem do menu e da bandeja a partir do estado; `.desktop` gerado), E2E (zoom persiste; `Alt+←` volta; menu da aplicação presente no Linux) e M7 (autostart no Linux e no Windows; bandeja no Windows).

**E52 — Barra lateral e navegação do original** · v0.10.0
- Comparação de 06/12/2026 com o Todoist 9.37 instalado (cópia do perfil, só navegar). As visões fixas do original são Buscar, Entrada, Hoje, Em breve, Filtros e Etiquetas e Relatórios.
- **Decisão do Pedro (06/12/2026, "Igual ao original"):** a lista fixa do ReaDo passa a ser essa.
  - Produtividade e Arquivados saem da lista fixa e continuam acessíveis: Produtividade pelo menu de Relatórios e pela paleta; Arquivados pelo menu "···" de "Meus projetos" ("Projetos arquivados").
- **a.** Buscar como item da lista (abre a busca); "Caixa de entrada" vira "Entrada" no pt-BR, como no original (o en continua "Inbox").
- **b.** "Relatórios" é a visão de Atividade do ReaDo (E25e), com o título-menu dos relatórios; `g a` continua levando a ela.
- **c.** `sidebarHidden` (E50d) passa a valer para as visões novas; valores antigos (`productivity`, `archive`) são ignorados no saneamento.
- T: unit (saneamento das preferências, ordem da lista) e E2E (cada item abre a visão certa; esconder Relatórios).

**E53 — Visão Filtros e Etiquetas** · v0.10.0
- Como a do original: "Meus filtros" e "Etiquetas", em grupos recolhíveis, com "+" para criar e a contagem de tarefas de cada um; `g v` abre (saiu do Backlog).
- T: unit (contagens) e E2E (abrir, criar pelo "+", ir ao filtro).

**E54 — Painel da tarefa em modal de duas colunas** · v0.10.0
- **Decisão do Pedro (06/12/2026, "Sim, como o original").**
- Original: modal centralizado.
  - **Topo:** o projeto, ↑ ↓ para a tarefa anterior e a seguinte, "···" e ×.
  - **Esquerda:** concluir, título, descrição, subtarefas e o campo de comentar com anexo.
  - **Direita**, em blocos com "+": Projeto, Data, Prazo, Prioridade, Etiquetas, Lembretes e Local (Local fica fora: lembrete por local está fora do escopo).
- O conteúdo e as funções do painel atual (E40, E42, E43…) continuam; muda o arranjo.
- T: E2E (abrir, ↑ ↓, Esc), os E2E do painel atualizados e o passe de axe.

**E55 — Projeto como no original** · v0.11.0 (saiu da v0.10.0, que o Pedro pediu para publicar depois do E54)
- Caminho "Meus projetos /" no topo, "Adicionar uma descrição" abaixo do título e o rodapé "Inspire-se" quando o projeto está vazio (começar com um modelo; importar de CSV; "Enviar por e-mail" fica fora, por ser da nuvem).
- **Migração v20:** `projects.description` (checklist de propagação completo: backup, mescla, desfazer, builder).
- T: db (migração, desfazer), E2E (descrever um projeto).

**E56 — Relatórios como no original** · v0.11.0
- "Exportar" no topo à direita; chips de filtro (projetos, ação, data) abaixo do título, como no original; o grupo por dia no formato novo ("fev 9 · Segunda-feira 3").
- T: E2E.

**E57 — Importar o backup .zip do Todoist** · v0.11.0 (pedido do Pedro em 07/12/2026: o backup do Todoist vem em .zip e o ReaDo só aceitava um CSV por vez)
- O "Importar do Todoist" aceita o `.zip` do backup: todos os CSVs numa importação só (uma transação, um passo de desfazer), o nome do projeto sem o " [id]" do arquivo e o arquivo da Entrada ("Inbox", "Entrada" ou "Caixa de entrada") indo para a Entrada do ReaDo.
- Leitor de zip próprio sobre o `zlib` do Node (armazenado e deflate, sem zip64 nem criptografia), com limite de arquivos e de tamanho, sem dependência nova.
- T: unidade (leitor de zip, nomes, junção dos CSVs), db (importação e desfazer), E2E (pelas Preferências).

**E58 — Menus do projeto e dos Relatórios como no original** · v0.12.0 (escopo aprovado sem nova janela e sem comentários; achados de 07/12/2026 no Todoist instalado, fotos apagadas)
- **Menu do projeto** (o "···" da barra lateral e do topo), na ordem do original: Adicionar projeto acima / abaixo; Editar; Adicionar aos favoritos; Copiar link para o projeto; Abrir em nova janela (Ctrl+Shift+N); Ações do projeto ›; Salvar como modelo; **Aplicar um modelo** (o mesmo de "Comece com um modelo", E55); Comentários (c); Visualizar atividade; Importar e exportar ›; Arquivar; Excluir. Ficam fora: Compartilhar e Gerenciar extensões (nuvem).
- **"···" dos Relatórios:** Copiar link (Ctrl+Shift+C, um `reado://activity`) e Abrir em nova janela (Ctrl+Shift+N).
- **Hora de cada evento nos Relatórios** como no original: "fev 9 2026 16:21" (hoje: "7 de dez de 2026, 00:35").
- **A decidir com o Pedro:** "Abrir em nova janela" pede uma segunda janela do app (hoje há uma só), e "Comentários" de projeto pede tabela nova (está no backlog).
- T: E2E (ordem do menu, copiar link, aplicar modelo), unidade (formato da hora).

**E59 — Em breve como no original** · v0.13.0 (proposta; comparação de 07/12/2026 com o Todoist instalado, fotos apagadas)
- **Na lista do Em breve**, entre o título e os dias:
  - "Dezembro 2026 ▾" à esquerda, que abre um seletor de mês;
  - "‹ Hoje ›" à direita, que anda de semana em semana e volta para hoje;
  - uma faixa com os 7 dias da semana ("Seg 7", "Ter 8"…), com selo no dia de hoje; clicar num dia rola a lista até ele.
- Sem a linha "N tarefas" no Em breve (o original não mostra ali; no Hoje mostra).
- "Conectar calendário" fica fora (nuvem).
- **Filtros e Etiquetas:** o original tem "···" no topo direito; o conteúdo ainda não foi visto, então vem primeiro uma olhada (só abrir e fechar).
- T: E2E (faixa da semana, ‹ ›, Hoje, seletor de mês), unidade (a semana a partir do início configurado).

**E60 — Abrir anexos e subtarefas como no original** · v0.13.0 (pedido do Pedro em 07/12/2026: "o comportamento precisa ser igual ao original")
- **Verificar primeiro no Todoist instalado** (cópia do perfil, só abrir e fechar, sem confirmar nada), com fotos apagadas depois:
  - **anexo de comentário:** clicar abre uma pré-visualização dentro do app (imagem, PDF, texto?), ou o arquivo fora dele? O que há na pré-visualização (baixar, abrir no sistema, fechar, setas entre anexos)?
  - **subtarefa:** clicar numa subtarefa dentro do painel abre o próprio modal da subtarefa, com o caminho até a tarefa pai? Como se volta para a tarefa pai? E na lista, clicar numa subtarefa faz o mesmo?
  - outros "abrir" do painel: o contador de subtarefas da linha ("0/5 ›"), links no título e na descrição.
- **Igualar o ReaDo ao que for visto:**
  - hoje o anexo abre fora do aplicativo (no programa padrão do sistema); se o original pré-visualiza dentro, criar a pré-visualização no app, sem rede (imagem, PDF e texto), com a opção de abrir no sistema;
  - abrir subtarefas e voltar à tarefa pai do mesmo jeito.
- T: E2E (abrir anexo, abrir subtarefa e voltar), a11y da pré-visualização.

**E61 — Coluna direita do painel como no original** · v0.14.0 (ordem aprovada pelo Pedro em 07/12/2026: "pode seguir nessa ordem")
- Conferir no Todoist instalado: cada campo (Projeto, Data, Prazo, Prioridade, Etiquetas, Lembretes) mostra só o valor em texto, ou "+" quando vazio; clicar abre o seletor do campo.
- Trocar as caixas de seleção e os campos de formulário do ReaDo por esse formato, mantendo os seletores que já existem (data, prazo, repetição, etiquetas, lembretes).
- T: E2E (cada campo: vazio com "+", com valor, editar), a11y.

**E62 — Datas nas linhas como no original** · v0.14.0
- Conferir no original o formato da data na linha da tarefa ("fev 23 2024", "Amanhã", dia da semana, hora) e a cor de cada caso; igualar no ReaDo.
- T: unidade (formatos por distância e ano), E2E.

**E63 — Comentar e ações ao passar o mouse como no original** · v0.14.0
- Campo "Comentar" compacto, com avatar e clipe, como no original (e o que acontece ao clicar nele).
- Ícones ao passar o mouse nas linhas de tarefa e de subtarefa (editar, data, comentar, "···"), como no original.
- T: E2E, a11y.

**E64 — Rodada de comparação das telas restantes** · v0.14.0
- Hoje, Entrada, Busca, Preferências, menus de contexto da tarefa, e a barra lateral (topo com o perfil e o sino). Diferenças pequenas são corrigidas na própria etapa; as grandes viram etapas novas.

**E65 — Em breve contínuo como no original** · v0.14.0 (achado na conferência do E62, 07/12/2026, fotos apagadas)
- **Ao rolar o Em breve, o cabeçalho fica compacto e fixo:**
  - "Em breve" pequeno no centro da barra do topo, com o mês embaixo;
  - "‹ Hoje ›" na barra;
  - a faixa da semana fixa logo abaixo.
- **O selo da faixa marca o dia que está no topo da lista** (não só o dia de hoje), e o mês e a semana acompanham a rolagem.
- **Os dias seguem sem fim** (dezembro, janeiro…), cada um vazio com "Adicionar tarefa" (⊕ vermelho); fora do ano corrente, o título traz o ano ("jan 7 2027 · Quinta-feira").
- Hoje o ReaDo mostra 14 dias (mais a semana escolhida) e a faixa não acompanha a rolagem.
- T: E2E (rolar e a faixa acompanhar; ‹ › rolar a lista; dias além de 14), desempenho (dias carregados aos poucos).

**E66 — Topo da barra lateral como no original** · v0.14.0 (achado no E64, fotos apagadas)
- **No original:** o botão do perfil ("Pedro ▾"), o sino de notificações e o recolher a barra.
- **O menu do perfil:**
  - o nome com o progresso do dia ("0/5 tarefas", que leva à Produtividade);
  - Configurações (O depois S), Relatórios (G depois A), Imprimir (Ctrl P), Novidades, Experimentos recentes;
  - a versão, com o "Log de mudança";
  - Adicionar uma equipe, Sincronizar e Sair ficam fora (nuvem).
- **No ReaDo:** o logotipo e cinco ícones (busca, comandos, tema, preferências, recolher).
- **A decidir com o Pedro:** o ReaDo não tem usuário nem central de notificações. Proposta: um botão "ReaDo ▾" (ou com o nome que o usuário escolher) com esse menu, e sem o sino.
- T: E2E (o menu do topo e cada item).

**E68 — Remover anexo ao editar comentário, como no original** · v0.15.0 (escolha do Pedro em 07/12/2026)
- Na edição do comentário, cada anexo com a lixeira, como no original; "Atualizar" grava o texto e tira os anexos marcados, num passo de desfazer (o arquivo só é apagado do disco pela limpeza dos 30 dias, como no comentário excluído).
- T: db (atualizar com anexos removidos, desfazer e refazer), E2E.

**E69 — Rodada de comparação 2** · v0.15.0
- Preferências, Produtividade, Adicionar tarefa (em detalhe), quadro e Concluídas, no Todoist instalado e no ReaDo; diferenças pequenas corrigidas na etapa, as grandes viram etapas.

**E70 — Abrir em nova janela, como no original** · v0.15.0
- "Abrir em nova janela" (Ctrl+Shift+N) na tarefa, no projeto, nos Relatórios e em Filtros e Etiquetas: uma segunda janela do app com aquela visão ou tarefa, com o mesmo banco; o que muda numa janela aparece na outra.
- T: E2E (abrir a segunda janela, mudar algo nela e ver na primeira).

**E71 — Comentários de projeto, como no original** · v0.15.0
- O ícone de balão no topo do projeto abre os comentários do projeto (com anexos), como no original.
- **Migração v21:** tabela `project_comments` (ou `comments.project_id` com `task_id` opcional, a decidir no estudo), com o checklist de propagação completo (backup, mescla, desfazer, builder, Todoist JSON).
- T: db, migração, E2E.

### Backlog sem release

Itens de baixo valor para o uso local, ou que ainda dependem de estudo:
- **Layout de tabela** (colunas configuráveis com ordem e largura) — o maior dos layouts que faltam; recurso pago no original.
- **Comentários de projeto** (feito no E71; a tecla `c`, no E104).
- **Ícones de projeto** — exigiria um catálogo de ícones próprio (os do original não podem ser usados, pela nota legal).
- **Insights do projeto** (`i`) — o conteúdo da tela não foi estudado.
- **Tarefa de continuação** (linha especial na descrição que cria uma tarefa ao concluir) — não se sabe se está liberada para todos no original.
- **Temas nomeados** (*não confirmado*: 7 a 10 temas, conforme a fonte) — as cores de cada tema não foram estudadas.
- **Personalizar os botões do quick add** (quais aparecem e em que ordem) (feito no E101).
- **Várias janelas** (`Ctrl+Shift+N`, `Ctrl+Alt+Shift+N`).
- **Palavras-chave de filtro e de datas em outros idiomas** (o original tem 19; o ReaDo, pt e en).
- **Idioma de datas separado do idioma da interface** (`dateist_lang`).
- **Fuso fixo efetivo** (diferente do item 3, feito no E102 como linha só leitura, U1) contraria a decisão 17 e depende de uma necessidade real.
- **"3rd workday" sem recorrência** — não está documentado na ajuda do original.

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

[plano-continuacao]: PLANO-CONTINUACAO.md

## Progresso da execução (atualizado a cada etapa)

v0.3.1 (hotfix):
- [x] E37d mínimo (ci.yml), E4b, E4d, E29.1, E29.2, E29.3, E27b-hotfix, E29.5/5b/6/7, docs E4a/E5, versão 0.3.1, CHANGELOG, notas — commits b89867d, 83346bd, ce5803f, c0091dd.
- [x] PR #2 aberto; CI do PR verde (77 unit, 21 E2E); build.yml manual na branch verde nos 3 SOs (run 47470676688).
- [x] Publicada em 05/12/2026 com OK do mantenedor: PR #2 mesclado (fc0a518), tag v0.3.1, build da tag 47513867743, release com 10 arquivos + SHA256SUMS. M7 no Windows: só teste rápido (registrado em docs/manual-test-matrix.md).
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
- [x] E2 (v0.4.0) — logger.ts (logs/main.log, 1 MB × 3, console + erros), botão Registros do app, roteiro M7 em docs/manual-test-matrix.md (15 grupos, Validado em, modelo de issue), --demo-backup no script de capturas. M7 no Windows = mantenedor.
- [x] Preparo da release v0.4.0 — 14f94c1 (versão 0.4.0, docs/release-notes-v0.4.0.md, capturas, README) + 8145c9a (E37d: job Windows no ci.yml; teste do backup com path.join). Build 3 SOs verde (run 47494353952; a 1ª tentativa 47493813309 falhou no Windows pelo teste e no macOS por binding opcional não baixado — passou ao rodar de novo). CI do PR verde em Linux e Windows (47494359739).
- [x] v0.4.0 publicada em 05/12/2026 com OK do mantenedor: E2E locais 47/47 (v0.4.0) e 21/21 (v0.3.1, uma cópia de trabalho com node_modules em symlink empacota um app que não abre janela); PR #3 rebaseado para main via REST (`gh pr edit` quebra com Projects classic), mesclado (a4e3593), tag v0.4.0, build 47514679069, release Latest com 10 arquivos + SHA256SUMS (digests do GitHub conferidos). PR #4 = checksums em docs/. Script de release: `scripts/publish-release.sh`.
- [x] PAT revogado e `gh auth login --web` (05/12/2026). Roteiro M7 completo no Windows segue pendente.
- [ ] Próximo: v0.5.0 (E16, E17, E18, E22, E21a–c, E20, E19+E24c, E34b, E35b — precisa do export real do Todoist —, passe E36/a11y, M7, release).

### v0.5.0 (branch `release/v0.5.0`)
- [x] E16 subprojetos — b325d57. @shared/project-tree (buildProjectRows, effectiveParents tolerante a ciclo/pai ausente, projectMoveProblem, parentCandidates, indentedName); main: assertProjectParent em create/update/reorder (reorder valida a árvore final antes de gravar; ReorderProjectItem.parentId), projectSubtreeIds (CTE), delete/archive em cascata num passo, restore só do co-arquivado e subprojeto com pai inativo volta à raiz; ação de histórico 'project.move' (history-payload aceita 'move'); Sidebar em árvore (recolher em localStorage 'reado.collapsedProjects', arrasto lateral com projectDrop genérico, prévia de nível durante o arraste, favoritos também na árvore) e textos no catálogo (i18n 265→229); EditProjectDialog com "Projeto pai" e modo criar; menu "Adicionar subprojeto"; breadcrumb; seletores em árvore (painel, lote, Mover para com kind/depth). E2E novo de subprojetos (12/12 estável). LIÇÕES: dnd-kit engole cliques por 50 ms após um arraste (esperar 150 ms no E2E antes de clicar); no WSLg o deslocamento horizontal do arraste não bate com os px do Playwright — testar nível pelo limite (pai recolhido), não por px exatos.
- [x] docs PAT revogado (M10) — 3f0b651 (revogação confirmada pelo mantenedor em 05/12; falta revisão pós-revogação com login).
- [x] E17 opções de visão — 7ea2ef9. @shared/view-options (SortBy/GroupBy por visão, chave `project:<id>` etc., normalize, taskComparator c/ Collator pt-BR, sem data sempre por último, compareDayOrder, isManualOrder, withViewOptions); setting portátil `viewOptions` (zod, getSettings normaliza; "Restaurar padrões" mantém); MIGRAÇÃO v12 = tasks.day_order REAL (schema, mapper, upsert do undo c/ `?? null` p/ payload antigo, factories, perf-fixture); ReorderTaskItem.childOrder opcional + dayOrder; reorder detecta dayOrder; data nova (updateTask) e avanço da recorrência zeram dayOrder (só hora no mesmo dia mantém); selectors: buildTaskTree(compare), regroup (none/dueDate/priority/project/label; 1ª etiqueta), Hoje/Em breve por dayOrder; MainView: ViewOptionsButton (Popover), canDrag = manual + agrupamento padrão e nunca em etiqueta/filtro, soltar no mesmo dia renumera dayOrder 1..n; E17d: updateProject só viewStyle não loga, restoreProjectBundles não restaura view_style. Testes: 2.030 unit, 49 E2E. LIÇÃO: hora em teste de banco sempre com localIso (UTC quebra em Tóquio/Kiritimati).
- [x] E18 etiquetas e filtros — f639aa8. Favoritar etiqueta/filtro no menu da visão (labels já undoable; filtro não); Favoritos mistos (projetos em ordem de árvore, filtros, etiquetas; ícone do tipo); filters:reorder (transação, entrada informativa não-undoable, não apaga redo) + SortableFilterRow; store ordena filtros no initialize/refresh. 2.045 unit, 50 E2E (o novo 5×/5 estável, com reinício do app).
- [x] E39 esquema de cores — 1ba118a. Paleta oficial atual (decisão do mantenedor em 05/12), valores do Todoist 9.37.0 instalado. 2.085 unit, 50 E2E, screenshots regeradas.
- [x] Release v0.5.0 (pedido do mantenedor em 05/12, escopo reduzido: E16, E17, E18, E39) — 037f5dc; main por fast-forward e tag v0.5.0; Build 47530843297 ✅; release publicada (Latest, 11 assets, 10/10 conferidos contra SHA256SUMS); docs/SHA256SUMS-v0.5.0.txt em 3d4ee84. M7 Windows da v0.5.0 não feito. Sem PR (o token da época não podia criar PRs).
- [x] O que sobrou da v0.5.0 foi redistribuído entre a v0.6.0 e a v0.9.0 pelo estudo do Todoist (ver “Releases e ordem”).
- [x] Pacote .deb (fora do plano, pedido do mantenedor em 05/12/2026) — d1aa6fb: alvo `deb` ao lado do AppImage, dependências do Electron (ALSA, GBM), ícones 16–512 px, CI envia `release/*.deb`. O .deb da v0.5.0 foi anexado à release depois (gerado pelo CI da main, run 47534802272, com o mesmo código da tag); SHA256SUMS da release e de docs/ atualizados.
- [x] Documentação para continuar em outra máquina: este plano em `docs/PLANO.md`, `docs/DESENVOLVIMENTO.md`, `scripts/publish-release.sh` e `CLAUDE.md`.

### v0.6.0 (branch `release/v0.6.0`)
- [x] Estudo do Todoist original (05/12/2026), commit `docs: estudo do Todoist e plano revisado`. Feito por 5 agentes:
  - A1 estudou o app 9.37.0 instalado no Linux (cache da interface, estrutura dos dados locais e casca Electron);
  - A2 estudou a documentação pública;
  - A3 levantou o inventário do ReaDo;
  - A4 montou a matriz de 150 itens (146 confirmados e 11 afirmações refutadas);
  - A5 redigiu a proposta.
  - Na 2ª conferência por amostragem (8 itens), 1 afirmação caiu: a duração vale também sem hora. Já está corrigida no estudo e no E43.
  - Resultado: E19–E28, E34 e E35 refinadas, E40–E51 novas, releases v0.6.0 a v0.9.0, migrações v13–v19 remapeadas e decisões 18–25.
  - Linha de base, com `src/` igual ao da v0.5.0: 2.085 unit (mais 5 falhas esperadas), 50 E2E, i18n com 229 textos fixos.
- [x] E37 restante (d, g, i, k, l), commit `test: base de testes e CI (E37)`.
  - **d:** o `ci.yml` roda também nos pushes para `release/**`, com typecheck como passo próprio.
  - **g:** `BackupBuilder` em `src/shared/testing/backup-builder.ts`, nos formatos 2 e 1.
    - As fixtures de mescla, P1 antiga, recorrência inválida e desempenho passaram a usá-lo, com saída idêntica (0 diferenças em 17.727 linhas). A de desempenho declara o esquema 12 em vez de 11.
    - Helpers `openPanel`, `openTaskMenu`, `schedule`, `expectToast` e `launchApp(perfil, { language })`, que fecha o app se a abertura falhar.
  - **i:** passo "E2E subset packaged app (Windows)" no `build.yml`, nas tags ou pelo `workflow_dispatch` com `e2e_windows`; 9 testes marcados `@windows`.
  - **k:** `migrations.db.test.ts` (v7 com dados em todas as tabelas até a última versão, mesmo esquema de um banco novo).
  - **l:** já existia (`backup.db.test.ts`, "nenhuma tabela esquecida").
  - **Provas:** 7 testes de banco novos; 6 mutantes, todos mortos, num worktree isolado; bateria com 2.120 unit (mais 5 falhas esperadas), 51 de 51 E2E e perf verde.
  - **No GitHub:** CI da branch verde (run 47560575849, Linux e Windows) e Build manual com `e2e_windows` verde nos 3 sistemas (run 47560591300). No Windows, o subconjunto `@windows` passou 9 de 9 no app empacotado.
  - **LIÇÕES:**
    - um `launchApp` que falha sem fechar o app deixa processos vivos depois da suíte. Na 1ª rodada, o teste de subtarefas falhou junto (isolado passa 3 de 3; a ligação com o processo vivo é provável, não provada);
    - o catálogo `en` ainda não traduz o título das visões (E27c2), então o E2E em inglês espera pela navegação;
    - `pkill -f` com o nome do binário mata o próprio shell.
- [x] E22 sintaxe de filtros, commit `feat: sintaxe de filtros do original (E22)`.
  - **Motor (`lib/filter.ts`):**
    - a vírgula divide a consulta em partes (`FilterResult.parts`); escape com barra invertida;
    - prefixos com dois-pontos vêm de `FILTER_COLON_PREFIXES` (`@shared/i18n/keywords`): `date before:`, `com vencimento em:`, `criada antes de:`, `projeto:`, `p:`, `label:`, `priority:`, `q:`…;
    - `##`, `%` e `/`; curinga `*` por regex;
    - um termo inteiro que é data (via `parseDue`) ou "N dias";
    - períodos (semana, mês, trimestre, ano: este, próximo, anterior), `sem etiqueta`/`sem hora`/`sem prioridade`/`sem data de vencimento`, `od`, `view all`;
    - datas relativas "±N dias" também em português (o `parseDue` só lê o inglês);
    - o valor de uma data é resolvido de novo quando o dia muda, porque a consulta compilada fica em cache;
    - `FilterContext.sections` nos 4 chamadores (Sidebar, FilterDialog, selectors e o aviso "criada fora do filtro" no store); o cache confere também as seções.
  - **Visão:** com vírgula, uma lista por parte (`filterPartGroups`, ids `<filtro>:part:<n>`), cada tarefa só na primeira parte. Com vírgula, a opção de agrupar não se aplica.
  - **Aviso de upgrade:** `takeFilterSyntaxNotice`, uma vez por instalação, marcado em `localStorage` (`reado.filterSyntaxNotice`). Consulta até 1.024 caracteres no zod e no diálogo.
  - **Decisões de execução** (contestáveis):
    - o argumento de `#`/`@`/`/` continua sendo uma palavra, entre aspas ou com escape (no original ele vai até o próximo operador), para não quebrar o E implícito (`#Trabalho hoje`);
    - uma tarefa aparece só na primeira parte da vírgula (no original ela se repete), pelo mesmo motivo do agrupar por etiqueta do E17: cada linha precisa de um id único para foco, seleção e arrasto;
    - o aviso fica no `localStorage`, e não numa setting;
    - `-N dias` vai de hoje−N a ontem.
  - **Testes:** `filter-syntax.test.ts` (52 casos em pt e en), seletores (vírgula), validação (1.024), E2E (aviso uma vez e duas listas, com backup do `BackupBuilder`). O teste antigo `created:ontem` foi reescrito, porque `ontem` agora é válido. 5 mutantes, todos mortos, num worktree isolado.
- [x] E21a lembrete antes da tarefa, commit `feat: lembrete antes da tarefa (E21a)` (o E21 sai em partes: a, b, c, d).
  - **MIGRAÇÃO v13:** `reminders.relative_minutes`, `source` (padrão 'manual') e `deleted_at` (este ainda sem uso, reservado para o E24; as leituras já filtram `deleted_at IS NULL`).
  - **Propagação:** schema, `toReminder`, tipo `Reminder` (`relativeMinutes`, `source`), `CreateReminderInput` como união (`remindAt` ou `relativeMinutes`), zod em união e builder de backup no esquema 13. O teste de colunas do builder acusou a migração, como previsto no E37.
  - **Regra:** `planReminderShift` (`src/main/reminder-shift.ts`, pura) substitui o deslocamento do E21.
    - O absoluto anda pelo delta, como antes.
    - O relativo é recalculado a partir da hora nova; sem hora, fica parado, e o `listDueReminders` não o dispara.
    - O relativo só pode ser criado em tarefa com hora (`AppError reminder.needsTime`).
  - **Interface:** abas no painel (`aria-pressed`), seletor com `RELATIVE_REMINDER_MINUTES` (`@shared/reminders`), item da lista com "N antes" e o horário real no `title`, selo "suspenso".
  - **Testes:** 6 unit com relógio fixo (os cenários do relativo têm o horário guardado defasado, para recalcular ≠ deslocar), 3 db, formatação em pt e en, 1 E2E. 3 mutantes, todos mortos, num worktree isolado.
- [x] E21b lembrete automático, commit `feat: lembrete automático (E21b)`.
  - **Setting `autoReminderMinutes`** (`number | null`, padrão null): `AppSettings`, `DEFAULT_SETTINGS`, `getSettings` (inteiro de 0 a 10.080, senão null), zod (`nullable`). Portável, porque não entra em `MACHINE_LOCAL_SETTINGS`.
  - **`syncAutoReminder`** roda dentro da transação de `createTask` e de `updateTask` (quando a data muda): tarefa com hora ganha um lembrete relativo `source='auto'`, sem duplicar; tarefa sem hora perde o seu. Os manuais nunca são tocados.
  - **Preferências:** seletor com "Desligado" e as antecedências do E21a.
  - **Decisões de execução** (contestáveis):
    - desligar não apaga os automáticos existentes;
    - um automático que já existe mantém a antecedência quando a configuração muda;
    - o automático não entra no passo de desfazer da tarefa: desfazer a edição volta a tarefa, mas não recria nem apaga o automático. Ele se acerta na próxima gravação da tarefa.
  - **Testes:** 3 db (vermelhos pela asserção antes da implementação) e 1 E2E (Preferências → quick add com hora → "30 min antes" no painel).
- [x] E21c ações na notificação, commit `feat: concluir e adiar pela notificação (E21c)`.
  - **Parte pura (`src/main/reminder-actions.ts`):** `REMINDER_ACTIONS`, `snoozeUntil` (30 min, 3 h, amanhã às 9h locais), `createActionTokens` (uso único, 24 h, em memória), `parseReminderActionUrl` e `windowsToastXml` (escape, `launch` abre a tarefa, 4 botões `activationType="protocol"`).
  - **Aplicação:** `performReminderAction` (`src/main/reminder-action-apply.ts`, sem electron): Concluir usa `toggleTask`, então tem 1 passo de desfazer; Adiar chama `snoozeReminder`, que cria um lembrete avulso `source='snooze'`.
  - **Notificação (`reminder-notifications.ts`):** botões no macOS (`actions` + evento `action`) e no Windows (`toastXml`); no Linux, sem mudança. O `handleDeepLink` trata `reminder-action`.
  - **Testes:** 4 unit (puros) e 3 db; 2 mutantes, todos mortos. O roteiro M7 ganhou os itens 5.5–5.9.
  - **NÃO VALIDADO:** os botões no Windows e no macOS dependem do M7 manual (não há como clicar numa notificação nativa no CI).
  - **Decisão de execução:** os tokens ficam só na memória. Depois de reiniciar o app, um botão de um aviso antigo não faz nada (item 5.9).
- [x] E21d lembrete de teste, commit `feat: lembrete de teste (E21d)`.
  - **Canal novo:** IPC `reminders:test` (`IPC.remindersTest`, preload, `RemindersApi.test`) chama `desktop.testReminder` → `showTestReminder` (`reminder-notifications.ts`).
  - **Comportamento:** mostra mesmo com a preferência de notificações desligada e devolve `{ shown: false }` quando o sistema não tem notificações.
  - **Interface:** botão nas Preferências; os textos ficam no catálogo.
  - **Teste:** E2E com a `Notification` simulada no processo principal.
- [x] **E21 concluído** (a, b, c, d). Pendência: M7 dos botões da notificação no Windows e no macOS (itens 5.5–5.9).
- [x] E20 parte 1 (parser: c, d, e, f, g), commit `feat: adicionar tarefa com a escrita do original, parte 1 (E20)`.
  - **`parseQuickAdd`** devolve `recurrenceMode`, `reminders` (`QuickAddReminder`: `relativeMinutes` ou `remindAt`) e `issues` (`reminderNeedsTime`).
  - **Ordem de extração:** os lembretes `!` saem primeiro (`extractReminders`), para `!amanhã` não virar o vencimento; depois os tokens (`!!N`, `%etiqueta` numa só passada com `@`, para manter a ordem); depois o `parseDue`.
  - **`detectRecurrence`:** aceita `every!`/`a cada!` e `depois de N`/`after N` (modo `completion`). O `parseDue` ganhou `recurrenceMode` e `extractRecurrenceBounds` (UNTIL, COUNT, "a partir de" via `firstOccurrenceOnOrAfter`), que só roda com recorrência e antes das outras datas.
  - **Interface:** `useTaskCreation` envia `recurrenceMode` e cria os lembretes depois da tarefa. `QuickAddPreview` mostra os lembretes e o aviso. `formatReminder` passou para `lib/reminders.ts`.
  - **Decisões de execução:**
    - `!15h` = daqui a 15 h e `!às 15h` = às 15h (decisão 20, opção A);
    - `!depois` = agora + 4 h, arredondado para a hora cheia seguinte;
    - `!próxima semana` = próxima segunda às 9h;
    - um lembrete `!` num horário cai no dia da tarefa, ou hoje;
    - os lembretes do quick add são entradas próprias, e não o mesmo passo de desfazer da tarefa (E24).
  - **Testes:** `parser-quickadd.test.ts` (44 casos em pt e en; 43 vermelhos pela asserção antes da implementação), os antigos do parser e do chrono intactos, e 1 E2E.
- [x] E20 parte 2 (b descrição, h reconhecimento), commit `feat: descrição e reconhecimento de datas no Adicionar tarefa (E20)`.
  - **Hook `useQuickAdd`** (`lib/useQuickAdd.ts`): os 3 lugares (diálogo, janela rápida, composer) passam a usar o mesmo estado (texto, descrição, `datesOff`).
  - **Descrição:** `QuickAddDescription` + `titleKeyHandler` (seta para baixo no fim do título abre; Enter salva; seta para cima no começo volta).
  - **Datas:** `parseQuickAdd({ parseDates })`. O chip de data da prévia vira botão "Manter … no título". O campo vazio volta a ler datas.
  - **Setting `smartDateRecognition`** (portável, padrão true): `AppSettings`, `DEFAULT_SETTINGS`, `getSettings`, zod e um interruptor nas Preferências.
  - **Decisão de execução:** em vez do Backspace logo depois da data (no plano), o modo por ocorrência é só o clique no chip, que é visível e acessível. Backspace no fim do título já apaga texto e teria dois sentidos.
  - **Testes:** parser com `parseDates: false` (vermelho antes) e 1 E2E (descrição e manter a data no título).
- [x] E20 parte 3 (a seletores e `/Seção`), commit `feat: sugestões de projeto, seção e etiqueta no Adicionar tarefa (E20)`.
  - **Parte pura (`lib/quickAddTrigger.ts`):** `activeTrigger`, `triggerOptions` (busca sem acentos; "Criar" sem nome igual; seções do `#Projeto` digitado antes ou do projeto da visão) e `applyTriggerChoice` (aspas em nome com espaço; `%` vira `@`).
  - **Interface:** `useTriggerPicker` (`QuickAddPicker.tsx`). A lista é uma camada `popover` (`useLayer`), então o Esc fecha só ela. O campo continua `textbox` (com `aria-autocomplete`, `aria-controls` e `aria-activedescendant`), para não mudar o papel que todo lugar e todo teste usam.
  - **Parser:** `/Seção` e `/"Seção"` (`sectionId`, `sectionName`). Sem projeto, o trecho volta ao título; datas como `27/1` e URLs ficam no texto. `useTaskCreation` cria a seção nova.
  - **Bug achado no E2E e corrigido:** depois de escolher, o cursor era posto num `requestAnimationFrame`. Digitando rápido, ele voltava para trás do que já tinha sido digitado. Agora é aplicado num `useLayoutEffect`. Uma sonda tecla a tecla isolou a causa.
  - **Decisões de execução:**
    - a seção, o projeto e as etiquetas novos não entram no mesmo passo de desfazer da tarefa (E24);
    - o **E20i (teclas do editor: Shift+Enter, Ctrl+Enter acima e abaixo) passou para o E41** (teclado do original), porque depende da linha em que o composer está e do mapa de teclas.
  - **Testes:** 5 unit dos gatilhos (2 mutantes, todos mortos), 4 do parser para a seção (vermelhos antes) e 1 E2E (Esc só na lista, `#` com Enter, `/` com Tab em "Criar", seção nova no projeto).
- [x] **E20 concluído** (a, b, c, d, e, f, g, h; i → E41).
- [x] E40 parte 1 (a, b, c, d, g), commit `feat: adiar, concluir para sempre e tarefa não concluível (E40)`.
  - **Parte pura (`@shared/postpone`):** `postponeDate` (recorrente → `nextOccurrence` em modo due; até hoje ou sem data → amanhã; futura → +1 dia), `isUncompletable` e `taskDisplayContent`.
  - **Main:**
    - lote `postpone` (`task.postpone`, 1 passo, `updateTask` por tarefa mantém a hora e os lembretes);
    - `toggleTask({ forever })` (`task.completeForever`, sem avanço);
    - `AppError task.uncompletable` no `toggleTask`; o lote `complete` pula a tarefa e o botão da notificação a ignora;
    - `duplicateTask` sem as subtarefas concluídas (nem o que está abaixo delas);
    - setting `resetRecurringSubtasks` (portável, padrão true) no reabrir do E8i.
  - **Filtro:** palavra `uncompletable`/`incompletable`/`não completável`/`incompletável`.
  - **Interface:**
    - itens "Adiar" e "Concluir para sempre" no menu;
    - "Adiar" na barra de lote e no bloco de Atrasadas (toast "N tarefas adiadas");
    - linha e cartão sem caixa de concluir para `* `, com o título sem o prefixo;
    - interruptor nas Preferências.
  - **Decisão de execução:** como subtarefa, a não concluível não é concluída junto com a mãe, porque no ReaDo concluir a mãe não conclui as filhas.
  - **Testes:** 8 unit (vermelhos contra um stub com o comportamento antigo), 5 db (vermelhos antes), filtro em 4 formas e 1 E2E.
- [x] E40 parte 2 (e, f), commit `feat: copiar como texto e colar várias linhas (E40)`.
  - **Parte pura (`lib/taskText.ts`):** `taskAsText`, `splitPastedLines` e `mergePastedLine` (o que está no campo vale para todas as linhas; o da linha prevalece; as etiquetas se somam).
  - **Main:** `createTasks` (uma `mutation` `task.create` com `count`) e o IPC `tasks:createMany` (zod `taskCreateManySchema`, até 200).
  - **Renderer:**
    - `useTaskCreation` separado em `useInputBuilder`, para criar projeto e seção novos uma vez só, mais `useTasksCreation`;
    - store `createTasks` (toast "N tarefas criadas");
    - `usePasteLines` (`QuickAddPaste.tsx`) nos 3 lugares;
    - `ConfirmDialog` com uma ação secundária opcional;
    - `useQuickAdd.parseText`.
  - **e:** item "Copiar como texto" no menu e comando `copyTaskLink` (`Shift+Ctrl+C`, escopo `task`) no registro único.
  - **Decisão de execução:** sem tarefa em foco, o `Shift+Ctrl+C` não copia o link da visão. Os links `reado://` de filtro e das outras visões só existem no E28b, que vai ligar esse caso.
  - **Testes:** 3 unit (vermelhos contra um stub), 1 db (5 linhas = 1 passo; vermelho antes) e 1 E2E (copiar como texto, `Shift+Ctrl+C`, colar 3 linhas, desfazer as 3 com um Ctrl+Z).
- [x] **E40 concluído** (a–g).
- [x] E23 parte 1 (f, g), commit `feat: Em breve com Atrasadas e Hoje no topo (E23)`.
  - **f:** o Em breve começa por `overdue` (só com atrasadas; `kind: 'overdue'` traz "Reagendar" e "Adiar") e `today` (sempre, com `dueDate`). `totalOpen` conta os dois.
  - **g:** `formatGroupTitle` → "Hoje · 4 dez" / "Amanhã · 5 dez" / "Segunda-feira · 7 dez" e o ano quando é outro. O `it.fails` do bug do ano virou um teste normal: **a suíte não tem mais falhas esperadas**.
  - **Redes que mudaram:**
    - o teste de seletor do E23b (14 grupos → 16 com Atrasadas e Hoje; o título de amanhã é "Amanhã · 5 dez");
    - o E2E do E12, que conta 15 grupos no Em breve (Hoje + 14 dias) e arrasta para o dia 4: com o Hoje no topo, o dia 5 caiu na faixa de rolagem automática do dnd-kit perto da borda de baixo, e a tarefa ia parar no dia seguinte. Medido com uma sonda (destino em y≈653 numa janela de 783).
  - **Decisão de execução:** as teclas `Shift+→`/`Shift+←`/`T` da lista passaram para a parte 2, com a navegação do calendário (o `T` ainda é "Ir para Hoje" até o mapa de teclas do E41).
  - **Testes:** 6 de título (vermelhos antes), 2 de seletor (vermelhos antes) e 1 E2E (ordem Atrasadas › Hoje › Amanhã).
- [x] E23 parte 2a (a semana, c "+N mais", e criar num dia), commit `feat: calendário com semana, "+N mais" e adicionar num dia (E23)`.
  - **Parte pura (`lib/calendarGrid.ts`):** `weekDays` (2 inícios de semana) e `futureOccurrences` (usa o `nextOccurrence`, então respeita COUNT e UNTIL; a interface fica para a 2b).
  - **`CalendarView` reescrito:**
    - data âncora; modo mês ou semana guardado em `localStorage` (`reado.calendarMode`);
    - `Shift+←`/`Shift+→` e o botão Hoje;
    - semana com "dia inteiro" primeiro e as com hora em ordem;
    - "+N mais" expande o dia na célula (`aria-expanded`);
    - "+" por dia abre o quick add com `dueDate`;
    - o `data-day` foi mantido (E12).
  - **i18n:** os textos fixos do calendário foram para o catálogo; catraca de 229 para 225.
  - **Decisão de execução:** a semana ainda não tem a grade por hora com altura pela duração. Isso depende do E43 (duração); até lá, a ordem por hora dentro do dia.
  - **Testes:** 3 unit (semana e ocorrências futuras com COUNT) e 1 E2E (3 + "+2 mais" → 5; "+" cria no dia; semana mostra o dia inteiro; `Shift+→` troca a semana; o modo fica depois de reabrir).
- [x] E23 parte 2b (d, "Sem data", h), commit `feat: calendário acessível, "Sem data" e ocorrências futuras (E23)`.
  - **d:** `role="grid"` com `row`, `columnheader` e `gridcell`.
    - Roving tabindex (a célula do dia guardado, senão hoje); setas ±1 e ±7, PageUp/PageDown por período (sair da grade move a âncora); Enter abre o quick add do dia.
    - `aria-label` "4 de dezembro, N tarefas"; `aria-current="date"` em hoje.
    - Os chips continuam na ordem do Tab, e o "+" do mouse fica fora dela (o Enter faz o mesmo).
  - **Sem data:** `NoDateBar` (região com nome) lista até 30 tarefas abertas sem data, que podem ser arrastadas para um dia. Soltar na barra faz `updateTask` sem data e mostra o toast "… ficou sem data".
  - **h:** "Ocorrências futuras" (checkbox, `localStorage` `reado.calendarFuture`) mostra as `futureOccurrences` dos dias visíveis como marcas tracejadas, sem ação.
  - **Bug achado pela bateria e corrigido:** o foco da célula ia num `requestAnimationFrame` e chegava depois da próxima leitura ou tecla (o teste passava isolado e falhava na suíte). Agora vai num `useLayoutEffect`, como no seletor do E20.
  - **Testes:** 1 E2E (grade, setas, Enter, Sem data, ocorrências; 5 de 5 depois da correção) e o axe da bateria.
- [x] **E23 concluído** (a–h). Pendências: a grade por hora na semana depende do E43 (duração); o `T` para voltar a hoje fica para o E41, junto com o mapa de teclas.
- [x] E19 parte 1 (a, e, f = **E24c**), commit `feat: editar comentário e excluir com Desfazer (E19, E24c)`.
  - **Main:**
    - `updateComment` (1 passo, `comment.update`);
    - `deleteComment` lógico e desfazível (`comment.delete`); o arquivo do anexo fica no disco;
    - `purgeDeletedCommentAttachments` no boot apaga arquivo e linha dos comentários excluídos há mais de 30 dias (`DELETED_ATTACHMENT_DAYS`). `deleteAttachmentsForComment`, que apagava na hora, foi removida;
    - `Comment.edited` (`updated_at` ≠ `posted_at`);
    - IPC `comments:update` (zod `commentUpdateSchema`); criar e editar com até 15.000 caracteres.
  - **Histórico:** payload `comment` (`before`/`after` = `CommentRow`: id, content, updated_at, deleted_at). `applyItem` escreve a linha com `writeCommentRow`; `comment` entrou em `UNDOABLE_ENTITY_TYPES`; códigos `comment.update`/`comment.delete` no catálogo; `priority-review` ignora o payload novo.
  - **Interface:** lápis e edição inline (Ctrl+Enter salva; o `onEscape` do painel descarta só a edição), "(editado)", toast "Desfazer", confirmação só com anexo (decisão 12). O painel recarrega os comentários quando o histórico anda (`history.undoSeq`).
  - **Testes:** 3 db (editar e desfazer/refazer; excluir mantém o arquivo e desfazer devolve; limpeza só depois de 30 dias; vermelhos antes), 1 de validação (15.000; vermelho antes) e 1 E2E.
- [x] E19 parte 2 (c), commit `feat: busca em comentários (E19)`.
  - **MIGRAÇÃO v14:** `comments.search_text` (NOT NULL DEFAULT ''), com o backfill 14 (`backfillCommentSearchText`, idempotente, onde está vazio). Roda na migração e, pelo `runBackfillsSince`, na importação de backups antigos.
  - **Escrita:** `createComment`/`writeCommentRow` gravam `normalizeText(content)`.
  - **Busca:** `searchComments` (LIKE com `\` escapando `%`/`_`, sem os excluídos, uma por tarefa, trecho com reticências) e o IPC `search:comments` (zod `searchCommentsSchema`).
  - **Renderer:** `searchAll` aceita `commentMatches` (pontuação 5, depois de título, projeto, etiqueta e descrição; `commentSnippet` no resultado). O `SearchDialog` pede os comentários depois de 150 ms e mostra "💬 trecho".
  - **Builder** no esquema 14 (`comments.search_text`, que não existia no formato 1).
  - **Testes:** 2 db (busca, edição, desfazer e exclusão; migração v14; vermelhos antes), 1 unit da busca (vermelho antes), uma sonda do LIKE com `%` e `_`, e 1 E2E (backup de esquema 13 importado, Ctrl+K acha pelo comentário, com o trecho).
- [x] E19 parte 3 (d), commit `feat: Markdown e links em títulos, descrições e comentários (E19)`.
  - **`@shared/markdown`:** `parseInline`, `parseBlocks` e `safeUrl` devolvem **dados** (`InlineNode`/`BlockNode`), não elementos React, porque o `shared` também compila para o main. O `RichText` (renderer) monta os elementos, sem `innerHTML`.
    - Linha: negrito, itálico (só no começo de palavra), tachado, código e links `[t](u)`, URL solta e imagem como link.
    - Bloco: H1/H2, citação, listas e bloco de código.
  - **`RichText`:** modos `inline` (sem `<a>`; título da linha e cartão do quadro), `block` (comentários e descrição) e `plain`. Os links usam `<a target="_blank">`: o `secureWindow` nega a janela e chama `shell.openExternal`; o `mailto:` foi acrescentado lá.
  - **Painel:** a descrição é mostrada formatada; clique (fora de link) ou "Editar descrição" volta à `textarea`.
  - **Rede que mudou:** o E2E "bloqueia rede" passou a olhar só os elementos que carregam recursos (`img`, `script`, `iframe`, `video`, `audio`, `source`, `link`), como o plano previa: um `<a>` não carrega nada.
  - **Testes:** 7 unit do parser (inclusive `javascript:` e `<img onerror>` virando texto); 3 mutantes. O M2 (itálico no meio da palavra) sobreviveu na 1ª rodada e ganhou o caso `snake_case_ fim`, que o mata. E 1 E2E (negrito na linha sem `<a>`, título e lista na descrição, link com `href`, código sem virar elemento, editar a descrição).
- [x] E19 parte 4 (b), commit `feat: arrastar e colar anexos, colar arquivo cria tarefa (E19)`.
  - **Staging (`attachment-staging.ts`):**
    - `stagePaths` passou a ser usado também pelo seletor de arquivos;
    - `stageBytes` grava a imagem colada em `temp/reado-paste` e devolve um token;
    - os canais novos são `attachments:stagePaths` e `attachments:stageImage`, com zod.
    - O preload tira os caminhos com `webUtils.getPathForFile`. Um `File` criado pela página não tem caminho e é descartado.
  - **Comentário:** `onDrop` e `onPaste` no campo de comentário. Quando o arquivo não existe em disco (imagem copiada), o renderer manda os bytes.
  - **Lista:** colar com arquivos na Caixa de entrada ou num projeto, fora de um campo e de um diálogo, chama `pasteFilesAsTasks`. Esse método usa `tasks:createWithAttachments` (`createTaskWithAttachments` num `mutation` só) e cria uma tarefa por arquivo.
  - **Abrir com o ReaDo:** `filesFromArgv` lê o `argv` na abertura e no `second-instance`; o macOS usa `open-file`. O main prepara os arquivos e manda `app:open-files`, e o quick add abre com `defaults.attachments`. A `store.createTask(input, attachments)` usa o mesmo canal de um passo só.
  - **Fica para decidir:** associar tipos de arquivo ao ReaDo no `.desktop` do Linux (`fileAssociations`). Sem isso, o app não aparece no "Abrir com" do GNOME, e registrá-lo mexeria nos padrões do sistema do usuário.
  - **Electron 45:** o `clipboard` do main ficou assíncrono, com `write([ClipboardItem])`, e não tem mais `writeImage`. O E2E usa `ClipboardItem` com um `Blob`.
  - **Testes:**
    - unit: 2 de staging, 1 de `createTaskWithAttachments` (com desfazer) e 3 de `filesFromArgv`;
    - E2E: colar imagem no comentário e na lista, e abrir arquivo pelo `argv`. O `launchApp` ganhou `extraArgs`.
    - Mutante sem o listener de colar da lista: morto no toast. Para isso, o renderer mutado foi trocado numa cópia do `app.asar`, porque empacotar num worktree com `node_modules` em symlink não funciona.
    - O E2E de abrir arquivo é vermelho no app anterior.
- [x] **E19 concluída** (a–f; o f é o E24c).
- [x] Release v0.6.0 (05/12/2026), publicada a pedido do mantenedor com E37, E22, E21, E20, E40, E23 e E19 (com o E24c). O E41 e o passe de E36/a11y passaram para a v0.7.0. M7 da v0.6.0 pendente.
- [x] E41 parte 1 (a, c, d, g e E20i), commit `feat: teclado do Todoist (E41)`.
  - **Mapa do original:** conferido no app 9.37.0 instalado (só leitura). Os identificadores e as teclas vieram do bundle; o layout da ajuda, de screenshots de uma cópia do perfil aberta pelo CDP em `$SCRATCH`, apagadas depois.
  - **`lib/commands.ts`:**
    - `KeyBinding.after` para as sequências;
    - `KeySequence`, com tempo-limite de 1,5 s: a 1ª tecla é do escopo global e, enquanto a 2ª é esperada, a linha da tarefa não pega teclas, então `g t` nunca define a data;
    - grupos da ajuda como no original (`HELP_GROUPS`);
    - entradas `scope: 'help'`, só de exibição (sintaxe do quick add e teclas do editor).
  - **Ações novas:**
    - `openTask(id, { focus })`, que substituiu o `editTitle`, com os focos título, etiquetas, comentário e lembretes;
    - `TaskMenu startWith: 'priority'`, só com as prioridades;
    - `revealTask` (`Shift+G`, foco por `useLayoutEffect`);
    - `sidebarOpen` (guardado no `localStorage`);
    - `listRequest` (`a`, `Shift+A`, `Ctrl+Alt+0`, `Alt+P`);
    - `GoToDialog` (`g p`, `g l`, `g /`);
    - `focusSidebarOrView` (`F6`, pelas regiões `data-region`).
  - **Composer:** `Shift+Enter` e `Ctrl+Enter` posicionam a próxima tarefa pelo `orderNextTo`.
  - **Fica para depois:**
    - `d`/`Shift+D` (prazo), com o E42;
    - `g c` (Concluídas), com o E44f;
    - b (seleção), e (projeto e calendário) e f (arrasto pelo teclado) nas próximas partes.
  - **Testes:** 4 unit novos do registro (teclas, sequências com tempo-limite, ajuda, grupos). Os 3 mutantes morreram: sem tempo-limite, a linha pegando a 2ª tecla e `t` navegando. O E2E E15 foi atualizado e há 2 E2E novos: `y`, `e`/`z`, `u` sozinho, `g u`, `g p`, `Shift+G`, `Shift+T`, `m` e a ajuda; e `a`, `Shift+A`, Enter e `Ctrl+Enter`.
- [x] E41 parte 2 (b), commit `feat: seleção do Todoist (E41)`.
  - **`lib/selection.ts`:** `selectRange` e `extendSelection`, funções puras.
  - **Teclas e cliques:** os comandos de lista `extendDown`, `extendUp`, `selectAll` e `focusBulkBar` ficam no `onListKeyDown`. As setas de navegação passaram a exigir `shift: false`, porque "símbolos ignoram o Shift" fazia o `Shift+↓` também mover. O `onSelectKey(id, mode)` trata o `Ctrl+clique` e o `Shift+clique`.
  - **Bug achado pelo E2E e corrigido:** a âncora do intervalo era lida dentro do *updater* do `setSelectedIds`, que roda depois de a âncora mudar.
  - **Testes:** 2 unit de seleção; casamento das teclas novas no teste do registro; 1 E2E (`x`, `Shift+↓`, `,`, `Ctrl+A`, `Ctrl+clique`, `Shift+clique`).
- [x] E41 parte 3 (e), commit `feat: teclas de projeto e do calendário (E41)`.
  - **Escopo `view` no registro:** só vale sem tarefa em foco; o listener global ignora eventos de dentro de `[data-task-id]`. O `OVERLAP` não cruza `view` com `task`, então `t` e `d` podem ter os dois sentidos.
  - **Despacho:** os pedidos vão pelo `listRequest`. O `MainView` atende os de projeto e o `Shift+V` do Em breve; o `CalendarView` atende `t` e `Shift+←/→`.
  - **Bug de remontagem evitado:**
    - o `nonce` vem de um contador da sessão;
    - o `setActiveView` limpa o pedido;
    - o calendário ignora o pedido que já existia quando ele montou.
  - **Diferença que fica para o E44/E45:** no original, `Shift+V` abre o popover "layout e visão"; aqui ele alterna o layout, até o E44 juntar layout e opções num menu só.
  - **Testes:** 1 unit (escopo `view`, e `t` da tarefa vencendo) e 1 E2E (`p` ordena, `s`, `w`, `Shift+V` no projeto e no Em breve, `Shift+→` e `t` no calendário).
- [x] E41 parte 4 (f, núcleo), commit `feat: mover tarefas pelo teclado (E41)`.
  - **Como funciona:** o `Shift+Espaço` na linha foca a alça (`data-drag-handle`) e dispara nela um `keydown` com `code: 'Space'`, a tecla de início do `KeyboardSensor` do dnd-kit. Daí em diante, setas, `Espaço` e `Esc` são do dnd-kit, com os anúncios do catálogo. O `Espaço` de selecionar passou a exigir `shift: false`.
  - **No E2E:** o dnd-kit liga as setas um instante depois de pegar a tarefa, sem sinal observável. O teste aperta a seta até o anúncio mudar; uma tecla perdida não move nada. Ficou estável em 4 repetições.
  - **Fica para a parte 5:** soltar uma tarefa num projeto da barra lateral (com `F6` no teclado, e também com o mouse). Hoje a barra lateral tem um `DndContext` próprio, e isso pede um contexto comum no `App`.
  - **Testes:** casamento de `Shift+Espaço` e `Espaço` no unit; 1 E2E (pegar, mover, soltar; pegar, mover, `Esc`).
- [x] E41 parte 5 (f restante), commit `feat: soltar tarefas na barra lateral (E41)`. **E41 concluída**, com o E20i; só o `d`/`Shift+D` (prazo) fica para o E42 e o `g c` para o E44f.
  - **Sem `DndContext` comum:** a barra lateral marca os alvos com `data-drop-target` (`inbox`, `today`, `project:<id>`).
    - Mouse: o `onDragMove` do `MainView` acha o alvo pelo ponteiro (`elementsFromPoint`).
    - Teclado: um listener em captura, só durante um arrasto iniciado pelo teclado, trata `F6`, as setas, `Espaço`/`Enter` e `Esc`. Ao soltar, ele encerra o arrasto do dnd-kit com um `Escape` sintético e move a tarefa.
  - **`lib/sidebarDrop.ts`:** `sidebarDropAction` (Entrada e projeto chamam `moveTasks` no nível de cima e sem seção; Hoje usa o `bulkTasks` `schedule`, que mantém a hora) e os helpers de DOM. O anúncio vai para uma região "live" própria.
  - **Testes:** 1 unit e 1 E2E (teclado até um projeto; mouse em Hoje). O mutante sem `onDragMove` foi morto no E2E (renderer trocado numa cópia do `app.asar`).
- [x] E42 parte 1 (a, b, f), commit `feat: prazo da tarefa (E42)`.
  - **Banco:** migração v15, com `tasks.deadline TEXT` e índice parcial. O prazo foi propagado pelo mapper `toTask`, pelo upsert de `restoreTaskSnapshots` (desfazer, arquivo), por create, update e duplicate e pelo `checkedDeadline`, que recusa hora tanto no banco quanto no zod (`dateKey`). Também chegou aos tipos e à API, à importação do Todoist (`deadline.date` no JSON e coluna `DEADLINE` no CSV), ao BackupBuilder (esquema 15, `NEWER_THAN_LEGACY`) e às factories.
  - **Interface:**
    - `DueDatePicker` ganhou o modo `dayOnly`, sem hora e sem repetição, com "Sem prazo";
    - campo "Prazo" no painel;
    - item "Prazo" no `TaskMenu` (`startWith: 'deadline'`);
    - teclas `d` e `Shift+D`;
    - selo na linha com o ícone de alvo (`lib/deadline.ts`, com `deadlineText` e `deadlineTone`), vermelho quando vence, como no original (conferido num screenshot do app instalado).
  - **Testes:** 4 db (independente do vencimento, com desfazer; hora recusada; duplicar; migração v14 → v15), 2 unit de exibição, 1 do parser do Todoist e 1 E2E (`d`, seletor sem hora, selo, painel, `Shift+D`, `z`).
- [x] E42 parte 2 (c, d), commit `feat: prazo no Adicionar tarefa e nos filtros (E42)`.
  - **Quick add:** `extractDeadline` no parser roda antes dos outros tokens. O `{texto}` passa pelo `parseDue` e só o dia vale; recorrência ou sobra de texto deixam as chaves no título. O resultado vai em `ParsedQuickAdd.deadline`, que entra na prévia e no `useInputBuilder`.
  - **Filtros:**
    - `deadlineOn`, `deadlineBefore` e `deadlineAfter` no `FILTER_COLON_PREFIXES`;
    - `noDeadline` no `FILTER_KEYWORDS`;
    - `DateField 'deadline'`, comparado por dia;
    - `{X}` no tokenizador.
    - `no due date` continua igual a `no date` (como decidido no plano).
  - **Testes:** 3 unit do parser, 2 de filtro e 1 E2E (`{amanhã}` na prévia e na linha; filtro `prazo antes de: daqui a 3 dias`).
- [x] E42 parte 3 (e, g), commit `feat: ordenar e agrupar por prazo (E42)`. **E42 concluída.**
  - **Opções de visão:** `SortBy` e `GroupBy` ganharam `deadline`; o comparador põe as tarefas sem prazo no fim e o `regroup` cria os grupos `deadline:overdue`, `deadline:<dia>` e `deadline:none`.
  - **Bug achado pelo E2E:** o zod de `settings.viewOptions` tinha os enums escritos à mão e recusava `deadline`. Agora ele usa `SORTS` e `GROUP_BYS` de `@shared/view-options`, e um teste de unidade confere que todo par oferecido passa (vermelho com os enums antigos).
  - **g (templates):** pela regra do plano, os templates não copiam as datas de vencimento, então também não copiam o prazo; não houve código novo.
  - **Testes:** 1 unit de ordenação e agrupamentos oferecidos, 1 do `regroup`, 1 da validação e 1 E2E (ordenar e agrupar por prazo na Caixa de entrada).
- [x] E24 parte 1 (a), commit `feat: desfazer de seções (E24)`.
  - **Base genérica (`db/rows.ts`):**
    - `readRows`, `writeRows` (upsert pelas colunas do `PRAGMA table_info`; ignora colunas de outra versão) e `logRows`;
    - payload `RowHistoryPayload` (`entity` `section`/`filter`/`reminder`/`template`, `before`/`after` com as linhas cruas);
    - `planRows`: desfazer regrava `before` e remove o que só `after` tinha.
    - Os códigos novos vão no próprio `label`: o `actionFromLegacyLabel` passou a aceitar códigos válidos.
  - **Seções:** criar, renomear e reordenar (um passo para a ordem toda) registram as linhas. Excluir virou `mutation('section.delete')`: apaga as tarefas-raiz da seção com o `deleteTask` (que leva as subtarefas) e depois a seção, como no original (conferido no bundle: "a seção e as N tarefas dela serão excluídas"). Desfazer a criação de uma seção tira dela as tarefas que entraram por fora do histórico (mesma regra do projeto no E29.4).
  - **Interface:** a confirmação conta as tarefas ativas da seção; depois de excluir, a store recarrega e mostra o toast "Seção excluída" com Desfazer.
  - **Bug pego pelo E2E:** o seletor da contagem usava `section` antes da declaração (TDZ), o que derrubava toda visão de projeto. O TypeScript não acusa isso dentro de closures.
  - **Testes:**
    - 3 db novos (criar e renomear, reordenar, excluir com tarefas e subtarefas, com desfazer e refazer);
    - 3 testes antigos ajustados ao comportamento novo: o passo informativo virou criar comentário, o desfazer da criação do projeto ficou em dois passos e a seção do E29.7 agora morre por fora do histórico;
    - 1 E2E (excluir seção com tarefa, contagem na confirmação, toast Desfazer). O E2E antigo da seção excluída (E29.7) foi reescrito para o comportamento novo.
  - **Falha intermitente:** o E2E de subtarefas falhou uma vez na suíte inteira e passou 3 vezes sozinho. Hipótese, não provada: a lista renderiza de novo depois do último `addTask` e o foco cai num elemento que sai da página. O teste agora espera o foco real antes do `Ctrl+]`.
- [x] E24 parte 2 (b e extras), commit `feat: desfazer de filtros, lembretes e templates (E24)`. **E24 concluída.**
  - **Mesma base de linhas da parte 1:** `logRows` em `createFilter`, `updateFilter` (editar e favoritar), `reorderFilters` (um passo), `deleteFilter`, `createReminder`, `deleteReminder` (agora lógico, com `deleted_at` da v13), `createTemplateFromProject` e `deleteTemplate`. O teste antigo "reordenar filtros não entra no desfazer (até o E24b)" foi invertido.
  - **Interface:**
    - toasts com Desfazer em "Filtro excluído", "Lembrete excluído" e "Template excluído";
    - o painel recarrega os lembretes quando o `undoSeq` muda (o agendador já consulta o banco periodicamente).
  - **Testes:** 3 db (filtro: criar, editar, favoritar, reordenar, excluir; lembrete: criar, excluir lógico; template: salvar, excluir; todos com desfazer e refazer) e 1 E2E (excluir filtro e desfazer pelo toast).
- [x] E44 parte 1 (a–e), commit `feat: Mostrar, as opções de visão do Todoist (E44)`.
  - **Conferido no app instalado:** screenshots do popover "Mostrar" no Hoje e num projeto, com os presets de cada critério.
  - **Modelo (`@shared/view-options`):**
    - `ViewOptions` ganhou `showCompleted` e `filterBy` (`due`, `deadline`, `created`, `priorities`, `labelIds`);
    - `SortBy 'project'` e `GroupBy 'createdAt'`;
    - `countViewOptions` (o "Mostrar: N") e `matchesViewFilter`.
    - **Decisão:** predicados diretos em vez de consultas de texto no motor de filtros. As datas contam as atrasadas, como no estudo ("atrasadas ou hoje").
    - A validação das preferências passa pelo `normalizeViewOptions`, então configurações da v0.6 (três campos) continuam valendo.
  - **Seletores:** `buildViewData` virou um invólucro de `buildBaseViewData`. Ele filtra antes e, com "Tarefas concluídas", põe cada concluída sob a mãe aberta ou no fim do grupo (`placeCompleted`). Desligado, não mostra concluídas.
  - **Interface:** `ViewOptionsButton` reescrito no layout do original:
    - interruptor "Tarefas concluídas";
    - seções "Classificar" e "Filtro" recolhíveis;
    - listas de marcar para Prioridade e Etiqueta (com busca);
    - "Redefinir tudo" com Desfazer local no toast.
  - **Fica para o E45:** os blocos de layout (Lista, Painel, Calendário) dentro do popover.
  - **Testes:**
    - unit: 4 do modelo e 1 do seletor; 3 testes antigos de concluídas reescritos para o comportamento novo;
    - E2E: 1 novo (sem vencimento, concluídas, reabrir, redefinir e Desfazer) e 3 ajustados ao botão novo.
- [x] E44 parte 2 (f), commit `feat: visão Concluídas (E44)`. **E44 concluída.**
  - **Conferido no app instalado:** o `g c` do original abre o relatório "Tarefas concluídas recentemente", com grupos por dia e linhas "Você concluiu" com tarefa riscada, projeto e data e hora. Os filtros de espaço de trabalho e de pessoas ficaram fora, porque são de colaboração.
  - **Main:** `listCompletions({ projectId, since, limit })` na `task_completions` (uma linha por conclusão); IPC `completions:list`, com zod.
  - **Renderer:** `ActiveView { type: 'completed' }`, `CompletedView` e o comando `goCompleted` (`g c`, paleta).
  - **Testes:** 1 db (ordem, recorrente duas vezes, filtro por projeto, pela Caixa de entrada e por data) e 1 E2E (`g c`, contagem, sem botão de reabrir, filtro por projeto).
- [x] E43 parte 1 (a, b), commit `feat: duração da tarefa (E43)`.
  - **Conferido no app instalado:** o botão "Hora" do seletor de data abre "Hora" e "Duração" ("Sem duração", 15m, 30m, 45m, 1h, 1h30m, 2h…), e a linha mostra o intervalo início–fim.
  - **Banco:**
    - migração v16, com `duration_amount` e `duration_unit`;
    - `checkedDuration`: minutos de 1 a 1.439; dias só por importação, até 365;
    - propagação igual à do prazo: mapper, upsert, create, update, duplicate, zod, tipos e API, BackupBuilder (esquema 16) e factories.
  - **Interface:**
    - `lib/duration.ts`, com `formatDuration` no formato do original, `DURATION_CHOICES` e `durationEnd`;
    - campo "Duração" no `DueDatePicker` (prop `duration`), ao lado da hora;
    - na linha, o intervalo "15:00–16:30" com hora, ou o selo com o relógio sem hora.
  - **Testes:** 4 db (com e sem data e desfazer; limites; duplicar; migração v15 → v16), 3 unit de exibição e 1 E2E (intervalo com hora; selo sem hora).
- [x] E43 parte 2 (c, d, e), commit `feat: duração no Adicionar tarefa, na semana e na importação (E43)`. **E43 concluída.**
  - **Quick add:** `extractDuration` no parser, depois dos lembretes e antes das datas. Só unidades de tempo valem, então "por 3 meses" fica para a recorrência. Um intervalo vira "às HH:MM" para o `parseDue` marcar o início. O resultado vai em `ParsedQuickAdd.durationAmount`, que entra na prévia (selo do relógio) e na criação.
  - **Semana do calendário:** o `CalendarChip` virou um bloco com o intervalo e a altura `weekBlockHeight` (1 px por minuto, de 22 a 240). A alça da borda (`role="separator"`) usa `resizedDuration`, em passos de 15 min.
  - **Fica pendente:** "soltar uma tarefa sem hora num horário cria 30 min" pede uma grade de horas, que a semana do ReaDo não tem (ela lista os blocos em ordem).
  - **Importação:** `readDuration` lê o `duration` do JSON e as colunas do CSV; a exportação fica com o E49.
  - **Testes:** 3 unit do parser, 1 de altura e redimensionamento, 1 da importação e 1 E2E (`for 45min` na prévia, `9:30-10:00` na linha, bloco na semana, arrastar a borda até 1h).
- [x] E46, commit `feat: Quick Find, busca e comandos num menu só (E46)`. **E46 concluída.**
  - **Conferido no app instalado:** o `Ctrl+K` do original, vazio e com texto. Ele mostra seções por tipo, sem as abas que o plano citava a partir da documentação; sigo o app.
  - **Uma janela só:**
    - a `SearchDialog` virou o Quick Find; a `CommandPalette` ficou só com o hook `usePaletteCommands`;
    - `searchMode: 'all' | 'commands'` na store; o `Ctrl+Shift+P` abre a mesma janela no modo comandos, com o rótulo "Paleta de comandos", e o E2E do E15 continua valendo;
    - `openSearch` e `openCommandPalette` guardam a tarefa em foco.
  - **`lib/search.ts`:** resultados de filtros salvos, `looksLikeFilterQuery` (a consulta vai para o `runFilter` do E22) e `recentSearches`/`rememberSearch` (5, no `localStorage`).
  - **Ações:** "Salvar como filtro" (cria o filtro com a consulta e abre) e "Buscar nas concluídas" (nome e descrição).
  - **i18n:** a catraca baixou para 213.
  - **Testes:** 3 unit (filtros, sintaxe, recentes), 1 de desempenho (10 mil tarefas e 2 mil trechos de comentário, abaixo de 50 ms, o melhor de 5) e 1 E2E (comando pelo `Ctrl+K`, `#ObraQF & p1`, buscar nas concluídas). Nomes de projeto com espaço pedem aspas ou `\` na sintaxe de filtros (regra do E22).
- [x] E34b, commit `feat: quadro pelo teclado (E34b)`.
  - **`BoardView` reescrito com dnd-kit**, no lugar do arrasto nativo do HTML5:
    - cartões ordenáveis por coluna e entre colunas;
    - colunas ordenáveis pela alça (`reorderSections`);
    - `ShiftSpaceKeyboardSensor`, um `KeyboardSensor` que só começa com `Shift+Espaço`;
    - anúncios com `data.label`.
  - **Detecção de colisão:** o que está sob o ponteiro ganha, e um cartão vem antes da coluna, então um cartão solto na parte livre vai para o fim (regra do E34a). No teclado vale o `closestCorners`. O E34a usava o `locator.dragTo` do Playwright, de um movimento só; passou a usar o helper `dragTo`, com passos, porque o dnd-kit precisa dos movimentos intermediários.
  - **Teclado e colunas:**
    - `moveCardFocus`: `↑`/`↓` na coluna e `←`/`→` na vizinha;
    - colunas recolhíveis (`reado.collapsedColumns`, por projeto);
    - "Sem seção" sempre primeiro;
    - 50 cartões por coluna (`CARD_PAGE`).
  - **Testes:**
    - 1 E2E: foco entre colunas, `Shift+Espaço` e `→` movem o cartão, a coluna recolhida persiste depois de reiniciar (`closeApp(handle, true)` guarda o perfil);
    - perf: 2 mil cartões em 4 colunas abrem em 26 ms medidos na página, com 200 cartões na tela (orçamento de 900 ms, o mesmo das visões no E36h).
- [x] E45, commit `feat: layouts em todas as visões (E45)`. **E45 concluída.**
  - **Modelo:** `ViewOptions.layout` (`list`, `board` ou `calendar`, fora do "Mostrar: N") e `LAYOUTS` no zod. Nos projetos, lista e painel continuam no `view_style` (o `changeLayout` grava ali e limpa o `layout`); calendário fica no `layout`.
  - **Interface:**
    - blocos de layout no `ViewOptionsButton`, como no original (a Tabela fica no Backlog);
    - os botões de lista, quadro e calendário do cabeçalho saíram (a catraca de i18n baixou para 203);
    - `Shift+V` abre o popover (`openRequest`), como o "Change layout & view" do original. Isso fecha a diferença anotada no E41e.
  - **Quadro fora de projeto:** `GroupBoardView`, com as colunas vindas de `view.groups`. `lib/groupBoard.ts` traz o `groupDropChange` (dia, prioridade, projeto, etiqueta). É regra do ReaDo, porque o original não foi observado nesse ponto.
  - **Calendário:** o `calendarTasks` limita às tarefas do projeto, da etiqueta ou do resultado do filtro.
  - **E2E:** o helper `setLayout` (abre o "Mostrar" e escolhe o bloco) substituiu os cliques nos botões antigos em 10 lugares.
  - **Falha intermitente corrigida no E41f:** soltar na barra lateral com o mouse falhou uma vez na suíte inteira e passou 3 vezes sozinho. Hipótese, não provada: sob carga, o último `onDragMove` não é processado antes do `mouseup`. O `onDragEnd` agora recalcula o alvo pela posição final.
  - **Testes:** 1 unit do layout, 1 do `groupDropChange` e 1 E2E (Hoje em painel por prioridade, arrastar para "Prioridade 1"; filtro em calendário).
- [x] Passe de E36 e de acessibilidade da v0.7.0, commit `fix: passe de desempenho e de acessibilidade (v0.7.0)`.
  - **axe:** o `a11y.spec.ts` cobre também ajuda, Quick Find, "Mostrar", "Abrir um projeto…", calendário semanal e Concluídas, nos dois temas. Ele achou `label-content-name-mismatch` (sério) nos seletores de Prioridade e Etiqueta do "Mostrar". Corrigido com `aria-labelledby` (rótulo da linha mais o valor visível).
  - **Desempenho, perf-fixture de 10 mil tarefas, medido nesta bateria:**
    - visões: Hoje 25 ms, Em breve 19 ms, projeto 30 ms e filtro 19 ms (orçamento de 900);
    - concluir: 58 ms (orçamento de 450); busca: 9 ms; reordenar: 586 ms (orçamento de 3.000); desfazer: 206 ms; lote: 315 ms; Produtividade: 56 ms;
    - nenhuma tarefa longa;
    - quadro de 2 mil cartões: 24 ms.
- [x] Release v0.7.0 (06/12/2026), publicada a pedido do mantenedor com E41, E42, E24, E44, E43, E46, E34b, E45 e o passe de E36/a11y. Banco no esquema 16. M7 da v0.7.0 pendente.
  - **Falha intermitente do E41f, causa ainda não achada:** o soltar com o mouse em Hoje falhou de novo na bateria da release, já com a correção do E45. A hipótese de carga caiu: com todas as CPUs ocupadas, o teste passou 8 vezes seguidas; sozinho, passou 12 vezes; a suíte inteira passou 5 de 7 vezes. O teste agora faz o arrasto passo a passo e confere, antes de soltar, que o arrasto começou e que Hoje está marcado como alvo. Se a falha voltar, a mensagem diz em que fase foi. A correção do E45 (alvo pela posição final do ponteiro) ficou, porque é correta por si.
- [x] Início da v0.8.0 (branch `release/v0.8.0`, a partir da `main` com a v0.7.0).
- [x] E25a, commit `feat: arquivar seção (E25)`.
  - **Original conferido** no Todoist instalado, só leitura, numa cópia do perfil:
    - o menu da seção tem Editar, Mover para…, Duplicar e Copiar link para a seção; depois de um divisor, Arquivar e Excluir;
    - isso confirma o E25d, que o estudo marcava como "não confirmado";
    - os diálogos de arquivar e de mover não foram abertos: o classificador de permissões bloqueou a sonda, porque o Todoist sincroniza com a conta real e um clique a mais mudaria dados. O texto da confirmação é do ReaDo.
  - **Banco:** migração v17 (`sections.archived_at`). `listSections` e `getSection` ignoram as arquivadas.
  - **`archiveSection` e `restoreArchivedSection`** (em `archive.ts`):
    - uma `mutation` (`section.archive` / `section.restore`) com as tarefas e a linha da seção: um passo de Desfazer;
    - as tarefas não excluídas e não arquivadas vão com o mesmo `archived_at` (decisão 22), inclusive as concluídas, como no arquivamento de projeto;
    - desarquivar traz só as do mesmo horário.
  - **Defeito achado pelo teste vermelho:** o item de tarefa do lote sem `label` era recusado pelo `normalizeTask`, e o Desfazer devolvia `history.invalid`.
  - **Correção:** o `sanitizeTaskContainers` (e a versão em conjunto) trata a seção arquivada como ausente. Assim, uma tarefa restaurada sozinha sai da seção em vez de ficar invisível.
  - **Interface:**
    - "Arquivar" no menu da seção, com confirmação;
    - bloco "Seções" em Arquivados (`ArchiveSnapshot.sections`, com a contagem de tarefas);
    - `ArchivedSections` no fim do projeto com "Tarefas concluídas" ligado.
  - **Testes:**
    - 5 db: arquivar com as tarefas no mesmo horário; desarquivar só as que foram junto (relógio falso entre as ações); um Desfazer; tarefa restaurada sozinha sai da seção; migração v17;
    - 1 E2E: arquivar pelo menu, Arquivados, "+1 seção arquivada" e Desarquivar.
- [x] E25b, commit `feat: mover seção para outro projeto (E25)`.
  - **`moveSection(id, projectId)`** (em `sections.ts`):
    - uma `mutation('section.move')`: a seção vai para o fim do destino (`nextOrder`), e as tarefas dela, com as subtarefas (`withDescendants`, agora exportado), mudam de projeto mantendo a seção;
    - recusa o mesmo projeto (`section.sameProject`) e um projeto arquivado ou excluído.
  - **Interface:** "Mover para…" no menu da seção, depois de renomear, na ordem do original. Abre o `MoveTaskDialog` com `projectsOnly` (sem Caixa de entrada nem seções, com títulos próprios) e depois a confirmação "Mover seção?", que diz o destino e quantas tarefas vão junto.
  - **Testes:**
    - 3 db: fim do destino com subtarefas; um Desfazer; recusa o mesmo projeto e um arquivado;
    - 1 E2E: mover pelo menu, conferir no destino e desfazer.
- [x] E25c, commit `feat: duplicar projeto (E25)`.
  - **Original conferido** (só leitura, cópia do perfil): no menu do projeto, "Ações do projeto" é um submenu com Mover e Duplicar. O "Mover" do original leva o projeto para outro workspace (fora do escopo) e não entrou.
  - **`duplicateProject`** (`project-duplicate.ts`, módulo próprio para não criar importação circular), numa `mutation('project.duplicate')`:
    - o projeto é inserido já entre o original e o irmão seguinte, então o histórico guarda o estado final;
    - as seções ativas são criadas na ordem;
    - as tarefas ativas são copiadas com as subtarefas ativas. Uma concluída fica de fora com o que está embaixo dela, como no E40d;
    - a chave `viewOptions['project:<id>']` é copiada.
  - **`insertTaskCopies`** saiu do `duplicateTask` e é usado pelos dois. A cópia de tarefa leva todos os campos (datas, recorrência, prazo, duração e etiquetas).
  - **Lacuna registrada:** no original, cada projeto da barra lateral tem um "…" com o menu do projeto; no ReaDo, o menu só existe no cabeçalho da visão. Fica para o passe de layout da v0.8.0.
  - **Testes:**
    - 2 db: o que vai e o que fica (comentário, lembrete, concluída, seção arquivada, favorito, subprojeto) e a posição logo abaixo; um Desfazer remove tudo;
    - 1 E2E: duplicar pelo submenu, conferir a posição e a tarefa na barra lateral, desfazer pelo toast.
  - **Falha intermitente do E41f, de novo:** voltou na bateria do E25c, e o teste instrumentado mostrou a fase: o ponteiro chegou em Hoje, mas o alvo não foi marcado.
    - A verificação "o arrasto começou" era fraca: aceitava qualquer região `aria-live` com o nome da tarefa. Passou a exigir a prévia do arrasto (`DragOverlay`), que só existe com o dnd-kit arrastando.
    - Hipótese mais provável: o `mouse.down` caía na lista ainda sendo desenhada depois da troca de visão. O teste agora usa `grip.hover()`, que espera a alça ficar estável e receber o ponteiro.
    - A bateria salva `test-results` logo depois do E2E, porque o `test:perf` limpava a pasta e o trace se perdia.
- [x] E25d, commit `feat: duplicar seção e copiar o link (E25)`.
  - O menu da seção conferido no original (E25a) confirma os dois itens, que o estudo marcava como "não confirmado".
  - **`duplicateSection`**, numa `mutation('section.duplicate')`: a cópia entra entre a seção e a seguinte (`section_order` no meio), e as tarefas ativas vêm com as subtarefas.
    - A regra das ativas, que só a duplicação de projeto tinha, virou `activeTaskFamilies` em `tasks.ts`, usado pelos dois.
  - **`copySectionLink`:** `reado://section/<id>`, no mesmo caminho do link de tarefa (E11d). A resolução do link fica com o E28b.
  - **Testes:**
    - 2 db: cópia logo abaixo, com a prioridade, a subtarefa e sem a concluída; um Desfazer;
    - 1 E2E: duplicar pelo menu, conferir a ordem das seções, copiar o link e ler a área de transferência.
- [x] E25e, parte 1 (dados), commit `feat: registro de atividade (E25)`.
  - **`src/main/activity.ts`, puro:** `deriveActivity(entityType, operation, payload, action, entityId)` gera eventos com os tipos do original (estudo, "Evento de atividade") a partir do payload do histórico. Compara antes e depois por id:
    - tarefa: excluída e arquivada vêm antes de concluída, que vem antes de movida, que vem antes de atualizada;
    - a recorrente concluída avança a data (`task.complete` / `task.advanceRecurrence`) e conta como concluída;
    - projeto e seção: mudar o pai ou o projeto conta como movido;
    - comentário: só adicionado e excluído, como no original;
    - só a ordem não é evento.
  - **Defeito achado por mutante:** a primeira versão tinha uma lista `ORDER_ONLY` que pulava as ações de reordenar. O mutante que a desligava sobreviveu, e a lista ainda escondia um "movido" real: um reorder também muda seção ou pai. Teste vermelho com a lista, verde sem ela.
  - **`activity_log` (v18)**, gravada em dois pontos: `writeEntry`, em cada mudança, e `applyPayload` do desfazer e refazer, com before e after trocados (`swapped`), na mesma transação.
    - O comentário herda o projeto da tarefa.
    - Retenção de 100 mil (decisão 14) por id: `DELETE … WHERE id <= MAX(id) - 100000`, sem contar linhas.
  - **`listActivity`:** do mais novo para o mais velho, paginado por `before`, com filtro de projeto (`'inbox'`), tarefa, tipo de evento, tipo de objeto e intervalo de dias. IPC `activity:list` com zod.
  - **Decisão do autor (contestável):** a atividade não vai no backup (`exported: false`, como o `change_log`). É um diário local que chega a 100 mil linhas e aponta para ids que uma importação completa troca; a importação a limpa.
  - **Testes:**
    - 5 unit da derivação e 5 db: ações reais com o desfazer; reordenar sem evento; filtros e páginas; retenção com 100.010 linhas; migração v18;
    - 3 mutantes num worktree isolado: o hook do desfazer e a retenção morreram; o `ORDER_ONLY` sobreviveu e virou o defeito acima.
- [x] E25e, parte 2 (interface), commit `feat: visão Atividade (E25)`. **E25 concluída.**
  - **Original conferido** no Todoist instalado, só leitura:
    - "Visualizar atividade" no menu do projeto;
    - "Relatórios", com o título que troca de relatório, os chips de projeto, de ação ("Filtrar por ação", grupos, ícone por tipo, "Limpar tudo") e de data, e o "Exportar";
    - cada linha tem ícone, frase, selo da tarefa, projeto e data e hora.
  - **Diferenças registradas:**
    - sem avatar, porque o ReaDo tem um usuário só e o ícone do evento fica sozinho;
    - a atividade é uma visão (`ActiveView` `activity`, com `projectId` opcional), e não o diálogo com abas "Comentários | Atividade" do projeto, porque o ReaDo não tem comentários de projeto;
    - os relatórios prontos do título ficam para o Backlog.
  - **Consulta:** `kinds` (`objeto:evento`), como o filtro do original. Com listas separadas de objeto e de evento, escolher "Tarefas concluídas" mais "Comentários adicionados" traria também "Tarefas adicionadas".
  - **`lib/activityView.ts`:** grupos do filtro, agrupamento por dia local e Markdown.
  - **Componentes:**
    - `ActivityView` reaproveita o CSS da visão Concluídas;
    - `EventIcon` e `EventSentence` (frase com `{item}`, selo riscado só na tarefa concluída) são usados também pelo `TaskActivity` no painel;
    - o export usa o IPC `activity:export`, com o diálogo de salvar do sistema.
  - **Entradas:** "Visualizar atividade" no menu do projeto e o comando `goActivity`, sem tecla, como no original.
  - **Testes:**
    - 3 unit (dias, grupos do filtro, Markdown) e 1 db (`kinds`);
    - 1 E2E: visão do projeto, filtro por ação, exportar com o diálogo substituído e o histórico no painel;
    - axe na visão com o filtro aberto, nos dois temas.
- [x] E26, parte 1 (regras e dados), commit `feat: metas, sequências e níveis de karma (E26)`.
  - **Original conferido** (só leitura, cópia do perfil):
    - "Produtividade" no menu do usuário ("0/5 tarefas", tecla `O` depois `P`) abre um diálogo com "N tarefas concluídas desde…", "Ver todas as tarefas concluídas" e as abas Diário, Semanal e Karma;
    - Diário: anel, "Objetivo diário: x/5", "Editar objetivo", a sequência atual e a mais longa com as datas, e as concluídas dos últimos 7 dias;
    - Semanal: o mesmo por semana, com as últimas 4 semanas;
    - Karma: "Você é um Mestre! (18493)", "1507 pontos necessários para o próximo nível", tendência de 7 dias e "Objetivos e configurações de Karma";
    - Configurações → Produtividade: Karma, tarefas diárias e semanais, comemorações, dias de folga e modo férias.
    - Os pontos confirmam os cortes da decisão 24: Mestre aos 10 mil e Grão-mestre aos 20 mil.
  - **`@shared/goals.ts`, puro:**
    - `dailyStreak` e `weeklyStreak` (folga e férias não contam nem quebram; o dia e a semana em curso só somam; laço limitado a cerca de 10 anos);
    - `lastWeeks` (respeita o `startOfWeek`);
    - `karmaLevel` com `KARMA_LEVELS`;
    - `toggleVacation`.
  - **Preferências portáteis**, pelo checklist de setting (tipos, padrões, `getSettings` com saneamento, zod):
    - `dailyGoal` 5, `weeklyGoal` 25 e `daysOff` [6, 7] (sábado e domingo; o padrão do original pela doc, e o mesmo da conta conferida);
    - `vacationMode` e `vacationPeriods`, gravados só pelo main: o `updateSettings` abre ou fecha o período, e o zod não aceita os períodos vindos do renderer;
    - `karmaEnabled` e `celebrations`.
  - **`ProductivityData`:** ganhou `dayCounts` (contagem e pontos por dia, todo o histórico) e `firstDay`.
  - **Testes:**
    - 7 unit × 5 fusos: folga, férias, virada de ano, 4 semanas com os dois inícios de semana, os cortes dos níveis e os períodos de férias;
    - 4 db: padrões, períodos ao ligar e desligar, saneamento, contagem por dia;
    - 3 mutantes num worktree isolado: dois morreram; o das férias na semana sobreviveu, ganhou um teste e morreu.
- [x] E26, parte 2 (interface), commit `feat: produtividade como no Todoist (E26)`. **E26 concluída.**
  - **`ProductivityView` reescrita** com o conteúdo do diálogo do original:
    - resumo e link para as Concluídas;
    - abas com `role="tab"`; Karma só com o karma ligado;
    - `GoalRing` (anel em SVG), o bloco de sequência com as datas e `Bars` (barras por projeto, vindas do `recent`, que cobre os 7 dias e as 4 semanas, com a linha do objetivo);
    - `KarmaTrend` (polilinha do total no fim de cada dia) e os níveis num `details`.
  - **Diferença registrada:** continua uma visão da barra lateral, e não um diálogo do menu do usuário (o ReaDo não tem menu do usuário).
  - **`buildGoalStats`** junta os números das abas. **`goalReached`** decide a comemoração só no momento exato em que a conta chega ao objetivo, e entra no mesmo toast de "Tarefa concluída", para não perder o Desfazer.
  - **Removidos**, porque ficaram sem uso: `buildKarmaStats` e `groupCompletedByDay`, com os testes.
  - **Preferências:** seção "Produtividade" na ordem do original.
  - **Defeito evitado com um teste vermelho:**
    - o `changedSettings` comparava por referência, e "Restaurar padrões" mandaria `vacationPeriods`, que o zod recusa;
    - agora os períodos nunca saem do renderer, as listas são comparadas pelo valor e o padrão mantém os períodos.
  - **Testes:**
    - 3 unit × 5 fusos (`buildGoalStats` e `goalReached`) e 1 unit do `changedSettings`;
    - E2E: objetivo 1 nas Preferências, a comemoração no toast, "1/1", a sequência, as abas e o karma desligado tirando a aba;
    - o E2E da recorrente e a suíte de desempenho passaram a esperar os textos novos.
- [x] E47, commit `feat: limites de texto (E47)`. **E47 concluída.**
  - **a. Profundidade:**
    - `MAX_PROJECT_LEVELS` = 3 (decisão 19) já valia para criar, mover e arrastar, com testes (`project-tree.test.ts`, `projects.db.test.ts`);
    - a importação do Todoist (JSON) traz os projetos sem hierarquia, então não há profundidade para limitar ainda;
    - o pai dos projetos, com o teto e o aviso, entra com a importação completa do E35b (anotado lá).
  - **b. `@shared/limits.ts`, um lugar só** (decisão 23), usado pelo zod, pelo `FilterDialog`, pelo comentário do painel e pela UI nova:
    - `LIMITS`: nome 2.000, descrição 20.000, nomes 200, consulta 1.024, comentário 15.000, etiquetas por tarefa 100 (era 50, inclusive nas ações em lote) e `copyText` 25.000;
    - `limitCounter` (a partir de 90%) e `splitPastedTitle` (o colado substitui a seleção, e o que passa do limite sai).
  - **Defeito achado:** o `copyTextSchema` tinha 2.000, e "Copiar como texto" de uma tarefa com descrição longa era recusado. O teste é vermelho no código anterior.
  - **Interface:**
    - `LimitCounter` (região `aria-live` educada) no título e na descrição do Adicionar tarefa, do editor da lista e do painel, e nos nomes (`PromptDialog`, projeto, etiqueta, filtro);
    - o transbordo do colado no `usePasteLines` (Adicionar tarefa e editor da lista) e no título do painel, que já salva a descrição.
  - **c.** Os limites que no original vêm do plano comercial continuam sem limite.
  - **Importação acima do limite:** os limites do Todoist (nome 500, etiquetas 100) ficam todos abaixo ou iguais aos do ReaDo, então nenhum export do original passa do limite. O aviso do T fica sem caso.
  - **Testes:**
    - 3 unit do módulo e 2 da validação (100/101 etiquetas e copiar o texto inteiro), vermelhos no código anterior;
    - 1 E2E: colar 2.000 + texto no Adicionar tarefa, conferindo o nome, a descrição, o aviso e o contador "2000/2000".
- [x] E48a, commit `feat: datas que faltavam no Adicionar tarefa (E48)`.
  - **Sentidos conferidos nas páginas públicas de ajuda do Todoist** (datas e recorrências), sem login:
    - "end of month" é o último dia do mês; "mid January", o dia 15;
    - "3rd friday jan" é a terceira sexta do próximo janeiro;
    - "morning" 9h, "afternoon" 12h, "evening" 19h; "tom night" é amanhã às 22h;
    - uma hora que já passou vai para amanhã;
    - "later this week" depende do dia, sem regra publicada.
  - **Correção do plano:** "someday" não é "sem data". A ajuda diz **dois meses depois**, e é o que vale.
  - **Fora, por não estarem documentados:** o "3rd workday" não recorrente e o sentido exato de "later this week". O ReaDo usa dois dias depois, sem passar de domingo, e isso está registrado como regra do ReaDo.
  - **`extractExtraDate`** (antes das outras extrações): fim do mês, meados, último dia, n-ésimo dia da semana do mês (com `nextMonth`: o mês deste ano, ou do próximo quando já passou), "algum dia" e "ainda esta semana".
  - **`extractDayPart`:** depois da hora e só sem hora explícita ("3 da tarde" continua 15h), e **só com uma data no texto**. Isso mantém o teste de precisão do E33 ("Jantar à noite" não vira hora) e o "Movie night". Como o chrono lê "tomorrow" depois, a verificação da data pergunta a ele antes.
  - **Hora sozinha que já passou:** vai para amanhã, como na ajuda; sem efeito com `baseDate` ou com "hoje".
  - **Testes:** 5 unit × 5 fusos, todos vermelhos antes. As formas foram sondadas antes no parser: "end of month" e "last day of may" já funcionavam pelo chrono; "3rd monday in may" caía em dezembro.
- [x] E48b e E48c, commit `feat: recorrências que faltavam (E48)`. **E48 concluída** (o E48d é do E50).
  - **Motor (`recurrence.ts`):** `HOURLY` permitido. O `nextOccurrence` tem um ramo próprio: conta do horário da tarefa, ou de agora com `every!`, vai sempre para o futuro e guarda a hora do resultado. O `MINUTELY` continua recusado. Dois testes antigos usavam `HOURLY` como regra inválida e passaram a usar `MINUTELY`.
  - **Parser:** padrões novos no topo do `detectRecurrence`, porque "dia útil" casava antes.
    - horas, com o `time` de início no `RecurrenceMatch`;
    - trimestre (`MONTHLY;INTERVAL=3`);
    - "other" e "sim, não" (`INTERVAL=2`);
    - último dia do mês (`BYMONTHDAY=-1`);
    - n-ésimo e último dia útil do mês (`BYDAY=MO..FR;BYSETPOS=n`);
    - abreviações dos dias em inglês (`EN_WEEKDAY_ITEM` e o mapa).
  - **Decisões registradas:**
    - "every 3 workday" da ajuda é "de 3 em 3 dias úteis a partir de hoje". O RRULE não expressa isso, e ele ficaria de fora do motor e do calendário. Fica no Backlog;
    - a forma ordinal ("todo 3º dia útil", "every 3rd workday") é o n-ésimo dia útil do mês, como o "every last workday" da ajuda;
    - o editor de recorrência mostra a regra de dia útil como não editável, como as outras regras raras.
  - **Editor:** frequência "Por hora" no modelo (`recurrence-spec`), na lista e nas descrições. A prévia de datas mostra só o primeiro dia (as horas repetiriam o dia).
  - **E48c:** `unsupportedRecurrence` gera o aviso `recurrenceUnsupported` na prévia, só quando há recorrência no texto:
    - "exceto"/"except";
    - duas horas ("at 8pm, tue at 9pm"; a primeira versão não contava "8pm", por causa da fronteira de palavra depois do dígito);
    - dois padrões ("every… every…").
  - **Testes:**
    - 4 unit × 5 fusos das recorrências e 1 dos avisos, todos vermelhos antes;
    - 3 do motor por hora e 1 do editor;
    - 1 E2E: trimestre, o aviso do "exceto" e "a cada 3 horas" salvo, com a descrição no painel.
- [x] E35b, parte 1, commit `feat: importação do Todoist com projetos, seções e etiquetas completos (E35)`.
  - **Correção de um erro meu no E47a.** Ali escrevi que a profundidade da decisão 19 "já valia", conferindo só que a constante existia. Os testes do E35b mostraram o contrário:
    - `MAX_PROJECT_LEVELS = 3` conta o projeto do topo como nível 1, ou seja, raiz + 2 (a decisão 8, antiga);
    - a decisão 19 é raiz + 3, como no original;
    - a constante passou a 4. Os testes de `project-tree` e `projects.db` foram reescritos para raiz + 3 e eram vermelhos com a constante antiga;
    - as mensagens dizem "até 3 níveis abaixo do projeto";
    - a barra lateral, o arrasto e o "Adicionar subprojeto" seguem a constante.
  - **Parser (JSON da Sync API):**
    - `inbox_project` vira `TODOIST_INBOX`: as tarefas vão para a Caixa de entrada do ReaDo, sem projeto. As seções da Caixa de entrada ficam de fora, com o aviso `inboxSections`;
    - `parent_id` de projeto vira `parentKey`, resolvido depois de todos os projetos;
    - `is_favorite`;
    - `view_style`: `board` vira quadro; calendário e tabela viram lista, com o aviso `viewStyleChanged`;
    - `icon` gera o aviso `projectIcon`;
    - seção com `is_archived` entra com `archived` (só a excluída é pulada);
    - `labels` com cor, ordem e favorito.
  - **Banco (`applyTodoistImport`):**
    - etiquetas primeiro (uma que já existe fica como está);
    - projetos dos pais para os filhos, com o teto da decisão 19: o fundo demais sobe para o ancestral mais fundo que ainda aceita filhos, com o aviso `projectTooDeep`;
    - favorito por `updateProject`;
    - tarefa da Caixa de entrada sem projeto;
    - no fim, `archiveSection` arquiva as seções arquivadas com as tarefas, tudo dentro da mesma `mutation` (um Desfazer).
  - **Testes antigos do E35a atualizados:** a Caixa de entrada deixou de ser projeto, e a seção arquivada passou a entrar. O fixture tinha as duas coisas.
  - **Testes:** 3 unit do parser e 2 db (árvore com teto, Caixa de entrada, favorito, quadro, etiqueta, seção arquivada com a tarefa), vermelhos antes.
  - **O que falta do E35b:** tarefas (data com fuso, `day_order`, concluídas no histórico, notas como comentários, lembretes), filtros, reimportar sem duplicar (`external_refs`, v19) e o CSV. A prioridade do CSV ainda depende do export real.
  - **Falha intermitente do E41e: causa achada e corrigida.**
    - Na bateria do E35b, o teste das teclas de projeto falhou duas vezes ("Opções de visão" não abria com `Shift+V`).
    - O teste passou a esperar cada camada fechar e mostrou a causa: o diálogo "Adicionar seção", aberto com `s`, às vezes não fechava com `Escape` (2 de 3 repetições). Aberto, ele engolia o `w` e o `Shift+V` seguintes.
    - **Raiz:** o `useLayer` registrava a camada num `useEffect`, depois da pintura, e um `Escape` logo depois de o diálogo aparecer se perdia.
    - **Correção:** `useLayoutEffect`, a regra do projeto para efeitos de DOM. Depois disso, 6 de 6.
  - **E41f:** o arrasto pelo mouse falhou mais uma vez, agora na alça que não ficava "estável" por 30 s. Hipótese não provada: o arrasto pelo teclado, encerrado com um `Escape` sintético, às vezes não terminaria e deixaria a lista em modo de arrasto. O teste agora confere que a prévia do arrasto sumiu logo depois do soltar pelo teclado; se falhar de novo, vai falhar nessa linha.
- [x] E35b, parte 2, commit `feat: importação do Todoist com concluídas, comentários e lembretes (E35)`.
  - **Parser:**
    - `notes` viram `comments` da tarefa, não mais a descrição (decisão 11). O teste antigo que esperava a nota na descrição foi atualizado;
    - `project_notes` gera o aviso `projectNotes`;
    - tarefa concluída com `completed_at` vai para `completions` (conteúdo, projeto, momento e prioridade). Sem data, continua pulada e contada;
    - `reminders`: `relative` (`minute_offset`) e `absolute` (`due.date`); `location` gera o aviso `locationReminders`.
  - **Banco:**
    - `createComment` e `createReminder` depois de cada tarefa;
    - um lembrete relativo numa tarefa sem hora seria recusado pelo `createReminder` e derrubaria a importação inteira dentro da `mutation`. Agora é pulado, com o aviso `reminderNeedsTime`;
    - as conclusões entram por `insertCompletionRows` com uma entrada de histórico `completions.added` (sem snapshots de tarefa), e o Desfazer as remove dentro do mesmo passo.
  - **Pendente do E35b:**
    - `day_order` e o fuso fixo (`dueTimezone`): o `CreateTaskInput` não os tem, e o ganho é pequeno;
    - filtros;
    - reimportar sem duplicar (`external_refs`, v19);
    - CSV (`DATE_LANG`, a prioridade invertida, que depende do export real).
  - **Testes:** 3 unit do parser e 1 db (comentário, lembrete, o relativo sem hora com aviso, a conclusão com data e prioridade, e um Desfazer que tira tudo), vermelhos antes.
- [x] E35b, parte 3, commit `feat: importação do Todoist com filtros e sem duplicar (E35)`.
  - **Filtros:** `filters` do JSON com nome, consulta, cor, ordem e favorito. `TEAM_TOKENS` (assigned, shared, workspace, added by) gera o aviso `filterUnsupported`, e o filtro entra mesmo assim.
  - **`external_refs` (v19)**, com chave (origem, entidade, id externo):
    - `importRefs` devolve o id local enquanto o registro existe aqui (sem `deleted_at`; a conclusão, pela linha);
    - só o JSON usa, porque o CSV não tem ids estáveis;
    - na reimportação, projeto, seção, tarefa, filtro e conclusão já existentes são reaproveitados: os filhos se ligam a eles, e comentários e lembretes só entram nas tarefas criadas agora;
    - o resumo ganhou `alreadyImported`, e as contagens passaram a ser do que foi criado;
    - a seção arquivada só é arquivada quando criada agora;
    - depois do Desfazer, as linhas apontam para ids apagados e a reimportação recria tudo, sem precisar desfazer as referências.
  - **Decisão do autor (contestável):** `external_refs` vai no backup (`exported: true`). Uma restauração completa mantém os ids, e sem a tabela a reimportação depois dela duplicaria tudo. A mescla gera ids novos e pula a tabela.
  - **Testes:** 1 unit (filtros) e 4 db (filtros; reimportar sem duplicar com a contagem; apagado aqui volta debaixo da mãe; Desfazer e reimportar; migração v19), vermelhos antes.
  - **Pendente do E35b, só com o export real:** o CSV (`DATE_LANG` e a prioridade invertida, segundo a doc), `day_order` e o fuso fixo.
- [x] E49, commit `feat: CSV do projeto e modelos (E49)`. **E49 concluída.**
  - **Original conferido** (só leitura):
    - "Importar e exportar" no menu do projeto, com "Importar de CSV" e "Exportar para CSV". "Enviar por e-mail" e "Feed do calendário" são da nuvem e ficam fora;
    - o diálogo "Exportar como CSV" tem "Use datas relativas" marcado.
  - **A página pública de ajuda do CSV** ("Import or export a project as a CSV file") foi lida e confirma:
    - a ordem das colunas;
    - **PRIORITY 1 = p1**;
    - INDENT;
    - TYPE task/section/note e a linha `meta` com `view_style=board`;
    - DATE_LANG e TIMEZONE.
  - **Defeito corrigido (era o item do E35b que esperava o export real):** a importação lia `PRIORITY` como a API (5 − n) e invertia as prioridades. Agora `csvPriority`. A célula vazia fica p4: a ajuda diz p1, o que contradiz o resto da página, e isso fica para conferir com um export real.
  - **`@shared/project-csv.ts`:**
    - `projectToCsv` escreve as colunas do original, a linha `meta`, as tarefas sem seção e depois cada seção, as subtarefas pelo `INDENT` e os comentários como `note`;
    - recorrente pelo `dueString`; data `AAAA-MM-DD` com hora, ou relativa ("+1 dia", "hoje"); `DATE_LANG` pt;
    - CRLF e UTF-8.
  - **Leitura do CSV:**
    - `note` vira comentário (como o JSON desde o E35b);
    - `meta` dá o layout;
    - `DEADLINE` aceita a forma relativa;
    - o parser ganhou "+N dia(s)" e "-N dia(s)" (`extractExtraDate`).
  - **Main (`project-csv-io.ts`):**
    - exportar com o diálogo de salvar;
    - importar em dois passos: `pickCsv` lê o arquivo escolhido e devolve a contagem, e `applyCsv` aplica no projeto. **O caminho do arquivo nunca vem do renderer**: o main guarda o arquivo escolhido;
    - `applyTodoistImport` ganhou `targetProjectId`.
  - **c.** `createTemplateFromImport` (template.create, desfazível) e o comando "Importar CSV como modelo" (sem tecla, como no original).
  - **Interface:** o submenu "Importar e exportar" e dois `ConfirmDialog`. O `ConfirmDialog` ganhou `extra`, para a caixa de datas relativas.
  - **Testes:**
    - 4 unit (colunas e linhas exatas, datas relativas, a volta pela importação, PRIORITY 1 = p1);
    - 1 db do modelo;
    - 1 E2E: seção, subtarefa, prazo e duração exportados e importados em outro projeto, com a contagem;
    - os testes antigos do CSV mudaram de propósito: a nota é comentário e a prioridade é a da ajuda.
- [x] Passe de E36 e de acessibilidade da v0.8.0, commit `fix: passe de desempenho e de acessibilidade (v0.8.0)`.
  - **A lacuna do E25c fechada:** o "…" de projeto na barra lateral (`projectMore`, aparece ao passar o mouse e esconde a contagem).
    - Ele abre o projeto e pede o menu (`requestList('projectActions')`) com o ponto do botão (`projectMenuPoint` no store).
    - O `MainView` abre o mesmo `Menu`, com `point`, ao lado da linha. Os diálogos ficam todos num lugar só, e o `w` continua ancorado no cabeçalho.
  - **axe:** novas telas nos dois temas (Produtividade na aba Karma, o menu do projeto pela barra lateral, "Exportar como CSV"). Achou `color-contrast` (sério) no item de perigo dos menus no tema claro: `--red` no fundo branco fica abaixo de 4,5:1. Agora usa `--accent-text`, o vermelho para texto.
  - **Seletores antigos de projeto nos E2E** (`/Projeto Mesclado/`, `/todoist-import-sample/`, `/Projeto antigo/`) achavam também o "…" ("Mais ações de …"), e dois testes `@windows` falharam. Os seletores foram ancorados no começo do nome.
  - **Desempenho** (perf-fixture de 10 mil tarefas, nesta bateria):
    - visões: Hoje 31 ms, Em breve 19 ms, projeto 25 ms e filtro 19 ms;
    - concluir 64 ms, busca 11 ms, reordenar 575 ms, desfazer 201 ms, lote 307 ms;
    - nenhuma tarefa longa; quadro de 2 mil cartões em 22 ms.
- [x] Complementos da v0.8.0, commit `feat: relatórios da Atividade e ordem do dia na importação`.
  - **Relatórios prontos da Atividade** (saíram do Backlog): o título virou o menu do original, com Todas as atividades, Minhas tarefas concluídas, Tarefas adicionadas recentemente e Tarefas concluídas recentemente (`ACTIVITY_PRESETS` e `presetOf`).
    - Cada um ajusta os filtros de ação e de data; com filtros próprios, o título volta a "Atividade".
    - Com uma pessoa só, "recentemente" são os últimos 7 dias (regra do ReaDo).
  - **E35b, os dois campos que faltavam sem o export real:**
    - `day_order` vira a ordem no Hoje (`-1` é nenhuma);
    - `due.timezone` fica no `dueTimezone` como informação (decisão 17); a hora já vira local;
    - o `CreateTaskInput` ganhou os dois campos opcionais. O zod do IPC não os aceita, então só a importação usa.
  - **Testes:** 1 unit dos relatórios e 1 db da importação, vermelhos antes.
- [x] "every N workday" (saiu do Backlog), commit `feat: recorrência de N em N dias úteis (E48)`.
  - "a cada 3 dias úteis" / "every 3 workdays" é `FREQ=DAILY;INTERVAL=N;BYDAY=MO,TU,WE,TH,FR`. O parser nunca gerava essa combinação, porque dia útil simples é `WEEKLY`, então nada salvo muda de sentido.
  - O motor trata essa forma à parte (`workdayStep`/`addWorkdays`): a série fica ancorada na data e pula N dias úteis até passar de hoje; com `every!`, conta de hoje.
  - Todo o calendário passa pelo `nextOccurrence`, então não há outro lugar que use o rrule direto.
  - **Testes:** 2 do motor e 1 do parser, × 5 fusos, vermelhos antes.
- [x] Sonda autorizada pelo mantenedor (06/12/2026): os diálogos de arquivar e de mover seção abertos no Todoist instalado, sem confirmar.
  - **"Arquivar seção?":** uma frase ("A seção … será arquivada e suas tarefas serão concluídas") com Cancelar e Arquivar. O ReaDo passou a usar uma frase só. O sentido segue a decisão 22: as tarefas vão arquivadas junto e voltam ao desarquivar.
  - **"Mover para…":** caixa ancorada no item, com o campo "Digite o nome de um projeto" (texto adotado), "Entrada" primeiro, o cabeçalho "Meus projetos" e ✓ no projeto atual (o ReaDo já marcava).
  - **Diferença mantida:** a Caixa de entrada não recebe seção no ReaDo, porque `sections.project_id` é obrigatório.
- [x] **Export real do Todoist conferido** (backup do mantenedor em CSV, 9 projetos, lido só numa pasta temporária fora do repositório; nenhum dado dele foi gravado).
  - **PRIORITY:** 237 de 247 tarefas têm "4", que só pode ser o padrão. Isso confirma **1 = p1**. Nenhuma célula vazia: o export sempre preenche, e o vazio (p4 no ReaDo) só aparece em arquivo feito à mão. Pendência fechada.
  - **Dois defeitos do parser achados com as datas reais:**
    - "todo dia 15" e "todo dia 6º" viravam DIÁRIA. São mensais (`BYMONTHDAY`); o padrão mensal aceita "todo dia N";
    - "Dez 31" e "Abr 2" não eram reconhecidos. Agora o `extractExtraDate` lê o mês abreviado com dia e ano opcional.
    - Depois da correção: 10 de 10 datas e as recorrências mensais. Os testes usam exemplos inventados.
  - **Formato real reproduzido no `projectToCsv`:**
    - `IS_COLLAPSED` depois de `DESCRIPTION`;
    - a linha `meta` em todo arquivo;
    - uma linha em branco depois do `meta` e no fim de cada bloco de tarefas;
    - `TIMEZONE` em cada tarefa e `IS_COLLAPSED=False` na seção;
    - BOM e CRLF, sem quebra depois da última linha.
  - **Diferenças que ficam:**
    - `AUTHOR` vazio (o ReaDo não tem usuários);
    - a data do comentário no `note`;
    - a data absoluta em ISO, enquanto o original escreve "Dez 31". As duas voltam pela importação.
- [x] Release v0.8.0 publicada a pedido do mantenedor (06/12/2026). M7 da v0.8.0 pendente.
- [x] Início da v0.9.0 (branch `release/v0.9.0`).
- [x] E50, parte 1 (regras), commit `feat: preferências gerais do Todoist, as regras (E50)`.
  - **Original conferido** (Configurações → Geral, só leitura):
    - Página inicial;
    - Data e Hora: fuso, formato da hora, formato da data (MM/DD ou DD/MM), começo da semana, próxima semana e fim de semana;
    - Reconhecimento inteligente de datas, Efeitos sonoros e, em Avançado, Redefinir subtarefas;
    - o diálogo tem dois painéis (seções à esquerda, com busca) e aplica na hora, sem botão Salvar (parte 2).
  - **`schedule.ts`:** `nextWeekDate` (o dia escolhido da semana seguinte, contada pelo `startOfWeek`) e `weekendDate`.
    - Usados pelo `quickScheduleDate` e pelo parser. O parser ganhou "next week" e "weekend" antes do chrono.
    - **Mudança:** "próxima semana" deixou de ser +7 dias e passou a ser a segunda seguinte, como a ajuda do original. Dois testes antigos mudaram por isso.
  - **`extractNumericDate`:** "d/m" ou "m/d" pelo `dateFormat`, e tenta a outra ordem quando a data é impossível.
    - Uma fração seguida de palavra comum fica no texto, para manter a precisão do E33 ("Comer 1/2 pizza").
    - Antes, "3/2" não era reconhecido.
  - **Preferências portáteis** (checklist de setting): `dateFormat`, `nextWeekDay`, `weekendStartDay`, `startPage` (padrão Hoje, a doc do original), `sidebarHidden`, `sidebarCounts` e `completedSound`.
  - **Interface:**
    - o `initialize` e o `g h` usam `startPageView`; um projeto que sumiu leva a Hoje;
    - a barra lateral esconde as visões e as contagens;
    - `playCompleteSound` toca um som próprio por Web Audio, sem arquivo do original.
  - **E2E:** o `launchApp` passou a clicar na Caixa de entrada depois de abrir, como uma pessoa faria, para a suíte não mudar de sentido. `keepStartPage` mantém Hoje.
  - **Testes:**
    - 4 unit × 5 fusos das datas e 1 da página inicial;
    - 2 db das preferências;
    - 1 E2E: abre em Hoje e `g h` volta para lá;
    - todos vermelhos antes.
- [x] E50, parte 2 (diálogo), commit `feat: preferências em dois painéis, como no Todoist (E50)`.
  - **Original conferido** (cópia do perfil, só abrir e fechar as Configurações):
    - à esquerda, título, busca com lupa e seções com ícone, com a ativa em tom de destaque;
    - à direita, título da seção, separador e X;
    - em Geral, cada campo é um rótulo em negrito sobre uma seleção de cerca de 400 px, com a dica embaixo;
    - nada de Salvar.
    - As fotos tinham dados da conta e foram apagadas depois da comparação.
  - **`PreferencesDialog`:**
    - `patch` grava na hora pelo `updateSettings`;
    - as seções do original que cabem no ReaDo (sem Conta, Assinaturas, Integrações e Calendários, que são da nuvem), mais Atualizações. Adição rápida é local e entrou no E101;
    - a busca casa o nome da seção e o das preferências dela.
  - **`openPreferences(section?)`** no store: o link de metas da Produtividade abre em Produtividade.
    - Os `onClick={openPreferences}` viraram funções, para o evento do clique não virar "seção".
  - **Divergência mantida:** o título continua "Preferências" (no original, "Configurações"), o nome usado no ReaDo inteiro desde o E10. Decidir junto com os menus no E51.
  - **Removível (não apaguei):** `src/renderer/src/lib/settings.ts` (`changedSettings`, `defaultSettingsKeepingBackup`) e o teste dele ficaram sem uso, assim como as classes `.actions`, `.reset`, `.cancel`, `.confirm`, `.section` e `.sectionTitle` do CSS do diálogo.
  - **E2E:**
    - o helper `openPreferences(page, seção)`;
    - nove testes passaram a abrir a seção certa, e "Salvar" e "Cancelar" viraram "Fechar";
    - 1 novo: dois painéis, busca, aplicar na hora e esconder uma visão. Foi escrito junto com a implementação, sem vermelho registrado.
- [x] E27a/b, commit `feat: atalhos globais e backup automático configuráveis (E27)`.
  - **Original conferido** (cópia do perfil, só abrir e fechar as Configurações):
    - em Desktop, um único campo, "Mostrar / Ocultar", com "Gravar atalho" e um X;
    - em Backups, um texto, "Criar backup" e a lista de cópias, uma por dia.
    - As fotos tinham dados da conta e foram apagadas.
  - **`src/main/shortcuts.ts`** (puro, `register` injetado):
    - o padrão Ctrl+Espaço ocupado cai em Ctrl+Shift+Espaço;
    - um atalho escolhido e ocupado dá `taken`, um inválido dá `invalid`, e o mesmo nos dois dá `conflict`.
  - **Main:**
    - `setGlobalShortcut` grava só se o registro der certo; senão, volta ao anterior e devolve o motivo;
    - `toggleMainWindow` oculta quando a janela está na frente e mostra nos outros casos;
    - durante a gravação os atalhos ficam pausados (`desktop:pause-shortcuts`), senão o sistema captura as teclas primeiro.
  - **Renderer:**
    - `acceleratorFromKey` lê a tecla física (`code`), então o layout do teclado não muda o atalho, e exige Ctrl, Alt ou Super (exceto F1–F24);
    - `ShortcutRecorder` registra uma camada `popover` enquanto grava, para o Esc cancelar só a gravação. Sem ela, o Esc fechava as Preferências; o E2E pegou.
  - **Backup:**
    - `autoBackupDelay` agenda pelo backup automático mais recente;
    - quando o backup é pulado ou falha, espera o intervalo inteiro, para não tentar de novo a cada 5 s com uma pasta sem permissão;
    - `backupFingerprint` (SHA-256 das tabelas e dos anexos, sem `exportedAt`) ignora preferências locais e linhas iguais ao padrão. Na primeira gravação, o `updateSettings` grava todas as preferências; a primeira versão do teste pegou isso.
    - "Fazer backup agora" força o backup;
    - a lista mostra só arquivos automáticos, e o renderer manda o nome, nunca um caminho.
  - **Preferências locais** (`MACHINE_LOCAL_SETTINGS`): `quickAddShortcut`, `showAppShortcut`, `backupIntervalHours` (padrão 6, o de hoje) e `backupKeep` (padrão 30).
    - Os atalhos não entram no `settingsUpdateSchema`: só o canal próprio grava, depois do registro.
  - **Formatação:** o `PreferencesDialog.tsx` voltou a aspas simples e sem ponto e vírgula. Um `prettier` sem configuração do projeto tinha trocado o estilo no commit da parte 2 do E50, e o formato antigo, feito à mão, não dava para recuperar.
  - **Testes:**
    - unit: gravador, regras dos atalhos e agenda; db: impressão digital e preferências; todos vermelhos antes;
    - 2 E2E novos: gravar, cancelar com Esc, limpar e o conflito; e "Fazer backup agora", a lista, pular sem mudança e "Mostrar na pasta";
    - o E2E do E10 passou a ler o campo novo.
    - Nesta sessão os atalhos globais funcionam (Ctrl+Espaço ativo e Ctrl+Alt+F9 aceito), então o E2E percorreu a gravação de verdade, não só o caminho do erro.
  - **Manual:** linha 4.2b na matriz (mostrar e ocultar de verdade com o atalho), ainda não feita.
- [x] E28, commit `feat: contador no Windows e deep links completos (E28)`.
  - **Original:** o `docs/ESTUDO-TODOIST.md` já registrava os destinos do `todoist://` e que o `openquickadd` aceita `content`, `description`, `date` e `priority`. Não precisou de nova sonda.
  - **`@shared/deeplink.ts`** (puro): `parseDeepLink` lê:
    - as visões e os itens por id (id só com letras, dígitos, `-` e `_`);
    - `search?query=`, `preferences` e `quick-add`/`add`;
    - a data do quick add vai para o texto, para o parser lê-la como digitada;
    - o texto e a descrição são cortados pelos `LIMITS`.
    - O resto é `null`. O `reminder-action` continua com o token próprio, antes do parser.
  - **`lib/deepLinkTarget.ts`** (puro):
    - uma seção ativa abre o projeto (e o App rola até o `data-section-id`);
    - uma seção arquivada vai para Arquivados;
    - item que sumiu dá `null`, e o App mostra um aviso.
  - **Quick add preenchido:** o main mostra a janela principal e manda `openQuickAdd`, o mesmo caminho dos arquivos do E19b. Sem parâmetros, abre a janela rápida, como antes.
    - `useQuickAdd` inicia o texto e a descrição pelos padrões.
    - `openSearch(query)` abre a busca com o texto.
  - **E28a:** `badgeLabel` (puro, 1–9 e 9+); o renderer desenha o selo (canvas → PNG), e o main aplica `setOverlayIcon` só no Windows, com a dica "N tarefas para hoje" do catálogo. A dica da bandeja também passou ao catálogo.
    - Validação: imagem só `data:image/png;base64,`, com menos de 20.000 caracteres.
    - **Sem prova visual:** o selo só aparece no Windows (M7, linha 6.1 da matriz).
  - **Testes:**
    - unit: `deeplink` (25 = 5 × 5 fusos), `deepLinkTarget` e `badge`, vermelhos antes;
    - 1 E2E por segunda execução de verdade (`runCliStatus`): seção, busca, quick add preenchido com descrição, item que sumiu e link desconhecido.
  - Os `onClick={openSearch}` viraram funções, para o evento do clique não virar texto da busca.
- [x] v0.8.0 publicada; checksums conferidos (11 de 11) e no repositório, commit `docs: publish v0.8.0 checksums`.
- [x] E51, parte 1 (a, b, c, d, e), commit `feat: menu da aplicação, zoom, impressão e janela no topo (E51)`.
  - **Original conferido** (pacote do app instalado, extraído só na pasta temporária, lido sem copiar código):
    - no Windows e no Linux o menu é Arquivo, Editar (recortar, copiar, colar, colar sem formatação com Ctrl+Shift+V, selecionar tudo), Exibir (voltar Alt+←, avançar Alt+→, recarregar, zoom Ctrl+0/Ctrl+=/Ctrl+-, DevTools, tela cheia), Janela (minimizar, "flutuar no topo" Ctrl+F11) e Ajuda (links do site);
    - a janela tem moldura e o menu não é escondido, então a barra aparece.
  - **No ReaDo:**
    - Arquivo leva Preferências e Imprimir; a Ajuda leva atalhos, registros e "Sobre", em vez dos links do site;
    - **diferenças:** sem DevTools no menu e sem as janelas novas do Arquivo (backlog "Várias janelas").
  - **`src/main/app-menu.ts`** (puro, só tipos do Electron): `buildAppMenuTemplate` e `nextZoomLevel` (meio nível por passo, de -3 a 5).
  - **Voltar e avançar:**
    - comandos `goBack`/`goForward` no registro (Alt+←/→), com `viewHistory` no store (`lib/viewHistory.ts`, limite de 50);
    - o menu mostra o atalho com `registerAccelerator: false`, para não rodar duas vezes;
    - o `setActiveView` empilha a visão anterior, e o `leaveView` reúne o que muda ao trocar de visão.
  - **Zoom e janela no topo:** guardados nas preferências locais `zoomLevel` e `alwaysOnTop` (`MACHINE_LOCAL_SETTINGS`). O `before-input-event` trata Ctrl+Shift+= e o + e o - do teclado numérico.
  - **Impressão:** `webContents.print`; `@media print` esconde a barra lateral, os diálogos e os avisos. O quadro (`data-board`) mostra só a nota do catálogo.
  - **Testes:**
    - unit: menu no Linux, no Windows, no macOS e em inglês, zoom e histórico, vermelhos antes;
    - 1 E2E: menu presente no Linux, Alt+←/→ e o Voltar do menu, zoom e "manter no topo" persistidos ao reabrir, e Imprimir chamando a impressão (com `print` substituído no teste).
  - **Achado pela barra de menu:** com a área útil menor (754 px), o E2E do calendário (E23) falhou porque o "+2 mais" ficava cortado na célula do mês.
    - Reproduzido com uma sonda e uma foto: a linha tinha `min-height: 94px`, mas número + 3 tarefas + "+N mais" pedem uns 110 px.
    - Agora o mínimo é 114 px, e o mês rola. Na foto depois da correção, o botão aparece. O defeito já existia em janelas mais baixas.
  - **Manual:** seção 7b da matriz (Windows), ainda não feita. O diálogo de impressão e a prévia não foram vistos de verdade aqui.
- [x] E51, parte 2 (f, g), commit `feat: bandeja como a do Todoist e iniciar com o sistema no Linux (E51)`.
  - **Original conferido** (pacote do app instalado, lido sem copiar):
    - a bandeja tem: abrir (com o atalho de mostrar), adição rápida (não aparece no Linux), as tarefas de hoje agrupadas, com título desabilitado, ícone pela prioridade e título cortado em 50 caracteres numa palavra com "…", a navegação conforme a barra lateral, Concluídas, Favoritos (ou "Nenhum favorito"), Configurações, "Manter na bandeja" (caixa) e Sair;
    - "iniciar com o sistema" usa o login item, com `--hidden` quando minimizado. No Linux isso não faz nada no original.
  - **ReaDo:**
    - `src/main/tray-menu.ts` (puro): `buildTrayTemplate`, `trayTaskTitle` e `priorityDotBitmap` (bolinhas próprias em BGRA, porque o main não tem canvas; nada do original);
    - "Adicionar tarefa" fica também no Linux;
    - até 10 tarefas, depois "Ver todas (N)", que leva a Hoje.
  - **Remontagem:** `refreshTray` com espera de 300 ms, depois de cada escrita (`registerWrite` ganhou o gancho `afterWrite`), de mudar preferências, das importações (`broadcastTasksChanged`) e na virada do dia (verificação a cada 60 s).
  - **`src/main/autostart.ts`** (puro): `.desktop` com `Exec` escapado pela especificação (aspas, crase, cifrão e barra, com escape duplo).
    - O main grava o arquivo em `$XDG_CONFIG_HOME/autostart` (ou `~/.config/autostart`), usando `APPIMAGE` ou o executável.
    - **Segurança dos dados do usuário:** o arquivo só é removido quando a pessoa desliga a opção. Na inicialização, só é regravado se a opção estiver ligada. Os E2E rodam com o HOME real, e uma remoção na inicialização apagaria o autostart verdadeiro; o E2E usa `XDG_CONFIG_HOME` no perfil temporário.
  - **`startMinimized`** (local): com `--hidden`, a janela não aparece, mas só se a bandeja existe.
  - **Testes:**
    - unit: bandeja (ordem, tarefas, limite, visões escondidas, corte do título), bolinha e `.desktop`, vermelhos antes;
    - 2 E2E: autostart gravado, `--hidden` e removido; e a bandeja montada com a tarefa de hoje cortada em 50 caracteres (o teste registra o último template, porque o Electron não expõe a bandeja).
    - Nesta sessão a bandeja existe, então o caminho "janela escondida" foi testado de verdade.
  - **Manual:** linhas 8.2 e 8.3 da matriz (Windows). O menu nativo da bandeja não foi visto em foto aqui.
- [x] E27c2, parte 1 (infraestrutura), commit `feat: seletor de idioma e datas no idioma da interface (E27c2)`.
  - **Medição antes:**
    - o `en` tinha 964 de 992 chaves (faltavam histórico, erros e importação do Todoist);
    - a varredura com o parser do `check-i18n` achou uns 440 literais com cara de português fora do catálogo, contra os 199 contados pelo ratchet. Muitos são textos de reserva de erros e de histórico que já têm código ou chave;
    - a foto da interface em inglês mostrou o título da visão, a lista e o painel da tarefa ainda em português.
  - **Feito:**
    - `en` completo, com teste de todas as chaves e dos mesmos `{parâmetros}`;
    - `createTranslatorFrom` testa a reserva do pt-BR com um catálogo parcial;
    - `lib/locale.ts` (`setUiLanguage`, `intlLocale`, `uiT`) para o código fora do React;
    - `format.ts` com formatadores em cache por idioma (mantém a otimização do E36) e "Today", "Tomorrow" e "Yesterday" do catálogo;
    - os `Intl.DateTimeFormat('pt-BR')` do calendário, dos lembretes, do painel, de Arquivados e dos números passaram a usar `intlLocale()`;
    - o App define o idioma antes de renderizar e remonta a árvore na troca (`key`), para nenhuma data memorizada ficar no idioma antigo.
  - **Seletor** em Geral, o primeiro campo, como no original. Os nomes dos idiomas aparecem cada um no próprio idioma, nos dois catálogos.
  - **Decisão 7:** o main marca `language: system` quando o `reado.db` não existia antes de abrir. Testes de banco (em memória) não mudam.
  - **Troca no main:** `languageChanged` remonta o menu da aplicação e a bandeja.
  - **Testes:**
    - unit: completude do `en` (falhava com 28 chaves), reserva com catálogo parcial e datas em inglês, vermelhos antes;
    - 1 E2E: perfil novo nasce com `system`; perfil em pt-BR sem o `READO_LANGUAGE` troca para English (navegação, menu da aplicação, "Today · Dec 6" em Em breve) e volta.
- [x] E27c2, parte 2 (renderer), commit `feat: interface em inglês (E27c2)`.
  - **Varredura:** `ui-scan` (na pasta temporária) leu todo texto de JSX, os atributos não técnicos e os literais com cara de frase, com o mesmo parser do `check-i18n`. Pegou textos que o ratchet não conta, como mensagens de `notify` e títulos do `selectors.ts`.
  - **Migrados para o catálogo**, em namespaces por componente (`taskPanel`, `mainView`, `preferencesDialog`, `views`, `bulk`, `quickAddText`, `templateDialog`, `taskRow`, `archiveView`, `composer`, `labelDialog`, `app`):
    - painel da tarefa, `MainView`, Preferências e títulos e estados vazios das visões;
    - ações em massa, Adicionar tarefa (diálogo e janela rápida), templates, linha da tarefa e Arquivados;
    - filtro, rótulo, `PromptDialog`/`InlineNameForm` (padrão "Salvar" pelo catálogo), tela de carregamento e mensagens do store.
  - **Ajustes:**
    - o `PRIORITY_LABELS` fixo foi trocado por `taskMenu.priorityItem` e removido;
    - os "(s)" viraram plurais de verdade (o teste de desempenho passou a esperar "500 selecionadas");
    - o `restoredMoved` ficou neutro quanto ao segundo número, para não sair "1 foram";
    - os exemplos de filtro em inglês usam só palavras-chave que o `keywords.ts` aceita.
  - **Ratchet do `check-i18n`:** de 203 para 18. Os 18 restantes são técnicos (nome do app, "Quick add", teclas).
  - **Removível (não apaguei):** `src/renderer/src/lib/shortcuts.ts` não é importado por ninguém desde que a ajuda passou a vir do registro de comandos (E15c).
  - **Teste:** smoke E2E em inglês percorre Caixa de entrada, Hoje, Em breve, Produtividade, Arquivados, painel da tarefa, Adicionar tarefa e as 9 seções das Preferências, e falha se aparecer palavra típica do português.
    - Contraprova: com a interface em pt-BR, o mesmo teste falhou listando "Adicionar tarefa | Caixa de entrada | Hoje…".
- [x] E27c2, parte 3 (main), commit `feat: diálogos do sistema e atualizações no idioma da interface (E27c2)`.
  - **O que o main mostra à pessoa:** mensagens de atualização (nas Preferências), títulos e filtros dos diálogos de arquivo, e o aviso de banco mais novo.
    - Os erros já chegavam com código e são traduzidos no renderer (`errors.<code>`).
    - O texto "Desfeito/Refeito" do histórico é só reserva: o renderer monta o texto a partir da ação.
  - **`bootT()`** (override, senão o idioma do sistema): é para o aviso de banco mais novo, que aparece antes de o banco abrir, quando o `mainT()` não pode ler a preferência.
  - **Namespace `system`:** `newerDatabase`, `dialogs` e `updates`. O ratchet continua em 18 (os textos do main não eram contados).
  - **Sem teste automático do comportamento:** diálogos nativos e o servidor de atualizações não rodam no E2E. A completude do catálogo cobre as chaves; a linha 1.2b da matriz cobre o Windows em inglês.
- [x] E10 da v0.9.0, commit `docs: textos, guia e screenshots da v0.9.0 (E10)`.
  - **`npm run screenshots`:** o script passou a clicar na Caixa de entrada (o app abre em Hoje) e a abrir Atualizações pela navegação do diálogo novo. As 8 fotos foram refeitas e conferidas (Preferências e Caixa de entrada vistas).
    - A versão na foto 07 ainda é v0.8.0; refazer depois de subir para 0.9.0, no preparo da release.
  - **Docs:**
    - README, matriz manual, auditoria e DESENVOLVIMENTO deixaram de citar "Preferências → Dados";
    - MILESTONES marca as etapas da v0.9.0 como feitas;
    - o DESENVOLVIMENTO ganhou as regras de i18n (`useT`/`uiT`/`intlLocale`/`mainT`/`bootT`, plural, o teste de completude), os helpers novos de E2E e três armadilhas.
  - **Itens antigos do E10:** os do código já tinham saído nas versões anteriores; o "Esta semana" e os exemplos do filtro agora seguem o idioma.
- [x] Preparo do E3 (a, b, c, e), commit `build: preparo da assinatura de código (E3)`.
  - **Lido no electron-builder 26.18 instalado:** a identidade e a notarização já dependem só do ambiente (`notarizeIfProvided`); sem identidade, nada é assinado.
  - **a.** `build/entitlements.mac.plist` versionado (só JIT e memória executável do V8); `hardenedRuntime` e `entitlements` explícitos no `electron-builder.yml`. Só valem num build assinado.
  - **b.** Windows pelo ambiente (`WIN_CSC_LINK`/`WIN_CSC_KEY_PASSWORD`). O `publisherName` fica fora do yml e só entra na linha de comando do build assinado, para o updater não recusar updates sem assinatura.
  - **c.** `build.yml`:
    - `CSC_IDENTITY_AUTO_DISCOVERY=false` saiu do job inteiro e foi para o passo "Package (unsigned)";
    - `SIGN_MAC`/`SIGN_WIN` só ligam em tag e com o secret presente (pelo `matrix.os`, porque o `runner` não existe no `env` do job);
    - verificação condicional (`codesign`, `spctl`, `stapler`; `signtool verify /pa`).
  - **d.** O `autoInstallOnAppQuit` continua desligado; reativar faz parte da conclusão do M8, como está no guia.
  - **e.** `docs/ASSINATURA.md`: secrets, base64, conclusão do M8, renovação e expiração, e o cuidado com a troca do titular no Windows.
  - **Prova de que o build sem assinatura não mudou:** `build.yml` disparado à mão na branch; os três sistemas ficaram verdes (o Windows na repetição; ver o passe E36/a11y).
- [x] Passe de E36 e de acessibilidade da v0.9.0, commit `fix: passe de desempenho e de acessibilidade (v0.9.0)`.
  - **axe:** as 9 seções das Preferências e o gravador de atalho no meio da gravação, nos dois temas.
    - Achou `label-content-name-mismatch` (sério, WCAG 2.5.3): o nome acessível do gravador era só o rótulo, sem o texto visível ("Gravar atalho" ou as teclas).
    - Agora o `aria-labelledby` junta o rótulo e o valor. Os E2E passaram a casar o começo do nome.
  - **Desempenho** (fixture de 10 mil tarefas):
    - visões: Hoje 29 ms, Em breve 19 ms, projeto 24 ms, filtro 22 ms;
    - busca 21 ms, reordenar 577 ms, desfazer 241 ms, lote 307 ms; quadro de 2 mil cartões em 28 ms.
    - **Regressão achada e corrigida:** concluir tinha uma tarefa longa (63 ms; na v0.8.0, nenhuma). Ao medir no app empacotado, criar o `AudioContext` levou 27 ms na primeira vez (8 e 1 nas seguintes). O som do E50e criava o contexto no mesmo passo do clique.
    - Agora o som toca numa tarefa à parte (`setTimeout`). Antes, 3 de 3 rodadas tiveram tarefa longa (59, 74 e 61 ms); depois, 0 de 3.
  - **CI no Windows** (do `build.yml` disparado à mão para o E3): dois testes de banco que migram um arquivo antigo passaram de ~500 ms (tag v0.8.0) para 5 a 7 s e estouraram o limite de 5 s.
    - O caminho deles (migração e `VACUUM INTO`) não mudou na v0.9.0, e os outros testes do mesmo arquivo ficaram iguais. Daí a hipótese de variação de E/S do runner, ainda não provada.
    - **Repetição do job, mesmo commit:** os mesmos testes levaram de 431 a 478 ms, o tempo da v0.8.0, e o job passou (inclusive o subconjunto `@windows` do E2E). Foi variação do runner, não do código.
    - **Resultado do `build.yml` disparado à mão:** Linux, macOS e Windows verdes sem assinatura. O preparo do E3 não mudou o build.
    - Achado à parte: o teste de completude do catálogo era quadrático (1,5 s no Windows); agora usa um conjunto (6 ms).
- [x] Comparação das demais seções das Preferências com o original, commit `fix: preferências mais próximas do Todoist (E50)`.
  - **Original** (cópia do perfil, só abrir as seções e fotografar; as fotos tinham dados da conta e foram apagadas): Barra lateral, Tema, Produtividade, Lembretes e Notificações.
  - **Diferenças achadas e ajustadas:**
    - o interruptor do original fica à esquerda, com "Ativado"/"Desativado", sob o título e com a dica embaixo; o `ToggleRow` mudou para esse formato, que vale em todas as seções;
    - a Barra lateral do original tem caixas de seleção com o ícone de cada visão e um exemplo do contador;
    - o Tema tem "Aparência" com um seletor segmentado;
    - os objetivos vêm com o rótulo em cima de um campo estreito;
    - o lembrete de teste tem título e explicação (o botão passou a "Testar notificação", como o "Testar desktop" do original).
  - **Fora do escopo local, sem equivalente:** temas nomeados (backlog), "outros aplicativos", lembretes por celular e e-mail, e as notificações de colaboração do projeto.
  - Fotos do ReaDo depois do ajuste conferidas: Barra lateral, Tema, Produtividade e Lembretes.
  - **E2E:** o teste do E50 marca a caixa "Arquivados", e o do lembrete de teste usa o novo nome do botão.
- [x] Release v0.9.0 (06/12/2026), publicada a pedido do mantenedor ("Pode publicar já") com E50, E27a/b, E28, E51, E27c2, E10, o preparo do E3 e o passe de E36/a11y. Sem migração (esquema 19). M7 da v0.9.0 pendente.
- [x] v0.9.0 publicada; checksums conferidos (11 de 11) e no repositório, commit `docs: publish v0.9.0 checksums`, na branch `release/v0.10.0`.
- [x] Comparação de Hoje, Em breve e Adicionar tarefa com o original depois da v0.9.0, commit `fix: setas de voltar e avançar no topo das visões (E51)`.
  - **Original** (cópia do perfil, só navegar; as fotos tinham dados da conta e foram apagadas): a barra do topo tem as setas ‹ › de voltar e avançar. No E51d o ReaDo tinha só o teclado e o menu.
  - **`ViewHistoryArrows`** no começo do cabeçalho das cinco visões (Main, Produtividade, Arquivados, Concluídas e Atividade), desabilitado quando a pilha está vazia; usa os textos `menu.view.back`/`forward`.
  - **Diferenças anteriores à v0.9.0, não mexidas aqui:** o contador "N tarefas" abaixo do título, a posição do título e o Adicionar tarefa compacto do `q`. Ficam para o planejamento da próxima release.
  - **E2E:** o teste do E51 usa as setas (avançar e voltar).
- [x] Título das visões como no original, commit `fix: título das visões como no Todoist`.
  - **Original** (a foto de Hoje do item anterior): barra do topo só com ‹ › e ações; título grande no começo da lista, com "◯ N tarefas" embaixo.
  - **`MainView`:** o `titleBlock` (h1 de 26 px com o ícone e `mainView.taskCount`) entra no começo da lista, do quadro e do calendário; o cabeçalho perdeu a borda e ficou com 56 px.
  - **Dois E2E quebraram, e a causa foi provada com `git stash`** (sem a mudança, os dois passaram):
    - o arrasto do E23b para o dia +4 caiu na faixa de rolagem automática, porque a lista desceu uns 80 px. Agora vai para o dia +3, como o comentário do teste já previa;
    - o axe pegou "Amanhã" (`#ad6200`) sobre a linha em hover (`#f2efed`), com contraste de 4,05:1, porque o ponteiro passou a ficar sobre uma linha.
  - **Achado de contraste:** no hover, as cores de data do tema claro ficam abaixo de 4,5:1 (atrasada 3,97, hoje 4,18, amanhã 4,06; próxima semana 6,62). São as cores do original, e a regra da sessão é ficar idêntico. Por isso ficaram, registradas aqui como divergência do AA que vem do original; mudar é decisão do mantenedor. O axe agora examina o estado de repouso (o ponteiro fora da lista), como sempre examinou até aqui.
  - **Não reproduzido:** o Adicionar tarefa compacto que o `q` abriu no original ("Nome da tarefa" numa linha só). Não se sabe se ele se expande ao digitar, e testar exigiria digitar no Todoist real, que sincroniza com a conta. Fica para estudo.
  - **Falha intermitente do E46 na bateria** (passou 5 de 5 sozinho): o resultado da busca ficava ativo por `onMouseEnter`. Com o diálogo aberto sob um ponteiro parado (o último clique foi na lista, que desceu), um `mouseenter` sintético pode trocar o item que o Enter escolhe.
    - Agora só um movimento real (`onMouseMove`) troca o item ativo. Isso vale também para quem abre a busca com o mouse parado sobre a lista.
    - É a causa provável, sem reprodução que a prove.
  - Screenshots refeitas.
- [x] Adicionar tarefa compacto, como no original, commit `fix: adicionar tarefa compacto, como no Todoist`.
  - **Estudo** (autorizado: abrir sem confirmar): no original, `q` → digitar "Ler livro amanhã p2" sem Enter → Esc. Nada foi criado; as fotos tinham dados da conta e foram apagadas.
    - O original é um cartão de ~580 px no topo da coluna, sem escurecer o fundo: "+", "Nome da tarefa", × e um botão vermelho redondo.
    - Ao digitar, os trechos reconhecidos ficam destacados, e uma linha de chips aparece: projeto, data com ×, prioridade com ×. O botão vira ↑.
    - Esc com texto pede "Descartar alterações não salvas?" (Cancelar/Descartar).
  - **`QuickAddDialog`:**
    - cartão de 580 px a 112 px do topo, com overlay transparente;
    - sem exemplos e sem rodapé;
    - controles (× e ↑, com o nome acessível "Adicionar tarefa") na linha do campo quando vazio, ou na linha dos chips quando há texto;
    - `ConfirmDialog` próprio ("Descartar a tarefa?") ao fechar com texto ou descrição.
    - O ratchet de i18n caiu de 18 para 15.
  - **Ainda diferente:** o original mostra sempre o chip do projeto ("Entrada"); o ReaDo, só quando o projeto é digitado. A janela rápida global (`QuickAddWindow`) mantém o formato anterior.
  - **E41f (intermitente desde a v0.7.0):** com o diálogo novo, falhou de 0 a 2 vezes em 3, na fase "o arrasto pelo teclado terminou".
    - Uma pilha de camadas exposta só para o teste mostrou que nenhuma camada sobrava.
    - Hipótese: o Esc sintético que encerra o arrasto ia aninhado dentro do evento do Space, e às vezes o dnd-kit não o processava. Agora ele vai depois (`setTimeout`), junto com o soltar.
    - Resultado: 10 de 10. É evidência, não prova.
  - **E2E:** o E28b confirma o descarte. Screenshots refeitas.
  - **Bateria:** na primeira suíte, o E41e falhou uma vez com dois menus "Ações do projeto" abertos ao mesmo tempo depois da tecla `w`. Sozinho passou 5 de 5, e a suíte repetida passou 106 de 106. A causa não foi investigada; fica registrada como intermitente.
- [x] Destino no Adicionar tarefa, janela rápida e menus, commit `fix: destino no adicionar tarefa, janela rápida e menus`.
  - **Chip de destino primeiro**, com a Caixa de entrada por padrão (ícone e `sidebar.inbox`), como o "Entrada" do original. Vale no diálogo, no compositor da lista e na janela rápida.
  - **`QuickAddWindow`:** os mesmos controles (× e ↑), sem exemplos nem rodapé; o "+" igual ao do diálogo. A barra de arrastar ficou, porque a janela não tem moldura. O formato da janela global do original não foi visto (seria preciso acionar o atalho no Todoist real). Foto conferida: destino, data e prioridade, com × e ↑. Ratchet de i18n: 12.
  - **E41e intermitente** (dois menus "Ações do projeto"): o item "Ações do projeto" do menu do projeto abre um submenu com o mesmo nome. O `Menu` ativava o item e abria o submenu no `mouseenter`; com o ponteiro parado onde o menu abre pela tecla `w`, um `mouseenter` sintético abria o submenu.
    - Agora só `mouseMove` ativa um item, a mesma correção da busca. É a causa provável, sem reprodução isolada.
    - Os testes de menu passaram 3 de 3.
  - **Bateria:** na primeira suíte, o teste de subtarefas (arrasto horizontal, sensível no WSLg segundo o DESENVOLVIMENTO) falhou uma vez. Sozinho passou 5 de 5, e a suíte repetida passou 106 de 106.
  - **Removível (não apaguei):** as classes `.examples`, `.footer` e `.hint` do `QuickAddWindow.module.css` e as chaves `quickAddText.example*`, `enterAdds`, `escCloses` e `add` ficaram sem uso.
- [x] Títulos dos dias como no original, commit `fix: títulos dos dias como no Todoist`.
  - **Original** (cópia do perfil, só navegar e rolar; as fotos tinham dados da conta e foram apagadas): em Hoje, "Atrasada" e "dez 6 · Hoje · Domingo"; em Em breve, "dez 12 · Sábado".
    - O formato do E23g ("Amanhã · 5 dez") vinha do estudo anterior e não bate com o app instalado.
  - **`formatGroupTitle`:** "mês dia[ ano] · [Hoje|Amanhã|Ontem ·] dia da semana", com o mês primeiro nos dois idiomas ("Dec 6 · Today · Sunday").
    - O grupo de hoje da visão Hoje usa o mesmo título; `views.overdue` virou "Atrasada"/"Overdue".
    - **Suposição:** o formato com outro ano ("jan 15 2027 · Sexta-feira") não foi visto no original.
  - **Testes:** unit de `format`, `locale` e `selectors` (vermelhos antes); o E2E do E23g e o de idioma, com os títulos novos.
  - **Janela rápida do original:** o link `todoist://openquickadd` foi tratado (log: "Handling application deeplink immediately"), mas a janela não aparece como página no CDP. Fotografar a tela inteira mostraria o desktop do usuário, então a comparação dela ficou sem prova.
- [x] Comparação de telas autorizada pelo mantenedor (06/12/2026: "Foto da tela inteira" e "Comparar todas as telas").
  - **Janela rápida global do original:** no pacote, `T = ["win32","darwin"].includes(process.platform)`. No Linux o original não tem janela rápida global: o `openQuickAdd` não faz nada, a bandeja não tem "Adicionar tarefa" e Preferências → Desktop só tem "Mostrar / Ocultar".
    - Por isso a comparação dela fica para o Windows (M7). A foto da tela inteira não ajudaria: esta sessão Wayland não tem ferramenta de captura.
    - O ReaDo mantém a adição rápida global no Linux (decisão do E27a), agora registrada como diferença do original nesta plataforma.
  - **Fotos** (só navegar e abrir; apagadas depois): Relatórios, Filtros e Etiquetas, um projeto vazio e o painel de uma tarefa. As diferenças viraram as etapas E52–E56 da v0.10.0, com duas decisões do mantenedor (barra lateral igual à do original; painel em modal de duas colunas).
- [x] E53, commit `feat: visão Filtros e Etiquetas (E53)`. Feito antes do E52, porque o item novo da barra lateral aponta para ela.
  - `FiltersLabelsView` (tipo `filtersLabels`): título, dois grupos recolhíveis com "+" (o `FilterDialog` e o `InlineNameForm` da barra lateral) e as contagens calculadas como na barra lateral (`runFilter` e `computeCounts`).
  - `g v` (`goFiltersLabels`) também na paleta.
  - Foto comparada com a do original: mesma estrutura (título, grupos, "+", ícones de gota e etiqueta, contagem à direita).
  - E2E: `g v`, criar etiqueta pelo "+", ir à etiqueta.
- [x] E52, commit `feat: barra lateral como a do Todoist (E52)`.
  - **`SIDEBAR_VIEWS`:** `inbox`, `today`, `upcoming`, `filtersLabels` e `reports`. O saneamento do `getSettings` já descarta os valores antigos (`productivity`, `archive`).
  - **Barra lateral:**
    - "Buscar" (sem opção de esconder, como no original), "Filtros e Etiquetas" (E53) e "Relatórios" (a Atividade sem projeto);
    - o botão "Projetos arquivados" no cabeçalho de Projetos;
    - Produtividade no menu do título de Relatórios, depois de um divisor.
  - **"Caixa de entrada" → "Entrada"** no pt-BR (9 textos do catálogo, 19 dos E2E e o script de screenshots). O filtro aceita `entrada` além dos nomes antigos. O título da Atividade virou "Relatórios"/"Reports".
  - **E2E:**
    - helper `openProductivity`;
    - os testes que usavam a navegação antiga foram ajustados (Produtividade, Arquivados, "Atividade", a lista do smoke em inglês);
    - o do "…" do projeto passou a aceitar o menu acima da linha, porque a linha desceu e o menu é deslocado para caber;
    - 1 novo: a ordem da lista, Buscar, Relatórios, Produtividade pelo menu e arquivados pelo cabeçalho.
  - Screenshots refeitas; a foto da Entrada conferida.
  - **Bateria:**
    - os testes de unidade da bandeja e dos seletores, e o de desempenho, que clicava em Produtividade na navegação, foram ajustados;
    - o desempenho continua no orçamento, mas as linhas renderizadas no início subiram de 60 para 140, e os nós do DOM de 2.924 para 4.986, desde a v0.9.0. Provavelmente é o título dentro da área rolável mexendo na janela de virtualização. Investigar no passe E36 da v0.10.0.
- [x] E54, commit `feat: painel da tarefa como o do Todoist (E54)`.
  - **`TaskDetailPanel`, mesmo conteúdo, arranjo novo:**
    - `Dialog` centralizado (864 × 772 px no máximo) com o corpo em grade de duas colunas (`.main` e `.side`, a direita em tom de barra lateral);
    - a caixa de concluir ao lado do título; o rodapé saiu, e "Criada em" foi para o fim da coluna direita.
  - **Topo:**
    - o projeto (ou a Entrada);
    - ↑ ↓ pela ordem visível da lista (os `[data-task-id]` da região da visão), desabilitados nas pontas;
    - "···" (`Menu`) com Excluir, e ×.
  - **Campos na ordem do original:** Projeto (e Seção), Data, Repetir, Prazo, Prioridade, Etiquetas, Lembretes. Cada um com o rótulo em cima, o valor embaixo e uma linha entre eles. "Vencimento" virou "Data"/"Date".
  - **Diferença mantida:** "Local" não entra (lembrete por local está fora do escopo).
  - **Testes:**
    - os 107 E2E anteriores passaram sem mudança;
    - 1 novo: ↑ ↓ (desabilitado na primeira tarefa), ordem dos campos e Excluir pelo "···".
    - O nome "Segunda E54" virou data no parser, o que é correto; o teste usa "Alfa"/"Beta".
  - Foto do painel conferida (screenshots refeitas).
- [x] Preparo da release v0.10.0 a pedido do mantenedor ("Quando acabar essta etapa, prepare para publicar a v.0.10", durante o E54): versão 0.10.0, notas, README, MILESTONES, matriz e screenshots. E55 e E56 passaram para a v0.11.0. Mesclar, criar a tag e publicar continuam só com o OK.
- [x] Release v0.10.0 (07/12/2026), publicada a pedido do mantenedor ("Pode publicar") com o pós-v0.9.0 (setas, título das visões, Adicionar tarefa compacto, títulos dos dias), E52, E53 e E54. Sem migração (esquema 19).
  - A primeira tentativa do `publish-release.sh` falhou no download dos artefatos ("connection reset by peer"), antes de criar a release; a segunda publicou.
  - Checksums conferidos (11 de 11) e no repositório, commit `docs: publish v0.10.0 checksums`.
  - A linha do M10 saiu do README a pedido do mantenedor (PR #10).
- [x] Início da v0.11.0 a pedido do mantenedor ("E55 e E56, Importar o .zip do Todoist"): branch `release/v0.11.0`, etapa nova E57.
- [x] E57, commit `feat: importar o backup .zip do Todoist (E57)`.
  - **Estrutura do backup real do mantenedor (só a forma, sem conteúdo):** 9 arquivos `Nome [id].csv` na raiz, todos armazenados sem compressão, parte dos nomes sem a marca UTF-8, cabeçalho igual ao do CSV de um projeto.
  - **`src/main/zip-read.ts`:** lê a pasta central do zip, aceita armazenado e deflate, recusa zip64, criptografia, tamanho declarado errado e passa dos limites (2.000 arquivos, 256 MB). Nomes sem a marca UTF-8 são lidos como UTF-8 e, se não forem, como Latin-1.
  - **`mergeTodoistCsvFiles`:** prefixa as chaves de cada arquivo, manda a Entrada para `TODOIST_INBOX` (e avisa das seções dela) e soma o que ficou de fora; `todoistBackupProjectName` tira o " [id]", inclusive na importação de um CSV solto.
  - **Botão:** "Backup (.zip), CSV ou JSON" / "Backup (.zip), CSV or JSON"; três erros novos nos catálogos.
  - **Comprovação com o backup real**, num perfil descartável apagado em seguida: 8 projetos, 5 seções e 247 tarefas, sem aviso.
  - **Correção que veio junto (a11y):** a bateria falhou no axe em 07/12 (segunda-feira) com `label-content-name-mismatch` na célula do dia do calendário semanal. Causa, comprovada com uma sonda: o `aria-label` da célula ("8 de dezembro, 1 tarefa") não contém o texto das tarefas dentro dela. Já era assim antes, mas o teste só via quando "amanhã" caía na semana mostrada, e num domingo não cai, por isso a bateria de 06/12 passou. A data e a contagem foram para um texto oculto dentro da célula, e o nome passou a vir do conteúdo (sonda: 0 violações com 1 e com 2 tarefas). O teste do axe agora cria uma tarefa para hoje antes do calendário, então não depende mais do dia da semana.
  - **Testes:** fixture sintética `fixtures/todoist-backup-sample.zip` (feita pelo `zipfile` do Python, com um arquivo comprimido); 9 de unidade e db novos e 1 E2E.
- [x] E55, commit `feat: projeto como no Todoist (E55)`.
  - **Referência:** as fotos do Todoist instalado (projeto vazio e Relatórios) foram conferidas e apagadas em seguida, como manda a regra de privacidade.
    - Projeto: "Meus projetos /" ao lado das setas; o título; "Adicionar uma descrição" alinhado ao `#`; "Adicionar tarefa" logo abaixo.
    - Projeto vazio: o rodapé "Inspire-se" no pé da página, com "Comece com um modelo", "Enviar por e-mail tarefas para este projeto" e "Importar tarefas de um CSV".
  - **Migração v20:** `projects.description TEXT NOT NULL DEFAULT ''`, com o checklist de propagação:
    - `schema.ts`, os mappers (`projects.ts`, `project-snapshots.ts`), o upsert de snapshot e o `INSERT` do duplicar;
    - o normalizador do histórico (entradas anteriores à v20 ganham `''`), types, api e zod (`LIMITS.projectDescription` = 20.000);
    - a atividade (mudar a descrição conta como edição), a importação JSON do Todoist (traz a `description` do projeto);
    - o builder de backup (`BUILDER_SCHEMA_VERSION` 20, a coluna em `NEWER_THAN_LEGACY`), as factories e o `capture-screenshots.mjs`;
    - o teste de migração (a coluna nasce vazia). Backup e mescla copiam as colunas de forma genérica e ficaram cobertos pelos testes que já existiam.
  - **Tela:**
    - o caminho saiu de cima do cabeçalho e foi para o lado das setas, começando por "Meus projetos /" (texto, sem link: o ReaDo não tem a página de lista de projetos);
    - `ProjectDescription`: clicar edita no lugar, sair do campo ou Ctrl+Enter salva e Esc desiste; é um passo de desfazer;
    - `ProjectInspire` no pé do projeto vazio, que não mostra mais a ilustração de lista vazia.
  - **"Comece com um modelo"** abre a lista dos templates salvos e aplica o escolhido **no projeto aberto**: `createProjectFromTemplate` ganhou `projectId`, num passo de desfazer, sem criar outro projeto.
  - **Diferenças mantidas:** "Enviar por e-mail", "Compartilhar" e "Insights" ficam fora, por dependerem da nuvem; a galeria de modelos prontos do Todoist não é copiada (são os templates do próprio usuário).
  - **Testes:** db (descrição com desfazer, refazer, excluir e duplicar; modelo no projeto existente), migração, histórico antigo, JSON do Todoist, e 1 E2E.
- [x] E56, commit `feat: Relatórios como no Todoist (E56)`.
  - **Referência** (foto do Todoist instalado, conferida e apagada): ‹ › à esquerda e "Exportar" e "···" à direita na barra do topo; abaixo, o título grande com o ícone vermelho e o menu de relatórios; os chips "Todos os espaços de trabalho", "# Todos os projetos", "Todos" (pessoas), "Tarefas concluídas" (com ponto e ×) e "Qualquer data", cada um com ▾.
  - **ReaDo:**
    - barra no topo (setas e "Exportar") e o conteúdo numa coluna de 860 px, como as outras visões;
    - os `<select>` de projeto e de data viraram chips com ícone e menu, com ✓ na opção atual;
    - o chip de ações mostra o ícone da ação quando há uma só e o ponto vermelho quando filtra;
    - o dia passou a "dez 7 · Segunda-feira" (o ano só fora do ano atual).
  - **Diferenças mantidas:** "Todos os espaços de trabalho" e "Todos" (pessoas) são da nuvem e da colaboração; o "···" do original ficou fora, porque o conteúdo dele não foi visto.
  - **Testes:** 1 E2E novo (chips, menus e formato do dia); o E2E da atividade (E25e) e o axe passaram sem mudança.
- [x] Preparo da release v0.11.0: versão 0.11.0, notas (`docs/release-notes-v0.11.0.md`), README, MILESTONES, matriz e screenshots. Migração v20. Mesclar, criar a tag e publicar continuam só com o OK.
- [x] Release v0.11.0 (07/12/2026), publicada a pedido do mantenedor ("Pode publicar") com E57, E55, E56 e a correção de acessibilidade do calendário. Migração v20 (esquema 20). Checksums conferidos (11 de 11) e no repositório, commit `docs: publish v0.11.0 checksums`.
- [x] Comparação extra no Todoist instalado (07/12/2026), a pedido do objetivo de identidade: o "···" dos Relatórios tem "Copiar link" e "Abrir em nova janela"; o menu do projeto do original tem entradas que o ReaDo não tem. Registrado como proposta E58 (v0.12.0). Fotos apagadas.
- [x] Escopo do E58 decidido pelo mantenedor: "E58 sem nova janela (Recomendado)". "Abrir em nova janela" e "Comentários" de projeto ficam no backlog.
- [x] E58, commit `feat: menus do projeto e dos Relatórios como no Todoist (E58)`.
  - **Menu do projeto na ordem do original:**
    - Adicionar projeto acima / abaixo;
    - Editar projeto, Adicionar aos favoritos;
    - Copiar link para o projeto (`reado://project/<id>`);
    - Adicionar seção, Adicionar subprojeto e Ações do projeto › (extras do ReaDo, mantidos);
    - Salvar como template, **Aplicar um template** (submenu com os templates salvos, ou o aviso de que não há nenhum);
    - Visualizar atividade;
    - Importar e exportar ›;
    - Arquivar, Excluir.
  - **Acima e abaixo:** abrem o diálogo de projeto com o mesmo pai. A posição é o meio entre o projeto e o vizinho (`CreateProjectInput.childOrder`, novo, com zod); se o usuário trocar o pai no diálogo, o projeto vai para o fim do novo pai.
  - **Relatórios:**
    - "···" ao lado de "Exportar", com "Copiar link" (`reado://activity`, ou `reado://activity/<projeto>` com o filtro de projeto);
    - a hora de cada evento como no original: "dez 7 2026 10:30".
  - **Store:** `copyLink(url, mensagem)` genérico.
  - **Testes:** db (posição entre irmãos e desfazer) e 1 E2E (ordem do menu, acima, copiar os dois links, submenu de template vazio, formato da hora).
  - **Dois E2E antigos atualizados:**
    - o do teclado no menu do projeto: o primeiro item agora é "Adicionar projeto acima", e "e" leva a "Editar projeto";
    - o do "…" da barra lateral: com 15 itens, o menu desliza para caber na janela, como o do original (na foto, ele começava no topo, ao lado da linha). O teste passou a conferir que o menu cobre a altura da linha.
  - Bateria: 3.935 de unidade, 113 de 113 E2E (após os dois ajustes) e desempenho.
- [x] Preparo da release v0.12.0: versão 0.12.0, notas (`docs/release-notes-v0.12.0.md`), README, MILESTONES, matriz e screenshots. Sem migração (esquema 20). Mesclar, criar a tag e publicar continuam só com o OK.
- [x] Release v0.12.0 (07/12/2026), publicada a pedido do mantenedor ("Pode publicar") com o E58 e os checksums da v0.11.0. Sem migração (esquema 20). Checksums conferidos (11 de 11) e no repositório, commit `docs: publish v0.12.0 checksums`.
- [x] Rodada de comparação (07/12/2026), com a autorização "Comparar todas as telas": Em breve e Filtros e Etiquetas, no Todoist e no ReaDo com os mesmos dados de exemplo. Diferenças registradas como proposta E59 (v0.13.0). Fotos do Todoist apagadas.
- [x] Escopo da v0.13.0 decidido pelo mantenedor: "Fazer o E59 (Recomendado)"; e, a pedido dele, a etapa nova E60 (abrir anexos e subtarefas como no original).
- [x] Pedido do mantenedor durante o E59: "Preciso de um espelhamento máximo da UI e UX". Vale para todas as etapas daqui em diante: cada uma começa pela conferência no Todoist instalado, e as diferenças que sobrarem ficam escritas.
- [x] E59, commit `feat: Em breve como no Todoist (E59)`.
  - **Conferência no original** (fotos apagadas):
    - "Dezembro 2026 ▾" abre um minicalendário ("Dez 2026", "‹ ○ ›", hoje em vermelho, fins de semana mais claros, sem as semanas que já passaram);
    - "‹ Hoje ›" anda de semana em semana, e a faixa passa a "Seg 14 … Dom 20" sem rolar a lista;
    - "‹" fica apagado na semana atual;
    - o "···" de Filtros e Etiquetas tem "Copiar link" e "Abrir em nova janela".
  - **`UpcomingWeekBar`** acima da lista do Em breve (só no layout de lista):
    - o mês com o minicalendário;
    - "‹ Hoje ›";
    - a faixa de 7 dias, que começa no dia escolhido em Preferências, com selo no dia de hoje e os dias passados apagados.
    - Escolher um dia (na faixa ou no mês) rola a lista até o grupo dele (`[data-group]`, tentando por alguns quadros porque os grupos montam em fatias, E36). Os dias vazios aparecem até o fim da semana escolhida (`ViewSource.upcomingUntil`).
  - **Em breve sem a linha "N tarefas"**, como no original.
  - **Filtros e Etiquetas:** "···" com "Copiar link" (`reado://filters-labels`, deep link novo). "Abrir em nova janela" fica fora (backlog).
  - **Testes:** deep link novo e 1 E2E (faixa, ‹ ›, Hoje, rolar até o dia, minicalendário, copiar o link de Filtros e Etiquetas).
  - **E2E antigo ajustado:** o arrasto do E23b passou do dia 3 para o dia 2, porque a faixa da semana empurra a lista uns 80 px e o dia 3 caiu na faixa de rolagem automática. Bateria: 3.935 de unidade e 114 de 114 E2E (após o ajuste), desempenho verde.
- [x] E60, commit `feat: anexos e subtarefas abrem como no Todoist (E60)`.
  - **Conferência no original** (cópia do perfil, só abrir e fechar, fotos apagadas):
    - **topo do painel:** "# Projeto / ▢ Seção";
    - **subtarefas:** "Subtarefas ◔ 4/10" (anel de progresso) com "Ocultar concluídos" à direita; as abertas, depois "Adicionar subtarefa", depois as concluídas riscadas. Com o mouse em cima: editar, data, comentar e "···";
    - **abrir uma subtarefa:** ela abre no mesmo modal, com o chip "○ Pai │ ⤷ N ›" acima do título, que volta para a tarefa pai. Sem subtarefas, não há o título, só "Adicionar subtarefa";
    - **anexo de imagem:** aparece como miniatura no comentário e abre dentro do app, num visualizador grande (ícone e nome no topo, "···" e ×). O "···" tem "Baixar imagem", "Copiar link da imagem" e "Visualizar em uma nova janela".
    - Também apareceu no original: a sonda se conectava a uma cópia velha do Todoist que ficou aberta (mesma porta de depuração). As cópias da sonda passaram a ser encerradas no fim de cada uso, só as do binário extraído em `$SCRATCH`.
  - **ReaDo:**
    - `AttachmentViewer` (novo): o anexo abre no app, por cima do painel; Esc fecha só ele.
      - Imagem (PNG, JPEG, GIF, WebP, BMP, AVIF, até 25 MB) inteira, por `blob:` (a CSP já permitia em `img-src`);
      - texto (até 2 MB) lido;
      - os outros (PDF, documentos, SVG) mostram ícone, nome e tamanho, com "Abrir no aplicativo padrão". O PDF não abre no app porque a CSP proíbe frames e plugins.
    - "···" do visualizador: "Baixar imagem" (ou "Baixar arquivo"; salva uma cópia onde o usuário escolher) e "Abrir no aplicativo padrão".
    - Miniatura da imagem no comentário; os outros anexos seguem como chip, e os dois abrem o visualizador.
    - IPC novos: `attachments:preview` e `attachments:save-as`.
    - **Painel:** a seção no caminho do topo; o título de subtarefas como o do original (anel, feitas/total, recolher, "Ocultar/Mostrar concluídos"), sem título quando não há subtarefas; as concluídas depois de "Adicionar subtarefa"; o chip da tarefa pai acima do título da subtarefa.
  - **Diferenças mantidas:**
    - "Copiar link da imagem" fica fora (não há URL: o arquivo é local);
    - "Visualizar em uma nova janela" fica fora (o ReaDo tem uma janela só) e deu lugar a "Abrir no aplicativo padrão";
    - os ícones das subtarefas ao passar o mouse (editar, data, comentar) não foram feitos, porque a linha da subtarefa já tem o menu de contexto e o "···".
  - **Testes:** db (tipos de pré-visualização e limites) e 1 E2E (subtarefas na ordem do original, ocultar concluídas, abrir a subtarefa e voltar pelo chip, imagem e texto no visualizador, o "···" dele, Esc que fecha só o visualizador).
- [x] Preparo da release v0.13.0: versão 0.13.0, notas (`docs/release-notes-v0.13.0.md`), README, MILESTONES, matriz e screenshots. Sem migração (esquema 20). Mesclar, criar a tag e publicar continuam só com o OK.
- [x] Release v0.13.0 (07/12/2026), publicada a pedido do mantenedor ("Pode publicar") com E59, E60 e os checksums da v0.12.0. Sem migração (esquema 20). Checksums conferidos (11 de 11) e no repositório, commit `docs: publish v0.13.0 checksums`.
- [x] Ordem da v0.14.0 aprovada pelo mantenedor: E61, E62, E63, E64.
- [x] E61, commit `feat: coluna direita do painel como no Todoist (E61)`.
  - **Conferência no original** (cópia do perfil, só abrir e cancelar, fotos apagadas):
    - **Projeto:** popover com "Digite o nome de um projeto", Entrada, os projetos e as seções aninhadas, com ✓ no atual;
    - **Data +:** o mesmo seletor de data do Adicionar tarefa, com "Hora" e **"Repetir" no rodapé**. Não há campo Repetir separado;
    - **Prioridade:** menu com as 4 bandeiras e ✓;
    - **Etiquetas +:** popover "Digite uma etiqueta" com a lista para marcar;
    - **Lembretes +:** popover com o título, "Data & Hora" | "Antes da tarefa", o campo e o botão vermelho "Adicionar lembrete" ("Urgente" fica fora: alarme do celular).
    - **Cada campo:** o rótulo em cima e o valor embaixo, como botão da largura toda (▾ ao passar o mouse); vazio, o rótulo com "+".
  - **ReaDo:**
    - os `<select>` de projeto, seção e prioridade e os botões de data e prazo deram lugar a esse formato;
    - **Projeto:** o `MoveTaskDialog` ganhou `anchorRef` e abre como popover, sem título; a seção passou a ser escolhida ali, como no original;
    - **Repetir:** saiu do painel e foi para o rodapé do `DueDatePicker` (prop `repeat`), que abre o `RecurrenceEditor`. A regra aparece no `title` e no nome acessível do campo Data, com o ícone ⟳; uma regra inválida aparece em vermelho sob a data;
    - **Prioridade:** `Menu` com ✓;
    - **Etiquetas:** popover com busca, lista para marcar e "Criar a etiqueta …";
    - **Lembretes:** popover com o formulário de sempre e o botão "Adicionar lembrete". Sem o texto "Nenhum lembrete", como no original.
    - "Vencimento: …" virou "Data: …" no nome acessível, para conter o texto visível (regra do axe). A busca do "Mover para…" passou a "Digite o nome de um projeto", como no original.
  - **Diferença mantida:** "Urgente" nos lembretes (alarme do app de celular).
  - **Testes:**
    - 8 E2E antigos ajustados aos controles novos: etiquetas, data, repetição, lembretes e o texto da regra no E48;
    - 1 E2E novo: campos vazios com "+", nenhum `<select>`, projeto pela busca, prioridade pelo menu, etiqueta marcada.
  - Bateria: 3.945 de unidade, 116 de 116 E2E e desempenho verdes. O `check:i18n` pegou o "P" de "P{prioridade}" fora do catálogo; ele virou `taskPanel.priorityShort`, e depois disso o check:i18n, o pacote, o E61 e o axe passaram de novo.
- [x] E62, commit `feat: datas nas linhas como no Todoist (E62)`.
  - **Conferência no original** (fotos apagadas):
    - datas de outro ano: "fev 23 2024", "mar 27 2025";
    - do ano corrente: "mar 6", "fev 10" (com ⟳ quando repete);
    - títulos dos dias: "dez 24 · Quinta-feira", e com o ano fora do ano corrente: "jan 7 2027 · Quinta-feira".
    - **Limite da conferência:** a conta não tem tarefas futuras, e criar uma sincronizaria com a conta real. Os formatos dos próximos dias ("Amanhã" e o dia da semana) seguem a convenção do original nos títulos e no seletor de data ("Próxima semana · Seg dez 14"); ficam marcados como **inferência, não fato conferido**, para o M7 ou uma conta de teste.
  - **ReaDo:** `formatRowDate` (novo) só nas linhas (`formatDue`):
    - "Hoje", "Amanhã" e "Ontem";
    - o dia da semana por extenso nos próximos 7 dias;
    - depois o mês primeiro ("dez 20"), com o ano fora do ano corrente ("fev 23 2024").
    - Os seletores continuam com o `formatDateLabel`.
  - **Testes:** unidade (os casos acima). Os 116 E2E passaram sem mudança.
- [x] E63, commit `feat: comentar, editar comentários e ações nas linhas como no Todoist (E63)`. Pedido extra do mantenedor durante a etapa: "Verifique também no original a edição de comentários... no reado não estou conseguindo adequadamente".
  - **Conferência no original** (cópia do perfil, só abrir e cancelar, fotos apagadas):
    - **"Comentar" fechado:** avatar e uma pílula com o clipe;
    - **"Comentar" aberto:** uma caixa com clipe, microfone, emoji e extensão, "Cancelar" e o botão vermelho "Comentar";
    - **posição:** o campo segue os comentários e só fica preso no pé quando o conteúdo passa da altura do modal. Sem comentários, não há o título "Comentários";
    - **ao passar o mouse num comentário:** reação (emoji) e "···". O "···" tem Editar, Copiar texto, Copiar link para comentário e Excluir;
    - **Editar:** o comentário vira, no lugar, uma caixa igual à de comentar, com a lista de anexos (cada um com lixeira), "Cancelar" e "Atualizar";
    - **ao passar o mouse numa linha:** a alça ⋮⋮ e, à direita, editar, data, comentar e "···";
    - **prioridade:** é a cor do círculo de concluir (azul em P3), sem bandeira na linha;
    - **ao rolar o painel:** o topo fica compacto, com o título e "em Projeto / Seção". Isso **não** foi feito e entra na rodada do E64.
  - **ReaDo:**
    - **campo de comentar:** pílula com avatar e clipe, que abre a caixa (texto, clipe, "Cancelar", "Comentar"). "c" e a ação da linha abrem a caixa direto. O campo fica no fim da coluna e preso no pé só quando ela rola; sem comentários, a seção não aparece;
    - **comentário:** o lápis e a lixeira pequenos deram lugar ao "···" (Editar comentário, Copiar texto, Excluir comentário);
    - **Editar:** uma caixa com o texto, os anexos, "Cancelar" e **"Atualizar"**. Ctrl+Enter também salva, e Esc desiste. Antes não havia botões, e salvar só funcionava com Ctrl+Enter, sem nada na tela dizendo isso: era a dificuldade do mantenedor;
    - **linhas:** o círculo de concluir na cor da prioridade (a bandeira saiu e virou um texto só para leitores de tela); ao passar o mouse, "Editar tarefa", "Agendar" e "Comentários da tarefa" antes do "···".
  - **Diferenças mantidas:**
    - reação com emoji (colaboração);
    - microfone, emoji e extensão na caixa;
    - "Copiar link para comentário" (o ReaDo não tem link de comentário);
    - **remover um anexo ao editar** (a atualização de comentário não mexe em anexos; fazer isso com desfazer pede mudar o histórico). Fica como pendência para a próxima etapa sobre comentários.
  - **Testes:**
    - o E2E de comentários foi reescrito para o fluxo novo: "···" → Editar → "Atualizar"; Ctrl+Enter; "Cancelar"; Esc; Excluir e desfazer;
    - dois E2E abrem a pílula antes de escrever, e três usam "Comentar" no lugar de "Enviar comentário";
    - 1 E2E novo: cor da prioridade, ações ao passar o mouse, pílula.
- [x] E64, commit `feat: rodada de comparação com o Todoist (E64)`.
  - **Conferência no original** (cópia do perfil, só abrir e cancelar, fotos apagadas): Entrada vazia, Buscar, o menu do perfil, o menu de contexto da tarefa e o topo do painel ao rolar (este já visto no E63).
  - **Corrigido:**
    - **Painel:** ao rolar além do título, o topo mostra o círculo, o título e "em Projeto / Seção", como no original;
    - **Lista vazia:** só o botão de "Adicionar tarefa", agora vermelho e preenchido. A linha extra de baixo some, e volta quando "a" pede uma tarefa;
    - **Buscar:** "Procurar ou digitar um comando…", "Visto recentemente", Navegação antes de Ações, títulos sem caixa alta e atalhos "G depois I" numa linha só;
    - **Menu da tarefa na ordem do original:**
      - Editar (Ctrl+E) e Ir para projeto;
      - **Data** como fila de ícones (Hoje, Amanhã, Fim de semana, Próxima semana, Sem data, ···) e **Prioridade** como fila de bandeiras, com a atual marcada. O `Menu` ganhou as entradas `heading` e `compact`, e as setas percorrem os ícones;
      - Prazo (D), Lembretes (abre o painel nos lembretes);
      - Concluir tarefa recorrente, Adiar, Mover para… (V), Duplicar, **Conteúdo ›** (Copiar link, Copiar como texto);
      - Adicionar tarefa acima/abaixo, Arquivar, Excluir (Shift+Del).
      - Recuar e Promover saíram do menu (os atalhos Ctrl+] e Ctrl+[ continuam).
  - **Diferenças mantidas:**
    - "Abrir em nova janela" e "Adicionar extensão…" no menu da tarefa;
    - a ilustração da Entrada vazia (os desenhos do original não podem ser copiados, pela nota legal);
    - o rodapé de dicas da busca.
  - **Vira etapa:** o topo da barra lateral (E66).
  - **Testes:**
    - o helper `schedule` usa a fila de datas;
    - os dois E2E de copiar link e de copiar texto passam pelo "Conteúdo";
    - 1 E2E novo: lista vazia, busca, ordem do menu, prioridade pela bandeira.
  - **Bateria:** 3.950 de unidade, 118 de 118 E2E e desempenho.
    - O teste do catálogo inglês pegou um erro meu: ao corrigir o lugar da chave nova `palette.then`, apaguei a `commands.then` em inglês, que já existia. Ela foi restaurada e a unidade passou de novo.
    - O E2E não depende dela, porque roda em pt-BR.
- [x] Decisão do mantenedor sobre o E66: "Botão com nome (Recomendado)": um botão com o nome escolhido em Preferências (padrão "ReaDo") e ▾, com o menu do original; sem o sino; os cinco ícones saem.
- [x] E65, commit `feat: Em breve contínuo como no Todoist (E65)`.
  - **Conferido no original** (durante o E62): ao rolar, a faixa fica fixa e acompanha o dia do topo; os dias seguem sem fim; dias vazios sem contagem.
  - **ReaDo:**
    - **dias sem fim:** os dias carregam em blocos de 4 semanas quando um marcador no fim da lista aparece (`IntersectionObserver`); o seletor (`upcomingUntil`) cobre até o maior entre o fim da semana escolhida e esse horizonte;
    - **faixa fixa:** a `UpcomingWeekBar` saiu do bloco do título e ficou no nível da lista, com `position: sticky`. "Ir para o dia" desconta a altura dela;
    - **faixa que acompanha:** ao rolar, o dia do topo vira o selo (`data-selected`) e a semana e o mês acompanham. `aria-current` continua só no dia de hoje;
    - **dias vazios** sem o "0".
  - **Diferença mantida:** no original, o título "Em breve" também encolhe para a barra do topo ao rolar; no ReaDo, a barra do mês e da semana fica fixa, mas o título rola junto com a lista.
  - **Testes:**
    - 1 E2E (mais dias ao rolar, faixa visível, selo no dia do topo, "Hoje" de volta);
    - o E2E do E23b passou a esperar 28 grupos (hoje e 4 semanas) em vez de 15;
    - bateria: 3.950 de unidade, 118 de 118 E2E (após o ajuste) e desempenho verde.
- [x] E66, commit `feat: topo da barra lateral como no Todoist (E66)`.
  - **No lugar do logotipo e dos cinco ícones:** o botão com o nome e ▾ (o ajuste novo `sidebarName`, padrão "ReaDo", em Preferências → Geral, até 40 caracteres) e, ao lado, só o recolher.
  - **O menu, como o do perfil do original:**
    - o nome com o progresso do dia ("ReaDo · 0/5 tarefas", com a meta diária), que leva à Produtividade;
    - Configurações (Ctrl+,), o tema e a paleta de comandos (os dois que eram ícones no topo);
    - Relatórios, Imprimir (Ctrl+P) e Novidades (a página da versão);
    - a versão, desabilitada.
  - **Ajuste novo, com o checklist de setting:** tipo, padrão, leitura do banco (texto aparado, até 40) e zod. O backup leva os settings de forma genérica.
  - **Diferenças mantidas:** o sino (o ReaDo não tem central de notificações); Equipe, Sincronizar e Sair (nuvem); "Experimentos recentes".
  - **Testes:**
    - o helper `openPreferences`, o axe (Preferências e tema) e dois E2E em inglês passaram pelo menu do topo;
    - 1 E2E novo: os itens do menu, Relatórios por ele, o nome vindo das Preferências.
    - Na primeira rodada, dois E2E falharam e passaram na repetição; são as falhas intermitentes já registradas (arrasto de subtarefa, chip de etiqueta).
  - **Bateria:**
    - o `check:i18n` pegou o placeholder "ReaDo" fora do catálogo, que virou `preferences.general.sidebarNamePlaceholder`;
    - o teste de desempenho clicava no ícone de busca do topo e passou a usar "Buscar" da navegação;
    - os textos fixos caíram de 12 para 11 (o "ReaDo" escrito no topo saiu), e a baseline baixou para 11;
    - depois disso: 3.950 de unidade, 120 de 120 E2E e desempenho verdes.
- [x] Preparo da release v0.14.0: versão 0.14.0, notas (`docs/release-notes-v0.14.0.md`), README, MILESTONES, matriz e screenshots. Sem migração (esquema 20). Mesclar, criar a tag e publicar continuam só com o OK.
- [x] Release v0.14.0 (07/12/2026), publicada a pedido do mantenedor ("Pode publicar") com E61 a E66 e os checksums da v0.13.0. Sem migração (esquema 20). Checksums conferidos (11 de 11) e no repositório, commit `docs: publish v0.14.0 checksums`.
- [x] E67 (v0.15.0), commit `feat: título pequeno na barra do topo ao rolar, como no Todoist (E67)`. Pendência do E65, sem decisão nova a tomar.
  - **Como no original:** depois que o título grande sai da tela, a barra do topo mostra o ícone e o nome da visão, pequenos e centrados. No Em breve, o mês vem embaixo e acompanha a faixa ("Janeiro 2027"). Vale para as visões em lista.
  - **Diferença mantida:** no original, "Dezembro 2026 ▾" e "‹ Hoje ›" também sobem para a barra do topo; no ReaDo, continuam na barra fixa da semana.
  - **Testes:** o E2E do E65 confere o título pequeno depois de rolar.
- [x] Escopo da v0.15.0 escolhido pelo mantenedor: E68 (anexo ao editar comentário), E69 (rodada de comparação 2), E70 (abrir em nova janela) e E71 (comentários de projeto).
- [x] E68, commit `feat: remover anexo ao editar comentário, como no Todoist (E68)`.
  - **Como no original** (conferido no E63): na edição do comentário, cada anexo tem a lixeira; "Atualizar" grava.
  - **Backend:**
    - `UpdateCommentInput.removeAttachmentIds` (zod: até 100 ids). Só remove anexos do próprio comentário, e recusa deixar o comentário sem texto e sem anexo;
    - numa transação, grava o texto, remove as linhas dos anexos e guarda essas linhas no histórico (`removedAttachments`). Desfazer as devolve, e refazer as remove de novo (`writeRemovedAttachments`). O normalizador do histórico aceita entradas antigas sem esse campo;
    - **os arquivos ficam no disco**, para o desfazer funcionar.
  - **Pendência registrada:** os arquivos de anexos removidos numa edição não entram na limpeza dos 30 dias (que hoje só cobre comentários excluídos).
  - **Interface:** a lixeira em cada anexo da caixa de edição; "Atualizar" fica desligado se o comentário ficaria sem texto e sem anexo.
  - **Testes:** db (remover, desfazer, refazer; anexo de outro comentário fica; comentário vazio recusado) e 1 E2E (anexar, editar, lixeira, "Atualizar", Ctrl+Z devolve).
- [x] E69, commit `feat: rodada de comparação 2 com o Todoist (E69)`.
  - **Conferência no original** (cópia do perfil, só abrir e fechar, fotos apagadas):
    - **Configurações:** modal com "Configurações", a busca, as seções à esquerda e a seção à direita com ×;
    - **Produtividade:** um **modal** sobre a visão, com o resumo, "Ver todas as tarefas concluídas", Diário, Semanal e Karma, o anel, a sequência e os 7 dias;
    - **Adicionar tarefa:** a barra compacta no topo da lista (já igual desde a v0.10.0).
    - O quadro ficou fora: trocar a visualização de um projeto no original sincroniza com a conta.
  - **Corrigido:**
    - **"Preferências" virou "Configurações"** ("Settings") no título, no menu da aplicação, nos comandos e na dica de backup;
    - **Produtividade abre em modal sobre a visão atual:** `setActiveView({ type: 'productivity' })` passou a abrir o `ProductivityDialog`, sem trocar a visão de baixo. Assim, a paleta, os deep links, a bandeja e os menus abrem o modal. O conteúdo é o mesmo da visão, com × no lugar das setas.
  - **Diferenças mantidas:** as seções Conta, Assinaturas, Integrações e Calendários (nuvem); a seção "Atualizações" (só do ReaDo); "Adição rápida" continua dentro de Desktop.
  - **Testes:**
    - três E2E e o axe fecham o modal antes de seguir (Esc); o axe volta para a Entrada depois dele;
    - o E2E da recorrente concluída desfaz com o modal fechado e reabre;
    - os testes de diálogo usam "Configurações"/"Settings";
    - 1 E2E novo: "Configurações", Produtividade em modal, a visão de baixo mantida.
  - **Bateria, primeira rodada:**
    - 10 testes de unidade dos menus da aplicação e da bandeja esperavam "Preferências" e foram atualizados;
    - o de desempenho esperou para sempre: o helper lê o primeiro `h1` da página, que continua sendo o de Relatórios sob o modal. Passou a esperar o conteúdo do modal e a fechá-lo;
    - depois disso, 3.960 de unidade, 122 de 122 E2E e desempenho verdes.
- [x] E70, commit `feat: abrir em nova janela, como no Todoist (E70)`.
  - **Como no original** (visto no E58, E59 e E64): "Abrir em nova janela" (Ctrl+Shift+N) nos menus da tarefa, do projeto, dos Relatórios e de Filtros e Etiquetas.
  - **Processo principal:**
    - `openExtraWindow(alvo)` cria outra janela com o mesmo renderer e o alvo na query (o caminho de um deep link: `task/<id>`, `project/<id>`, `activity`, `filters-labels`…);
    - a janela extra fecha de vez (sem bandeja) e tem a mesma segurança e o mesmo zoom da principal.
  - **Sincronização:** o `register` do IPC passou a dar o `sender` ao handler. Depois de cada gravação, `dataChanged(sender)` manda `tasksChanged` às *outras* janelas, só quando há janela extra aberta, então com uma janela só nada muda no desempenho. Cada janela recarrega o próprio retrato.
  - **IPC:** `desktop.openWindow(alvo)`, com o alvo validado pelo formato de deep link.
  - **Renderer:**
    - com `?target=…`, a janela espera o primeiro retrato e navega como um deep link (a mesma função do evento `navigate`);
    - o comando `openNewWindow` (Ctrl+Shift+N, também na paleta) abre a tarefa aberta, ou a visão atual.
  - **Testes:** 1 E2E (abrir a tarefa noutra janela pelo menu, concluir lá e ver sumir aqui; Ctrl+Shift+N abre o Hoje noutra janela).
- [x] E71, commit `feat: comentários de projeto, como no Todoist (E71)`.
  - **Conferência no original** (cópia do perfil, só abrir e fechar, foto apagada):
    - o balão no topo da Entrada e dos projetos abre um modal, com o projeto, ×, as abas "Comentários | Atividade" e, vazio, "Centralize as discussões sobre um projeto nos comentários.";
    - no pé, a caixa de comentar aberta, com o clipe e "Comentar";
    - o menu do projeto tem "Comentários".
  - **Migração v21, a primeira que reconstrói uma tabela:** `comments` passou a ter `task_id` opcional e `project_id` novo. Com os dois nulos, o comentário é da Entrada.
    - O SQLite não tira NOT NULL com ALTER, e apagar a tabela com as chaves estrangeiras ligadas apagaria os anexos em cascata. Por isso a migração roda com elas **desligadas só nesse passo** (`FOREIGN_KEYS_OFF`, o procedimento documentado do SQLite), confere `foreign_key_check` de `comments` e `attachments` e as liga de novo.
    - Os anexos continuam apontando para `comments` pelo nome. O teste de migração v7→21 compara todas as linhas antes e depois, inclusive um comentário com anexo.
  - **Propagação:**
    - schema, tipo `Comment` (`taskId` opcional e `projectId`), API, zod, preload e IPC (`comments:list-for-project`);
    - o builder de backup (`project_id` em `NEWER_THAN_LEGACY`, `BUILDER_SCHEMA_VERSION` 21).
    - A busca de tarefas já ignora os comentários de projeto (junta com `tasks`). O histórico do comentário não guarda `task_id`, então editar, excluir e desfazer funcionam igual.
  - **Limitações registradas:**
    - na **mescla** de backup, os comentários de projeto são pulados (ela só copia comentários de tarefas inseridas); a restauração completa leva tudo;
    - a importação do Todoist não traz as notas de projeto;
    - a aba "Atividade" leva aos Relatórios filtrados pelo projeto, em vez de mostrar a atividade dentro do modal;
    - o comentário de projeto não tem edição (só copiar e excluir).
  - **Interface:** `ProjectCommentsDialog`, aberto pelo balão no topo do projeto e da Entrada e por "Comentários" no menu do projeto. Imagens em miniatura e anexos abrem no visualizador (E60).
  - **Testes:** db (projeto, Entrada, separados dos da tarefa, fora da busca, voltam com o desfazer do projeto) e 1 E2E (comentar, reabrir, excluir, Entrada com os seus).
- [x] Preparo da release v0.15.0: versão 0.15.0, notas (`docs/release-notes-v0.15.0.md`), README, MILESTONES, matriz e screenshots. Migração v21 (esquema 21). Mesclar, criar a tag e publicar continuam só com o OK.
- [x] Release v0.15.0 (08/12/2026), publicada a pedido do mantenedor ("pode publicar quando estiver pronto") com E67 a E71 e os checksums da v0.14.0. Migração v21 (esquema 21). Checksums conferidos (11 de 11) e no repositório, commit `docs: publish v0.15.0 checksums`.
- [x] E72 (v0.16.0), commit `feat: editar comentário de projeto e a atividade dentro do quadro (E72)`. Duas limitações do E71, sem decisão nova.
  - **Comentário de projeto editável:** o "···" ganhou "Editar comentário", com a caixa "Cancelar"/"Atualizar" do E63 (Ctrl+Enter salva, Esc desiste).
  - **Aba "Atividade" dentro do quadro,** como no original: os eventos do projeto (ou da Entrada), pela mesma busca dos Relatórios (`activity.list` com `projectId`), com o ícone e a frase de cada evento.
  - **Testes:** o E2E do E71 também edita o comentário e abre a aba "Atividade".
- [x] E73, commit `fix: mesclar backup traz os comentários de projeto (E73)`. Limitação do E71, sem decisão nova.
  - A mescla só aceitava comentários de tarefas inseridas, e os de projeto (sem tarefa) eram pulados. Agora entram quando o projeto deles está no banco (a mescla preserva os ids de projeto) e, sem projeto, como comentários da Entrada. Os de um projeto que não veio continuam pulados, e mesclar de novo não duplica (INSERT OR IGNORE).
  - **Testes:** db (projeto presente, Entrada, projeto ausente pulado, segunda mescla sem duplicar).
  - **Bateria:** 3.970 de unidade e desempenho verdes; E2E 123 de 124 na primeira rodada.
    - O teste "calendário acessível" (E23d) falhou duas vezes perto da meia-noite e passou duas vezes depois. Numa sonda, o arrasto para "Sem data" funcionou e mostrou o aviso.
    - ~~Causa provável: fusos diferentes entre o teste e o app.~~ Corrigido no E79: o app dos testes também roda no fuso de São Paulo (`env.TZ` em `e2e/helpers.ts`), então essa não é a causa. A causa continua desconhecida; a falha não se repetiu nas baterias seguintes.
    - O E73 não toca na interface.
- [x] Pedido do mantenedor: "Rodada de comparação 3" antes de publicar a v0.16.0.
- [x] E74, commit `feat: rodada de comparação 3 com o Todoist (E74)`.
  - **Conferência no original** (cópia do perfil, só abrir e cancelar, fotos apagadas):
    - **etiqueta aberta:** "Filtros e Etiquetas /" no topo, o título com o ícone e sem "@", "Adicionar tarefa" e, vazia, uma ilustração;
    - **filtro aberto:** "Filtros e Etiquetas / Meus filtros /", "Adicionar uma descrição" e o grupo com a consulta;
    - **clique direito numa etiqueta:** Adicionar acima/abaixo, Editar, Favoritos, Mover para etiquetas compartilhadas (nuvem), Copiar link, Abrir em nova janela, Excluir.
  - **Corrigido:**
    - o título da etiqueta sem "@";
    - o caminho "Filtros e Etiquetas /" (e "Meus filtros /" nos filtros), que volta à visão;
    - **menu de contexto nas linhas de Filtros e Etiquetas:** Favoritos, Copiar link, Abrir em nova janela, Excluir.
  - **Diferenças mantidas:**
    - "Adicionar acima/abaixo" e "Editar" no menu da linha (o ReaDo edita pelo menu do topo da etiqueta e do filtro);
    - a descrição do filtro (pediria migração);
    - as ilustrações (nota legal).
  - **Testes:** o E2E do E53 com o título sem "@"; 1 E2E novo (título, caminho, menu: favoritos e copiar link).
  - **Bateria:** o teste de unidade dos seletores esperava "@casa" e passou a esperar "casa". Com isso, 3.970 de unidade, 125 de 125 E2E e desempenho verdes.
- [x] Preparo da release v0.16.0, autorizada pelo mantenedor ("Pode publicar"): versão 0.16.0, notas, README, MILESTONES, matriz e screenshots. Sem migração (esquema 21).
- [x] Release v0.16.0 (08/12/2026), publicada a pedido do mantenedor ("Pode publicar") com E72 a E74 e os checksums da v0.15.0. Sem migração (esquema 21). Checksums conferidos (11 de 11) e no repositório, commit `docs: publish v0.16.0 checksums`.
- [x] E75, commit `feat: Editar no menu das linhas de Filtros e Etiquetas (E75)`. É a primeira etapa da v0.17.0 e fecha uma diferença registrada no E74.
  - O clique direito numa etiqueta ou num filtro, em Filtros e Etiquetas, ganhou "Editar". Na etiqueta, abre o diálogo de edição de etiqueta; no filtro, abre o de filtro. O menu fica na ordem do original: Editar, favoritos, copiar link, abrir em nova janela e excluir.
  - **Continua diferente:** "Adicionar etiqueta acima/abaixo". No ReaDo, as etiquetas não têm ordem manual.
  - **Testes:** o E2E do E74 estendido (Editar → renomear → a linha mostra o nome novo).
- [x] Pedido do mantenedor para a v0.17.0: comparar o quadro (com autorização para trocar a visualização de um projeto no Todoist), a descrição do filtro e a ordem manual de etiquetas, e então publicar.
- [x] E76, commit `feat: quadro como no Todoist (E76)`.
  - **Conferência no original:** um projeto trocado para "Painel" e devolvido a "Lista" na mesma sessão, conferido depois (o "Mostrar" ficou sem contagem). Na primeira tentativa, o clique em "Lista" falhou e o projeto ficou em Painel por poucos minutos, até a sonda seguinte o devolver. Fotos apagadas.
  - **O que o original mostra:**
    - a coluna sem seção se chama "(Nenhuma seção)", com a contagem, e não tem caixa;
    - no cartão, a descrição ocupa uma linha;
    - as subtarefas aparecem como "0/2" com uma seta e ficam listadas dentro do cartão, recolhíveis;
    - a última coluna é "Adicionar seção".
  - **Corrigido:** tudo isso no quadro do projeto. O quadro agrupado (E34a) mantém a contagem de subtarefas abertas.
  - **Testes:** o E2E do quadro, que agora confere "0/1", a subtarefa no cartão e o recolher, e cria uma seção pela última coluna; os nomes de coluna "(Nenhuma seção)" no E2E e no a11y.
- [x] E77, commit `feat: descrição do filtro (E77)`, com a migração v22.
  - **O que mudou:** o filtro aberto ganhou "Adicionar uma descrição" sob o título, como no original (visto no E74). O comportamento é o mesmo da descrição do projeto (E55): o clique edita no lugar, sair do campo ou Ctrl+Enter salva, Esc desiste, e o desfazer volta.
  - **Migração v22:** `filters.description TEXT NOT NULL DEFAULT ''`, com o checklist de propagação:
    - schema, types, api, zod (`LIMITS.projectDescription`) e a fábrica de testes;
    - histórico e backup: são genéricos pelas colunas da tabela. Linhas anteriores à v22 escrevem só as colunas que têm, e a descrição fica `''`;
    - a migração antiga comparada com o banco novo, no teste de migrações.
  - O componente de descrição virou genérico (projeto e filtro), com rótulos próprios para o filtro.
  - **Testes:** db (vazia, aparada, desfazer); 1 E2E (criar filtro, descrever, Ctrl+Enter).
  - **Bateria:** na primeira rodada, o teste do backup builder pegou a versão (21) e a coluna nova. O builder passou para o esquema 22, com `filters.description` fora do formato 1 (esquema 7). Depois, 3.975 de unidade, 126 de 126 E2E e desempenho verdes.
- [x] E78, commit `feat: adicionar etiqueta acima ou abaixo (E78)`.
  - **O que mudou:** o menu de clique direito de uma etiqueta, em Filtros e Etiquetas, ganhou "Adicionar etiqueta acima" e "Adicionar etiqueta abaixo", como no original (visto no E74). O campo de nome aparece no lugar, e a etiqueta nova fica entre as vizinhas.
  - **Ordem manual:** já existia (`label_order` e o arrasto na barra lateral, E18b), por isso não houve migração. A criação aceita uma posição opcional (`labelOrder`, validada no zod), e criar continua sendo um único passo de desfazer.
  - **Continua diferente:** "Mover para etiquetas compartilhadas" (nuvem).
  - **Testes:** db (posição entre as vizinhas, desfazer); o E2E do E74 estendido (acima → ordem das linhas).
- [x] Preparo da release v0.17.0: versão 0.17.0, notas, README, MILESTONES, matriz e screenshots. Migração v22 (esquema 22).
  - **O script de screenshots** falhava sem que a falha aparecesse: a v0.16.0 rodou o script sem conferir o código de saída e publicou só parte das fotos novas. Agora ele fecha o modal da Produtividade (E69) e abre as Configurações pelo menu do topo (E66). As 8 fotos foram regeneradas e conferidas.
- [x] Release v0.17.0 (08/12/2026), publicada a pedido do mantenedor com E75 a E78. Migração v22 (esquema 22). Checksums conferidos (11 de 11) e no repositório, commit `docs: publish v0.17.0 checksums` na branch `release/v0.18.0`.
- [x] Pedido do mantenedor para a v0.18.0 ("pode seguir nessa ordem"): primeiro, as diferenças pequenas da barra lateral, do projeto e do quadro e o teste do calendário; depois, a rodada de comparação 4.
- [x] E79, commit `feat: barra lateral e contagem como no Todoist (E79)`.
  - **Conferência no original** (cópia do perfil, fotos apagadas):
    - a linha "N tarefas" aparece em Hoje e não aparece no projeto, no filtro nem na etiqueta (E74, E76);
    - "Ajuda e recursos" no rodapé abre um menu de links online, "Navegue pelos modelos", "Adicionar integrações" e "Atalhos do teclado ?";
    - o grupo da barra lateral se chama "Meus projetos", e não há grupo de filtros e etiquetas.
  - **Corrigido:**
    - **Barra lateral:**
      - "Meus projetos";
      - o grupo "Filtros e etiquetas" fica oculto por padrão. Volta por Configurações → Barra lateral, que mantém o arrasto e a criação ali. Como no original, filtros e etiquetas ficam na visão própria e nos Favoritos;
      - o rodapé troca "Atalhos" por "Ajuda e recursos", com Atalhos do teclado (?), Notas da versão e Verificar atualizações. Os links online do original ficam fora, porque o app funciona sem internet.
    - **Projeto, filtro e etiqueta:** sem a linha "N tarefas".
  - **Sem mudança:**
    - **contagem da coluna do quadro:** aparece sempre; no screenshot, a coluna estava cortada na borda da janela;
    - **teste do calendário:** a causa registrada no E73 estava errada (ver acima), e não há correção sem causa.
  - **Testes:**
    - 14 E2E que usam o grupo passaram a ligá-lo pelas Configurações (helper `showSidebarFiltersLabels`);
    - 1 E2E novo: sem o grupo por padrão, "Meus projetos", o menu de ajuda abre os atalhos, o projeto sem contagem e ligar o grupo.
  - **Bateria:** 3.980 de unidade e 127 de 127 E2E verdes. O teste de desempenho clicava num filtro da barra lateral e passou a ligar o grupo depois de medir a inicialização; depois disso, 2 de 2.
- [x] E80, commit `feat: busca como no Todoist (E80)`, primeira parte da rodada de comparação 4.
  - **Conferência no original** (cópia do perfil, só digitar, fotos apagadas). Na busca do Todoist:
    - os resultados vêm em grupos ("Projetos" e "Tarefas");
    - o trecho que bate fica em negrito, também na descrição, que só aparece quando é ela que bate;
    - à direita, "/ Projeto #" com a cor do projeto, e "Meus projetos" na linha do projeto;
    - um × fecha a busca, e o fundo não escurece; a caixa fica mais baixa na tela.
  - **Corrigido:** tudo isso na busca rápida. Os grupos "Comandos" e "Ações" e o rodapé de atalhos continuam, porque são próprios do ReaDo (decisão 25).
  - **Relatórios, comparados também** (cópia do perfil, foto apagada):
    - o layout já batia: dia com contagem, "Você concluiu", a pílula riscada, o projeto e a data com hora;
    - corrigido: o "#" do projeto com a cor dele, e o check dentro da pílula da tarefa concluída. Commit `feat: relatórios com a cor do projeto e o check (E80)`;
    - o título do original mostra a opção que ficou salva ("Minhas tarefas concluídas"), e o do ReaDo também segue a opção escolhida.
  - **Testes:** 1 E2E (projeto à direita, negrito na descrição, × fecha).
  - **Bateria:** 3.980 de unidade, 128 de 128 E2E (o teste novo falhou uma vez pelo nome do diálogo, "Buscar") e desempenho verdes.
- [x] E80, terceira parte: layout Tabela, commit `feat: layout Tabela (E80)`. O mantenedor autorizou trocar e voltar ("Pode trocar e voltar").
  - **Conferência no original:**
    - um projeto trocado para Tabela e devolvido a Lista na mesma sessão; o "Mostrar" voltou sem contagem. Fotos apagadas;
    - **na Tabela do original:** as colunas Tarefa | Data | Prazo em toda a largura, a subtarefa como "0/2" com uma seta e recuada embaixo, e "Adicionar tarefa" no fim;
    - fora da lista, "Mostrar: 1" e um ponto laranja em "Layout" (visto também no Painel do E76).
  - **Feito:**
    - **layout Tabela** (`TableView`), guardado nas opções da visão como o calendário, sem migração: `LAYOUTS` e o zod ganham `table`;
    - os grupos da visão viram linhas de título; a data e o prazo usam os formatos da lista;
    - "Adicionar tarefa" abre a adição rápida no projeto;
    - um layout que não é a lista conta em "Mostrar: N" e marca "Layout" com o ponto.
  - **Testes:** 1 E2E (colunas, data "Hoje", "Mostrar: 1", recolher a subtarefa, "Adicionar tarefa"); o helper `setLayout` aceita "Tabela".
  - **Bateria:** 3.980 de unidade, 129 de 129 E2E e desempenho verdes. A checagem de "Mostrar: 1" entrou depois e passou rodando sozinha.
- [x] Preparo da release v0.18.0, autorizada pelo mantenedor ("Pode publicar"): versão 0.18.0, notas, README, MILESTONES, matriz e screenshots. Sem migração (esquema 22).
- [x] M7 da v0.17.0 no Windows 11, informado pelo mantenedor em 08/12/2026: "Teste no windows realizado com sucesso". Foi só um teste rápido, e o roteiro da matriz não foi conferido item a item. Registrado em `docs/manual-test-matrix.md`.
- [x] Pedido do mantenedor para a v0.19.0 ("pode seguir nessa ordem"): a linha de tarefa (rodada 5), depois o painel de detalhes e a adição rápida (rodada 6) e, por fim, investigar a falha do teste do calendário.
- [x] E81, commit `feat: linha de tarefa como no Todoist (E81)`.
  - **Conferência no original** (Hoje, cópia do perfil, só hover, fotos apagadas). Na linha:
    - a primeira linha da descrição sob o título;
    - a data com ícone de calendário, e o ícone de recorrência ao lado;
    - "0/5 >" das subtarefas, contando todas as diretas, inclusive as que estão fora da visão;
    - o prazo com o alvo;
    - à direita, "Projeto / Seção #", com o "#" na cor do projeto.
  - **Corrigido:** tudo isso na `TaskRow`. A contagem "feitas/total" sai de `subtaskStats`, calculada uma vez por lista de tarefas (WeakMap), para não pesar nas 10 mil linhas do teste de desempenho.
  - **Diferença mantida:** o projeto fica um pouco antes da borda direita, porque as ações do hover reservam esse espaço. No original, elas ficam por cima.
  - **Testes:** unidade de `subtaskStats`; 1 E2E (descrição só na primeira linha, "1/2", "Projeto / Seção").
  - **Bateria:** 3.985 de unidade, 130 de 130 E2E e desempenho verdes.
- [x] E82, commit `feat: adição rápida e painel como no Todoist (E82)` (rodada 6).
  - **Conferência no original** (cópia do perfil; uma tarefa aberta e a adição rápida com texto digitado, nada confirmado; fotos apagadas).
    - **Painel:** caminho, setas, "···" e ×; título e descrição em texto simples; "Subtarefas" com anel e "Ocultar concluídos"; "Comentar" no rodapé; à direita, Projeto, Data, Prazo, Prioridade, Etiquetas, Lembretes e Local.
    - **Adição rápida (9.37):** barra compacta, com as partes reconhecidas realçadas no texto e os chips do que foi detectado com ×. O "+" abre Descrição, Projeto, Data, Anexo, Prioridade, Lembretes, Etiquetas, Prazo e Local.
  - **O ReaDo já tinha** o painel e a barra compacta nesse formato (rodadas anteriores).
  - **Corrigido:**
    - **realce no campo:** as partes reconhecidas ficam realçadas, como no original. Uma camada espelho atrás do campo usa `tokenRanges`, que compara o texto digitado com o título que sobra e não realça nada se eles não baterem palavra por palavra;
    - o × no chip de data, que já desfazia a data (`keepDatesInTitle`);
    - a descrição curta no painel ocupa só as linhas dela (sem a altura mínima).
  - **Fora:**
    - "Local" (lembrete por localização), "Extrair tarefas" (IA), extensões e "Personalizar a Adição rápida";
    - o × nos outros chips, porque desfazer prioridade, projeto ou etiqueta pediria mudar o analisador.
  - **Testes:** unidade de `tokenRanges` (3); 1 E2E (realce de "amanhã p1"; o × da data deixa só "p1").
  - **Bateria:** 4.000 de unidade, 131 de 131 E2E e desempenho verdes.
- [x] Investigação da falha do teste "calendário acessível" (E73), sem mudança de código.
  - **Rodadas:** 20 de 20 sozinho; 15 de 15 com os 12 núcleos da CPU ocupados; 3 de 3 com o app num fuso em que a data local está à frente da UTC (Pacific/Kiritimati, numa cópia do teste que calcula "hoje" no fuso do app).
  - **Código:** o único cálculo de data em UTC é o nome do arquivo de backup (`backup.ts`), que não toca o calendário.
  - **Não reproduzido:** o caso de data local atrás da UTC (São Paulo depois das 21h). Simular exige o `faketime`, que não está instalado.
  - **Conclusão:** a causa continua desconhecida e não há correção sem causa. O Playwright já guarda o trace e a foto de uma próxima falha (`retain-on-failure`). Se ela voltar, conferir o horário: se for entre 21h e 0h, a hipótese da data UTC ganha força.
- [x] Pedido do mantenedor: "Mais uma rodada antes" de publicar a v0.19.0.
- [x] E83, commit `feat: menus de projeto como no Todoist (E83)` (rodada 7, ainda por fotos).
  - **Conferência no original** (cópia do perfil, só abrir menus, fotos apagadas; a das Configurações mostrava o e-mail da conta e foi apagada logo em seguida).
    - **Menu "···" do topo do projeto**, em grupos:
      - Editar, Adicionar aos favoritos, Adicionar seção (S);
      - Copiar link, Abrir em nova janela, Ações do projeto;
      - Salvar como modelo, Aplicar um modelo;
      - Comentários, Visualizar atividade;
      - extensões, Importar e exportar;
      - Arquivar, Excluir.
    - **Clique direito num projeto da barra lateral:** o mesmo menu, com "Adicionar projeto acima/abaixo" no topo e "Compartilhar".
  - **Corrigido:**
    - o clique direito na barra lateral abre o menu do projeto no ponto do clique (antes, não abria nada);
    - "Adicionar projeto acima/abaixo" só aparece no menu aberto pela barra lateral. O E58 os tinha posto também no menu do topo;
    - a ordem do original, com "Adicionar seção" (dica S) logo após os favoritos;
    - os nomes curtos "Editar", "Arquivar" e "Excluir", e "modelo" no lugar de "template".
  - **Fora:** Compartilhar e extensões (nuvem); a seção "Adição rápida" das Configurações fica para a próxima rodada, com medição.
  - **Testes:** o E2E de teclado do menu e o do E58 (aberto pelo clique direito); os nomes curtos nos demais.
  - **Bateria:** 4.000 de unidade, 131 de 131 E2E e desempenho verdes.
  - **Mudança de abordagem pedida pelo mantenedor** ("aumentar a fidedignidade"): as próximas rodadas medem as duas aplicações em vez de comparar fotos.
    - **DOM e estilos calculados:** a porta de depuração do Todoist e o Playwright no ReaDo.
    - **Código do Todoist:** lido com o MCP REA (engenharia reversa, indicado pelo mantenedor), que ele instala com `npx rea-agents setup`.
    - Nos documentos entram só estrutura e números; não se copia código.
- [x] Release v0.18.0 (08/12/2026), publicada a pedido do mantenedor ("Pode publicar") com E79 e E80. Sem migração (esquema 22). Checksums conferidos (11 de 11) e no repositório, commit `docs: publish v0.18.0 checksums` na branch `release/v0.19.0`.
- [x] MCP REA 7.0.0 instalado com o OK do mantenedor: `npm i -g rea-agents@7.0.0` e `rea setup --client claude_code --yes`. O registro aponta para o caminho global fixo; a skill `reverse-engineer-anything` foi instalada; o backup da configuração está em `~/.claude.json.rea.backup`.
- [x] E84, commit `feat: menus com as medidas do Todoist (E84)`. É a primeira etapa medida (rodada 8).
  - **Método:** o passo `dump:` da sonda grava, só no scratchpad, a árvore de um trecho da tela do Todoist (papéis, textos, caixas e estilos calculados), lida pela porta de depuração. O mesmo script roda no ReaDo pelo Playwright, e os números são comparados. Os arquivos com dados da conta foram apagados, e as fotos também.
  - **Medido no menu "···" do projeto do Todoist:**
    - menu com 282 px de largura, padding 6 px, raio 12 px, borda 1 px e sombra `0 0 8px rgba(0,0,0,.12)`;
    - item de 32 px de altura, padding 6 px, ícone numa caixa de 24 px com desenho de 16 px, e o texto 40 px depois da borda, em 13 px, `#202020` e linha de 20 px;
    - dica de atalho em 12 px `#666`, no formato "Ctrl ⇧ N";
    - divisor de borda a borda, com 6 px acima e abaixo.
  - **Antes, no ReaDo:** menu de 239 px, raio 8, padding 5; item de 30 px, fonte 12,5 px `#4d4d4d`, ícone de 14 px e dica "Ctrl+Shift+N".
  - **Depois:** o mesmo menu medido no ReaDo dá 282×527 px, a mesma altura total do original, com item de 268×32 px, ícone em 24/16 px e o texto a 40 px, em 13 px `#202020`. Vale para todos os menus, que usam o mesmo componente.
  - **Testes:** unidade de `menuHint`; o E2E do E64 passa a ler a dica como "Ctrl E".
  - **Bateria:** 4.005 de unidade e desempenho verdes; E2E 130 de 131 na primeira rodada. O E64 esperava "Ctrl+E", foi corrigido e passou sozinho.
- [x] E85, commit `feat: o "+" da adição rápida como no Todoist (E85)`, medido.
  - **Medido no original** (o menu do "+" e as Configurações → Adição rápida; arquivos e fotos apagados):
    - menu de 282 px com Extrair tarefas…, Descrição (↓), Projeto, Data, Anexo, Prioridade (!!), Lembretes (!), Etiquetas (@), Prazo ({), Local, Adicionar extensão… e Personalizar;
    - na configuração, a barra mostra Projeto, Data e Responsável, e "Mais ações" traz Anexo, Prioridade, Lembretes, Etiquetas, Prazo e Local.
  - **Antes:** o "+" do ReaDo era só um ícone decorativo.
  - **Agora:** o "+" é um botão que abre o menu de ações, na ordem do original e com as mesmas dicas.
    - Projeto, Prioridade, Lembretes, Etiquetas e Prazo escrevem o gatilho no texto (`#`, `!!`, `!`, `@`, `{}`, com o cursor entre as chaves), e os seletores que já existiam continuam valendo.
    - Data abre o seletor de data e escreve a data no texto, em `dd/mm/aaaa hh:mm` ou na ordem da preferência de data, e o analisador a lê. Assim o texto continua sendo a única fonte da tarefa.
    - Anexo escolhe arquivos (`attachments.pickFiles`), que entram como anexos da nova tarefa.
    - Descrição abre o campo de descrição.
    - Depois que o menu fecha, o foco volta ao campo, num efeito, porque o menu devolve o foco ao "+".
  - **Fora:**
    - Extrair tarefas (IA), Local, extensões e Responsável (nuvem);
    - "Personalizar a Adição rápida": configurar quais ações ficam na barra vira uma etapa futura, se o mantenedor quiser.
  - **Testes:** unidade de `dueChangeText` (a data escolhida lida pelo analisador, com e sem hora) e de `appendToken`; 1 E2E (ordem do menu, Prazo com o cursor entre as chaves, Descrição).
  - **Bateria:** 4.015 de unidade e desempenho verdes. O E2E novo falhou na primeira rodada pelo foco e, depois da correção, a suíte deu 132 de 132.
- [x] E86, commit `feat: linha de tarefa com as medidas do Todoist (E86)`, medido.
  - **Medido em Hoje no original** (dump apagado):
    - linha de 800×78 px, com padding de 8 px;
    - alça de arrasto (24 px) e seta de recolher do lado de fora, à esquerda;
    - caixa de seleção de 24 px, com o texto 30 px depois dela;
    - título em 14/21 px `#202020`, descrição em 12/18 px `#666`;
    - informações em 12/16 px, em botões com padding 2×4 px, começando 4 px antes do texto;
    - projeto na borda direita; as ações do hover ficam sobre a linha do título.
  - **Antes, no ReaDo:**
    - o texto começava 67 px depois da borda, porque a alça e a seta ficavam no fluxo;
    - título 14/18,9, descrição 12/16,2 e informações 11,5/15;
    - o projeto terminava 120 px antes da borda, por causa das ações do hover.
  - **Depois:**
    - texto a 30 px da caixa de seleção;
    - título 21, descrição 18 e informações 12/16 com padding 2×4, começando 4 px antes do texto;
    - linha de 80 px (78 no original);
    - o projeto termina na borda, e o lápis, a data, o comentário e o "···" aparecem sobre a linha do título, como no original.
  - **Testes:** o E2E do E81 confere a geometria (texto a 30 px da caixa de seleção, projeto na borda direita).
  - **Bateria:** 4.015 de unidade, 132 de 132 E2E (inclusive axe e arrasto) e desempenho verdes.
- [x] E87, commit `feat: barra lateral com as medidas do Todoist (E87)`, medido.
  - **Medido no original** (dump apagado):
    - barra de 280 px, fundo `#fcfaf8`;
    - itens em 14 px, peso 400, `#202020`, com o texto em x=41 e um item a cada 34 px; o ativo em `#a81f00`, peso 400;
    - títulos de grupo em 14/600 `#666`, em x=16; contagens em 12 px `#aaa`;
    - "Adicionar tarefa" como texto 14/600 `#d33322`, com um "+" redondo vermelho e o texto em x=47;
    - "Ajuda e recursos" como linha de 14/600 `#666` no rodapé;
    - nomes de projeto em x=41.
  - **Antes, no ReaDo:**
    - itens em 13 px `#4d4d4d`, o ativo em 500 `#c53727`;
    - títulos em 12,5/500;
    - "Adicionar tarefa" como botão vermelho cheio, com o "Q";
    - projetos em x=57;
    - rodapé em 10,5 px;
    - nome do topo em 15/700.
  - **Depois:**
    - os mesmos números do original, com novas variáveis de tema para o ativo, a contagem e o "Adicionar tarefa", nos temas claro e escuro;
    - a seta do título do grupo vai para a direita, no hover;
    - a seta dos subprojetos vai para a direita, ao lado do "···";
    - "Local" fica à direita do rodapé.
  - **Testes:** o E2E do E79 confere que os nomes de projeto se alinham com a navegação.
  - **Bateria:** 4.015 de unidade, 132 de 132 E2E e desempenho verdes.
- [x] E88, commit `feat: cabeçalho e títulos de grupo com as medidas do Todoist (E88)`, medido.
  - **Medido em Hoje no original** (dump apagado):
    - setas do topo em caixas de 32 px com ícones de 24 px, a partir de x=292; a desativada em `#b2b2b2`;
    - "Mostrar" com 32 px de altura e ícone de 24 px;
    - título em 26/700, linha de 35 px, y=63, com ícone de 24 px 8 px antes do texto;
    - contagem em 14 px com ícone de 16 px, em y=107;
    - título de grupo em 14/700, com a seta 28 px fora da coluna;
    - "Reagendar" em 13/600 `#d33322`, com 32 px de altura;
    - nenhuma contagem no título de grupo.
  - **Antes, no ReaDo:**
    - setas de 28/18 px a partir de x=302;
    - título em y=84, ícone de 20 px;
    - contagem em 13 px;
    - grupo em 13,5/600, com a seta dentro e o texto em x=478;
    - "Reagendar" em 12,5 px com 26 px de altura; contagem no grupo.
  - **Depois:** os mesmos números do original, medidos de novo no ReaDo (título em y=63, contagem em y=106, grupo com o texto no início da coluna).
  - **Diferenças que ficam, para decisão do mantenedor:** desfazer/refazer, selecionar e o botão vermelho "Adicionar tarefa" no topo, e o "Adiar" do grupo atrasado, são extras do ReaDo que o original não tem.
  - **Bateria:** 4.015 de unidade, 132 de 132 E2E e desempenho verdes.
- [x] Decisão do mantenedor sobre os extras do topo: "Opção nas Configurações".
- [x] E89, commit `feat: botões extras do ReaDo como opção (E89)`.
  - **Escondidos por padrão, como no original:** desfazer, refazer, "Selecionar tarefas" e "Adicionar tarefa" no topo da visão, e "Adiar" no grupo de atrasadas.
  - **Opção nova:** Configurações → Geral → "Botões extras do ReaDo" (`extraControls`, guardada como chave e valor, sem migração).
  - **Atalhos:** funcionam sempre (Ctrl+Z, Ctrl+Shift+Z, Ctrl+clique, Q), assim como o "Desfazer" do aviso.
  - **Testes:**
    - 1 E2E (escondidos por padrão e de volta pela opção);
    - os 14 E2E e o de desempenho que usam esses botões passaram a ligá-los pelas Configurações (helper `showExtraControls`).
  - **Bateria:** 4.015 de unidade, 133 de 133 E2E e desempenho verdes. O de desempenho precisou da opção e passou em seguida.
- [x] E90, commit `feat: painel da tarefa com as medidas do Todoist (E90)`, medido.
  - **Medido no original**, com uma tarefa aberta e sem mudar nada (dump apagado):
    - painel de 864×772 px, raio 12 px, sombra `0 2px 8px rgba(0,0,0,.16)`;
    - caminho no topo em 13/600 `#666`;
    - título em 20/600, linha de 22 px, em y=128;
    - descrição em 14 px `#202020`, linha de 23 px, alinhada ao texto do título;
    - "Subtarefas" em 13/600, com a contagem em 12 px; texto das subtarefas em x=367;
    - coluna direita com rótulos em 12/600 `#666` e valores em 12/400 `#202020`, em linhas de 28 px, alinhados em x=916;
    - prazo atrasado vermelho só no ícone.
  - **Antes, no ReaDo:** sombra `0 18px 50px`, caminho em 400 `#4d4d4d`, título em 700 com linha de 27 px, descrição em 13 px `#4d4d4d` deslocada 21 px, subtarefas em x=341, rótulos em 12,5 px e valores em 13 px com recuo de 8 px, prazo vermelho também no texto.
  - **Depois:** cada medida a no máximo 8 px do original.
    - título em y=128, 20/600/22;
    - descrição em x=340, 14/23;
    - subtarefas em x=367;
    - rótulos e valores alinhados em x=916, em 12 px com linhas de 28 px;
    - a sombra do original.
  - **Bateria:** 4.015 de unidade, 133 de 133 E2E e desempenho verdes.
- [x] Preparo da release v0.19.0, autorizada pelo mantenedor ("Pode publicar"): versão 0.19.0, notas, README, MILESTONES, matriz e screenshots. Sem migração (esquema 22).
- [x] Release v0.19.0 (08/12/2026), publicada a pedido do mantenedor ("Pode publicar") com E81 a E90. Sem migração (esquema 22).
  - No CI do PR, o Windows passou do limite de 5 s em dois testes de migração (11,8 s e 16,8 s, runner lento; esses testes não mudaram). Rodado de novo, o job passou.
  - Checksums conferidos (11 de 11) e no repositório, commit `docs: publish v0.19.0 checksums`.
- [x] E91, commit `feat: Em breve com as medidas do Todoist (E91)`, medido. É a primeira etapa da v0.20.0.
  - **Medido no original** (dump apagado):
    - linha do mês em y=113;
    - "‹ Hoje ›" com setas de 24×32 px e "Hoje" em `#666`;
    - barra da semana com dias de 28 px de altura em y=151, os passados em `#b2b2b2` e os demais em `#666`;
    - hoje numa pílula de 13 px `#d33322`, raio 6 px;
    - o primeiro grupo em y=215.
  - **Antes, no ReaDo:** mês em y=124; setas de 28×28; "Hoje" em `#202020`; semana em y=164 com dias de 32 px; passados em `#6b6b6b`, demais em `#4d4d4d`; pílula de 12 px `#c53727` com raio 5 px.
  - **Depois:** mês em y=113, semana em y=150 e grupo em y=215, com as cores e a pílula do original.
  - **Bateria:** 4.015 de unidade, 133 de 133 E2E e desempenho verdes.
- [x] E92, commit `feat: Filtros e Etiquetas com as medidas do Todoist (E92)`, medido.
  - **Medido no original** (dump apagado):
    - título em y=63;
    - títulos de seção em 14/700, na borda da coluna, com a seta 28 px do lado de fora, em `#666`;
    - "+" com ícone de 24 px;
    - linhas a cada 39 px, com ícone de 24 px na borda e o nome 30 px depois, em `#333`;
    - contagem em 12 px `#aaa`;
    - 30 px entre as seções.
  - **Antes, no ReaDo:** título em y=72; seta dentro e texto da seção em x=482; ícones de 16 px em x=482; nomes em x=508, em `#202020`; "+" com ícone de 16 px.
  - **Depois:** título em y=63, seção em y=116 (115 no original), ícone em x=460 e nome em x=490, nas cores do original.
  - **Bateria:** 4.015 de unidade, 133 de 133 E2E e desempenho verdes.
- [x] E93, commit `feat: Configurações com as medidas do Todoist (E93)`, medido.
  - **Medido no original** (Configurações → Geral; a seção Conta, com o e-mail, não foi medida; dump apagado):
    - diálogo de 1060×772 px com sombra `0 2px 8px`;
    - seção ativa em `#a81f00`;
    - títulos em 16/600 na borda do painel (x=426);
    - rótulos em 14/700 sobre seletores de 360 px; ajuda em 12 px `#666`;
    - ordem: Idioma e Página inicial, depois "Data & Hora" (fuso, formato da hora, formato da data, começo da semana, próxima semana, fim de semana), reconhecimento inteligente de data, efeitos sonoros e "Avançado".
  - **Antes, no ReaDo:** diálogo de 780 px com sombra `0 18px 50px`; seção ativa em `#c53727`; título em 16/700 em x=431; rótulos em 600; seletores de 400 px; subtítulos em 500; as opções próprias do ReaDo no topo.
  - **Depois:**
    - os números do original;
    - os textos "Data & Hora", "Formato da hora", "Começo da semana", "Reconhecimento inteligente de data" e "Redefinir subtarefas";
    - "Botões extras do ReaDo" e "Nome no topo da barra lateral" no fim, em "Avançado".
  - **Fora:** fuso horário (o ReaDo usa o do sistema), convites de projeto e Email Assist (nuvem).
  - **Bateria:** 4.015 de unidade, 133 de 133 E2E e desempenho verdes.
- [x] O mantenedor autorizou publicar a v0.20.0 ("Pode publicar"), com E91 a E93 e o quadro, se for medido. Sobre trocar a visualização para medir o quadro, ele respondeu que vai reiniciar o Claude Code para eu usar o MCP REA.
- [ ] Próximo, depois do reinício:
  1. confirmar que o MCP REA está disponível e usá-lo nos bundles do Todoist (quadro: estrutura e medidas);
  2. pedir de novo a autorização para trocar a visualização de um projeto, se a medição do DOM do quadro ainda for necessária;
  3. ~~publicar a v0.20.0~~: feito, ver abaixo.
  M7 (mantenedor).
- [x] Release v0.20.0 (08/12/2026), publicada a pedido do mantenedor ("Pode publicar") com E91 a E93. Sem migração (esquema 22). Checksums conferidos (11 de 11) e no repositório, commit `docs: publish v0.20.0 checksums` na branch `release/v0.21.0`.
- [x] Decisão do mantenedor sobre o quadro: "Esperar o REA". Sem trocar a visualização na conta; a estrutura do quadro vai ser lida no código com o REA, depois que ele reiniciar o Claude Code.
- [x] Nova meta do mantenedor: seguir com o REA, inspecionando pelo DevTools e pelo DOM, até o ReaDo ficar semelhante em layout e funcionalidades, fora o que depende da rede.
- [x] E94, commit `feat: quadro com as regras do Todoist (E94)`, lido sem trocar a visualização na conta.
  - **REA:**
    - `list_browser_targets` achou a página do Todoist (`app.todoist.com/app/today`) na porta de depuração de uma cópia do perfil;
    - `analyze_web_bundle` cobriu só os 5 scripts carregados depois que ele se conectou (2.175 nós). O código do quadro, carregado antes, ficou fora, e o próprio REA registra esse limite de cobertura.
  - **DevTools:** as regras CSS do quadro foram lidas nas folhas de estilo já carregadas, que existem mesmo com outra tela aberta, e as variáveis no elemento raiz.
    - colunas de 286 px (cartão de 260 px, lista com padding de 10 px à esquerda e 14 px à direita, borda de 1 px), 8 px entre colunas;
    - cabeçalho de 44 px, título em 14/22, contagem em 13 px cinza;
    - cartão com padding 10, raio 10, borda `rgba(0,0,0,.12)`, sombra `0 2px 4px rgba(0,0,0,.04)` e 10 px entre os cartões; conteúdo em 14/19, no máximo 3 linhas;
    - no hover, borda `.2` e sombra `0 2px 8px rgba(0,0,0,.1)`;
    - "Adicionar seção" com 260 px de largura e 44 px de altura mínima.
  - **Antes, no ReaDo:**
    - 14 px entre colunas;
    - cabeçalho de 30 px, título em 12,5 px, contagem em 11 px;
    - cartão com raio 7, padding 9/10/8 e borda da cor do tema; 6 px entre os cartões.
  - **Depois:** medido no ReaDo, coluna de 286 px, 8 px entre colunas, cartão de 260 px com padding e raio de 10 px, a borda e a sombra do original, cabeçalho de 44 px. No tema escuro, as bordas usam as variáveis do tema.
  - **Corrigido junto:** o título da visão subia e ficava cortado no quadro, no calendário e na tabela (regressão do E88); nesses layouts, ele mantém a margem de cima.
  - **Bateria:** 4.015 de unidade, 133 de 133 E2E e desempenho verdes.
- [x] E95, commit `feat: busca com as regras do Todoist (E95)`, lida pelo DevTools sem digitar nada na conta.
  - **Regras do original** (`quick_find__*` e `command_menu_overlay`):
    - linha de 42 px (35 px com descrição);
    - ícone numa caixa de 24 px, a 10 px da borda, e o texto 53 px depois dela;
    - descrição em 12 px `#666`, subindo 5 px;
    - lado direito com no máximo 35% e margem de 6 px; ícone do projeto em 16 px;
    - fundo transparente, que já batia desde o E80.
  - **Antes, no ReaDo:** linha de 46 px, ícone de 20 px, título em 13,5 px e descrição em 11,5 px.
  - **Depois:** medido no ReaDo, linha de 42 px com o texto a 53 px, título em 14 px e descrição em 12 px `#666`.
  - **Bateria:** 4.015 de unidade, 133 de 133 E2E e desempenho verdes.
- [x] E96, commit `feat: seletor de data com as regras do Todoist (E96)`, lido pelo DevTools.
  - **Regras do original** (`calendar__*`):
    - dias da semana em 12 px cinza, com linha de 16 px;
    - dias em círculos de 24 px, com 4 px entre as semanas e 10 px nas laterais;
    - dia escolhido em negrito no círculo vermelho; hover em `#f1f1f1`; hoje em vermelho e negrito.
  - **Antes, no ReaDo:** dias em quadrados arredondados de 30 px (raio 6), em 12,5 px; dias da semana em 10,5 px.
  - **Limite:** o CSS do layout Calendário só é carregado quando a tela é aberta, então lê-lo exigiria trocar a visualização na conta. O mantenedor preferiu não trocar.
  - **Bateria:** 4.015 de unidade, 133 de 133 E2E e desempenho verdes.
- [x] E97, commit `feat: comentários com as regras do Todoist (E97)`, lido pelo DevTools.
  - **Regras do original** (`note_*`): autor em 14/700 `#202020`, horário em 11 px `#666`, cada comentário com padding de 12 px e uma linha `#eee` entre eles.
    - Algumas regras de `note_*` parecem servir a outros contextos, como impressão. Só usei o que é comum a elas.
  - **Antes, no ReaDo:** autor em 12/500 `#4d4d4d`, horário em 10,5 px, texto em 12,5 px e 11 px entre comentários, sem linha.
  - **Bateria:** 4.015 de unidade, 133 de 133 E2E e desempenho verdes.
- [x] Preparo da release v0.21.0, autorizada pelo mantenedor ("Pode publicar"): versão 0.21.0, notas, README, MILESTONES, matriz e screenshots. Sem migração (esquema 22).
- [x] Release v0.21.0 (09/12/2026), publicada a pedido do mantenedor ("Pode publicar") com E94 a E97. Sem migração (esquema 22). O primeiro `gh run watch` saiu antes do fim do build, e o script corretamente não publicou; a espera foi refeita com consulta periódica. Checksums conferidos (11 de 11) e no repositório, commit `docs: publish v0.21.0 checksums`.
- [x] E98, commit `test: limite explícito para os testes da cadeia de migrações (E98)`.
  - **Falha:** o build da `main` depois da v0.20.0 falhou no Windows porque "copia o banco antes de migrar uma versão antiga" passou do limite de 5 s (5,6 s). Esse teste e "a migração v10 preenche…" já tinham estourado no CI da v0.19.0.
  - **Causa:** os dois testes rodam a cadeia inteira de migrações, que cresceu (a v21 reconstrói uma tabela), e no runner do Windows ficam perto de 5 s. O app não tem defeito.
  - **Correção:** os dois testes ganham um limite explícito de 30 s (`MIGRATION_CHAIN_TIMEOUT`).
  - **Bateria:** 4.015 de unidade e desempenho verdes; E2E 132 de 133. A mensagem do commit do E98 diz "133/133" por engano meu.
    - "editar e reordenar etiqueta vinculada…" falhou uma vez: o chip "@etiqueta-vinculo-2" não apareceu na linha em 10 s. A bateria rodou junto com o download da publicação da v0.21.0.
    - Sozinho, o teste passou 3 de 3. A causa não foi comprovada; fica registrada como falha intermitente.
- [x] Pedido do mantenedor para a v0.22.0 ("pode seguir nessa ordem"), com as publicações autorizadas: (1) layout Calendário medido; (2) "Personalizar a Adição rápida"; (3) fuso horário; (4) rodada de comportamento; (5) a falha intermitente do teste de etiqueta.
- [x] Testes e sondas passam a rodar numa tela virtual, a pedido do mantenedor, que instalou o Xvfb: `env -u WAYLAND_DISPLAY -u XDG_SESSION_TYPE xvfb-run -a …`. Sem as duas variáveis, o Electron 45 não escolhe o Wayland; o mantenedor confirmou que as janelas não aparecem mais.
- [x] E99, commit `feat: calendário em semana com horas, como no Todoist (E99)`. Item 1, autorizado pelo "pode seguir nessa ordem".
  - **Conferência no original:**
    - um projeto trocado para Calendário e devolvido a Lista na mesma sessão; o "Mostrar" voltou sem contagem. Fotos e dados apagados;
    - o calendário de projeto abre como **semana com grade de horas**: coluna de horas de 64 px com rótulos em 12 px `#666`, uma hora a cada 68 px, linha "O dia todo", hoje numa pílula vermelha, "dezembro 2026" (mês em negrito), "‹ Hoje ›" e "Sem data"; a grade abre rolada até perto da hora atual.
  - **Antes, no ReaDo:** o calendário abria no mês, e a semana era só uma linha de células.
  - **Agora:**
    - a semana é o padrão;
    - a linha "O dia todo" mostra só as tarefas sem hora;
    - a grade de horas (`TimeGrid`) põe as tarefas com hora no horário e com a duração, reaproveitando o bloco do E43 (intervalo e borda de redimensionar, na escala de 68 px/h);
    - uma linha marca a hora atual; ao abrir, a grade rola até a hora anterior;
    - o título é o mês em negrito e o ano.
    O mês continua disponível em "Mês".
  - **Acessibilidade:** a grade de horas é uma região com foco (axe: `scrollable-region-focusable`) e fica fora do `role="grid"` (axe: `aria-required-children`).
  - **Testes:**
    - 1 E2E novo (semana por padrão, "O dia todo", rolagem até a hora anterior);
    - E23a e E41e passam a escolher "Mês";
    - o E43 rola até o bloco antes de arrastar a borda.
  - **Bateria** (testes de interface na tela virtual): 4.015 de unidade, 134 de 134 E2E e desempenho verdes.
- [x] Preparo da release v0.22.0 (E98 e E99), autorizada pelo mantenedor: versão 0.22.0, notas, README, MILESTONES, matriz e screenshots (gerados na tela virtual). Sem migração (esquema 22).
- [x] D0, commit `docs: plano de continuação e sondas de medição do Todoist`. O [plano de continuação][plano-continuacao] registra U1 a U7 e a fila autorizada. As sondas ficam em `scripts/sondas/` (U2).
  - **E0** na `release/v0.22.0` em `cda0cdc`, com a `main` em `6cd9cd2`. Passaram a checagem de tipos, os 4.015 testes de unidade e banco, i18n, auditoria offline, pacote Linux, 134 de 134 E2E e 2 de 2 de desempenho na tela virtual.
  - **Sondas** com sintaxe válida, sete arquivos disponíveis para o Git e saídas ignoradas. Nenhum dado da conta nas novas linhas.
- [x] E100, commit `test: E2E independentes do relógio (E100)`. O Playwright usa o fuso do app, por meio de `todayInAppZone()` e `dayInAppZone()`, ou lê o relógio na página. O CI e o Build de Linux fixam São Paulo nos três passos de interface e desempenho.
  - **E99** com o app em Kiritimati. O cálculo das 22h do executor contra as 15h do app errava por 219 px. A leitura da hora na página passou dentro de 2 px com o executor em São Paulo e em UTC.
  - **E12 e E23d** em Mês. Na semana faltou a segunda no sábado e o domingo saiu da tela com a seta para a direita. Na quinta linha, o arrasto para 30/12 caiu em 06/01. Centralizar o destino fez a tarefa cair em 30/12. Os dois testes passaram em São Paulo e em Kiritimati.
  - **Prazos e virada do ano.** O empate com amanhã inverteu a ordem no E42e. Com 30 dias, a ordem e os dois grupos estão certos. O E21a volta a criar lembretes no futuro. Relógios temporários em 27, 28 e 31/12 reproduziram a falha do domingo, os títulos com o ano no E23f/g e no E59 e o primeiro dia do mês na mesma semana no E59. O último dia sai da semana e os títulos aceitam o ano.
  - **Revisão** com três contraprovas. O foco em ontem, a tarefa de 30 dias sem prazo e a tarefa de hoje criada para amanhã passavam despercebidos. Cada caso falhou na nova asserção e passou com os dados corretos. Reconferência sem pendências.
  - **Bateria** na tela virtual com 4.015 testes de unidade e banco, 134 de 134 E2E e 2 de 2 de desempenho verdes.
- [x] E100b, commit `fix: arrastar tarefa com hora na semana muda o dia (E100b)`. Cada `HourColumn` recebe a tarefa pelo mesmo manipulador do dia. A função `calendarCollision` limita as colunas à grade visível e o realce reutiliza `dayOver`.
  - **Regressão do E99.** Ao arrastar das 10h de 11/12 para 12/12, o bloco continuava em 11/12. Só com as colunas, soltar sobre o título regravava 11/12. O filtro vertical preservou 12/12. A revisão encontrou o caso da borda de "Sem data". A 3 px dentro da barra, o bloco ainda cobria domingo e foi para 13/12. O filtro horizontal fez a barra remover a data.
  - **Provas.** O novo E2E passou três vezes. Com o relógio de teste em domingo, 27/12, a tarefa foi para sábado, 26/12, a 680 px, das 10h às 11h. O clique em uma hora vazia abriu a Adição rápida e a tarefa criada ficou no dia da coluna. E43, E12, E23d e axe nos dois temas passaram.
  - **Bateria** com 4.015 testes de unidade e banco, 135 de 135 E2E e 2 de 2 de desempenho verdes na tela virtual.
- [x] R22, release v0.22.0 (11/12/2026), com E98 a E100b, sem migração (esquema 22). O PR #24 passou nos quatro checks. A tag aponta para o merge `b263939` e os Builds da tag e da `main` passaram nas três plataformas. Publicados os 12 anexos. Os 11 de 11 SHA-256 conferem após baixar a release e a lista é idêntica à local. Commit `docs: publish v0.22.0 checksums` na branch `release/v0.23.0`.
- [x] M1 e M2 (U7). O #12 atualizou `actions/setup-node` de 6 para 7. Rebase de `556967a` para `68114a2`, CI e Build das três plataformas verdes antes do merge `3943d70`, Build da `main` verde depois. O #13 ficou fechado, sem regra de exclusão. Removidas as 16 branches remotas já mescladas de v0.6.0 a v0.21.0, preservadas as locais. Os 32 pacotes locais de 0.5.0 a 0.20.0 liberaram 4.256.430.438 bytes. A pasta `release/` passou de 4,9 GiB para 868 MiB. As 16 versões seguem publicadas.
- [x] E101, commit `feat: personalizar a adição rápida, como no Todoist (E101)`. O mantenedor reforçou a fidelidade da interface e da fonte (U8). A barra é do diálogo Q, com as sete ações locais e o mesmo catálogo no "+". Personalizar protege o rascunho e abre a seção depois de Barra lateral.
  - **Original e ReaDo.** O MCP REA permitiu conferir o padrão de fábrica, na ordem Projeto, Data, Prioridade e Anexo. Projeto pode mudar de posição e permanece na barra. O Q passou de 580 × 64 vazio e 580 × 108 com título para 580 × 66 e 580 × 97, iguais ao original. Em ambos, Noto Sans no Linux, título 16/23, destino 81 × 26, data 62 × 26 e × de 22 × 26. Listas de 300 e linhas de 298 × 32. O editor da lista, que também tem "+" no original, ficou na Fila proposta (C4).
  - **Dados.** A barra antes ausente falhou em quatro dos cinco casos e a preferência indefinida falhou nos três de banco e backup, nos cinco fusos. `quickAddBar` distingue valor ausente de lista vazia e acompanha a restauração de backup, sem migração.
  - **Interface e revisão.** O E101 falhou sem a seção e o E85 recebeu oito itens em vez de nove. O teste novo usa Lembretes porque Prioridade já vem na barra. O seletor de Lembretes distingue a lista da navegação. O E85, a verificação em inglês e o axe incluem a nova interface. O axe detectou a diferença entre o rótulo Projeto e o destino visível. Agora o nome indica a ação e a descrição informa o valor. A revisão e as contraprovas corrigiram o projeto novo indicado no título, Esc durante o arrasto e o foco depois de mover, cancelar ou desfazer a data. Três repetições verdes e reconferência sem pendências.
  - **Bateria** com 4.055 testes de unidade e banco, 136 de 136 E2E e 2 de 2 de desempenho verdes na tela virtual.
- [x] E102, commit `feat: fuso horário nas Configurações, só leitura (E102)`. O primeiro campo de Data & Hora agora mostra o fuso do sistema, sem preferência gravada nem mudança nas datas (U1, decisão 17).
  - **Medição.** O MCP REA e a sonda confirmaram o formato compacto do original, como `(GMT+0900) Tokyo`. O título do controle conserva o IANA e `UTC+09:00`. O nome vem da última parte do IANA, sem tabela de cidades. Antes, o primeiro controle era Formato da hora, de 360 × 32. Agora o fuso mede 400 × 32 em (426, 370), com Noto Sans 14/21. O campo seguinte começa em y=445, como no original. A 680 px, a dica quebra para a linha seguinte sem rolagem horizontal.
  - **Provas.** A função vazia falhou nos 25 testes nos cinco fusos. Passaram com o deslocamento do instante, incluindo a meia hora de Calcutá, as duas estações de Nova York e o zero de UTC. O E2E em Tóquio falhou sem o campo e passou com o valor, o seletor desabilitado, a dica acessível e a busca. A revisão pediu uma prova da primeira posição. O teste exige a linha imediatamente após o título e passou, junto com a verificação em inglês e o axe claro e escuro.
  - **Bateria** com 4.080 testes de unidade e banco, 137 de 137 E2E e 2 de 2 de desempenho verdes na tela virtual.
- [x] Preparo da release v0.23.0 (E101 e E102, U3 e C3), sem migração. Atualizados versão, notas, downloads, marcos e matriz. As oito capturas usam o pacote novo e dados de demonstração na tela virtual. Conferidos o número da versão e a barra do Q. Bateria completa verde com 4.080 testes de unidade e banco, 137 de 137 E2E e 2 de 2 de desempenho.
- [x] R23, release v0.23.0 (12/12/2026), sem migração (esquema 22). Quatro checks verdes no PR #25. A tag aponta para o merge `be3deb7`. Os Builds da tag e da `main` passaram em Linux, Windows e macOS. Os 12 anexos estão publicados. Na conferência da release baixada, 11 de 11 SHA-256 corretos e a lista idêntica à local. Commit `docs: publish v0.23.0 checksums` na branch `release/v0.24.0`.
- [x] E103, commit `feat: arrastar no quadro como no Todoist (E103)`. Item 4, parte 1, com a ordem da fila aprovada. Páginas de 50 nos dois quadros, uma área de destino por coluna e uma cópia visual inerte do cartão. Permanecem as regras de gravação do E34b e do E45b.
  - **Conferência no original.** O CSS, a sonda e o MCP REA na cópia do perfil mostraram um projeto já em Painel, embora "Mostrar" estivesse sem contagem. Seletor e fotos iguais antes e depois, sem troca nem arrasto. Menu do cartão medido para o E105. Nada confirmado e saídas apagadas.
  - **Antes e depois.** A coluna de 286 px e o cartão de 260 px já coincidiam. O cabeçalho passou de 44 para 56 px e o peso do título de 600 para 700. O cartão de duas linhas com data passou de 80 para 82 px de altura, raio de 10 para 12 e início do texto de 34 para 39 px, em Noto Sans 14/19, como no original. A cópia seguiu o ponteiro fora da coluna, com 2° de rotação medidos no CSS. O contorno de foco fica dentro da borda para evitar o corte no primeiro cartão.
  - **Testes E103.** Em Hoje, 100 no lugar de 50 sem como chegar ao 101º. Agora "Mostrar mais" leva a 100 e a 101 títulos distintos. A seção de destino deixou de falhar no realce. Soltar em B2 já inseria A1 na segunda posição. Sem o cálculo de ordem, A1 foi para o fim. A alça e a seta esquerda já reordenavam. A seta direita parava no próprio cartão da coluna a 11 px. Enter ao soltar abria o detalhe. O teste espera a ativação do sensor e confere o anúncio, Esc e Enter.
  - **Revisão.** Com a sobreposição vazia, a alça ficou em x=607 em vez de 657. Com a rotação na caixa medida, uma seta de A1 apontou para A2. A sobreposição só aparece em cartões e só a parte interna gira. As duas contraprovas passaram nas três repetições, junto com a verificação de um único realce. E34a na parte livre, E34b por teclado, E45 por prioridade e axe nos dois temas verdes. Reconferência sem pendências.
  - **CI de abertura do PR #26.** Na instalação do Electron, três processos iniciaram o download e um encontrou um arquivo já criado antes de rodar os testes. Só o job de Linux precisou da repetição por infraestrutura. Quatro checks verdes no mesmo commit.
  - **Bateria** com 4.080 testes de unidade e banco, 140 de 140 E2E e 2 de 2 de desempenho verdes na tela virtual.
- [x] E104, commit `feat: atalhos que faltavam, como no Todoist (E104)`. Item 4, parte 2. Comentários com C, link da visão com Ctrl+Shift+C, Relatórios com G depois A, atalhos da semana do Em breve, Ctrl+Home e Ctrl+End, menu com "Ir para projeto" e cinco entradas de ajuda.
  - **Sonda e MCP REA.** Dicas da cópia do perfil conferidas sem confirmar ações, saídas apagadas. No ReaDo o menu do perfil passou de 282 para 293 px e os itens de 268 para 279 × 32 px. Menu do projeto com 282 × 527 px e dicas 12/16. Ajuda com 480 × 836 px, título em Noto Sans 16/23, peso 600 no lugar de 700 e topo em y=45 no lugar de 49. Teclas de 18 para 16 px de altura e fonte de 11,5 para 12 px. Sem estouro nas janelas de 680 e 1440 px.
  - **Prova.** Quatro casos de unidade ausentes em cinco fusos, 20 falhas, depois 75 de 75 verdes no arquivo de comandos. O E2E não abria comentários. Na sequência rápida de Hoje e seta, o evento da rolagem sobrescreveu a nova semana 10 ms depois da seta. A faixa só acompanha mudanças reais de dia. O teste também sai da tela de Hoje e exige que a lista volte.
  - **Revisão.** Falharam a tarefa 201 nas duas rotas de foco, a subtarefa recolhida, a redefinição de filtro que roubava o foco, a troca de idioma com dois diálogos e o link geral após escolher um projeto em Relatórios. A primeira correção do remonte deixou o menu do projeto fechado ao vir de Relatórios nos dois temas. Com o pedido da barra lateral aceito na montagem, cinco repetições verdes e 23 casos próximos, inclusive axe, passaram.
  - **Última contraprova.** Depois de fechar pelo botão do cabeçalho, W ainda mostrava a opção lateral "Adicionar projeto acima". A posição agora é descartada. Três de três repetições verdes e revisão sem pendências.
  - **Bateria** repetida após o ajuste com 4.100 testes de unidade e banco, 141 de 141 E2E e 2 de 2 de desempenho na tela virtual, todos verdes.
- [x] E105, commit `feat: menus de contexto das tarefas como no Todoist (E105)`. Item 4, parte 3. A Tabela usa `useTaskMenu` no próprio tr e o menu na primeira célula. No Painel de projeto, a Adição rápida usa a seção e a posição do cartão. Sem posições no calendário nem em painéis fora de projeto.
  - **Medição.** A sonda e o MCP REA confirmaram as três tarefas na cópia do perfil. Sem data, cinco ícones. Com data, o sexto espaço permite incluir "Sem data" ou, na recorrente, "Adiar". Lembretes sem dica, ⇧ Ctrl C em Conteúdo e "Abrir em nova janela" depois do submenu. No projeto, primeiro as ações de inserção. Preservados o item "Arquivar tarefa" e, em Botões extras, as opções locais da lista de Hoje e "Adiar" da tarefa comum com data. Nenhuma ação confirmada. Pasta das sondas e spec temporário removidos.
  - **Antes e depois.** No projeto em Lista, de 282 × 622 para 286 × 584 px. Na recorrente, de 282 × 654 em Lista e 282 × 577 em Painel para 286 × 616. Em Hoje, 286 × 539 e 286 × 571. Submenu 282 × 78. Texto Noto Sans 13/20, dicas 12/16, cabeçalhos 12/15, peso 600. Os ícones passaram de 36 para 32 px com 44 px entre inícios. As medidas finais coincidiram com as de referência.
  - **Prova.** Faltaram o menu da Tabela pelo mouse, Shift+F10 e a tecla Menu, "Adicionar tarefa abaixo" no cartão e "Concluir tarefa recorrente" no E40. O teste da posição deu x=500 no lugar de 404 nos cinco fusos. Depois, 35 de 35 nos arquivos de navegação e dicas. Desfazer a conclusão devolve a recorrente e mostra o novo rótulo. A asserção direta de `task.completeForever` no banco nasceu verde nos cinco fusos, sem alteração da chave histórica.
  - **Revisão.** Em Hoje na Lista havia 77 px a mais. Colar três linhas abaixo de A1 as levava para depois de A3. A 680 × 480 o último ícone de data caía de y=90 para 132. Corrigidos os três casos. E40 e E105 verdes em três repetições, inclusive com mudança de seção e desfazer em lote. A dica de excluir passou a usar `common.delete`, a conferir no E107. Reconferência sem pendências.
  - **Bateria** com 4.100 testes de unidade e banco, 142 de 142 E2E e 2 de 2 de desempenho verdes na tela virtual.
- [x] E106, commit `test: o teste da etiqueta espera a reordenação antes do Desfazer (E106)`. Item 5. Os alvos ficam na barra lateral e o teste confere a ordem depois de arrastar e depois de desfazer antes de verificar o vínculo.
  - **Reprodução.** Antes da mudança, 20 de 20 em 2,4 min com os 12 núcleos ocupados. A intermitência histórica não reapareceu e sua causa continua hipótese. Com o arrasto sobre a própria alça, a interface anunciou soltura na mesma etiqueta. Desfazer reverteu a renomeação. O teste antigo falhou no chip com o nome novo, embora a tarefa ainda tivesse a etiqueta com o nome anterior.
  - **Contraprovas.** Na mesma mutação a espera falhou antes de desfazer. Ocultar o alvo após Desfazer ainda deixava passar a comparação direta, pois a coordenada sem caixa é infinita. Com a diferença entre duas posições finitas, a mutação de arrasto falhou na primeira espera, com −32 px em vez de valor positivo. A de visibilidade falhou na segunda. Ambas retiradas. Revisão sem pendências.
  - **Verde.** 10 de 10 sem carga e 20 de 20 sob carga em 2,5 min, sem processos de carga restantes. A bateria passou com 4.100 testes de unidade e banco, 142 de 142 E2E e 2 de 2 de desempenho na tela virtual.
- [x] E107, commit `chore: remove código sem uso (E107)`. Limpeza autorizada pelo U7. A busca por item e a leitura das árvores de sintaxe de 331 arquivos confirmaram os quatro arquivos do Apêndice A. Saiu também `lib/settings.test.ts`, que só testava o módulo removido. Os módulos de atalhos e configurações no processo principal ficaram intactos.
  - **Exceção.** O E105 passou a usar `common.delete` na dica do menu. A chave saiu da lista de remoção. Em cada idioma, 26 chaves removidas e os 1.478 valores restantes idênticos aos do commit anterior.
  - **Estilos.** Saíram 53 classes e 92 seletores. A comparação dos 743 seletores restantes confirmou a mesma ordem e as mesmas declarações. No bloco compartilhado das Configurações, `.paneBody .rowLabel` continua em peso 700. Revisão sem pendências.
  - **Bateria.** A saída dos quatro casos em cinco fusos levou a contagem de 4.100 a 4.080 testes de unidade e banco, com paridade dos catálogos, verificação de traduções, 142 de 142 E2E e 2 de 2 de desempenho verdes na tela virtual.
- [x] Preparo da release v0.24.0 (E103 a E107, U3 e C3), sem migração. Versão, downloads, notas, marcos e matriz atualizados. O pacote da v0.24.0 gerou as oito capturas com dados de demonstração na tela virtual. Conferidas as três que mudaram, do quadro, do calendário em semana e das atualizações. A primeira bateria foi interrompida com código 143 ao empacotar em Linux, antes dos E2E, sem causa confirmada. Reiniciada do começo sem alterações, passou com 4.080 testes de unidade e banco, 142 de 142 E2E e 2 de 2 de desempenho.
- [x] R24, release v0.24.0 (12/12/2026), sem migração (esquema 22). Quatro checks verdes no PR #26. A tag aponta para o merge `c9b67c7`. Os Builds da tag e da `main` passaram em Linux, Windows e macOS. Os 12 anexos estão publicados. Na conferência da release baixada, 11 de 11 SHA-256 corretos e a lista idêntica à local. Commit `docs: publish v0.24.0 checksums` na branch `release/v0.25.0`.
- [ ] Próximo: D1 (ver PLANO-CONTINUACAO.md).
