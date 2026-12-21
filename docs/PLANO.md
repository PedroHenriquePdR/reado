# Plano de desenvolvimento do ReaDo

## Estado atual

A última versão publicada é a **v0.52.0**, de 21/12/2026. Se você abriu
Buscar ou Adicionar tarefa pela barra lateral e a barra se recolheu, Esc
devolve o foco ao botão de abertura. Ao criar ou cancelar um filtro, o
teclado volta ao filtro de origem. O ReaDo também distingue novos
arquivamentos realizados no mesmo milissegundo. O ciclo inclui cópias,
recuperação, planejamento, tempo de foco e medições com até 50 mil
tarefas. Os [11 arquivos da versão](SHA256SUMS-v0.52.0.txt) passaram na
conferência. O Todoist atual ficou na tela de carregamento sem rede. A
comparação usa medidas anônimas anteriores. Continuam pendentes o aceite
físico do M7, os certificados do M8 e a revisão de conta do M10.

- [Confiabilidade da v0.47.1 à v0.52.0, resultados e limites](PLANO-CONFIABILIDADE.md#resultado-das-cinco-versões-após-a-v0471)

- [Plano de seletores e interações e Todolist](PLANO-INTERACOES.md)

- [Plano de fidelidade e Todolist](PLANO-FIDELIDADE.md)

- [Plano de refinamento e Todolist](PLANO-REFINAMENTO.md)

- [Plano da fase de paridade e Todolist](PLANO-PARIDADE.md)

- [Plano de continuação e Todolist](PLANO-CONTINUACAO.md)
- [Histórico da v0.3.1 à v0.24.0](historico/PROGRESSO-v0.3.1-a-v0.24.0.md)

As referências `docs/PLANO.md:<linha>` do PLANO-CONTINUACAO valem até o D1; depois, estão no histórico.

> Plano de trabalho das versões v0.3.1 a v0.9.0, com as etapas (E1–E51), as regras de execução e o progresso. Foi escrito a partir da análise de 04/12/2026, revisto com o estudo do Todoist original de 05/12/2026 ([ESTUDO-TODOIST.md](ESTUDO-TODOIST.md)) e atualizado a cada etapa. Para preparar o ambiente e seguir as convenções, veja [DESENVOLVIMENTO.md](DESENVOLVIMENTO.md).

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
| 22 | 0.17.0 | `filters.description` (TEXT, vazio por padrão) (E77) |
| 23 | 0.27.0 | `tasks.due_local_time` (TEXT opcional, hora civil com milissegundos) (E112) |
| 24 | 0.29.0 | `tasks.subtasks_collapsed`, layouts anteriores e vínculos históricos em `external_refs` (E116) |
| 25 | 0.29.0 | `attachment_retention` guarda localmente os caminhos e a data da remoção (E117) |
| 26 | 0.50.0 | `focus_sessions` guarda a previsão, o tempo trabalhado e a conclusão por ocorrência. O índice parcial `focus_one_open` limita a uma sessão aberta por perfil (E162) |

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

## Progresso da execução (atualizado a cada etapa)

[Histórico da v0.3.1 à v0.24.0](historico/PROGRESSO-v0.3.1-a-v0.24.0.md)

- [x] D1, commit `docs: histórico do Progresso em docs/historico (D1)`, autorizado pelo U7. No PR #27 em rascunho, 1.792 linhas das versões publicadas saíram desta seção e as mesmas 1.792 entraram no histórico. O `diff` ficou vazio. O Estado atual aponta para o histórico e o plano de continuação.
- [x] D2, commit `docs: auditoria de interface e plano de paridade (D2)`. Em 12/12/2026 o mantenedor autorizou a implementação e a publicação da v0.25.0 à v0.32.0 (U9). O PR #27 passa a preparar a v0.25.0.
  - **Medição.** O MCP REA e a sonda na cópia do perfil mostraram o editor de lista com 800 × 89, o detalhe com cabeçalho de 48 e a busca com 650 × 450. Na v0.24.0 as medidas foram 800 × 38, 52 e 660 × 612. O plano registra tipografia, telas e larguras. Nenhuma ação foi confirmada na conta. Temporários descartados.
  - **Linha de base.** Bateria completa no pacote da v0.24.0 com 4.080 testes de unidade e banco, 142 de 142 E2E e 2 de 2 de desempenho na tela virtual. Com 10 mil tarefas, inicialização em 921 ms e busca em 20 ms. Quadro com 2 mil cartões em 29 ms.
- [x] E108, commit `feat: reconhece datas, repetições e nomes compostos em filtros (E108)`. A leitura em português e inglês cobre datas avulsas e séries, inclusive limites em dias úteis. O sinal `№` também identifica um projeto. A escolha no menu, a busca e os filtros distinguem o nome mais longo e respeitam aspas.
  - **Prova.** A primeira rodada teve 105 falhas nos cinco fusos. Em 07/12, `Revisar every 3 days` antes deixava “every” no título, marcava o dia 10 e perdia a repetição. Agora começa no dia 7 e avança três dias. As negativas de títulos comuns são rede, já verdes. Uma série de três em três dias úteis iniciada no sábado passou de terça para segunda.
  - **Revisão.** As contraprovas confirmaram a captura indevida de “every 10th chapter”, a troca de projeto depois de uma escolha explícita e a criação de séries inválidas com dia 32, 31 de fevereiro e intervalo zero. Corrigidas e revistas. A importação reconhece a terceira sexta do mês, com aviso ainda testado para uma expressão desconhecida.
  - **Bateria final.** 4.235 testes de unidade e banco, 142 de 142 E2E e 2 de 2 de desempenho. Tipos, traduções, auditoria offline e pacote Linux aprovados. Inicialização em 940 ms e busca em 19 ms com 10 mil tarefas. Quadro com 2 mil cartões em 29 ms.
- [x] E109, commit `fix: preserva a repetição e valida a data inteira no seletor (E109)`. O seletor do Q usa a data, a hora, o texto, a regra e o modo de repetição juntos. O dia padrão do calendário chega antes da resolução de horas e lembretes. A remoção explícita impede que a visão recoloque a data. Prazos e operações em lote rejeitam o que não podem gravar.
  - **Medição e prova.** MCP REA e sonda na cópia do perfil. A largura de 286 passou a 252. Com quatro sugestões a caixa do ReaDo mede 252 × 525, o campo 32 em corpo 14 e as linhas 32. Na primeira rodada, 80 falhas de unidade em cinco fusos. O caso de data, hora e remoção válidas foi rede. Os sete E2E novos nasceram vermelhos, inclusive a série perdida pelo “+” e o salvamento parcial de “amanhã texto”.
  - **Revisão.** Corrigidos os limites da série nas duas ordens de escolha, horários incoerentes, “Hoje 14:30” em lugar de “Amanhã 14:30”, herança da data na colagem, digitação após o × e perda da série enquanto se digita “2h de leitura”. A revisão conferiu as correções e os E2E leram o banco pelo aplicativo e desfizeram a criação.
  - **Bateria.** 4.340 testes de unidade e banco, 149 de 149 E2E e 2 de 2 de desempenho. Tipos, traduções, auditoria offline e pacote Linux aprovados. Inicialização em 923 ms e busca em 24 ms com 10 mil tarefas. Quadro com 2 mil cartões em 29 ms.
- [x] E110, commit `feat: leva as ações da Adição rápida aos editores da lista e do quadro (E110)`. A lista, os cartões e as subtarefas usam o editor do Q e a mesma personalização de ações. Os atalhos mantêm a posição escolhida. Há confirmação para sair com texto, data ou anexos. Uma colagem com anexo oferece manter as linhas em uma só tarefa porque a criação em lote não recebe arquivos.
  - **Medição e prova.** Na lista a caixa passou de 800 × 38 a 800 × 89, com borda 1, raio 12 e título de 14/19,6 para 16/23. O “+” mede 28, o envio 32 e o menu 282 de largura. Os quatro primeiros E2E nasceram vermelhos e os demais expuseram problemas de ordem, descarte e anexos. Os 12 passaram juntos no pacote corrigido.
  - **Revisão.** Confirmada a transferência indevida de rascunho ao trocar de projeto. A confirmação agora antecede a navegação, o menu do destino e o reagrupamento. Anexar com o Q aberto mantém os arquivos existentes e as remoções. O teste de subtarefa falhou nos cinco fusos, inclusive ao reconhecer “Hoje” em “#Hoje”. O título agora preserva esses nomes. Contraprovas revistas e aprovadas.
  - **Bateria.** 4.345 testes de unidade e banco, 161 de 161 E2E e 2 de 2 de desempenho. Tipos, traduções, auditoria offline e pacote Linux aprovados. Com 10 mil tarefas, inicialização em 897 ms e busca em 16 ms. Quadro com 2 mil cartões em 28 ms.
- [x] Preparo da v0.25.0, commit `chore: preparo da release v0.25.0`. Versão, notas, links e capturas com dados de demonstração na tela virtual. M7 continua pendente. Bateria completa com 4.345 testes de unidade e banco, 161 de 161 E2E e 2 de 2 de desempenho. Conferidas as três capturas que mudaram. Com 10 mil tarefas, inicialização em 954 ms e busca em 22 ms. Quadro com 2 mil cartões em 34 ms.
- [x] R25, publicação da v0.25.0 em 12/12/2026. PR #27 com quatro verificações verdes. Merge `6c7c077`, tag anotada e Build da main e da tag aprovados em Linux, Windows e macOS. Simulação seguida da publicação com 12 anexos. Os 11 de 11 arquivos baixados passaram em `sha256sum -c` e a lista é idêntica à local. Conferidos também os 12 resumos da API e os manifestos SHA-512. O envio em paralelo do script terminou com HTTP 408. O GitHub não manteve o rascunho. Os mesmos arquivos e as mesmas notas foram enviados um a um em novo rascunho, com verificação do SHA-256 de cada anexo antes da publicação. O commit e os pacotes não mudaram.
- [x] E111, commit `feat: agenda pela posição na semana e corrige o destino no mês (E111)`. O clique e a prévia do arrasto usam a escala de 68 px por hora, com arredondamento a cada 17 px. O bloco se desloca a partir do ponto em que foi pego. Na horizontal conserva até minutos fora da grade. A duração permanece. A faixa de dia todo remove só a hora e o mês apenas troca o dia. Roda e touchpad continuam disponíveis durante o arrasto.
  - **Prova.** No pacote da v0.25.0 o alvo de 30/12 virou 06/01, como no relato. Clicar em 10h15 não marcava hora e o calendário do projeto mandava a tarefa para a Entrada. Os cinco E2E iniciais e dez casos de unidade falharam. A prioridade de uma hora digitada e a remoção no seletor já passavam como rede. Testados meia-noite, 23h45, série, rolagem com o ponteiro parado e desfazer.
  - **Revisão.** Outros três E2E reproduziram a perda de data ao soltar sobre o cabeçalho, o salto de 15 para 14 na divisa das células e a perda de sete minutos em um movimento horizontal. A área visível e os limites das células agora determinam o alvo. Dois arrastes seguidos e o redimensionamento pela borda também podiam abrir o detalhe no fim do gesto. Novas asserções confirmaram o erro e a correção. Os 14 testes focados passaram e a repetição dos nove cenários de arraste e criação deu 27 de 27.
  - **Bateria.** 4.360 testes de unidade e banco, 169 de 169 E2E e 2 de 2 de desempenho. Tipos, traduções, auditoria offline e pacote Linux aprovados. Com 10 mil tarefas, inicialização em 909 ms e busca em 20 ms. Quadro com 2 mil cartões em 28 ms.
- [x] Preparo da v0.26.0, commit `chore: preparo da release v0.26.0`. Versão, notas, links e capturas com dados de demonstração na tela virtual. M7 continua pendente. Bateria completa com 4.360 testes de unidade e banco, 169 de 169 E2E e 2 de 2 de desempenho. Conferidas as capturas do calendário e das atualizações. Com 10 mil tarefas, inicialização em 923 ms e busca em 18 ms. Quadro com 2 mil cartões em 29 ms.
- [x] R26, mesclagem da v0.26.0 em 12/12/2026 (C9) e publicação em 13/12/2026 às 00h04 de São Paulo. PR #28 com quatro verificações verdes. Merge `3e3576c`, tag anotada e Build da main e da tag aprovados em Linux, Windows e macOS. Simulação seguida da publicação com 12 anexos. Os 11 de 11 arquivos baixados passaram em `sha256sum -c` e a lista é idêntica à local. Conferidos também os 12 resumos da API e os manifestos SHA-512.
- [x] E112, commit `feat: conserva a hora local das tarefas e dos lembretes ao trocar de fuso (E112)`. A migração 23 acrescenta a hora civil e mantém o instante gravado. A revisão anterior à implementação distinguiu o fuso informativo da importação da hora efetiva. O histórico usa os valores brutos e a interface recebe o instante correspondente ao dia e à hora locais. A mesclagem só calcula a hora das tarefas recebidas. O formato 1 das capturas continua exercitando a entrada antiga.
  - **Prova.** A primeira rodada teve 48 falhas nos cinco fusos. Na v0.26.0 os dois E2E mostraram o instante de São Paulo em Tóquio e Kiritimati. A tarefa das 9h passou de 21h a 9h em Tóquio. Em Nova York as segundas de 02 e 09/03/2026 ficaram às 14h e 13h UTC, ambas às 9h locais. Conferidos atraso, aviso único às 8h30, absoluto, adiamento, duplicação, histórico e backups 22 e 23 com colisão. O teste de restauração passou também no perfil vazio.
  - **Revisão.** Mais 30 falhas confirmaram a série horária parada, o formato preso ao fuso anterior e o aviso inválido que afetava os demais. Cinco reproduziram um segundo disparo ao desfazer a inclusão de um automático. As correções passaram pela revisão. No terceiro E2E, trocar o fuso com a janela aberta mostrava 13h em vez de 11h. Agora atualiza o horário sem perder o rascunho.
  - **Bateria.** 4.450 testes de unidade e banco, 172 de 172 E2E e 2 de 2 de desempenho. Tipos, traduções, auditoria offline e pacote Linux aprovados. Com 10 mil tarefas, inicialização em 919 ms e busca em 20 ms. Quadro com 2 mil cartões em 29 ms.
- [x] Preparo da v0.27.0, commit `chore: preparo da release v0.27.0`. Versão, notas, links e capturas com dados de demonstração na tela virtual. M7 continua pendente. Bateria completa com 4.450 testes de unidade e banco, 172 de 172 E2E e 2 de 2 de desempenho. Com 10 mil tarefas, inicialização em 907 ms e busca em 25 ms. Quadro com 2 mil cartões em 28 ms.
- [x] R27, publicação da v0.27.0 em 13/12/2026. PR #29 com quatro verificações verdes. Merge `913558c`, tag anotada e Build da main e da tag aprovados em Linux, Windows e macOS. Simulação seguida da publicação com 12 anexos. Os 11 de 11 arquivos baixados passaram em `sha256sum -c` e a lista é idêntica à local. Conferidos também os 12 resumos da API e os manifestos SHA-512.
- [x] E113, commit `feat: leva os atalhos de tarefa aos cartões, à tabela e aos menus (E113)`. A tabela e o Painel usam os comandos da tarefa em foco, com um atributo próprio. Abrir Tema, Ajuda e o menu superior por teclado funciona também com a lateral fechada. O MCP REA e as sondas conferiram os dois menus e o Tema. O depois H é a associação local prevista no plano. A referência não abriu um menu nessa janela com a sequência.
  - **Prova.** Quinze falhas de comandos e nove E2E antes das mudanças. A tecla 1 deixava P4 no cartão e na tabela. D não abria o prazo. A prova de C do E104 agora exige o comentário da tarefa nesses layouts. O calendário mantém a regra anterior. Verificados também Esc, menus, paleta, arraste e desfazer.
  - **Revisão.** Duas rodadas com dez contraprovas no pacote e cinco falhas de unidade na pilha de camadas. Corrigidos o foco no 51º cartão de coluna recolhida, o retorno da paleta e do seletor, o recuo sob pai fechado, a navegação no detalhe e a reabertura do menu ao trocar o idioma. No terceiro nível, o Painel mostra a subtarefa no detalhe do pai. A tabela compartilha o recolhimento da lista. A prova com Enter no mesmo ciclo da digitação abriu o detalhe em vez de Mover. A paleta passou a filtrar de imediato, preservando a busca assíncrona nas tarefas.
  - **Bateria.** 4.470 testes de unidade e banco, 192 de 192 E2E e 2 de 2 de desempenho. Tipos, traduções, auditoria offline e pacote Linux aprovados. Com 10 mil tarefas, inicialização em 897 ms e busca em 20 ms. Quadro com 2 mil cartões em 29 ms.
- [x] E114, commit `feat: ordena seções até o fim e cartões por dia no Painel (E114)`. Na Lista, uma seção usa a mesma posição final da coluna no Painel. Em Hoje e Em breve, o arraste manual na mesma coluna escreve apenas a ordem do dia. Uma mudança para outro dia conserva a regra anterior. O MCP REA e as sondas não confirmaram a adição relativa no calendário nem nos quadros fora de projeto.
  - **Prova.** Quinze falhas de unidade. Quatro E2E mostraram A antes de C em vez de no fim, teclado sem resposta e dois quadros sem mudança de posição. Com a correção, ABC virou BCA e desfazer restaurou ABC. Ao trocar de visão, o projeto continuou na ordem inicial. Duas redes nasceram verdes, a ordenação por nome e o destino vazio de outro dia.
  - **Revisão.** Reproduzidos o salto sobre o cartão com 12 subtarefas, o movimento errado na primeira coluna, a inserção no vão, a queda fora do quadro e o atalho bloqueado após trocar de projeto. A seção recolhida também perdia o segundo movimento rápido. Os seis casos passaram três vezes cada.
  - **Bateria.** 4.485 testes de unidade e banco, 203 de 203 E2E e 2 de 2 de desempenho. Tipos, traduções, auditoria offline e pacote Linux aprovados. Com 10 mil tarefas, inicialização em 957 ms e busca em 13 ms. Quadro com 2 mil cartões em 31 ms.
- [x] E115, commit `feat: pagina a tabela e permite selecionar e alterar prazos em lote (E115)`. A Tabela monta até 200 linhas por página entre todas as seções e permite navegar e selecionar até a última. O Painel usa a ordem dos alvos montados. A barra comum aplica ou retira o prazo de uma vez sem mudar os horários, as séries ou as tarefas fora da seleção.
  - **Prova.** Quinze falhas de unidade e banco. A Tabela montava 405 de 405 linhas e falhava na passagem com Shift+↓ da 200 para a 201. Agora monta 200, 400 e 405. Verificados Ctrl+A, Ctrl+End, intervalos, desfazer e refazer e a barra a 680 × 480. Na tela estreita, a prova usa X porque o botão de seleção depende dos controles extras do E89.
  - **Revisão.** Mais quinze falhas de unidade e banco confirmaram a aceitação de um dia inexistente, a gravação sem mudança que descartava o refazer e o comando em inglês para retirar o prazo. No pacote, corrigidos filtro do Painel, seleção de seção recolhida, retorno de foco, tecla de arraste sem alça, limite das setas, prévia de remoção e aviso antes do envio de 10.001 tarefas ao IPC.
  - **Bateria.** 4.510 testes de unidade e banco, 219 de 219 E2E e 2 de 2 de desempenho. Tipos, traduções, auditoria offline e pacote Linux aprovados. Com 10 mil tarefas, inicialização em 929 ms e busca em 20 ms. Quadro com 2 mil cartões em 44 ms.
- [x] Preparo da v0.28.0, commit `chore: preparo da release v0.28.0`. Versão, notas, links e capturas com dados de demonstração na tela virtual. M7 continua pendente. Bateria completa com 4.510 testes de unidade e banco, 219 de 219 E2E e 2 de 2 de desempenho. Com 10 mil tarefas, inicialização em 922 ms e busca em 13 ms. Quadro com 2 mil cartões em 41 ms.
- [x] E113b, commit `test: fixa o idioma inicial na prova de troca pelo menu (E113b)`. Nos dois trabalhos Linux do PR #30, a inicialização leu inglês do sistema e esperava português. Os dois trabalhos Windows passaram. Parada e retomada autorizada em 13/12.
  - **Prova.** O pacote reproduziu a falha com o sistema em inglês e passou em português. Depois de preparar o perfil com a preferência em português, foram 3 de 3 em cada idioma. A revisão confirmou a troca pelo controle real, o idioma do documento e o menu fechado ao sair.
  - **Bateria.** 4.510 testes de unidade e banco, 219 de 219 E2E e 2 de 2 de desempenho. Tipos, traduções, auditoria offline e pacote Linux aprovados. A tela virtual usou o ambiente em inglês. Com 10 mil tarefas, inicialização em 923 ms e busca em 17 ms. Quadro com 2 mil cartões em 41 ms.
- [x] R28, publicação da v0.28.0 em 13/12/2026. PR #30 com quatro verificações verdes. Merge `65475f7`, tag anotada e Build da main e da tag aprovados em Linux, Windows e macOS. Simulação seguida da publicação com 12 anexos. Os 11 de 11 arquivos baixados passaram em `sha256sum -c` e a lista é idêntica à local. Conferidos também os 12 resumos da API e os manifestos SHA-512. A aprovação veio após o E113b, que corrigiu o teste de troca de idioma com o sistema em inglês.
- [x] E116, commit `feat: importa notas e layouts e leva subtarefas recolhidas no backup (E116)`. O esquema 24 guarda o recolhimento em cada tarefa e conserva vínculos de origem ao reimportar. As notas de projeto entram com a data e o destino do JSON. Calendário e Tabela acompanham JSON, CSV, ZIP e modelos. Dados de demonstração em todas as provas.
  - **Antes.** 65 falhas de importação e layout nos cinco fusos e 35 de estado, concorrência e esquema. Nos quatro primeiros E2E o aplicativo abria Lista, perdia o recolhimento na restauração e deixava a segunda janela desatualizada.
  - **Revisão.** Reproduzidas 55 falhas nos cinco fusos, inclusive troca de árvore por leitura tardia, perda de layout antigo, nota na atividade da Entrada e nota sem ID duplicada em outro fuso. No pacote, “Redefinir tudo” deixava “Mostrar: 1”, notas novas não chegavam à outra janela e o envio ficava ativo após desfazer a criação do projeto. As correções mantêm o rascunho no destino inicial e permitem enviá-lo quando o projeto volta. A revisão reconferiu as contraprovas.
  - **Redes e verificação.** A migração do perfil anterior e a impressão digital do backup variando só o recolhimento nasceram verdes. Passaram 480 testes focados e 14 E2E. A primeira bateria expôs uma asserção antiga do E112 que esperava o esquema 23 após todas as migrações. Agora ela confere o 23 no passo correspondente e os horários no esquema final. Os 80 testes de fuso passaram isolados.
  - **Bateria.** 4.650 testes de unidade e banco, 227 de 227 E2E e 2 de 2 de desempenho. Tipos, traduções, auditoria offline e pacote Linux aprovados. Com 10 mil tarefas, inicialização em 961 ms e busca em 32 ms. Quadro com 2 mil cartões em 41 ms.
- [x] E117, commit `fix: protege os anexos e recolhe arquivos removidos após a retenção (E117)`. O esquema 25 agenda a limpeza na edição. Aguarda 30 dias, a poda do histórico e o fim das outras referências. A fila fica na máquina, fora do backup e do resumo de mesclagem. A migração recupera as remoções ainda registradas e deixa em paz arquivos sem vínculo conhecido.
  - **Antes.** O pacote mantinha os dois arquivos depois de vencer o prazo e podar a edição. A exclusão completa, por sua vez, perdia os bytes após 31 dias com a ação de desfazer ainda válida. Uma restauração abortada podia apagar o arquivo anterior de mesmo ID. Um caminho externo legado permitia leitura pela prévia. A primeira migração que exercitou o histórico de um banco antigo expôs uma escrita enquanto o iterador ainda estava aberto.
  - **Revisão.** Reproduzidas e corrigidas as falhas com nomes alternativos, transação externa, arquivo ocupado após reversão, nome só na linha antiga, chave especial, conteúdo inválido e prazo ao refazer a exclusão. A revisão independente reconferiu as correções. A cópia nova usa um caminho exclusivo. A limpeza só tenta apagar arquivos conhecidos da pasta privada, após o commit. Uma falha de acesso deixa a pendência.
  - **Redes e verificação.** Desfazer e descartar o refazer já conservava os bytes. A poda real de 500 ações e a separação entre pastas de caixa distinta ficaram cobertas com arquivos de demonstração. Passaram os 285 casos focados e os 16 E2E de anexos e backup. O reinício conserva o arquivo enquanto há histórico e passa de dois arquivos para um quando a pendência vence.
  - **Bateria.** 4.775 testes de unidade e banco, 229 de 229 E2E e 2 de 2 de desempenho. Tipos, traduções, auditoria offline e pacote Linux aprovados. Com 10 mil tarefas, inicialização em 931 ms e busca em 24 ms. Quadro com 2 mil cartões em 46 ms.
- [x] Preparo da v0.29.0, commit `chore: preparo da release v0.29.0`. Versão, notas, links e capturas com dados de demonstração na tela virtual. M7 continua pendente. Bateria completa com 4.775 testes de unidade e banco, 229 de 229 E2E e 2 de 2 de desempenho. Um encerramento local por sinal 15 durante o Vitest, sem falha de teste indicada, levou à repetição integral da bateria antes do commit. Com 10 mil tarefas, inicialização em 956 ms e busca em 27 ms. Quadro com 2 mil cartões em 41 ms.
- [x] R29, publicação da v0.29.0 em 13/12/2026. PR #31 com quatro verificações verdes. Merge `556ef2c`, tag anotada e Build da main e da tag aprovados em Linux, Windows e macOS. Simulação seguida da publicação com 12 anexos. Os 11 de 11 arquivos baixados passaram em `sha256sum -c` e a lista é idêntica à local. Conferidos também os 12 resumos da API e os manifestos SHA-512. O envio em paralelo do script terminou com HTTP 408. O GitHub não manteve o rascunho. Os mesmos arquivos e as mesmas notas foram enviados um a um em novo rascunho, com verificação do SHA-256 de cada anexo antes da publicação. O commit e os pacotes não mudaram.
- [x] E118, commit `feat: ajusta a barra lateral e as listas à largura da janela (E118)`. A barra se recolhe até 750 px e abre sobre as tarefas. Em janela larga, Buscar passou de y=92 e 33 px de altura a y=113 e 34 px, com texto 14/16 e espaçamento −0,15 px. Lista com largura máxima de 800 px, recuo de subtarefa de 26 para 28 e alvo de conclusão de 18 para 24 px com círculo de 16. Ações de 24 px a cada 32.
  - **Medição.** MCP REA e sondas em cópia na tela virtual. A fonte efetiva em Linux já era Noto Sans nos três pesos. O título 26/35 em y=63 mudou de −0,52 a 0,22 px entre letras. As quatro alturas de tarefa de 41, 60, 58 e 80 passaram a 43, 59, 63 e 79. Em 680 × 480 com rolagem, a lista passou de x=310 a x=56 com largura 553. O painel em tema escuro usa o fundo medido. Mantivemos contraste de pelo menos 4,5∶1 em textos pequenos que ficariam abaixo desse valor.
  - **Antes e revisão.** Os nove casos iniciais falharam no pacote anterior. A revisão independente levou a provas vermelhas de foco, Esc, histórico, F6 e duas janelas. A reordenação e o arquivamento de um projeto em outra janela podiam mandar a tarefa ao vizinho. A soltura agora exige o destino marcado. Reproduzido também o título longo sobre os botões ao rolar. O E81 mede a nova área clicável sem a compensação de 3 px do controle antigo. Passaram os 59 focados, a rodada de 23 com Hoje e as três provas finais de rolagem.
  - **Bateria.** 4.775 testes de unidade e banco, 246 de 246 E2E e 2 de 2 de desempenho. Tipos, traduções, auditoria offline e pacote Linux aprovados. Com 10 mil tarefas, inicialização em 997 ms e busca em 29 ms. Quadro com 2 mil cartões em 34 ms.
- [x] E119, commit `feat: adapta detalhes, busca e configurações à janela e ao tema (E119)`. A busca passou de 660 × 612 em y=198 a 650 × 450 em y=202 no tema claro e 650 × 452 no escuro. O campo de 54 px passou a 50, o texto dos resultados de 14 a 13 e a linha ficou em 42. No detalhe, cabeçalho de 52 para 48, comentário de 518 × 32 para 502 × 30 e título em 20/22, peso 600. Em 680 × 480 a caixa de 616 × 442 passou a 616 × 352 e as propriedades, antes espremidas ao lado, ficam em linhas de 40 sob a descrição.
  - **Medição.** MCP REA e sondas, em cópia na tela virtual. A 1.440 × 900 Configurações manteve 1.060 × 772 e barra de 220. Busca da barra de y=117 a 112 e Geral de y=162 a 156. Cabeçalho e conteúdo de todas as dez seções acessíveis a 680 × 480. Dois temas, controle de 400 × 32, interruptor de 32 × 18 e uma coluna até 660 px. O seletor de etiquetas acompanha a janela sem apagar a consulta. O controle de conclusão é comum à linha e ao detalhe.
  - **Antes e revisão.** Os primeiros casos falharam em dimensões, rolagem e Enter com resultados da consulta anterior. A revisão independente levou a reproduções de foco perdido, comentário de outro termo, opção e seletor fora da tela e editor da subtarefa fechado. Também reproduzidos o corte de título longo, o botão indevido em tarefa não concluível e o aviso de recorrência abaixo de 4,5∶1. A prova de troca de tarefa inicialmente verde com uma filha curta falhou com duas listas longas. Repetições focadas de 13, 13 e 9 aprovadas. O E80 usa Limpar e depois Esc e os testes de busca usam os novos papéis acessíveis.
  - **Contraprova da bateria.** Restou uma falha entre 269 E2E. O traço mostrou Esc 6 ms após alargar Configurações. A notificação da nova largura ainda não tinha chegado. A prova imediata falhou três vezes. Consultar o limite na hora da tecla passou nos três casos de transição repetidos três vezes cada.
  - **Bateria.** 4.775 testes de unidade e banco, 269 de 269 E2E e 2 de 2 de desempenho. Tipos, traduções, auditoria offline e pacote Linux aprovados. Com 10 mil tarefas, inicialização em 936 ms e busca em 16 ms. Quadro com 2 mil cartões em 41 ms.
- [x] Preparo da v0.30.0, commit `chore: preparo da release v0.30.0`. Versão, notas, links e capturas com dados de demonstração na tela virtual. M7 continua pendente. Bateria completa com 4.775 testes de unidade e banco, 269 de 269 E2E e 2 de 2 de desempenho. Com 10 mil tarefas, inicialização em 953 ms e busca em 11 ms. Quadro com 2 mil cartões em 43 ms.
- [x] R30, publicação da v0.30.0 em 13/12/2026. PR #32 com quatro verificações verdes. Merge `06a71c8`, tag anotada e Build da main e da tag aprovados em Linux, Windows e macOS. Simulação seguida da publicação com 12 anexos. Os 11 de 11 arquivos baixados passaram em `sha256sum -c` e a lista é idêntica à local. Conferidos também os 12 resumos da API e os manifestos SHA-512.
- [x] E120, commit `feat: editar tarefas na lista e formatar o texto com seleção e atalhos (E120)`. A lista passou da abertura do detalhe pelo lápis para a edição no lugar. Caixa de 800 × 89 ou 800 × 114 com descrição, 553 px de largura na janela de 680 e 473 × 146 com ações em duas linhas na de 600. A Adição rápida de 580 × 97 cresceu a 580 × 120 ao quebrar o título. Medições por MCP REA e sondas em cópia e comparação em dois temas no pacote.
  - **Antes e depois.** Vermelhos no lápis, menu, atalhos, barra de seleção, reconhecimento ao digitar e gravação de links. Barras de 196 e 336 × 36 e caixa de link de 300 × 227. O título preserva comandos literais formatados. As prévias de lista, Painel e Calendário exibem a formatação. Redes de texto antigo, comentário de projeto, campos independentes e parte da validação nasceram verdes.
  - **Revisão independente.** Corrigidos perda do rascunho ao mudar idioma, data escrita apagada, lembretes desatualizados, etiqueta sem acento duplicada e foco sem destino. Reproduzidos em duas janelas os conflitos na linha e no detalhe. Provas de endereço perdido, dois links iguais, prefixo sem conclusão, marca interna, texto recortado, sinal de menos, arraste duplicado, teclado da caixa de link e corte no limite de título. O excesso vai para a descrição com o caractere inteiro. Uma gravação e um desfazer também com lembrete, etiquetas, destino e família.
  - **Contraprovas finais.** Guardar o valor anterior também no detalhe impediu a substituição de mudanças da outra janela. Após remoção externa, a cópia local permite recuperar o texto sem recriar a tarefa. A área principal focalizável na lista vazia capturou o retorno do menu na célula vazia da tabela. A primeira bateria parou em 301 de 302 E2E. A busca do controle agora se limita à linha. E105, recuperação, dois conflitos e Esc no título passaram três vezes cada. A reabertura do itálico com asterisco em link e a marca em parte de uma URL foram provadas inclusive antes de salvar.
  - **Bateria.** 5.155 testes de unidade e banco, 303 de 303 E2E e 2 de 2 de desempenho. Tipos, traduções, auditoria offline e pacote Linux aprovados. Com 10 mil tarefas, inicialização em 951 ms e busca em 27 ms. Quadro com 2 mil cartões em 46 ms.
- [x] E121, commit `feat: ajustar transições, foco e envio de tarefas e comentários (E121)`. O pacote declarava animações sem os respectivos quadros. Com a medição por MCP REA e sondas, Q e Busca passaram a executar a escala de 60% a 100% com opacidade em 100 ms e a saída em 200. Configurações aparece em 200 ms. A lateral se desloca em 300. Detalhe e menus são imediatos. Foco em dois anéis e contraste de pelo menos 4,5∶1 no texto da adição. Com movimento reduzido a lateral muda sem espera.
  - **Antes e depois.** Falhas reproduzidas em quadros, foco, duplo envio, alteração do histórico e perda de texto. As redes de Esc seguido de outra abertura, âncora rápida, ausência de captura e retorno à tarefa durante o envio nasceram verdes. Em nova rodada a prova de retorno tentou digitar ainda durante o bloqueio. Passou a esperar o botão habilitado. As três provas de troca e repetição passaram cinco vezes cada.
  - **Revisão independente.** Com respostas do IPC retidas, a tecla Z chegava ao histórico com o foco no corpo da página. Bloquear só o atalho deixava o Ctrl+Z nativo alterar o editor. Corrigidos também o clique perdido antes da captura de saída, o arquivo recebido durante a saída, o foco indevido ao repetir e Esc no mesmo ciclo de Atualizar. Uma resposta atrasada não pode substituir o novo comentário nem apagar o rascunho de outra tarefa. Nova leitura após mutação, recuperação em memória e uma única gravação por envio.
  - **Anexos.** A preparação ignorava a segunda colagem e deixava a primeira imagem passar para um comentário novo após Cancelar. Lotes ordenados e canceláveis. Imagens do mesmo tamanho com nome gerado igual chegaram ao envio com duas identidades distintas. Quando a segunda de três falha, a primeira e a terceira permanecem. Os dois casos retornavam uma e zero imagens. Passaram 41 testes de interação e comentários e 98 de navegação, edição e acessibilidade.
  - **Bateria.** 5.155 testes de unidade e banco, 341 de 341 E2E e 2 de 2 de desempenho. Tipos, traduções, auditoria offline e pacote Linux aprovados. Com 10 mil tarefas, inicialização em 985 ms e busca em 24 ms. Quadro com 2 mil cartões em 42 ms.
- [x] Preparo da v0.31.0, commit `chore: preparo da release v0.31.0`. Versão, notas, links e capturas com dados de demonstração na tela virtual. M7 continua pendente. Bateria completa com 5.155 testes de unidade e banco, 341 de 341 E2E e 2 de 2 de desempenho. Com 10 mil tarefas, inicialização em 1003 ms e busca em 14 ms. Quadro com 2 mil cartões em 44 ms.
- [x] E121b, commit `fix: manter o bloqueio até limpar o título da tarefa salva (E121b)`. Antes de enviar a implementação pelo PR, a verificação de privacidade encontrou um endereço de demonstração no teste de link. O exemplo do E120 usa agora um destino local sem endereço. Atualizados só os três commits locais ainda não enviados. A repetição da bateria expôs uma falha no E24a com 340 de 341 E2E. Esc após Enter deixou o botão de ações da seção inerte por 30 s.
  - **Reprodução e revisão independente.** No intervalo entre exibir a nova tarefa e limpar o título, Esc abria a confirmação de descarte e Enter gravava uma segunda tarefa. Três vermelhos de cada caso com observador de mutações e leitura do banco. A trava imediata agora se combina ao estado do formulário até o fim da atualização. Mantida a fila independente de imagens. Três rodadas de 12 casos verdes, incluindo o E24a sem mudança. Confirmados um registro no banco, ausência de descarte do texto salvo, menu disponível e confirmação de um rascunho novo.
  - **Contraprova de desempenho.** Na primeira bateria da correção, a busca com 10 mil tarefas no Vitest levou 62,7 ms no UTC, acima de 50 ms. O arquivo isolado passou três vezes com 55 testes por execução. Mantidos os limites e repetida a bateria desde a verificação de tipos.
  - **Bateria.** 5.155 testes de unidade e banco, 343 de 343 E2E e 2 de 2 de desempenho. Tipos, traduções, auditoria offline e pacote Linux aprovados. Com 10 mil tarefas, inicialização em 1364 ms e busca em 31 ms. Quadro com 2 mil cartões em 83 ms.
- [x] R31, publicação da v0.31.0 em 13/12/2026. PR #33 com quatro verificações verdes. Merge `63b8482`, tag anotada e Build da main e da tag aprovados em Linux, Windows e macOS. Simulação seguida da publicação com 12 anexos. Os 11 de 11 arquivos baixados passaram em `sha256sum -c` e a lista é idêntica à local. Conferidos também os 12 resumos da API e os manifestos SHA-512.
- [x] E122, commit `fix: alinhar seleção, foco e calendário nas janelas estreitas (E122)`. A barra passou de 951 × 46 para 650 × 56 no monitor de 1440 px e de 360 × 112 para 350 × 56 na janela de 680 px. Na Tabela de 751 px, os títulos com quatro níveis de recuo passaram de 6, 0, 0 e 3 px para 102, 96, 90 e 128 px. O primeiro cartão da Entrada passou de (313, 218) para (321, 190). Em breve reserva 29 px para os dias e 33 para o título. Na volta com as setas a linha ficou em y=118, visível e clicável. As demais medidas e diferenças estão no [plano de paridade](PLANO-PARIDADE.md).
  - **Antes e redes.** Duas inspeções da cópia pelo MCP REA. Na primeira série, 20 dos 24 cenários falharam no pacote anterior. Nasceram verdes os fundos de três janelas nos dois temas, a contraprova de imagem e a geometria das horas em duas larguras. A verificação da fonte detectou a troca para monoespaçada. Ocultar um ícone na mesma caixa ou deslocá-lo 3 px mudou a prova. Os testes usam capturas em memória do ReaDo com dados de demonstração.
  - **Revisão independente.** Confirmadas as sobreposições dos quadrados de seleção e dos títulos fixos, a abertura de duas janelas pelo mesmo botão e a perda do foco ao exceder o limite ou falhar a gravação. Em uma de seis execuções, a tentativa de devolver o foco ocorreu antes da retirada da barra. O retorno agora acompanha a atualização da tela. Uma resposta atrasada não fecha outra seleção nem encerra a que acaba de ser esvaziada. A exclusão bem-sucedida leva o foco à vizinha ou à visão vazia. Provas de atraso controlado no IPC e de exclusão no perfil sintético. Os sete casos passaram três vezes e houve reconferência.
  - **Calendário.** A fonte alternativa expôs uma medição antes do recolhimento da barra lateral e o recorte de títulos e horários em 751 px. A largura do título com duração chegava a zero até em 1440 px com prioridade alta e relógio de 12 horas. A prova confere o texto visível, o nome acessível e a dica. Na revisão a prévia ocupava 52 px em 51 e a legenda de hora quebrava em duas linhas. Repetidos o arraste de ida e volta em Sem data, o clique às 10h15 e a leitura completa do intervalo em janela larga. Mantidos os 68 px por hora e a tolerância de 1 px entre colunas.
  - **Contraprova de redimensionamento.** Em uma de 142 execuções, a medição do centro da barra ainda incluiu os 280 px da lateral. O teste passou a aguardar a posição e a largura reais da visão, sem espera fixa. Dez repetições verdes. Passaram os 34 testes visuais com DejaVu Sans e os 71 casos de calendário, seleção e teclado em duas rodadas completas. A revisão reconferiu a proteção do início e a prova exige também o fim à vista em 1380, 1381 e 1440 px.
  - **Bateria.** 5.155 testes de unidade e banco, 384 de 384 E2E e 2 de 2 de desempenho. Tipos, traduções, auditoria offline e pacote Linux aprovados. Com 10 mil tarefas, inicialização em 1331 ms e busca em 20 ms. Quadro com 2 mil cartões em 51 ms.
- [x] Preparo da v0.32.0, commit `chore: preparo da release v0.32.0`. Versão, notas, links e capturas com dados de demonstração na tela virtual. M7 continua pendente. Bateria completa com 5.155 testes de unidade e banco, 384 de 384 E2E e 2 de 2 de desempenho. Conferidas as capturas que mudaram, do Painel, da semana no Calendário e das atualizações. Com 10 mil tarefas, inicialização em 1057 ms e busca em 14 ms. Quadro com 2 mil cartões em 41 ms.
- [x] E121c, commit `test: aguardar a liberação da Adição rápida antes de repetir Enter (E121c)`. Correção de teste autorizada em 14/12/2026 (U10), sem alteração no aplicativo. No primeiro Build da tag, em `3fe5000`, o E121 falhou duas vezes no Linux, com 383 de 384 testes aprovados. O Build da main passou no mesmo commit.
  - **Reprodução.** O rastreamento registrou Enter cerca de 4 e 5 ms após a liberação da resposta simulada. O Chromium ainda podia informar o foco anterior enquanto o formulário estava bloqueado. Em sonda com erro atrasado em 90 ms, houve três falhas em 22 tentativas. Em uma delas, Enter chegou aos 43 ms e a liberação aos 121 ms. O Q continuou aberto, sem gravação.
  - **Correção e revisão independente.** O teste confere o estado de `aria-busy`, a propriedade `inert` e o botão antes e depois da resposta. Depois confere foco e rascunho e usa o teclado sem forçar o foco. Ao retirar o foco logo antes da tecla em uma contraprova, pressionar pelo seletor o restaurou e mascarou a falha. Pelo teclado a prova falhou. Retirada a simulação, passaram 22 de 22 tentativas com atraso e 15 de 15 sem atraso, com uma chamada interceptada para dois Enter e uma tarefa persistida após a nova tentativa. Reconferência sem pendência.
  - **Bateria.** 5.155 testes de unidade e banco, 384 de 384 E2E e 2 de 2 de desempenho. Tipos, traduções, auditoria offline e pacote Linux aprovados. Com 10 mil tarefas, inicialização em 976 ms e busca em 26 ms. Quadro com 2 mil cartões em 42 ms.
- [x] R32, publicação da v0.32.0 em 14/12/2026. PR #37 com quatro verificações verdes. Merge `80ffc51`, tag anotada e Build da main e da tag aprovados em Linux, Windows e macOS. Simulação seguida da publicação com 12 anexos. Os 11 de 11 arquivos baixados passaram em `sha256sum -c` e a lista é idêntica à local. Conferidos também os 12 resumos da API e os manifestos SHA-512. O PR #34 preparou a versão em 13/12. Após o E121c, somente a tag anotada `v0.32.0` mudou, no clone e no origin, de `3fe5000` para `80ffc51` (U10). O E121 passou de primeira nas duas execuções Linux do PR #37 e nos dois novos Builds. A publicação usou os artefatos do novo Build da tag, `49281357577`. Os 12 anexos públicos também são idênticos, byte a byte, aos arquivos da simulação.
- [x] D3, commit `docs: auditoria em seis larguras e plano de refinamento (D3)`. O mantenedor autorizou o refinamento até a v0.37.0 em 14/12/2026 (U11). Mesclado o PR #38 em `4d8d05a`. O primeiro Build Windows da main tentou instalar o Electron três vezes no Vitest e encontrou um arquivo existente. A repetição exclusiva do job passou. A correção permanente entra no E123.
  - **Referência.** MCP REA e sondas na cópia em tela virtual. Conferidas 132 combinações nas duas aplicações. Em 600 × 480 o formulário de filtro começou em y = −39 e o fim do botão ficou 18 px abaixo da janela. Em 1920 × 1080, Configurações teve 12 px de altura a mais. O plano registra a matriz, os controles de linha e as sete opções de cor. Nenhuma alteração na conta. Cópia e spec temporário removidos.
  - **Base da v0.32.0.** 5.155 testes de unidade e banco, 384 de 384 E2E e 2 de 2 de desempenho. Com 10 mil tarefas, inicialização em 1021 ms e busca em 31 ms. Quadro com 2 mil cartões em 43 ms.
  - **Dependências.** O PR #35 atualizou a fonte Ubuntu para 5.3.1 e o Lucide para 1.90.0. CI em Linux e Windows e Build nas três plataformas verdes na base atualizada. Bateria local completa com 5.155 testes de unidade e banco, 384 de 384 E2E e 2 de 2 de desempenho. Merge `d0b6b15`.
- [x] E123, commit `test: isolar o Electron nos cinco projetos do Vitest (E123)`. A entrada de Node do Electron podia iniciar o instalador em vários processos do Vitest ao mesmo tempo. Bloquear a carga em memória derrubou os testes de importação e de comentários nos cinco fusos antes mesmo de executar os casos. As duas provas permanentes falharam 10 vezes com a entrada real em cache e sem uma recusa clara de acesso ao perfil.
  - Só no Vitest, a resolução exata de `electron` direciona para uma implementação que recusa acesso inesperado ao desktop. As simulações explícitas continuam funcionando. O SQLite continua real. O pacote usa o Electron instalado.
  - Passaram os 180 casos focados e depois os 5.165 com a entrada real bloqueada. A revisão independente confirmou o isolamento, a recusa de acesso e a ausência da substituição nos pacotes.
  - **Bateria.** 5.165 testes de unidade e banco, 384 de 384 E2E e 2 de 2 de desempenho. Tipos, traduções, auditoria offline e pacote Linux aprovados. Com 10 mil tarefas, inicialização em 1022 ms e busca em 26 ms. Quadro com 2 mil cartões em 41 ms.
- [x] E124, commit `feat: alinhar as linhas e ações de Filtros e Etiquetas (E124)`. Em 680 px, o título passou de x=30 para x=55. A linha com dois itens em cada grupo passou de 610 para 568 px e com rolagem mede 553 px. Em 1440 px, a primeira linha passou de y=144,6 para y=141. O grupo mede 33 px e a linha 39. As três ações usam botões de 28 px separados por 4 px, com ícones de 24. O símbolo do grupo é próprio, no lugar do avatar de conta.
  - Os seis E2E iniciais falharam nas posições e larguras, na navegação por Tab e no menu sem destino quando outra janela removia o item. A revisão independente apontou três sequências que falharam nas novas provas. Ao excluir pelo teclado, a linha perdia o foco. O clique direito nas ações não abria o menu. O segundo clique em x=870 mantinha o menu em x=490. Agora o grupo recebe o foco se a linha ainda o detinha e o menu acompanha cada abertura. A proteção de recusa e resposta tardia já passou na primeira execução.
  - Na reconferência, clicar na estrela ou no lápis depois de Shift+F10 deixava o menu aberto nas duas provas. As ações diretas passaram a fechá-lo. Conferidos opacidade, tema, teclado nos dois sentidos, clique direito e foco de volta ao acionador, inclusive após editar. Revisão concluída. Os 14 testes focados passaram.
  - **Dependências.** O PR #39 levou o E123 à main em `fee0aaa` antes do PR #36, mesclado em `8db0800`. CI e Builds aprovados. Os dois analisadores de traduções produziram a mesma contagem em 191 arquivos e nos cinco controles. A bateria do #36 com Electron 45.7.0 passou com 5.165 casos em cinco fusos, 384 E2E e 2 de desempenho. Com 10 mil tarefas, inicialização em 1017 ms e busca em 26 ms. Quadro em 44 ms.
  - **Bateria.** 5.165 testes de unidade e banco, 395 de 395 E2E e 2 de 2 de desempenho. Tipos, traduções, auditoria offline e pacote Linux aprovados. Com 10 mil tarefas, inicialização em 965 ms e busca em 22 ms. Quadro com 2 mil cartões em 41 ms.
- [x] E125, commit `fix: manter acessíveis os formulários de filtros e etiquetas (E125)`. Em 600 × 480, Novo filtro passava dos dois limites da tela, com 520 × 558 em y=−39. Agora mede 480 × 355 em y=62, com rolagem no corpo. Em 1440 × 900 mede 480 × 544 em y=117, antes 520 × 558 em y=171. Editar etiqueta passou de 430 × 276 para 480 × 317. Cabeçalho de 48 e rodapé de 64. Conferi com dados sintéticos a lista, os dois formulários e a janela pequena em tema escuro.
  - Os vinte casos iniciais de favorito e proteção contra sobrescrita falharam nos cinco fusos. A proteção de descrição e ordem já passava. Falharam também os cinco E2E de geometria, resposta pendente, edição interrompida e gravação com dados desatualizados. O seletor de 20 cores e o favorito estão no formulário. A criação do filtro favorito é um único passo de histórico. A prévia, os avisos e os exemplos locais continuam disponíveis. Uma recusa preserva o texto e devolve o foco. O processo principal compara os campos originais dentro da transação, mesmo com a notificação à segunda janela atrasada.
  - A revisão independente identificou que os limites de gravação impediam corrigir dados antigos. A nova prova falhou nos cinco fusos. Agora só o valor novo recebe os limites e a normalização da cor. Reproduzi também a perda do rascunho na troca de idioma e do foco após exclusão remota. O editor preserva o item de abertura e o rascunho acima da parte da tela que muda de idioma. O cancelamento volta ao grupo ou à região disponível quando o acionador sumiu.
  - Na lateral de 680 px, Esc deixava o filtro aberto após a troca de idioma. O registro da lateral ficou acima da troca, sem mudar a ordem das camadas. Corrigi a expectativa da segunda tecla conforme o E118. Esc preserva a lateral e M a fecha. A medição agora espera a geometria final. Reconferência sem pendências, com 110 de 110 testes focados de banco e IPC e duas passagens de 22 E2E.
  - **Desempenho.** Na primeira bateria, o melhor dos cinco tempos da busca do E46 com 10 mil tarefas foi 56,01 ms no fuso de Nova York, acima de 50 ms. Na repetição foram 89,13 ms em São Paulo. A cada falha, o arquivo isolado passou três vezes com 55 casos por rodada. Da terceira bateria local em diante, limitei o Vitest a cinco processos simultâneos (`--maxWorkers=5`), mantendo todos os arquivos, fusos e limites. A configuração do CI ficou intacta.
  - **Antecipação do E126.** Uma leitura do E118 falhou entre 402 E2E. O teste comparava posições de momentos diferentes na animação da lateral. Falhou em duas das três execuções isoladas. A sonda encontrou 8 a 9 px de separação em cada um dos dez quadros. A leitura no mesmo quadro após o ajuste da largura passou cinco vezes. Um deslocamento temporário de 22 px durante a prova provocou a falha esperada. Medidas e contraprova no [plano de refinamento](PLANO-REFINAMENTO.md). Revisão independente e nova bateria completa.
  - **Bateria.** 5.195 testes de unidade e banco, 402 de 402 E2E e 2 de 2 de desempenho. Tipos, traduções, auditoria offline e pacote Linux aprovados. Com 10 mil tarefas, inicialização em 1116 ms e busca em 28 ms. Quadro com 2 mil cartões em 81 ms.
- [x] E126, commit `fix: alinhar as margens da Adição rápida e a altura de Configurações (E126)`. Em 600 × 480, o Q vazio passou de 552 × 66 em x=24 para 536 × 66 em x=32. Em 1920 × 1080, Configurações passou de 1060 × 952 para 1060 × 940, mantendo o topo em y=64. A prova inicial falhou nas duas diferenças nos dois temas. Com as sete ações visíveis, conferi o Q expandido nas capturas com dados de demonstração. Os botões recebem o clique e o cartão cabe na largura disponível.
  - As outras quatro provas de proteção já passaram no primeiro pacote. Conferi a linha de 59 px com rolagem em Entrada, Hoje e Em breve, a faixa de sete dias e os tamanhos de Buscar, Detalhes e Atalhos em seis larguras. O perfil tem 293 px de largura e primeira linha de 45 px. Configurações, Q e os outros diálogos respondem a Esc. As provas do E124 ao E126 cobrem as 132 combinações do D3.
  - Revisão independente sem pendências. Os seis E2E focados passaram duas vezes após a correção. Com a carga alta, mantive o limite de cinco processos no Vitest local conforme o [plano de refinamento](PLANO-REFINAMENTO.md).
  - **Subtarefas.** A primeira bateria teve 407 de 408 E2E. No E60, a busca por texto encontrou a linha criada e o rascunho ainda montado. Reproduzi o erro em duas das três execuções isoladas. Para os quatro títulos do E34a, E60 e E110, a sonda viu uma linha e o editor com o mesmo texto e `aria-busy=true`, com uma única ocorrência salva. Os três testes agora esperam a desmontagem e exigem exatamente um título visível entre as subtarefas. Passaram 9 de 9. Duas contraprovas falharam como esperado ao duplicar a linha no DOM e ao salvar duas subtarefas de mesmo título em um perfil de demonstração. Reconferência independente e nova bateria.
  - **Bateria.** 5.195 testes de unidade e banco, 408 de 408 E2E e 2 de 2 de desempenho. Tipos, traduções, auditoria offline e pacote Linux aprovados. Com 10 mil tarefas, inicialização em 3229 ms e busca em 25 ms. Quadro com 2 mil cartões em 44 ms.
- [x] Preparo da v0.33.0, commit `chore: preparo da release v0.33.0`. Versão, notas, links e capturas com dados de demonstração na tela virtual. M7 continua pendente. Bateria completa com 5.195 testes de unidade e banco, 408 de 408 E2E e 2 de 2 de desempenho. Oito capturas conferidas. O calendário será revisto no E132 devido ao primeiro horário parcialmente encoberto na captura da semana. Com 10 mil tarefas, inicialização em 1230 ms e busca em 23 ms. Quadro com 2 mil cartões em 45 ms.
- [x] R33, publicação da v0.33.0 em 14/12/2026. PR #40 com quatro verificações verdes. Merge `7ff83f6`, tag anotada e Build da main e da tag aprovados em Linux, Windows e macOS. Simulação seguida da publicação com 12 anexos. Os 11 de 11 arquivos baixados passaram em `sha256sum -c` e a lista é idêntica à local. Conferidos também os 12 resumos da API e os manifestos SHA-512. O recebimento em blocos conferiu os três SHA-256 de origem e os 11 arquivos coincidiram byte a byte com a simulação. O método ficou registrado no plano de refinamento.
- [x] E127, commit `feat: sete paletas locais e aparência independente (E127)`. O MCP REA mediu a seção Tema em cópia com 1.599 elementos no DOM e 1.181 na árvore de acessibilidade. A grade usa sete amostras próprias de 200 × 84, miniatura de 44, intervalo de 16 e títulos 12/20 em peso 700. Nas larguras de 600 a 1920, obtive 2, 1, 2, 3, 3 e 3 colunas nos dois temas. Em 1440, o seletor de aparência passou de 214,3 × 36 em y=158 para 218,875 × 36 em y=216 e a grade começa em (426, 289). Conferi as capturas clara e escura. A indicação de gravação local ocupa a linha que depende de conta na referência.
  - **Persistência.** Falharam primeiro 45 de 50 casos da paleta, da validação do IPC, da restauração e da ordem das respostas. Os outros cinco já protegiam a gravação aceita antes da recusa seguinte. Depois passaram os 50. O modo do sistema acompanha o ambiente. A paleta sobrevive ao reinício, a uma resposta tardia e à abertura de outra janela. A adição global recebe a troca enquanto oculta, sem perder o rascunho. No escuro, o fundo passou de `#cf4134` para `#2977b7` em Mirtilo.
  - **Interface.** Os nove E2E iniciais e o E113 atualizado falharam pela ausência dos novos controles de escolha. Cobri setas, Tab, rolagem, aviso de recusa, as 14 combinações e independência das cores de prioridade, data e perigo. A contraprova do símbolo de adição encontrou contraste de 2,41 a 2,44 no escuro nas seis paletas novas. O símbolo ganhou um fundo próprio. A revisão apontou a Tabela, a chave de concluídas e o foco da data em Tangerina clara. Os três falharam com `#d68400` e passaram com `#8f5800`, de 2,93 para 5,89 contra branco. O tom da miniatura foi conservado. Revisão independente repetida e 22 de 22 execuções focadas aprovadas.
  - **Bateria.** 5.245 testes de unidade e banco, 418 de 418 E2E e 2 de 2 de desempenho. Tipos, traduções, auditoria offline e pacote Linux aprovados. Com 10 mil tarefas, inicialização em 993 ms e busca em 14 ms. Quadro com 2 mil cartões em 41 ms.
- [x] E128, commit `fix: alinhamento e contraste dos ícones da navegação e das tarefas (E128)`. O MCP REA viu 1.287 elementos e 1.032 nós de acessibilidade na cópia. Conferi caixas e desenhos nos dois temas. O texto da tarefa já usava Noto Sans Regular 14/21 e o título, Bold 26/35 com espaçamento de 0,22 px. Mantive as fontes e as áreas de clique. As quatro provas novas falharam no pacote anterior mesmo depois de esperar a posição final de Q e da Busca.
  - **Desenhos.** Em caixas de 24 px, a estimativa de tinta de Hoje passou de 19,7 × 20,7 para 15,6 × 15,9, a da Entrada de 16,2 × 13,2 para 16,1 × 15,9 e a da lupa lateral de 14,7 para 16,8. O círculo de adição passou de 20 para 17. Mostrar passou de 20 para 16,2. Nas tarefas, a alça passou de 5,4 × 9,8 para 8,4 × 14,1 e o menu de 12 × 2,7 para 17,4 × 4,6. Em Q, o botão de cancelar passou de 13,5 para 12,5 e a seta de 16 × 16 para 16 × 14. Os testes leem a captura da janela com tolerância de um pixel nas bordas suavizadas.
  - **Revisão.** A primeira correção deixou o número de Hoje com a cor da moldura. A prova falhou com contrastes de 3,64 e 3,36 na lateral, 4,08 e 4,11 no título. Separei a cor do número. As razões passaram a 6,55 e 5,13 na lateral e 5,32 e 6,79 no título. As contraprovas detectaram a lupa deslocada 3 px e o sinal de adição oculto dentro do círculo. Revisão independente repetida e 18 de 18 execuções focadas aprovadas.
  - **Bateria.** 5.245 testes de unidade e banco, 422 de 422 E2E e 2 de 2 de desempenho. Tipos, traduções, auditoria offline e pacote Linux aprovados. Com 10 mil tarefas, inicialização em 1046 ms e busca em 24 ms. Quadro com 2 mil cartões em 43 ms.
- [x] Preparo da v0.34.0, commit `chore: preparo da release v0.34.0`. Versão, notas, links e capturas com dados de demonstração na tela virtual. M7 continua pendente. Bateria completa com 5.245 testes de unidade e banco, 422 de 422 E2E e 2 de 2 de desempenho. A primeira bateria de preparo foi interrompida por sinal 15 (saída 143) após iniciar os E2E, sem falha de asserção registrada. Repeti toda a bateria com a mesma versão e novo pacote. Com 10 mil tarefas, inicialização em 979 ms e busca em 25 ms. Quadro com 2 mil cartões em 51 ms.
- [x] R34, publicação da v0.34.0 em 14/12/2026. PR #41 com quatro verificações verdes. Merge `4526263`, tag anotada e Build da main e da tag aprovados em Linux, Windows e macOS. Simulação seguida da publicação com 12 anexos. Os 11 de 11 arquivos baixados passaram em `sha256sum -c` e a lista é idêntica à local. Conferidos também os 12 resumos da API e os manifestos SHA-512. O envio em paralelo do script terminou com HTTP 408. O GitHub não manteve o rascunho. Os mesmos arquivos e as mesmas notas foram enviados um a um em novo rascunho, com verificação do SHA-256 de cada anexo antes da publicação. O commit e os pacotes não mudaram. As duas leituras independentes do Build coincidiram. A prova dos três manifestos validou cinco pacotes e recusou 24 alterações em memória. O módulo SQLite e a arquitetura conferiram nas quatro distribuições examinadas, cada uma com 10.075 entradas íntegras no ASAR.
- [x] E129, commit `feat: duplicar uma seleção de tarefas em um passo (E129)`. Na referência, Duplicar está no menu da seleção. No pacote anterior, faltava o comando e a validação recusava a ação. Os primeiros dez casos falharam nos cinco fusos. O banco devolveu zero cópias, e uma leitura atrasada retirou a cópia simulada. As seis provas de interface, incluindo a do E122 ampliada, falharam. Ao arquivar, o banco já tinha retirado a tarefa e a tela continuava com uma linha. O IPC devolvia só a contagem.
  - **Lote.** O banco usa a versão atual das tarefas e recusa identificadores ausentes, arquivados ou excluídos. Uma seleção sobreposta de três gerações e outra raiz cria quatro tarefas em duas árvores. A cópia leva etiquetas, datas e subtarefas ativas, preserva a hora local e deixa para trás comentários, anexos e lembretes (decisão 10). A posição é a do projeto, sem duplicar a ordem do dia. Testei empates e números adjacentes, desfazer e refazer em um passo. Uma falha na segunda inserção após a primeira etiqueta reverteu também as ligações, a atividade e o histórico. Conferi o cálculo em 1.200 árvores geradas, com 9.149 raízes e 15.811 itens no total.
  - **Revisão.** O teste de teclado passou a navegar pela inicial da opção e conferir o foco antes de usar Enter. Na primeira tentativa, focar pelo DOM ainda executava a prioridade. A revisão levou a provas adicionais. Três filhas tinham só duas posições distintas. Uma edição posterior desaparecia da tela, o aviso de Arquivar podia desfazer a alteração seguinte e até um lote sem efeito oferecia Desfazer. Agora os empates das cópias têm ordem estável. O IPC devolve as linhas afetadas e o número da própria gravação. A tela recarrega quando uma alteração passa à frente do resultado. O menu continua com 282 × 261 px em 751 px. As oito provas focadas passaram 24 de 24 vezes.
  - **Limite.** Com descrições de 20 mil caracteres e o histórico no passo 99, duplicar 3.356 tarefas deixava 6.713 ativas sem desfazer. Arquivar 1.680 deixava uma sem desfazer. A etapa ultrapassava o limite de retenção. Agora a transação recusa um passo maior que o orçamento e preserva o passo 99 e as 3.357 ou 1.681 originais. Prova em SQLite em memória. A recusa forçada de gravar o histórico também expôs que o arquivamento direto dependia da transação do IPC. O banco agora garante a reversão por ambos os caminhos. Reconferência independente concluída.
  - **Bateria.** 5.315 testes de unidade e banco, 429 de 429 E2E e 2 de 2 de desempenho. Tipos, traduções, auditoria offline e pacote Linux aprovados. Com 10 mil tarefas, inicialização em 955 ms e busca em 24 ms. Quadro com 2 mil cartões em 47 ms.
- [x] E130, commit `fix: manter o destino e o foco ao arrastar no Painel (E130)`. Na primeira série de 15 provas, sete falharam e oito já protegiam o comportamento. Os quatro pontos fora das colunas ainda destacavam um destino e três custaram o refazer. Teclado e ponteiro foram exercitados apenas no ReaDo com dados sintéticos. Mantive C6, inclusive a distinção entre ordem do projeto e ordem do dia.
  - **Teclado.** Com duas colunas recolhidas de 44 px, uma seta de A anunciava C em vez de B. O destino agora segue as colunas, uma por vez. O retorno de uma coluna vazia preserva a segunda linha. O foco, que se perdia ao mover, acompanha o cartão até a posição 51 e deixa as demais colunas recolhidas. Uma recusa preserva o cartão e o histórico. Uma resposta atrasada respeita o menu aberto em outra tarefa. Conferi Shift+F10, Esc, seleção e a barra de ações sem refocar o cartão no teste.
  - **Ponteiro.** A área livre abaixo dos cartões aceita o fim da coluna. Título da visão, vãos, lateral, Adicionar seção e barras de rolagem cancelam. No recorte em duas direções, o ponto visível do primeiro cartão indica a primeira posição. A parte coberta pelo cabeçalho da coluna indica o fim. O E103 anterior falhou nas três repetições depois da mudança de teclado. A rolagem de 242 px continuava após Esc e o ponteiro pegava B1 no lugar de A1. A sonda mostrou o cartão passando de x=615 a x=373. A rolagem agora termina com a seta e x=373 permanece até o novo arraste. Mantive o teste do E103.
  - **Revisão.** As contraprovas revelaram que sair do projeto durante o arraste podia transferir a tarefa e a filha ao novo projeto. O quadro agora cancela o gesto. Ao mover e soltar no mesmo turno, a posição e o anúncio ainda usavam o destino anterior. Ambos agora usam o ponto da soltura. Testei sair e também soltar sobre outro cartão. Para a barra vertical, a primeira prova deixou o quadro rolar 21 px e tirou o ponteiro da barra. Fixei a área em 1.920 × 650 e conferi o alvo antes e durante o arraste. A falha apareceu, depois a correção preservou a ordem, a seção e o histórico. Reconferência independente e 111 de 111 execuções focadas aprovadas.
  - **Bateria.** 5.315 testes de unidade e banco, 450 de 450 E2E e 2 de 2 de desempenho. Tipos, traduções, auditoria offline e pacote Linux aprovados. Com 10 mil tarefas, inicialização em 992 ms e busca em 11 ms. Quadro com 2 mil cartões em 44 ms.
- [x] Preparo da v0.35.0, commit `chore: preparo da release v0.35.0`. Versão, notas, links e capturas com dados de demonstração na tela virtual. M7 continua pendente. Bateria completa com 5.315 testes de unidade e banco, 450 de 450 E2E e 2 de 2 de desempenho. Oito capturas conferidas. A primeira bateria após as capturas foi interrompida por sinal 15 (saída 143) no empacotamento do AppImage. Sem falha de asserção registrada. A nova bateria completa passou em uma sessão separada, com a mesma versão. Com 10 mil tarefas, inicialização em 992 ms e busca em 9 ms. Quadro com 2 mil cartões em 44 ms.
- [x] R35, mesclagem da v0.35.0 em 14/12/2026 (C9) e publicação em 15/12/2026 às 00h06 de São Paulo. PR #42 com quatro verificações verdes. Merge `888706d`, tag anotada e Build da main e da tag aprovados em Linux, Windows e macOS. Simulação seguida da publicação com 12 anexos. Os 11 de 11 arquivos baixados passaram em `sha256sum -c` e a lista é idêntica à local. Conferidos também os 12 resumos da API e os manifestos SHA-512. As duas transferências do Build coincidiram. Envio sequencial em rascunho sem interrupções. Os cinco pacotes nos três manifestos passaram na conferência e a prova recusou 24 alterações em memória. A arquitetura, o módulo SQLite e as 10.075 entradas do ASAR de cada uma das quatro distribuições examinadas conferiram na simulação e após o download público.
- [x] E131, commit `feat: organizar filtros e preservar consultas na Busca (E131)`. Antes da mudança, os 50 casos de unidade e banco e os 12 E2E novos falharam. Em 1.440 × 900, nos dois temas, a Busca com “hoje” passou de 650 × 208 e 650 × 210 para 650 × 171 e 650 × 173. A Busca clara vazia continua com 650 × 450 e a busca sem resultado com 650 × 93. O comando de adicionar ficou em 171 px ante 172 na referência medida pelo MCP REA. Mantive as ações locais de procurar nas concluídas e salvar filtro da decisão 25. Os grupos continuam acessíveis.
  - **Filtros.** O menu passou de 282 × 187 com cinco ações a 282 × 296 com oito, em linhas de 268 × 32. Acima e abaixo abrem o formulário de 480 × 544 com foco no nome. Conferi os extremos, empates, ordens adjacentes, mudança da posição em outra janela, cancelamento, falha de inserção e desfazer e refazer. A cópia recebe outro identificador e preserva consulta, cor e descrição. Como as demais cópias locais, começa fora dos favoritos. Só abri e cancelei na referência.
  - **Busca.** O texto de 1.024 caracteres é salvo por inteiro com um nome de até 200, sem dividir o último grafema. Cobri o limite na consulta de comentários, os prefixos em ambos os idiomas, o erro de sintaxe, o envio único, a recusa com edição e a navegação por teclado. Salvar exige seleção explícita.
  - **Revisão.** Outras dez execuções em cinco fusos e seis E2E expuseram o prefixo sem valor, a poda do histórico após desempate, o tom do emoji cortado, Enter imediato e diferido e as respostas antigas após uma gravação, um desfazer e outra busca por link. A transação recusa uma reordenação maior que o histórico. Testei com o limite reduzido a 16.384 unidades UTF-16 nos dados de demonstração. Depois de 87 execuções focadas verdes, duas contraprovas da segunda revisão mostraram que uma leitura recusada ainda podia reexibir o filtro desfeito. O app repete a leitura uma vez, sem repetir a escrita ou abrir um filtro ausente. Após 93 execuções verdes, carreguei o filtro antes do desfazer e recusei ambas as leituras. A lista antiga ainda podia levar à tela errada. Passei a exigir a confirmação da leitura para navegar e conferi o título da tela de origem e a recuperação após nova leitura. Reconferência independente e 96 de 96 execuções focadas aprovadas.
  - **Bateria.** 5.370 testes de unidade e banco, 470 de 470 E2E e 2 de 2 de desempenho. Tipos, traduções, auditoria offline e pacote Linux aprovados. Com 10 mil tarefas, inicialização em 957 ms e busca em 12 ms. Quadro com 2 mil cartões em 48 ms.
- [x] E132, commit `fix: respeitar os limites das séries, do calendário e das metas (E132)`. Na primeira rodada, 106 de 120 execuções novas de unidade e banco falharam e 14 já protegiam o comportamento. Falharam os oito E2E novos e a nova medida de rolagem do E99 em Pacific/Kiritimati. O E26 passou com o sábado e o domingo explicitamente marcados como dias de trabalho no cenário de meta.
  - **Séries.** Em 31/12 às 23h42, a cada duas horas desde as 18h15, três ocorrências agora encerram a série. Com quatro, resta uma em 01/01 às 00h15. Antes, restavam duas e três. A partir da conclusão, o próximo horário é 01h42 e só a conclusão consome uma ocorrência. Adiar preserva a contagem e move os lembretes. Sem horário, usei o relógio atual no primeiro avanço e mantive o dia futuro. Não projeto horários sem uma hora de origem. Cobri os limites do editor, as regras importadas, a contagem com atraso e a virada no calendário local nos cinco fusos. A projeção cobre meses distantes e mostra uma marca por dia.
  - **Calendário.** Às 11h, a primeira legenda começava 8 px acima da área visível e agora começa em zero. Conferi as 24 aberturas da semana, o acesso às 23h45 e mais quatro alturas perto do limite de rolagem. Mantive o fuso do E99 e a tolerância de 2 px. Page Down de 02/12 para 02/01 agora troca dezembro por janeiro mesmo com o dia já visível. No seletor, três controles de 24 × 24 e linhas a cada 32 px. Em 680 × 480 a altura passou de 464 a 416 px. Em 1.440 × 900 mantive os 525 px do E109 e o acesso aos meses anteriores. Na referência medida pelo MCP REA eram 555 px, com calendário contínuo e início na semana atual. O aviso de fim da série, com 49% visíveis após rolar, aparece inteiro e devolve o foco.
  - **Produtividade.** Na virada do ano, uma semana com duas conclusões até 31/12 somava cinco e celebrava antes do dia. Agora soma duas. Folga e férias não estendem nem quebram a sequência. As barras da semana usam as cores dos projetos. Na aba Diário, a caixa de 480 × 680 em 1.440 × 900 passou a 480 × 666 em y=117. Na janela de 680 × 480 a altura foi de 432 a 355. Cabeçalho de 62 para 48 e abas de 239,3 × 35,6 para 229,3 × 36, como na referência. A altura com espaço livre varia conforme os dados. Em 1.920 × 1.080 medi 708,9 e 704,3 na aba diária. A prova de Tab passou a conferir Editar objetivo antes do rodapé.
  - **Contraprovas.** A revisão revelou mais 67 falhas nas 95 novas execuções de unidade e banco e sete E2E. Uma resposta antiga mudava a produtividade de outra janela e o botão Desfazer do aviso de conclusão podia desfazer a criação posterior. O processo principal agora captura o passo antes de consultar a meta. Na lacuna de março em Nova York, a hora ajustada podia passar do fim, contar duas vezes ou encerrar a série um dia cedo. A hora repetida de novembro também podia cair no passado. Verifiquei os dois lados da mudança, os segundos importados, a volta à hora civil, a edição no rascunho em ambos os sentidos, a recusa em lote, a atividade e os lembretes no desfazer e refazer. No teste de data conferi o instante de origem com o deslocamento gravado. Para exibir o horário no Q recolhido, preenchi e limpei o título. Em 75 mil combinações sintéticas não houve avanço para o passado nem contagem fora do limite. Reconferência independente, 840 testes focados e 201 execuções focadas de interface aprovados.
  - **Bateria.** 5.585 testes de unidade e banco, 485 de 485 E2E e 2 de 2 de desempenho. Tipos, traduções, auditoria offline e pacote Linux aprovados. Com 10 mil tarefas, inicialização em 961 ms e busca em 9 ms. Quadro com 2 mil cartões em 43 ms.
- [x] Preparo da v0.36.0, commit `chore: preparo da release v0.36.0`. Versão, notas, links e capturas com dados de demonstração na tela virtual. M7 continua pendente. Bateria completa com 5.585 testes de unidade e banco, 485 de 485 E2E e 2 de 2 de desempenho. Oito capturas conferidas, incluindo os horários da semana, a produtividade com as cores dos projetos e a versão nas Configurações. Com 10 mil tarefas, inicialização em 987 ms e busca em 16 ms. Quadro com 2 mil cartões em 40 ms.
- [x] E132b, commit `test: conferir as abas de Produtividade com a fonte do sistema (E132b)`. Os dois jobs Linux do #43 falharam em 2 de 485 E2E e repetiram o desvio de 10 px nos dois temas. Os dois Windows passaram. U12 autorizou a correção. Com o pacote de `df47f02`, os quatro novos casos falharam no X fixo. No Chromium, Noto Sans SemiBold deu X 605,34 e largura 229,31. DejaVu Sans Bold deu 594,86 e 250,28, os mesmos 10 px arredondados de diferença. Liberation Sans Bold deu 607,56 e 224,88. O centro continuou em 720 px. A interface foi mantida.
  - **Prova.** O CDP identifica as fontes por rótulo. Uma amostra independente confere a largura do texto. Mantive as medidas absolutas com a Noto, os 13 px de cada lado dos textos, a altura de 36 px, a borda de 2 px, o intervalo de 1 px, os controles de 32 px, a rolagem e o teclado. Após a revisão, o teste também detecta deslocamento vertical de 2 px no botão e alteração de 1 px no espaçamento das letras. Oito contraprovas por fonte alternativa, incluindo Ubuntu na sonda, foram detectadas em 24 de 24. Os seis casos passaram nas três repetições, em claro e escuro.
  - **Bateria.** 5.585 testes de unidade e banco, 489 de 489 E2E e 2 de 2 de desempenho. Tipos, traduções, auditoria offline e pacote Linux aprovados. Com 10 mil tarefas, inicialização em 988 ms e busca em 24 ms. Quadro com 2 mil cartões em 47 ms.
- [x] R36, publicação da v0.36.0 em 15/12/2026. PR #43 com quatro verificações verdes. Merge `ece963e`, tag anotada e Build da main e da tag aprovados em Linux, Windows e macOS. Simulação seguida da publicação com 12 anexos. Os 11 de 11 arquivos baixados passaram em `sha256sum -c` e a lista é idêntica à local. Conferidos também os 12 resumos da API e os manifestos SHA-512. No CI do push e do PR, o CDP do Chromium confirmou DejaVu Sans Bold com X 594,86 e largura 250,28 na configuração padrão. Os 489 E2E passaram nos dois jobs Linux depois do E132b. As duas transferências do Build coincidiram. Envio sequencial em rascunho sem interrupções. Os cinco pacotes nos três manifestos passaram na conferência e a prova recusou 24 alterações em memória. A arquitetura, o módulo SQLite e as 10.075 entradas do ASAR de cada uma das quatro distribuições examinadas conferiram na simulação e após o download público.
- [x] E133, commit `perf: acelerar a busca, a seleção e os lotes de tarefas (E133)`. O arraste da prova de desempenho podia transformar a primeira tarefa em filha da segunda. O teste comparava duas alturas e aceitava até uma linha ausente. O banco revelou o pai incorreto antes da mudança. Mantive o X da alça e conferi a ordem do DOM, as duas posições no mesmo quadro e o pai e a ordem no SQLite antes, depois e ao desfazer. Na conclusão em lote, conferi as 500 tarefas e o acréscimo de 500 conclusões, além do retorno ao estado inicial. As leituras de controle ficam fora dos tempos.
  - **Volume.** De 60 execuções novas em cinco fusos, 35 falharam e 25 já protegiam o resultado. Com 10 mil tarefas e 2 mil correspondências em comentários, a mediana da busca aquecida do E46 passou de 6,23 para 3,67 ms, com 30.001 e 10.781 normalizações. A busca por projeto passou de 9,05 para 2,75 ms. A função de seleção de um intervalo de 10 mil tarefas já selecionadas passou de 790,43 para 0,78 ms. Em três medições, a ordem e o conteúdo coincidiram. Outras 4.800 buscas com 63.907 resultados e 10 mil tentativas de reordenação do dia deram o mesmo SHA-256 dos resultados e posições. Os itens enviados nas 9.649 trocas passaram de 603.080 para 415.774.
  - **Pacote Linux.** Medianas de cinco rodadas com o processo principal, conferindo o desfazer em cada uma. A troca de vizinhas num dia já ordenado envia 2 linhas em vez de 500 e passou de 184 para 16,7 ms. O envio das 500 caiu para 49,4 ms. Mover uma tarefa com 500 filhas dentro da seção passou de 125,7 para 15,9 ms, com uma linha na resposta. Entre seções, as 501 linhas continuam juntas e o tempo caiu de 121,8 para 30,7 ms. Concluir 500 passou de 279,4 para 72,7 ms. A duplicação ficou em 69,8 e 70,5 ms. O banco reaproveita as consultas preparadas por conexão, sem guardar resultados. As preparações para ler tarefas e etiquetas na conclusão caíram de 4.002 para quatro na primeira vez e duas nas seguintes.
  - **Revisão.** Mais 30 falhas nos cinco fusos e três E2E expuseram seleções antigas, perda do refazer ao repetir a posição e avisos que desfaziam uma gravação posterior. A resposta de cada lote inclui o passo correspondente. Uma operação sem efeito não oferece o passo anterior. Em conflito entre janelas, a lista é relida com uma segunda tentativa, sem repetir a escrita. Se ambas falharem, mantém a lista disponível e avisa do erro. A revisão dos avisos reproduziu o erro junto do sucesso em mais cinco execuções. Só o resultado final aparece.
  - **Histórico.** No passo 100, com 1.680 descrições de 20 mil caracteres, a poda descartava o registro da conclusão do lote e o passo 99. A transação agora recusa o lote maior que o histórico. As 1.681 tarefas abertas e o passo 99 ficaram intactos, sem nova conclusão. Reproduzi 45 falhas em 100 execuções sobre o limite, a lista e as tarefas arquivadas. Com o limite reduzido a 16.384 unidades UTF-16, seis caminhos exercitam a reversão, incluindo um único pai com filhas, com o refazer, os lembretes e a atividade preservados. Reconferência independente sem bloqueio. Passaram os 450 casos de unidade e banco focados, 32 E2E e dois de desempenho.
  - **Bateria.** 5.720 testes de unidade e banco, 492 de 492 E2E e 2 de 2 de desempenho. Tipos, traduções, auditoria offline e pacote Linux aprovados. Com 10 mil tarefas, inicialização em 961 ms e busca em 21 ms. Quadro com 2 mil cartões em 42 ms.
- [x] E134, commit `fix: proteger a restauração e sincronizar as atualizações entre janelas (E134)`. No primeiro fuso, 17 dos 23 novos testes de unidade e banco falharam e seis já protegiam o comportamento. As sete novas provas no pacote também falharam. A CLI travou até o limite de 12 s com um arquivo inválido e aceitou restaurar sem a tabela de tarefas ou sem conseguir guardar uma cópia. A verificação chegou a disparar três consultas simultâneas, o texto interno do provedor chegou ao log, e só uma das duas janelas mostrou a opção de instalar.
  - **Banco.** O aplicativo mudava o modo de diário de um banco futuro. Passei a conferir a versão antes de habilitar WAL. O banco de versão futura permanece idêntico, byte a byte, e a CLI sai com 3. Arquivo inválido resulta em 1 sem tocar nos bytes. A interface informa como localizar os dados. Na migração 21 interrompida, o comentário e as chaves permaneceram intactos. Corrigida a referência de teste, a migração chegou ao esquema 25. A cópia anterior à migração de 24 para 25 continuou legível e íntegra após a reabertura.
  - **Restauração.** Reconstruí em memória o esquema e o conjunto de tabelas exportadas nas 37 tags de v0.1.0 a v0.36.0. Com dados sintéticos, migração e restauração mantiveram projeto, tarefa, comentário e etiqueta, com integridade e chaves estrangeiras aprovadas nas 37 antes e depois. Sem a tabela de tarefas, as 37 variantes vazias apagavam os dados locais. Agora as 37 são recusadas. Uma restauração requer as tabelas da versão e a cópia de segurança local. A mesclagem continua aceitando conteúdo parcial mesmo se a tentativa de cópia falhar. Simulei falhas de criação da pasta, gravação, publicação e retenção. A falha de cópia na substituição preservou tarefa, histórico e bytes do anexo. Permanecem o formato 1 com projetos e tarefas, as versões numéricas em texto, a cópia completa vazia e o tratamento de anexos do E117.
  - **Atualizações.** O provedor simulado no Electron do pacote passou de uma para duas janelas com o botão de instalar. Ambas bloqueiam nova verificação até o fim da operação. A notificação prevalece sobre leituras atrasadas. A consulta e o download automáticos aceitam apenas consentimento booleano e respeitam a revogação antes de iniciar. A instalação exige o clique. O log registra a fase da falha sem incluir a mensagem interna. Sem instalação ou consulta real a uma conta.
  - **Revisão.** Mais quatro falhas em cinco casos novos e uma no E2E. Uma chave em branco entrava por mesclagem e inviabilizava a restauração da cópia seguinte. A validação agora alcança os registros da mesclagem e a cópia criada antes da substituição. A retenção preserva a cópia recém-criada mesmo com o relógio atrasado. A confirmação do pacote exige o evento com a versão correta e a transferência concluída com caminho. Uma falha de cache depois do evento impede a instalação. Simulei [o evento de saída do Electron](https://www.electronjs.org/docs/latest/api/auto-updater#event-before-quit-for-update) no Linux. A janela passou a fechar para a atualização e a recolher para a bandeja no fechamento comum. A instalação nativa em cada sistema continua na M7. Reconferência independente sem bloqueios. Passaram 380 execuções focadas de unidade e banco e 11 E2E. Os oito novos E2E passaram três vezes seguidas.
  - **Bateria.** 5.860 testes de unidade e banco, 500 de 500 E2E e 2 de 2 de desempenho. Tipos, traduções, auditoria offline e pacote Linux aprovados. Com 10 mil tarefas, inicialização em 956 ms e busca em 5 ms. Quadro com 2 mil cartões em 40 ms.
- [x] E135, commit `feat: sugestões nas configurações e conferência do pacote local (E135)`. O MCP REA encontrou 1.493 nós no DOM e 1.083 de acessibilidade em Configurações. Com uma sugestão foram 1.513 e 1.100 e com a lista longa, 2.087 e 1.587. A busca do ReaDo ocultava seções e só expunha um campo de texto. Dos doze primeiros E2E focados, nove falharam no pacote anterior. Os dois temas das listas e o fluxo local já passavam.
  - **Interface.** O rótulo de Geral passou de 34 a 146 px. A fonte interna de referência é Noto Sans Regular 14/21 com espaçamento de −0,15 px. O campo ocupa 170 × 33 vazio e 146 × 33 com texto. A lupa tem 24 × 24 e o botão de limpar também. Nos dois temas, a lista para Tema mediu 250 × 67, a opção 240 × 57 e o subtítulo 13/20. Para hora, três opções em 250 × 181. A largura depende do texto e fica entre 250 e 370. Com a letra a, o maior texto da referência mediu 508 px e o local 237. As listas mediram 370 e 309,73 px. O índice inclui rótulos locais como o início da semana e ignora valores, nomes de perfil e pastas.
  - **Teclado e acessibilidade.** As setas percorrem os resultados e passam pela posição sem seleção. Enter ou clique revela a opção. Tab com sugestão ativa limpa a consulta, e Esc fecha uma camada de cada vez. O campo mantém a digitação em 661 → 660 → 661 px. Nos dois temas, reproduzi os desvios da lupa e do X e a consulta mantida após clicar no título. Corrigi e medi outra vez. O AT-SPI no Linux e a árvore do Chromium passaram de um campo de texto sem sugestões a uma lista com a opção selecionada acompanhando as setas. Conferi a árvore, sem prova de fala. As duas execuções de acessibilidade com axe passaram.
  - **Revisão.** Os dois E2E adicionais detectaram o gravador inteiramente fora da área visível e o retorno à navegação vazia ao compactar. Ajustei a troca de largura e vinculei Atalho global e Personalizar aos rótulos visíveis. Em 680 × 480, 83 dos 85 termos levavam ao destino antes da correção. Depois de unificar os sinônimos, os 83 destinos distintos ficaram visíveis em cada idioma. Com a linha condicional de inicialização simulada em memória foram 84 de 84 nos dois idiomas. Nessa prova não houve chamadas aos oito comandos monitorados de configurações, atualizações, lembretes e backups. Repeti os 84 destinos nos dois idiomas com DejaVu Sans, Liberation Sans e Noto Sans conferidas no Chromium. Nos 504 casos, os rótulos ficaram visíveis e nenhum dos 12 comandos monitorados foi acionado. Reconferência independente sem bloqueio.
  - **Pacote.** Conferi versão, adição rápida, busca sem acento, detalhe, seleção, duplicação, desfazer e refazer em um perfil de demonstração. As cinco tarefas reapareceram com identificadores, hierarquia e ordem intactos e o desfazer ainda funcionou. A simulação de rede desligada no Chromium começou depois da abertura do processo e incluiu a recarga da interface após reabrir o pacote. O fluxo passou três vezes seguidas. Passaram 40 E2E focados. Antes e depois da etapa, as 132 combinações de 11 telas, seis tamanhos e dois temas coincidiram com a referência nas 384 caixas ou bordas selecionadas. A comparação mede posições e dimensões nos cenários da D3. O conteúdo de cada aplicativo varia.
  - **Bateria.** 5.860 testes de unidade e banco, 512 de 512 E2E e 2 de 2 de desempenho. Tipos, traduções, auditoria offline e pacote Linux aprovados. Com 10 mil tarefas, inicialização em 957 ms e busca em 10 ms. Quadro com 2 mil cartões em 52 ms.
- [x] Preparo da v0.37.0, commit `chore: preparo da release v0.37.0`. Versão, notas, links e capturas com dados de demonstração na tela virtual. M7 continua pendente. Bateria completa com 5.860 testes de unidade e banco, 512 de 512 E2E e 2 de 2 de desempenho. Conferi as oito capturas, a versão nos dois manifestos do npm e na tela de Atualizações, os cinco links de download e a arquitetura do pacote Debian. A matriz do pacote da v0.37.0 repetiu as 132 combinações e as 384 medidas da D3. Com 10 mil tarefas, inicialização em 946 ms e busca em 5 ms. Quadro com 2 mil cartões em 44 ms.
- [x] E135b, commit `style: centralizar as cores de filtros, preferências e produtividade (E135b)`. Na revisão do PR #44, a verificação das cores adicionadas desde a v0.32.0 falhou nos quatro componentes. Havia 18 declarações em hexadecimal e duas com o nome da cor. Centralizei os valores em `global.css`, reutilizei os já definidos e conferi as três declarações anteriores nos mesmos arquivos. A verificação passou com zero cores fixas nos quatro módulos.
  - **Comparação.** Com o pacote da v0.37.0, conferi Filtros e Etiquetas, Tema, sugestões de Configurações, Desktop e Produtividade nos dois modos e nas sete paletas. Os resumos de cores, bordas, preenchimentos, opacidade e sombras dos 9.212 elementos e seus pseudoelementos coincidiram nas 70 combinações. Os SHA-256 das 20 capturas das paletas padrão e Framboesa também coincidiram. Perfis sintéticos na tela virtual e comparação em memória. A matriz completa repetiu as 132 combinações e as 384 medidas selecionadas. Os quatro checks de `9c202b1` passaram antes do envio da correção.
  - **Bateria.** 5.860 testes de unidade e banco, 512 de 512 E2E e 2 de 2 de desempenho. Tipos, traduções, auditoria offline e pacote Linux aprovados. Com 10 mil tarefas, inicialização em 948 ms e busca em 25 ms. Quadro com 2 mil cartões em 51 ms.
- [x] R37, publicação da v0.37.0 em 15/12/2026. PR #44 com quatro verificações verdes. Merge `db424cc`, tag anotada e Build da main e da tag aprovados em Linux, Windows e macOS. Simulação seguida da publicação com 12 anexos. Os 11 de 11 arquivos baixados passaram em `sha256sum -c` e a lista é idêntica à local. Conferidos também os 12 resumos da API e os manifestos SHA-512. Os quatro checks do PR e do push também passaram em `f919e07`, após o E135b. As duas transferências do Build coincidiram. Envio sequencial em rascunho sem interrupções. Os cinco pacotes nos três manifestos passaram na conferência e a prova recusou 24 alterações em memória. A arquitetura, o módulo SQLite e as 10.075 entradas do ASAR de cada uma das quatro distribuições examinadas conferiram na simulação e após o download público. Os 12 anexos baixados da publicação coincidiram byte a byte com os da simulação. Os cinco links de download do README correspondem aos anexos publicados.
- [x] D4, commit `docs: medir interações e planejar a fase de fidelidade (D4)`. Em 15/12/2026 o mantenedor autorizou implementar, mesclar e publicar da v0.38.0 à v0.42.0 (U13). A main e o origin estavam em `f8b9023`. O Build da main passou, com a v0.37.0 pública e 12 anexos. Tipos, 5.860 testes de unidade e banco, traduções e auditoria offline passaram na base.
  - **Medições.** O MCP REA e as sondas observaram Hoje, Adição rápida, Mostrar, Painel e edição na linha. Dicas em cerca de 750 ms, ações compactas até 810 px e transição do cartão de 300 ms. Conferi os limites em 810 e 811 px e o Painel nas seis larguras e dois temas. No ReaDo empacotado faltavam as dicas com atalhos e a transição do cartão. A lista exibia quatro ações mesmo em 600 px. A [matriz da D4](PLANO-FIDELIDADE.md) registra medidas, limites e provas previstas. Nenhum dado da conta foi alterado. Cópia e imagem inicial removidas.
- [x] E136, commit `feat: exibir dicas de comandos e atalhos na navegação e nas tarefas (E136)`. Primeira etapa da v0.38.0, autorizada na U13. A U14 também autorizou medir Tabela e Calendário com retorno para Lista. Nas duas trocas, a opção marcada e a imagem do botão coincidiram com o estado inicial na primeira tentativa. Conferi a Lista de novo antes de encerrar a cópia. Medidas na [D4](PLANO-FIDELIDADE.md). Sem ação sobre tarefas. Imagem inicial e cópia removidas.
  - **Comparação.** Com ponteiro, a referência levou de 756 a 764 ms para abrir a dica e 103 ms para fechar. A v0.37.0 ainda não mostrava a dica com atalhos após 1.100 ms. O ReaDo usa 750 ms para abrir, troca direta e 100 ms para sair. Texto em 13, teclas em 12/16 e afastamento de 3 px. Mantive o Esc disponível para a janela aberta e para proteger o rascunho. A dica some com a tecla, mesmo onde a referência a mantinha.
  - **Testes e revisão.** Cinco casos falharam de início pela ausência da dica. A revisão identificou teclas de 18 px sem contraste, dicas atrás do menu e durante o arraste, e atraso incorreto após a saída do botão. Reproduzi e corrigi as três falhas. Teclas brancas de 16 px, nenhuma dica sob o menu ou durante F6 e espera integral após retirar o botão. Reconferência independente concluída. Oito casos em `e2e/fidelity.spec.ts` cobrem temas, fontes efetivas, relógio controlado, atalhos, Tab, idioma, janela sem foco, Q e arraste. A janela estreita no F6 é uma rede de proteção.
  - **Bateria.** 5.860 testes de unidade e banco nos cinco fusos, 520 de 520 E2E e 2 de 2 de desempenho. Tipos, traduções, auditoria offline e pacote Linux aprovados. Com 10 mil tarefas, inicialização em 969 ms e busca em 13 ms. Quadro com 2 mil cartões em 42 ms.
- [x] E137, commit `feat: ajustar ações compactas, menus e foco da lista (E137)`. Segunda etapa da v0.38.0 (U13).
  - **Comparação.** A v0.37.0 mostrava quatro ações mesmo em 600 px. O ReaDo agora acompanha a referência com duas até 810 px e quatro desde 811 px. Alvos de 24 com passo de 32. Os desenhos de edição, data e comentários mediram 16 × 16, 16 × 16 e 18 × 17 nos dois temas. No menu, o desenho de edição voltou a 16 × 16 na caixa de 24. Realce da linha em 238/238/238 ou 77/77/77. Botão da lateral em 102/102/102 ou 209/209/209. Mantive o texto de Adicionar com os tons de maior contraste sob o ponteiro. Os tons da referência sobre a cor de fundo da lateral dariam cerca de 3,59 e 4,49 para 1.
  - **Entrada vazia.** A ilustração própria ocupa 220 × 200 em y = 158, antes um ícone de 62 em y = 171. Título em y = 366, antes 247. Texto em 14/21 com largura máxima de 280 e botão de 32 com peso 600. Instruções do primeiro acesso preservadas. Em 72 combinações das seis larguras, dois temas, português e inglês com Noto Sans, DejaVu Sans e Liberation Sans, o desenho e o título mantiveram suas posições. O texto usa até 280 e pode ser mais curto, como em inglês com Liberation Sans. Conferi a fonte efetiva pelo Chromium.
  - **Provas.** Sete falhas iniciais no E137 por visibilidade, cores, geometria e falta de retorno do foco. A lista de 201 tarefas nasceu verde. A revisão independente encontrou mais três perdas de foco. Reproduzi a mudança de 811 para 810 com o painel aberto, C da tarefa principal para a filha e Enter seguido de C na filha. A terceira falhou três vezes após esperar o temporizador do foco. A linha guarda um alvo estável, o comentário acompanha o id e a janela guarda o foco anterior por abertura. As três repetições passaram e a revisão reconferiu. Doze casos novos em `fidelity.spec.ts` e prova de pixels do E128 ampliada. Ajustei os desenhos que haviam crescido para 18 × 18 e 20 × 18 na primeira tentativa.
  - **Movimento reduzido.** Na primeira bateria local, o E121 detectou a nova transição de Voltar. O Chromium manteve o efeito de cor de 300 ms já iniciado mesmo com duração calculada em 0 s. Comprovei também que os dois efeitos suspensos no botão sobreviviam à mudança. A preferência de movimento reduzido agora retira as propriedades de transição. O caso novo exige uma transição real antes da mudança e nenhuma após ela.
  - **Bateria.** 5.860 testes de unidade e banco nos cinco fusos, 532 de 532 E2E e 2 de 2 de desempenho. Tipos, traduções, auditoria offline e pacote Linux aprovados. Com 10 mil tarefas, inicialização em 951 ms e busca em 9 ms. Quadro com 2 mil cartões em 38 ms.
- [x] E137b, commit `test: aguardar o desbloqueio ao reenviar comentários (E137b)`. Correção local antes do preparo da v0.38.0. Sem mudança do aplicativo. A primeira bateria do preparo passou em 531 dos 532 E2E. Falhou o E121 que verifica a recuperação do comentário de tarefa depois de tentar fechar o painel durante o envio.
  - **Prova.** O rastreamento registrou Enter 4,8 ms depois da liberação da resposta simulada. Na tarefa, reproduzi o erro em 4 de 24 tentativas sem atraso artificial e em 12 de 27 com a resposta atrasada em 90 ms. Em uma falha, o Chromium informou o foco ao receber Enter aos 36 ms, com o campo bloqueado até os 125 ms. O banco continuou sem comentário. O projeto passou de início em 8 de 8 com atraso.
  - **Correção.** A prova espera `aria-busy` e `inert` mudarem, exige o botão habilitado e o rascunho em foco e pressiona Enter pelo teclado. A tarefa passou nas 24 tentativas sem atraso e nas 27 com atraso. O projeto passou nas oito com atraso. As duas contraprovas que retiram o foco antes da tecla falharam como previsto.
  - **Revisão independente.** A primeira contagem do interceptador cobria somente o envio simulado. Mantive no teste a consulta ao banco nas duas situações para conferir o único comentário depois de digitar o próximo rascunho. Dez de dez repetições no Playwright antes da consulta e dez de dez com a consulta, que nasceu verde. Reconferência sem pendência.
  - **Bateria.** 5.860 testes de unidade e banco nos cinco fusos, 532 de 532 E2E e 2 de 2 de desempenho. Tipos, traduções, auditoria offline e pacote Linux aprovados. Com 10 mil tarefas, inicialização em 973 ms e busca em 15 ms. Quadro com 2 mil cartões em 36 ms.
- [x] E137c, commit `fix: respeitar o movimento reduzido desde o primeiro quadro (E137c)`. O segundo preparo local da v0.38.0 passou em 531 dos 532 E2E. O E122 que esconde o ícone do Q e desloca o botão em 3 px encontrou uma variação antes de simular o desvio. O botão passou de 17 × 17 em (556, 262) para 28 × 28 em (447, 136).
  - **Prova.** Um observador na inserção do diálogo detectou em 12 de 12 aberturas do Q e 12 de 12 da busca a escala inicial de 60% com opacidade zero mesmo com movimento reduzido. A duração de 0,01 ms ainda aplicava o primeiro quadro. Sem a animação, nenhuma das 24 aberturas apresentou o problema. Os dois E2E novos nasceram vermelhos, com 348 px no lugar de 580 e 390 no lugar de 650.
  - **Correção.** Desativei as animações CSS sob a preferência de movimento reduzido. Conferi que o aplicativo não espera pelo evento de término das animações CSS. A contraprova de pixels do E122 permanece sem alteração. O pacote corrigido manteve 580 e 650 px, opacidade 1 e nenhuma animação em 24 de 24 aberturas. Os oito casos focados passaram e os dois novos com o E122 passaram em 15 de 15 repetições. Revisão independente sem pendência. O E121 continua conferindo o movimento normal.
  - **Bateria.** 5.860 testes de unidade e banco nos cinco fusos, 534 de 534 E2E e 2 de 2 de desempenho. Tipos, traduções, auditoria offline e pacote Linux aprovados. Com 10 mil tarefas, inicialização em 963 ms e busca em 12 ms. Quadro com 2 mil cartões em 43 ms.
- [x] Preparo da v0.38.0, commit `chore: preparo da release v0.38.0`. Versão, notas, links e capturas com dados sintéticos na tela virtual. M7 continua pendente. 5.860 testes de unidade e banco nos cinco fusos, 534 de 534 E2E e 2 de 2 de desempenho. Tipos, traduções, auditoria offline e pacote Linux aprovados. Com 10 mil tarefas, inicialização em 944 ms e busca em 13 ms. Quadro com 2 mil cartões em 42 ms. Conferi as oito capturas, a versão nos dois manifestos do npm, no pacote e na tela de Atualizações, os cinco links e a arquitetura do pacote Debian. Uma execução do preparo perdeu o servidor X ao importar a amostra do E119 e terminou sem relatório final. Repeti a bateria inteira na tela virtual. No AppImage e no Debian conferi as 10.075 entradas internas, o executável e o SQLite x64. Os 7.054 blocos do AppImage local conferiram e três alterações em memória foram recusadas.
- [x] R38, publicação da v0.38.0 em 15/12/2026. PR #46 com as quatro verificações verdes. Merge `916940c`, tag anotada e Builds da main e da tag aprovados em Linux, Windows e macOS. Simulação e nova transferência do Build com os três ZIPs validados pela origem, tamanho e SHA-256. As duas listas, as notas e os anexos coincidiram. Envio sequencial em rascunho com 12 resumos e notas conferidos antes da publicação. Após a publicação, os 12 arquivos baixados coincidiram com os da simulação. A lista local passou na comparação e os 11 de 11 SHA-256 conferiram. Cinco links de download do README e cinco pacotes nos três manifestos de atualização verificados. Cada um dos cinco pacotes teve 10.075 entradas internas conferidas, além do SQLite e do executável na arquitetura correta. Os quatro mapas cobriram 27.097 blocos. A verificação recusou 12 mudanças de bloco e 30 de manifesto em memória. A primeira leitura da API ainda não mostrava o rascunho. O primeiro anexo tinha URL temporária. Retomei o mesmo rascunho com validação do identificador e do endereço temporário, exigindo o endereço da tag para os anexos públicos. O roteiro em disco permaneceu intacto.
- [x] E138, commit `feat: preservar o cursor, a colagem e os rascunhos na criação de tarefas (E138)`. Na v0.38.0, 13 dos primeiros 15 casos falharam. A inclusão no tema claro e o cancelamento com negrito já passavam como rede. A seleção era ignorada ao juntar linhas e Tab pulava Adicionar no Q vazio. Com 1.808 caracteres e largura de 600 px, 178 px de texto ficaram abaixo da área visível.
  - **Correção.** A colagem usa a seleção e o histórico do editor, inclusive na janela global. O cursor acompanha a inserção, a altura do título chega a 200 px e o contador ocupa 24. O Q mede 536 ou 580 de largura por 298 nesse ensaio. No editor da lista com dois atalhos, 89 de altura nos seis tamanhos, com fundo escuro de canais 40 e borda em foco de 112. Mantive os limites da decisão 23.
  - **Revisão.** A troca de idioma desmontava os rascunhos, o corte podia separar links ou transformar texto formatado em prioridade e a criação em lote perdia a descrição. Reproduzi os achados e preservei a atualização de rótulos e o foco do E125. Dos 25 casos novos do Vitest nos cinco fusos, 20 ficaram vermelhos e cinco protegeram a divisão de caracteres já correta. O excedente vai inteiro para a descrição, com histórico independente em cada campo. A nova rodada cobriu também o título cheio e a posição após deslocar o sufixo. Revisão independente reconferida. Os 25 E2E novos e quatro provas anteriores passaram juntos.
  - **Bateria.** 5.885 testes de unidade e banco nos cinco fusos, 559 de 559 E2E e 2 de 2 de desempenho. Tipos, traduções, auditoria offline e pacote Linux aprovados. Com 10 mil tarefas, inicialização em 945 ms e busca em 8 ms. Quadro com 2 mil cartões em 40 ms.
- [x] E139, commit `feat: reunir a edição dos detalhes e proteger rascunhos de comentários e subtarefas (E139)`. Os 20 E2E iniciais e sete provas anteriores com novas verificações expuseram o recuo, o foco, a gravação prematura e o descarte silencioso. Para a descrição já preenchida, ajustei a amostra para iniciar com o valor na base e confirmei a falha de Tab. Nos dois temas, recuo de 16 até 750 px e de 48 a partir de 751 px, caixa de 132, campo de 50, rodapé com botões de 32. O botão recolhido passou de x = 54 para 86 na janela larga.
  - **Edição.** Título e descrição formam uma alteração, com Cancelar, Salvar, proteção contra conflito, histórico por campo e um único desfazer no banco. Tab mantém os dois em edição. O primeiro Esc do comentário vazio devolve o foco a Comentar. A segunda tecla fecha os detalhes. A primeira rodada corrigida passou em 25 de 27. A mudança programática de campo vinha sem destino no evento de saída. A troca para a filha ainda encontrava o diálogo de descarte sobre o painel. Corrigi e reconferi os dois caminhos.
  - **Revisão.** Reproduzi os nove casos apontados e os três complementares. Há proteção de alterações e anexos na navegação, inclusive por link ou durante uma gravação. Não há envio parcial com título vazio, cancelamento aparente de envio pendente nem histórico de comentário compartilhado entre pai e filha. Se outra janela remover o item, há recuperação de texto e restauração após desfazer, inclusive para a subtarefa durante uma colagem. Uma cópia com mais de 25.000 unidades é dividida em partes. As duas opções de colagem e o histórico continuam disponíveis após restaurar a tarefa.
  - **Prova.** Na ampliação de 36 para 64 casos, o E71 encontrou o texto ainda no campo e pressionou Esc 3 ms após o clique. Retive a resposta e confirmei que o seletor antigo encontrava o texto com zero itens publicados. O teste passou a aguardar o item e o esvaziamento do campo. Os 67 focados passaram juntos, incluindo os 32 novos. Revisão independente reconferida sem pendência material.
  - **Bateria.** 5.885 testes de unidade e banco nos cinco fusos, 591 de 591 E2E e 2 de 2 de desempenho. Tipos, traduções, auditoria offline e pacote Linux aprovados. Com 10 mil tarefas, inicialização em 940 ms e busca em 7 ms. Quadro com 2 mil cartões em 40 ms.
- [x] Preparo da v0.39.0, commit `chore: preparo da release v0.39.0`. Versão, notas, links e capturas com dados sintéticos na tela virtual. M7 continua pendente. 5.885 testes de unidade e banco nos cinco fusos, 591 de 591 E2E e 2 de 2 de desempenho. Tipos, traduções, auditoria offline e pacote Linux aprovados. Com 10 mil tarefas, inicialização em 970 ms e busca em 14 ms. Quadro com 2 mil cartões em 42 ms. Conferi as oito capturas, a versão nos dois manifestos do npm, no pacote e na tela de Atualizações, os cinco links e a arquitetura do pacote Debian. O AppImage e o Debian contêm as 10.075 entradas íntegras e usam SQLite x64. Os 7.050 blocos do AppImage local passaram na conferência. O verificador rejeitou três alterações em memória.
- [x] E139b, commit `fix: preservar o foco e a próxima edição durante o salvamento dos detalhes (E139b)`. O CI do PR #47 no Linux registrou 589 de 591 no envio e 587 de 591 no PR. A pedido do mantenedor, corrigi o teste do E138 e o foco após Salvar no E139 e no E120. C9 em 16/12/2026.
  - **Fontes.** Reproduzi 0, 2 e 3 px de rolagem com Noto Sans, DejaVu Sans e Liberation Sans nos dois temas. O primeiro caractere e o cursor começavam em 0 e mediam 22, 19 e 17 px. Quatro casos vermelhos e dois de proteção. A prova agora mede a seleção, o caractere e o cursor no campo, com o provedor real anotado pelo Chromium.
  - **Foco e gravação.** Com a resposta retida por 135 ms, a desativação do botão deixava o foco na página nos dois exemplos. Com resposta imediata o foco voltava ao título. Ao continuar a edição, a saída involuntária podia gravar a próxima descrição. Reproduzi por clique, teclado, digitação contínua e retorno ao campo. Manter Salvar em foco e bloquear reenvio passou em 17 de 18. A guarda de revisão impediu que uma saída antiga gravasse o novo texto. O retorno ao título respeita outra edição.
  - **Revisão.** Reproduzi a troca de tarefa após nova digitação e o desvio do foco com erro tardio na descrição e no comentário. A leitura do banco distinguiu digitação antes e depois do pedido de navegação. A validação pendente de título em branco também tirava o foco do comentário. Após corrigir a seleção do botão no teste, confirmei a falha de foco e protegi os dois caminhos de validação. Uma nova edição cancela a saída anterior. Provas de proteção incluem a recusa, o comentário e a gravação solicitada antes da navegação. Foram 33 de 33 nos casos focados, com 17 novos. Revisão independente reconferida sem pendência material.
  - **Bateria.** 5.885 testes de unidade e banco nos cinco fusos, 608 de 608 E2E e 2 de 2 de desempenho. Tipos, traduções, auditoria offline e pacote Linux aprovados. Com 10 mil tarefas, inicialização em 977 ms e busca em 11 ms. Quadro com 2 mil cartões em 40 ms. Conferi os dois pacotes Linux e os 7.047 blocos locais após a correção.
- [x] R39, publicação da v0.39.0 em 16/12/2026. PR #47 com as quatro verificações verdes. Merge `408aa05`, tag anotada e Builds da main e da tag aprovados em Linux, Windows e macOS. Simulação e nova transferência do Build com os três ZIPs validados pela origem, tamanho e SHA-256. As duas listas, as notas e os anexos coincidiram. Envio sequencial em rascunho com 12 resumos e notas conferidos antes da publicação. Após a publicação, os 12 arquivos baixados coincidiram com os da simulação. A lista local passou na comparação e os 11 de 11 SHA-256 conferiram. Cinco links de download do README e cinco pacotes nos três manifestos de atualização verificados. Cada um dos cinco pacotes teve 10.075 entradas internas conferidas, além do SQLite e do executável na arquitetura correta. Os quatro mapas cobriram 27.060 blocos. A verificação recusou 12 mudanças de bloco e 30 de manifesto em memória. O job da main passou com uma repetição automática do teste de Adicionar abaixo, em que o texto apareceu no editor e na tarefa. No pacote local, três execuções isoladas passaram. Na tag os 608 E2E passaram de primeira. A prova com IPC retido e a correção do seletor entram no E140.
- [x] E140, commit `feat: editar datas e ordenar tarefas na Tabela (E140)`. Cabeçalho de 33 para 37 px, linhas de 37 para 44, conclusão de 18 para 24 e texto de 13/20 nos dois temas e seis larguras. Data e Prazo acionáveis, ordenação nos três cabeçalhos, dois separadores com cancelamento, Detalhes segundo a ordem visível e foco preservado ao editar. Dez E2E vermelhos na base e cinco após a primeira implementação. A revisão encontrou perda de foco por filtro e grupo, vizinhos antigos em duas janelas, nomes de reabertura e ordenação por instante no limite do dia. Os casos reproduzidos e as duas redes passaram após as correções, com reconferência independente. No E11, o Build da main da v0.39.0 repetiu uma vez o cenário de Adicionar abaixo. O ensaio com resposta retida comprovou que o texto vinha do rascunho. O teste aguarda a linha salva e a limpeza do editor.
  - **Bateria.** 5.890 testes de unidade e banco nos cinco fusos, 625 de 625 E2E e 2 de 2 de desempenho. Tipos, traduções, auditoria offline e pacote Linux aprovados. Com 10 mil tarefas, inicialização em 1002 ms e busca em 6 ms. Quadro com 2 mil cartões em 47 ms.
- [x] E141, commit `feat: abrir e reagendar cartões no Painel e manter o foco ao arrastar (E141)`. Nos dois temas, preservei o cartão de 260 em (321, 190). Conclusão e Mais ações medem 24. A data, antes a 39 px da borda, começa a 35 e usa 12/18. Transição de borda, sombra e fundo de zero para 300 ms quando o sistema permite. O seletor de 252 e o menu de 286 devolvem o foco ao controle.
  - **Provas.** Dos 20 casos iniciais, 17 falharam no E140 e três eram redes para o foco após mover até a sétima seção, o arraste pela área livre e a resposta tardia com outro menu aberto. Na primeira correção, 19 passaram. Ao retirar a data do último cartão da coluna, o foco ia para o dia seguinte. Corrigi o retorno ao vizinho na mesma coluna. O Painel conserva a linha escolhida ao passar por uma coluna mais curta e preserva a ordem do projeto ao mudar o dia em Em breve.
  - **Revisão.** Mais nove falhas reproduzidas e uma rede para o clique iniciado na data e terminado no cartão. A barra vertical não grava o dia e o cabeçalho não aponta para um cartão escondido. T, Data e Mais ações conservam o alvo após mudar o dia, inclusive na posição 51. O anúncio e a escrita usam o mesmo destino, mesmo com dois eventos no mesmo quadro. Em duas provas, medi a indicação em trânsito. Depois de conferir o fim da transição, cobri também a 13ª linha e a volta à coluna de origem.
  - **Revisão complementar.** As duas mudanças de dia de uma subtarefa também perderam o foco ao entrar no cartão da tarefa principal e ao sair dele. A prova confere a tarefa aberta com Enter. Após mover para a coluna vizinha, a próxima seta vertical ainda podia rolar a lista de origem. O sensor mantém a rolagem horizontal do quadro e o ReaDo revela a posição na lista de destino. Na volta, a prova desconta o deslocamento do cartão que ocupa a vaga durante o arraste. A prova da barra mede a posição também antes da soltura.
  - **Redimensionamento.** Na bateria focada, o teste do anúncio iniciou o arraste antes de terminar o redimensionamento. Reproduzi o cancelamento com o evento de tamanho após Shift+Espaço em 8 de 18 tentativas e em nenhuma de 18 ao aguardar a tela. Com o ajuste da função de teste, 32 de 32 tentativas passaram. Os 88 focados passaram juntos. As quatro repetições da prova de rolagem da origem, duas em cada modo, passaram. Revisão independente reconferida sem pendências materiais.
  - **Bateria.** 5.890 testes de unidade e banco nos cinco fusos, 657 de 657 E2E e 2 de 2 de desempenho. Tipos, traduções, auditoria offline e pacote Linux aprovados. Com 10 mil tarefas, inicialização em 985 ms e busca em 16 ms. Quadro com 2 mil cartões em 66 ms.
- [x] Preparo da v0.40.0, commit `chore: preparo da release v0.40.0`. Versão, notas, links e capturas com dados sintéticos na tela virtual. M7 continua pendente. 5.890 testes de unidade e banco nos cinco fusos, 657 de 657 E2E e 2 de 2 de desempenho. Tipos, traduções, auditoria offline e pacote Linux aprovados. Com 10 mil tarefas, inicialização em 996 ms e busca em 9 ms. Quadro com 2 mil cartões em 52 ms. Conferi as oito capturas, a versão nos dois manifestos do npm, no pacote e na tela de Atualizações, os cinco links e a arquitetura do pacote Debian. O ASAR do Debian e o do AppImage têm 10.075 entradas internas íntegras em cada pacote. Os 7.048 blocos do mapa local conferiram e três alterações em memória foram rejeitadas.
- [x] E141b, commit `test: conferir a linha salva e separar cliques de redimensionamento e arraste (E141b)`. O CI do PR #48 passou nos quatro jobs. O Linux do envio teve duas repetições internas. Com a resposta retida em 145 ms, o seletor antigo encontrou um, dois e um elementos. O seletor da linha encontrou zero, um e um, com uma só tarefa nova no banco. A entrega do evento de tamanho após a abertura fechou o menu em 31 de 32 tentativas. Ao aguardar a nova janela, 32 de 32 passaram. Os 24 focados passaram. A primeira bateria parou com 656 de 657 E2E, na intermitência de subtarefas prevista no plano. Trace com o clique em até 49 ms após o arraste. Cinco cliques em até 49,5 ms foram interceptados. Em cinco com o intervalo do E111, os alvos receberam o clique e o painel mostrou a árvore. A prova de subtarefas passou nas três execuções isoladas antes do ajuste e nas três depois. Repeti os sete comandos. Revisão independente sem pendência material. Sem alteração no aplicativo.
  - **Bateria.** 5.890 testes de unidade e banco nos cinco fusos, 657 de 657 E2E e 2 de 2 de desempenho. Tipos, traduções, auditoria offline e pacote Linux aprovados. Com 10 mil tarefas, inicialização em 945 ms e busca em 16 ms. Quadro com 2 mil cartões em 52 ms.
- [x] R40, publicação da v0.40.0 em 16/12/2026. PR #48 com as quatro verificações verdes. Merge `ffddbc4`, tag anotada e Builds da main e da tag aprovados em Linux, Windows e macOS. Simulação e nova transferência do Build com os três ZIPs validados pela origem, tamanho e SHA-256. As duas listas, as notas e os anexos coincidiram. Envio sequencial em rascunho com 12 resumos e notas conferidos antes da publicação. Após a publicação, os 12 arquivos baixados coincidiram com os da simulação. A lista local passou na comparação e os 11 de 11 SHA-256 conferiram. Cinco links de download do README e cinco pacotes nos três manifestos de atualização verificados. Cada um dos cinco pacotes teve 10.075 entradas internas conferidas, além do SQLite e do executável na arquitetura correta. Os quatro mapas cobriram 27.077 blocos. A verificação recusou 12 mudanças de bloco e 30 de manifesto em memória. Nos dois jobs Linux do CI de `fa8024e` e nos dois Builds, os 657 E2E passaram de primeira. Os nove E2E do Windows passaram no Build da tag.
- [x] E142, commit `feat: alinhar a semana e ajustar a duração de tarefas simultâneas (E142)`. A barra, a grade e as horas começam em y = 133, 169 e 222 nas seis larguras e nos dois temas. Hora com 68 px, rótulos 12/20, 1.632 px por dia. A faixa de dia inteiro tem rolagem própria. Intervalos simultâneos ficam lado a lado, com alças independentes, inclusive com 30 blocos em 751 px. A duração aceita arraste, setas, Home, End e confirmação por Enter. Esc e saída cancelam sem gravar. Vinte casos de unidade e os dez E2E iniciais falharam antes da correção. Na revisão, reproduzi e corrigi mais nove casos de prévia, foco, visibilidade e limite de destino. Revisão independente encerrada sem achados pendentes.
  - **Bateria.** 5.910 testes de unidade e banco nos cinco fusos, 676 de 676 E2E e 2 de 2 de desempenho. Tipos, traduções, auditoria offline e pacote Linux aprovados. Com 10 mil tarefas, inicialização em 956 ms e busca em 5 ms. Quadro com 2 mil cartões em 51 ms.
- [x] E143, commit `fix: manter a hora e o fim da repetição ao reagendar no Calendário (E143)`. O dia de destino conserva a hora civil até os milissegundos. O marcador, o leitor de tela e a gravação consideram o fuso do app e a última posição do ponteiro. O limite inclusivo vale na criação, na edição e em lote. Uma regra incompatível no JSON importado mantém a data exata com aviso. A troca de visão cancela o gesto e a janela atrasada recebe o conflito de edição. Provas em America/Sao_Paulo, Pacific/Kiritimati e na transição de America/New_York. Cinquenta casos novos de unidade e banco e 19 E2E falharam antes dos respectivos ajustes. Conferi 59 testes do Calendário e 88 do Painel, com revisão independente. A primeira bateria parou no seletor do axe nos dois temas. A prova passou a conferir o nome e a descrição do botão. Repeti a bateria inteira.
  - **Bateria.** 5.960 testes de unidade e banco nos cinco fusos, 695 de 695 E2E e 2 de 2 de desempenho. Tipos, traduções, auditoria offline e pacote Linux aprovados. Com 10 mil tarefas, inicialização em 967 ms e busca em 15 ms. Quadro com 2 mil cartões em 59 ms.
- [x] Preparo da v0.41.0, commit `chore: preparo da release v0.41.0`. Versão, notas, links e capturas com dados sintéticos na tela virtual. M7 continua pendente. 5.960 testes de unidade e banco nos cinco fusos, 695 de 695 E2E e 2 de 2 de desempenho. Tipos, traduções, auditoria offline e pacote Linux aprovados. Com 10 mil tarefas, inicialização em 966 ms e busca em 7 ms. Quadro com 2 mil cartões em 51 ms. Conferi as oito capturas, a versão nos dois manifestos do npm, no pacote e na tela de Atualizações, os cinco links e a arquitetura do pacote Debian. No AppImage local, os 7.054 blocos passaram na comparação. O pacote Debian e o AppImage tinham 10.075 entradas internas íntegras cada um e o SQLite para Linux x64.
- [x] R41, publicação da v0.41.0 em 16/12/2026. PR #49 com as quatro verificações verdes. Merge `e73ee9a`, tag anotada e Builds da main e da tag aprovados em Linux, Windows e macOS. Simulação e nova transferência do Build com os três ZIPs validados pela origem, tamanho e SHA-256. As duas listas, as notas e os anexos coincidiram. Envio sequencial em rascunho com 12 resumos e notas conferidos antes da publicação. Após a publicação, os 12 arquivos baixados coincidiram com os da simulação. A lista local passou na comparação e os 11 de 11 SHA-256 conferiram. Cinco links de download do README e cinco pacotes nos três manifestos de atualização verificados. Cada um dos cinco pacotes teve 10.075 entradas internas conferidas, além do SQLite e do executável na arquitetura correta. Os quatro mapas cobriram 27.064 blocos. A verificação recusou 12 mudanças de bloco e 30 de manifesto em memória. O Debian público completou as 336 combinações da prévia do E145.
- [x] E144, commit `build: empacotar o SQLite por destino e testar a atualização no Windows (E144)`. O pacote Linux passou de oito módulos nativos para um. A validação detectou o módulo alterado e um filtro que incluía 585 arquivos a mais. O filtro corrigido passou em seis destinos e os dois formatos Linux voltaram a ter 10.075 entradas internas. A revisão e o ensaio local confirmaram dados nas seis tabelas do perfil sintético. A instalação real da U15 fica para o CI da v0.42.0 e o Build da tag.
  - **Bateria.** 5.960 testes de unidade e banco nos cinco fusos, 695 de 695 E2E e 2 de 2 de desempenho. Tipos, traduções, auditoria offline e pacote Linux aprovados. Com 10 mil tarefas, inicialização em 951 ms e busca em 10 ms. Quadro com 2 mil cartões em 50 ms. Oito testes de empacotamento aprovados antes do Vitest.
- [x] E145, commit `test: conferir fontes, escalas de exibição e memória da aplicação (E145)`. A matriz do Chromium cobre 336 combinações. Os pacotes Debian publicados completaram 0, 8, 8, 12 e 14 dos 14 cenários da v0.37.0 à v0.41.0. O teste da v0.41.0 nasceu verde como rede de proteção. A revisão expôs um tema ignorado e uma base truncada. As novas verificações detectaram as duas falhas e o pacote atual passou nas 336 combinações. Registrei a fonte efetiva das amostras e a comparação de abertura, memória e tamanho dos pacotes no plano da fase.
  - **Bateria.** 5.960 testes de unidade e banco nos cinco fusos, 709 de 709 E2E e 2 de 2 de desempenho. Tipos, traduções, auditoria offline e pacote Linux aprovados. Com 10 mil tarefas, inicialização em 963 ms e busca em 14 ms. Quadro com 2 mil cartões em 52 ms. Oito provas de empacotamento e um ensaio de memória com cinco aberturas também passaram.
- [x] Preparo da v0.42.0, commit `chore: preparo da release v0.42.0`. Versão, notas, links e capturas com dados sintéticos na tela virtual. M7 continua pendente. 5.960 testes de unidade e banco nos cinco fusos, 709 de 709 E2E e 2 de 2 de desempenho. Tipos, traduções, auditoria offline e pacote Linux aprovados. Com 10 mil tarefas, inicialização em 1064 ms e busca em 5 ms. Quadro com 2 mil cartões em 52 ms. Conferi as oito capturas, a versão nos dois manifestos do npm, no pacote e na tela de Atualizações, os cinco links e a arquitetura do pacote Debian. As oito verificações do módulo SQLite, o mapa de 6.696 blocos do AppImage e as 10.075 entradas internas de cada pacote Linux passaram. Um único módulo nativo por pacote. O ensaio opcional de cinco aberturas confirmou as 10 mil tarefas, das quais 4 mil na Entrada. Medianas de 1.015 ms para abrir e 437,1 MiB de PSS.
- [x] R42, publicação da v0.42.0 em 16/12/2026. PR #50 com as quatro verificações verdes. Merge `5bae4d9`, tag anotada e Builds da main e da tag aprovados em Linux, Windows e macOS. Simulação e nova transferência do Build com os três ZIPs validados pela origem, tamanho e SHA-256. As duas listas, as notas e os anexos coincidiram. Envio sequencial em rascunho com 12 resumos e notas conferidos antes da publicação. Após a publicação, os 12 arquivos baixados coincidiram com os da simulação. A lista local passou na comparação e os 11 de 11 SHA-256 conferiram. Cinco links de download do README e cinco pacotes nos três manifestos de atualização verificados. Cada um dos cinco pacotes teve 10.075 entradas internas conferidas, além do SQLite e do executável na arquitetura correta. Os quatro mapas cobriram 25.733 blocos. A verificação recusou 12 mudanças de bloco e 30 de manifesto em memória. Os três ensaios no Windows descartável da U15 confirmaram a atualização da v0.41.0 para a v0.42.0 com as seis tabelas preservadas. A matriz no Debian publicado completou as 336 combinações. Com 10 mil tarefas, a mediana de cinco aberturas foi de 933 ms e o PSS total foi de 436,2 MiB.
- [x] D5, commit `docs: medir os seletores e planejar as interações (D5)`. Referência de data, hora, término, duração, repetição, lembretes e Mostrar. Registrei as medidas, o escopo e as autorizações da v0.43.0 à v0.47.0. 5.960 testes de unidade e banco nos cinco fusos, 709 de 709 E2E e 2 de 2 de desempenho. Tipos, traduções, auditoria offline e pacote Linux aprovados. Com 10 mil tarefas, inicialização em 968 ms e busca em 6 ms. Quadro com 2 mil cartões em 56 ms. As oito verificações de empacotamento também passaram.
- [x] E146, commit `feat: integrar hora, término e duração no seletor de data (E146)`. O calendário rola entre meses e mantém as datas anteriores acessíveis. A edição de hora, término e duração passa pelo mesmo rascunho na criação e na edição, com hora flutuante, fuso informativo e um passo de Desfazer. Colagem, navegação, limites da série, horário de verão, foco, idioma e conflitos entre janelas cobertos. A caixa de cinco atalhos passou de 252 × 525 para 252 × 555. Hora mede 306 × 159 e chega a 306 × 216 com a indicação de fuso. A revisão independente encontrou casos de datas legadas, foco ao rolar, fim de série, mudança de idioma e concorrência. As contraprovas e a reconferência passaram.
  - **Bateria.** 6.010 testes de unidade e banco nos cinco fusos, 731 de 731 E2E e 2 de 2 de desempenho. Tipos, traduções, auditoria offline e pacote Linux aprovados. Com 10 mil tarefas, inicialização em 985 ms e busca em 11 ms. Quadro com 2 mil cartões em 55 ms. As oito verificações de empacotamento também passaram.
- [x] E147, commit `feat: personalizar a repetição e integrar lembretes à criação (E147)`. Repetir abre seis ações em 282 × 206 e o editor passou de 330 × 388 para 480 × 403 ou 480 × 355 em janela curta. O Q aceita lembretes por data e antecedência, em 284 × 292 ou 284 × 215. A criação e a colagem preservam o rascunho quando há erro e gravam tarefas e avisos juntos, com Desfazer e Refazer. A revisão independente levou a provas de repetição, colagem, fuso, conflito, espera da resposta e não repetição de avisos já entregues. Os achados foram reconferidos.
  - **Bateria.** 6.070 testes de unidade e banco nos cinco fusos, 759 de 759 E2E e 2 de 2 de desempenho. Tipos, traduções, auditoria offline e pacote Linux aprovados. Com 10 mil tarefas, inicialização em 1.002 ms e busca em 11 ms. Quadro com 2 mil cartões em 52 ms. As oito verificações de empacotamento também passaram.
- [x] Preparo da v0.43.0, commit `chore: preparo da release v0.43.0`. Versão, notas, links e capturas com dados sintéticos na tela virtual. M7 continua pendente. 6.070 testes de unidade e banco nos cinco fusos, 759 de 759 E2E e 2 de 2 de desempenho. Tipos, traduções, auditoria offline e pacote Linux aprovados. Com 10 mil tarefas, inicialização em 944 ms e busca em 11 ms. Quadro com 2 mil cartões em 52 ms. Conferi as oito capturas, a versão nos dois manifestos do npm, no pacote e na tela de Atualizações, os cinco links e a arquitetura do pacote Debian. As oito provas de empacotamento passaram. Conferi 10.075 entradas em cada pacote Linux e 6.700 blocos do AppImage.
- [x] R43, publicação da v0.43.0 em 17/12/2026. PR #52 com as quatro verificações verdes. Merge `693bfad`, tag anotada e Builds da main e da tag aprovados em Linux, Windows e macOS. Simulação e nova transferência do Build com os três ZIPs validados pela origem, tamanho e SHA-256. As duas listas, as notas e os anexos coincidiram. Envio sequencial em rascunho com 12 resumos e notas conferidos antes da publicação. Após a publicação, os 12 arquivos baixados coincidiram com os da simulação. A lista local passou na comparação e os 11 de 11 SHA-256 conferiram. Cinco links de download do README e cinco pacotes nos três manifestos de atualização verificados. Cada um dos cinco pacotes teve 10.075 entradas internas conferidas, além do SQLite e do executável na arquitetura correta. Os quatro mapas cobriram 25.725 blocos. A verificação recusou 12 mudanças de bloco e 30 de manifesto em memória. No Linux, 6.070 testes de unidade e banco, 759 E2E e 2 de desempenho tanto na tag quanto na main. Os E2E levaram 22,3 e 22,7 minutos. Na conferência posterior do Debian público, as cinco aberturas com 10 mil tarefas tiveram mediana de 924 ms, PSS de 451.526 KiB e RSS de 744.932 KiB. Os 14 cenários do E145 passaram nas seis larguras e quatro escalas emuladas.
- [x] E148, commit `feat: alinhar Mostrar e preservar as opções de cada visualização (E148)`. Mostrar reúne os quatro modos na mesma linha e usa listas acessíveis com navegação por tecla e pesquisa de etiquetas. As escolhas aguardam a gravação anterior, inclusive ao trocar de projeto. A confirmação da redefinição depende da persistência, com gravação conjunta do modo e do filtro no SQLite. A fila sobrevive à saída da tela. Outras janelas conservam escolhas independentes. Uma alteração conflitante avisa sem substituir o valor recente. O calendário inclui as tarefas sem data no filtro.
  - **Bateria.** 6.120 testes de unidade e banco nos cinco fusos, 788 de 788 E2E e 2 de 2 de desempenho. Tipos, traduções, auditoria offline e pacote Linux aprovados. Com 10 mil tarefas, inicialização em 982 ms e busca em 11 ms. Quadro com 2 mil cartões em 51 ms. As oito verificações de empacotamento também passaram.
- [x] E149, commit `feat: escolher projetos, etiquetas e prioridades sem perder o destino (E149)`. A Adição rápida guarda os identificadores dos projetos e seções escolhidos e deixa os seletores em cima do rodapé. A prioridade, as etiquetas e os destinos respondem a teclado e ponteiro. Mover para preserva o item de origem ao cancelar. A edição de etiquetas ordena as gravações. O banco valida projeto, seção, etiqueta e limite de 100 nas operações interativas, inclusive nas colagens e nos lotes. A transferência de seção e o aviso de colagem conferem a operação que lhes deu origem. A janela global recebe novos destinos mesmo oculta.
  - **Bateria.** 6.390 testes de unidade e banco nos cinco fusos, 843 de 843 E2E e 2 de 2 de desempenho. Tipos, traduções, auditoria offline e pacote Linux aprovados. Com 10 mil tarefas, inicialização em 963 ms e busca em 14 ms. Quadro com 2 mil cartões em 50 ms. As oito verificações de empacotamento também passaram.
- [x] Preparo da v0.44.0, commit `chore: preparo da release v0.44.0`. Versão, notas, links e capturas com dados sintéticos na tela virtual. M7 continua pendente. 6.390 testes de unidade e banco nos cinco fusos, 843 de 843 E2E e 2 de 2 de desempenho. Tipos, traduções, auditoria offline e pacote Linux aprovados. Com 10 mil tarefas, inicialização em 1019 ms e busca em 20 ms. Quadro com 2 mil cartões em 56 ms. Conferi as oito capturas, a versão nos dois manifestos do npm, no pacote e na tela de Atualizações, os cinco links e a arquitetura do pacote Debian. AppImage e Debian com 10.075 entradas internas íntegras cada um. O mapa do AppImage passou em 6.703 blocos e recusou as três alterações em memória.
- [x] R44, publicação da v0.44.0 em 17/12/2026. PR #53 com as quatro verificações verdes. Merge `f02c4f4`, tag anotada e Builds da main e da tag aprovados em Linux, Windows e macOS. Simulação e nova transferência do Build com os três ZIPs validados pela origem, tamanho e SHA-256. As duas listas, as notas e os anexos coincidiram. Envio sequencial em rascunho com 12 resumos e notas conferidos antes da publicação. Após a publicação, os 12 arquivos baixados coincidiram com os da simulação. A lista local passou na comparação e os 11 de 11 SHA-256 conferiram. Cinco links de download do README e cinco pacotes nos três manifestos de atualização verificados. Cada um dos cinco pacotes teve 10.075 entradas internas conferidas, além do SQLite e do executável na arquitetura correta. Os quatro mapas cobriram 25.764 blocos. A verificação recusou 12 mudanças de bloco e 30 de manifesto em memória. No Linux, 6.390 testes de unidade e banco, 843 E2E e 2 de desempenho tanto na tag quanto na main. Os E2E levaram 29,4 e 28,6 minutos. O Build da tag passou nos 843 E2E de primeira. No da main, o E70 passou na repetição automática. A falha ocorreu ao limpar o perfil sintético, com o código ENOTEMPTY após o encerramento das janelas. Três execuções isoladas no pacote local passaram. No Debian público, as cinco aberturas com 10 mil tarefas tiveram mediana de 916 ms, PSS de 454.099 KiB e RSS de 746.804 KiB. Os 14 cenários do E145 passaram nas seis larguras e quatro escalas emuladas.
- [x] E150, commit `feat: navegar pelas semanas do mês e preservar o dia no calendário (E150)`. A altura da grade mensal acompanha a janela. A rolagem avança em semanas e conserva a prévia do arraste mesmo quando o cartão sai da tela. Sem data permite percorrer mais de 30 tarefas. Mostrar alterna o período e as ocorrências futuras. O destino do Shift+G fica visível, inclusive fora da semana atual. A Entrada exclui as tarefas dos projetos. A navegação ignora datas impossíveis e mantém o foco visível em janelas baixas. Os limites de ano e a hora civil valem também para os gestos e o foco.
  - **Bateria.** 6.420 testes de unidade e banco nos cinco fusos, 873 de 873 E2E e 2 de 2 de desempenho. Tipos, traduções, auditoria offline e pacote Linux aprovados. Com 10 mil tarefas, inicialização em 941 ms e busca em 5 ms. Quadro com 2 mil cartões em 54 ms. As oito verificações de empacotamento também passaram.
- [x] E151, commit `feat: navegar em Em breve e reagendar sem perder alterações de outra janela (E151)`. Em breve separa a semana exibida da escolha do dia. O seletor permite rolar pelos meses. Os dias vazios são carregados em páginas, inclusive ao voltar. Reagendar conserva o conjunto original, rejeita alterações de data em outra janela e mantém o seletor em caso de erro. Os rascunhos permanecem na página mesmo após rolar. As concluídas ficam fora de Reagendar e Adiar. O arraste lê a posição final do ponteiro e cancela sobre a faixa fixa ou ao abrir uma busca. A ordem do dia e o destino da barra lateral conferem os valores originais. Corrigidos o contraste dos dias e os limites da virada de ano. Na virada do dia, o editor, o recolhimento e a seleção continuam ligados à data original.
  - **Bateria.** 6.520 testes de unidade e banco nos cinco fusos, 907 de 907 E2E e 2 de 2 de desempenho. Tipos, traduções, auditoria offline e pacote Linux aprovados. Com 10 mil tarefas, inicialização em 1005 ms e busca em 12 ms. Quadro com 2 mil cartões em 43 ms. As oito verificações de empacotamento também passaram.
- [x] Preparo da v0.45.0, commit `chore: preparo da release v0.45.0`. Versão, notas, links e capturas com dados sintéticos na tela virtual. M7 continua pendente. 6.520 testes de unidade e banco nos cinco fusos, 907 de 907 E2E e 2 de 2 de desempenho. Tipos, traduções, auditoria offline e pacote Linux aprovados. Com 10 mil tarefas, inicialização em 987 ms e busca em 7 ms. Quadro com 2 mil cartões em 54 ms. Conferi as oito capturas, a versão nos dois manifestos do npm, no pacote e na tela de Atualizações, os cinco links e a arquitetura do pacote Debian. AppImage e Debian com 10.075 entradas internas íntegras cada um. O mapa do AppImage passou em 6.699 blocos e recusou as três alterações em memória.
- [x] R45, publicação da v0.45.0 em 17/12/2026. PR #54 com as quatro verificações verdes. Merge `434c1a1`, tag anotada e Builds da main e da tag aprovados em Linux, Windows e macOS. Simulação e nova transferência do Build com os três ZIPs validados pela origem, tamanho e SHA-256. As duas listas, as notas e os anexos coincidiram. Envio sequencial em rascunho com 12 resumos e notas conferidos antes da publicação. Após a publicação, os 12 arquivos baixados coincidiram com os da simulação. A lista local passou na comparação e os 11 de 11 SHA-256 conferiram. Cinco links de download do README e cinco pacotes nos três manifestos de atualização verificados. Cada um dos cinco pacotes teve 10.075 entradas internas conferidas, além do SQLite e do executável na arquitetura correta. Os quatro mapas cobriram 25.707 blocos. A verificação recusou 12 mudanças de bloco e 30 de manifesto em memória. Nos Builds de tag e main, 6.520 testes de unidade e banco em cada um dos três sistemas. No Linux, 907 E2E em 28,4 e 23,2 minutos, respectivamente, e 2 de desempenho em ambas as execuções. A tag passou nos 9 E2E do Windows. No Debian público, as cinco aberturas com 10 mil tarefas tiveram mediana de 943 ms, PSS de 455.731 KiB e RSS de 748.252 KiB. Os 14 cenários do E145 passaram nas seis larguras e quatro escalas emuladas.
- [x] E152, commit `feat: paginar as conclusões e proteger os filtros e o arquivo entre janelas (E152)`. Concluídas e Relatórios ganharam filtros de projeto e período, paginação com desempate e repetição da consulta se houver falha. A exportação inclui as páginas ainda fechadas, conserva o filtro da consulta e identifica o destino dos comentários. Corrigidos o link da Entrada, a meia-noite após a mudança de hora, a chegada de páginas antigas e a associação de Desfazer ao passo de exclusão. A busca em Arquivados acompanha as restaurações em outra janela. Restaurar uma subtarefa separadamente também protege seus descendentes da exclusão da tarefa principal arquivada. A restauração ignora descendentes já excluídos e recusa seções de projetos arquivados. Ações antigas não ocultam itens já recuperados. Datas inválidas de backups legados ficam visíveis na lista sem filtro. A consulta recomeça quando a ocorrência legada que servia de referência some ou muda.
  - **Bateria.** 6.635 testes de unidade e banco nos cinco fusos, 937 de 937 E2E e 2 de 2 de desempenho. Tipos, traduções, auditoria offline e pacote Linux aprovados. Com 10 mil tarefas, inicialização em 976 ms e busca em 5 ms. Quadro com 2 mil cartões em 56 ms. As oito verificações de empacotamento também passaram.
- [x] E153, commit `feat: integrar modelos e comentários e preservar alterações entre janelas (E153)`. A conversa da Entrada, de projetos e de tarefas acompanha o histórico e as edições em outras janelas. A gravação valida o destino e a versão lida, incluindo anexos. O registro de atividade omite o texto. Modelos reúne a busca, o uso e a importação local. Desfazer se prende à exclusão confirmada e as preferências preservam a ordem das escolhas. A mudança de idioma mantém a navegação atual. O seletor de CSV passou a rodar antes da transação. Corrigida a mensagem de erro depois da criação e o vínculo do aviso ao passo efetivo da importação. Respostas atrasadas não reintroduzem comentários excluídos nem duplicam modelos. A versão lida protege também a exclusão pelo editor e permite encurtar comentários longos importados. A fila guarda as operações pendentes entre aberturas e o backup manual confere o destino.
  - **Bateria.** 6.705 testes de unidade e banco nos cinco fusos, 991 de 991 E2E e 2 de 2 de desempenho. Tipos, traduções, auditoria offline e pacote Linux aprovados. Com 10 mil tarefas, inicialização em 1015 ms e busca em 8 ms. Quadro com 2 mil cartões em 40 ms. As oito verificações de empacotamento também passaram.
- [x] Preparo da v0.46.0, commit `chore: preparo da release v0.46.0`. Versão, notas, links e capturas com dados sintéticos na tela virtual. M7 continua pendente. 6.705 testes de unidade e banco nos cinco fusos, 991 de 991 E2E e 2 de 2 de desempenho. Tipos, traduções, auditoria offline e pacote Linux aprovados. Com 10 mil tarefas, inicialização em 997 ms e busca em 12 ms. Quadro com 2 mil cartões em 53 ms. Conferi as oito capturas, a versão nos dois manifestos do npm, no pacote e na tela de Atualizações, os cinco links e a arquitetura do pacote Debian. AppImage e Debian com 10.075 entradas internas íntegras cada um. O mapa do AppImage passou em 6.705 blocos e recusou as três alterações em memória.
- [x] E153b, commit `test: aguardar o reenvio da criação por modelo (E153b)`. O CI do PR #55 passou nas quatro verificações do preparo. O cenário de reenvio por modelo usou uma repetição automática no Linux do PR. Na reprodução com a resposta atrasada, o foco ainda estava no campo desabilitado. O Enter chegou aos 47 ms e o campo foi reabilitado aos 196 ms. A prova aguarda a edição e também confere o total de projetos gravados. Foram 33 aprovações com a resposta atrasada e três no executável local após a mudança. Um segundo projeto criado na contraprova foi detectado. Revisão independente aprovada. Sem alteração no aplicativo.
  - **Bateria.** 6.705 testes de unidade e banco nos cinco fusos, 991 de 991 E2E e 2 de 2 de desempenho. Tipos, traduções, auditoria offline e pacote Linux aprovados. Com 10 mil tarefas, inicialização em 984 ms e busca em 6 ms. Quadro com 2 mil cartões em 52 ms. As oito verificações de empacotamento também passaram.
- [x] R46, publicação da v0.46.0 em 17/12/2026. PR #55 com as quatro verificações verdes. Merge `2a74588`, tag anotada e Builds da main e da tag aprovados em Linux, Windows e macOS. Simulação e nova transferência do Build com os três ZIPs validados pela origem, tamanho e SHA-256. As duas listas, as notas e os anexos coincidiram. Envio sequencial em rascunho com 12 resumos e notas conferidos antes da publicação. Após a publicação, os 12 arquivos baixados coincidiram com os da simulação. A lista local passou na comparação e os 11 de 11 SHA-256 conferiram. Cinco links de download do README e cinco pacotes nos três manifestos de atualização verificados. Cada um dos cinco pacotes teve 10.075 entradas internas conferidas, além do SQLite e do executável na arquitetura correta. Os quatro mapas cobriram 25.746 blocos. A verificação recusou 12 mudanças de bloco e 30 de manifesto em memória. Os quatro jobs do CI passaram no E153b `80efd40`. No Linux, os 991 cenários de interface passaram sem repetição no envio e no PR, em 29,7 e 25,6 minutos. Na tag e na main foram 6.705 testes de unidade e banco, 991 E2E e 2 de desempenho. Os E2E levaram 24,6 e 25,6 minutos. Os nove cenários adicionais do Windows passaram na tag. No Debian público, as cinco aberturas com 10 mil tarefas tiveram mediana de 924 ms, PSS de 448.054 KiB e RSS de 746.084 KiB. Os 14 cenários do E145 passaram nas seis larguras e quatro escalas emuladas. Com 25 mil tarefas e as mesmas 4 mil na Entrada, as medianas foram de 1.144 ms de abertura, PSS de 541.189 KiB e RSS de 839.220 KiB.
- [x] E154, commit `feat: ajustar a Adição rápida e preservar janelas e atalhos do desktop (E154)`. Medi os pixels, o texto e o movimento da Adição rápida nos dois temas. Uma contraprova oculta a seta sem mover o botão. A prova de Tema considera a quebra da dica em quatro famílias de fonte. Na janela global, alinhei a descrição ao título e compartilhei os botões do Q. A prévia rola separadamente. Esc oculta o rascunho enquanto o app continua aberto. O erro ao salvar fica junto do texto e recebe foco por Tab. Trocar de aplicativo conserva a última janela sem bandeja, inclusive durante o envio. A restauração considera a área útil dos monitores e adia a maximização ao iniciar oculto. Configurações acompanha as escolhas da bandeja. A pausa dos atalhos respeita as gravações das outras janelas. A tecla de zoom chega ao gravador e cada recusa fica na janela que tentou a alteração. O menu e a ajuda acompanham o registro efetivo. Mantive as provas com 10 mil tarefas e acrescentei as de 25 mil ao desempenho e à medição de memória.
  - **Bateria.** 6.790 testes de unidade e banco nos cinco fusos, 1039 de 1039 E2E e 3 de 3 de desempenho. Tipos, traduções, auditoria offline e pacote Linux aprovados. Com 10 mil tarefas, inicialização em 983 ms e busca em 4 ms. Quadro com 2 mil cartões em 53 ms. As oito verificações de empacotamento também passaram. Com 25 mil tarefas, abertura em 1206 ms, leitura inicial dos dados em 193 ms e troca de busca em 16 ms. A primeira tela tinha 140 linhas e 6762 nós no DOM.
- [x] E155, commit `test: conferir o banco e os pacotes na atualização do Windows (E155)`. O CI da branch e do PR e o Build da tag reservam o ensaio da v0.46.0 para a v0.47.0 a ambientes Windows descartáveis do GitHub. As verificações passaram a cobrir o Registro antes e depois das instalações, os dois pacotes, o esquema 25, a integridade, as chaves estrangeiras e os dados lidos do banco e das exportações. O ensaio exige as sete tarefas e as contagens das demais tabelas da amostra. Os testes locais usam bases sintéticas. O teste de recusa a um banco mais novo passou a conferir os bytes e a liberar o próprio perfil após a execução, conforme U20.
  - **Bateria.** 6.790 testes de unidade e banco nos cinco fusos, 1039 de 1039 E2E e 3 de 3 de desempenho. Tipos, traduções, auditoria offline e pacote Linux aprovados. Com 10 mil tarefas, inicialização em 999 ms e busca em 12 ms. Quadro com 2 mil cartões em 43 ms. As 20 verificações de empacotamento, perfil e Registro também passaram. Com 25 mil tarefas, abertura em 1202 ms, leitura inicial dos dados em 192 ms e troca de busca em 15 ms. A primeira tela tinha 140 linhas e 6762 nós no DOM.
- [x] Preparo da v0.47.0, commit `chore: preparo da release v0.47.0`. Versão, notas, links e capturas com dados sintéticos na tela virtual. M7 continua pendente. 6.790 testes de unidade e banco nos cinco fusos, 1039 de 1039 E2E e 3 de 3 de desempenho. Tipos, traduções, auditoria offline e pacote Linux aprovados. Com 10 mil tarefas, inicialização em 990 ms e busca em 7 ms. Quadro com 2 mil cartões em 51 ms. Conferi as oito capturas, a versão nos dois manifestos do npm, no pacote e na tela de Atualizações, os cinco links e a arquitetura do pacote Debian. As 20 verificações de empacotamento, perfil e Registro passaram. AppImage e Debian com 10.075 entradas internas íntegras cada um. O mapa do AppImage passou em 6.704 blocos e recusou as três alterações em memória. Com 25 mil tarefas, abertura em 1184 ms, leitura inicial dos dados em 188 ms e troca de busca em 21 ms. A primeira tela tinha 140 linhas e 6762 nós no DOM. Nas cinco aberturas de cada base, as medianas foram 991 ms e 450.357 KiB de PSS com 10 mil tarefas e 1.195 ms e 542.405 KiB com 25 mil. No Linux, rodei a CLI do Debian público da v0.46.0 e a do pacote de preparo da v0.47.0 em memória, sem rede e com três perfis sintéticos. Conferi o esquema 25 e as seis tabelas na primeira exportação, ao atualizar e ao reabrir em outro fuso. Os dados coincidiram em português e inglês, com São Paulo, UTC e Kiritimati.
- [x] R47, publicação da v0.47.0 em 17/12/2026. PR #56 com as quatro verificações verdes. Merge `6f65723`, tag anotada e Builds da main e da tag aprovados em Linux, Windows e macOS. Simulação e nova transferência do Build com os três ZIPs validados pela origem, tamanho e SHA-256. As duas listas, as notas e os anexos coincidiram. Envio sequencial em rascunho com 12 resumos e notas conferidos antes da publicação. Após a publicação, os 12 arquivos baixados coincidiram com os da simulação. A lista local passou na comparação e os 11 de 11 SHA-256 conferiram. Cinco links de download do README e cinco pacotes nos três manifestos de atualização verificados. Cada um dos cinco pacotes teve 10.075 entradas internas conferidas, além do SQLite e do executável na arquitetura correta. Os quatro mapas cobriram 25.737 blocos. A verificação recusou 12 mudanças de bloco e 30 de manifesto em memória. No Linux da tag e da main, passaram 6.790 testes de unidade e banco, 1.039 E2E e 3 de desempenho. Os E2E levaram 26,9 e 36,1 minutos, respectivamente. Com 25 mil tarefas, a abertura levou 1.423 e 1.961 ms. A leitura inicial levou 300 e 420 ms e a troca de busca, 15 e 35 ms. No Windows da tag, passaram os nove E2E. Na conferência do CI, os dois jobs Linux continuavam em andamento aos 30 minutos previstos no R22. Mantive as consultas até a aprovação dos quatro jobs, sem repetição. Os E2E da branch e do PR duraram 28,1 e 36 minutos. No Debian público, as cinco aberturas com 10 mil tarefas tiveram mediana de 959 ms, PSS de 445.586 KiB e RSS de 745.704 KiB. Os 14 cenários do E145 passaram nas seis larguras e quatro escalas emuladas. Com 25 mil tarefas e 4 mil na Entrada, as medianas foram de 1.185 ms de abertura, PSS de 540.921 KiB e RSS de 839.668 KiB. Conferi os executáveis dos pacotes Debian públicos da v0.46.0 e da v0.47.0, sem rede. A CLI preservou as seis tabelas em três perfis sintéticos, inclusive na troca de fuso. O ensaio de atualização da v0.46.0 para a v0.47.0 passou nas duas execuções do CI e no Build da tag. Em cada Windows descartável, conferi as três consultas do Registro, os dois instaladores, a importação do perfil de teste e as duas exportações. O esquema, a integridade, os vínculos e os dados das seis tabelas coincidiram em cada execução. O Build da main passou sem executar o instalador. Conferi o CI da branch (50109952985), o do PR (50109964994), o Build da tag (50118681376) e o da main (50118648096).
- [x] D6, commit `docs: planejar a confiabilidade e a evolução até a v0.52.0 (D6)`. A [nova fase](PLANO-CONFIABILIDADE.md) começa com a correção dos backups. Registrei a reprodução do falso sucesso, os contratos, as provas das cinco versões seguintes e as decisões U22–U25. A revisão independente do desenho foi reconferida. Na base `70b343e`, passaram as 20 verificações de scripts, 6.790 testes de unidade e banco, 1.039 E2E e três de desempenho. Tipos, traduções, auditoria offline antes e depois do pacote e geração do Linux aprovados. Conferi os 11 arquivos publicados da v0.47.0 e os 25.737 blocos nos quatro mapas.
- [x] E156, commit `fix: confirmar a gravação e proteger as cópias de backup (E156)`. O aplicativo distingue gravação, falta de mudanças, opção desativada e falha. Exibe o aviso na sessão, atualiza a lista nas janelas abertas e conserva as completas ao gerar uma parcial. O ensaio em volumes isolados confirmou o falso sucesso da v0.47.0 e a correção em disco cheio e pasta somente para leitura. Revisão independente concluída.
  - **Bateria.** Passaram os tipos, as 20 verificações dos scripts, 6.895 testes de unidade e banco em cinco fusos, os catálogos, a auditoria offline antes e depois do pacote e a geração do Linux. Os 1.050 cenários de interface passaram de primeira em 33,6 minutos. As três provas de desempenho passaram em 15,6 segundos. Com 10 mil tarefas, a abertura levou 1.400 ms e a busca, 6 ms. O Painel com 2 mil cartões levou 73 ms. Com 25 mil tarefas, a abertura levou 1.598 ms, a leitura inicial 286 ms e a troca de busca 22 ms. A primeira tela tinha 60 linhas e 6.762 nós no DOM.
- [x] E157, commit `fix: informar o que ficou de fora ao recuperar backups (E157)`. A importação, a mescla e a CLI mostram contagens distintas de omissões, anexos sem conteúdo e colunas ignoradas. A restauração exige uma cópia prévia. A mescla pode prosseguir com aviso. A rotação preserva a origem selecionada, inclusive quando ela tem outro nome. A resposta chega à janela que iniciou a operação. A CLI recusa um perfil em uso. Revisões de dados e interface reconferidas.
  - **Bateria.** Passaram os tipos, as 20 verificações dos scripts, 6.965 testes de unidade e banco em cinco fusos, os catálogos, a auditoria offline antes e depois do pacote e a geração do Linux. Os 1.064 cenários de interface passaram de primeira em 34,7 minutos. As três provas de desempenho passaram em 16,2 segundos. Com 10 mil tarefas, a abertura levou 1.434 ms e a busca, 7 ms. O Painel com 2 mil cartões levou 70 ms. Com 25 mil tarefas, a abertura levou 1.720 ms, a leitura inicial 292 ms e a troca de busca 22 ms. A primeira tela tinha 60 linhas e 3.261 nós no DOM.
- [x] E157b, commit `fix: proteger as exportações manuais da rotação de backups (E157b)`. A interface e a linha de comando recusam nomes reservados a arquivos automáticos e prévias. A revisão confirmou os dois caminhos de exportação e a manutenção das regras de rotação. No ensaio com limite um, a cópia completa recuperou os três anexos após três gravações parciais.
  - **Bateria.** Passaram os tipos, as 20 verificações dos scripts, 7.005 testes de unidade e banco em cinco fusos, os catálogos, a auditoria offline antes e depois do pacote e a geração do Linux. Os 1.066 cenários de interface passaram de primeira em 34,4 minutos. As três provas de desempenho passaram em 15,2 segundos. Com 10 mil tarefas, a abertura levou 1.285 ms e a busca, 10 ms. O Painel com 2 mil cartões levou 65 ms. Com 25 mil tarefas, a abertura levou 1.772 ms, a leitura inicial 255 ms e a troca de busca 26 ms. A primeira tela tinha 60 linhas e 3.261 nós no DOM.
- [x] E157c, commit `fix: manter o foco ao clicar em um submenu já aberto (E157c)`. O caso E149 falhou no preparo da v0.47.1. O gesto de clicar depois de abrir o submenu com o ponteiro devolvia o foco ao item pai. Reproduzi na v0.47.0 pública. O ajuste preserva o foco do submenu e a navegação pelo teclado. As duas novas contraprovas falharam antes da mudança. Passaram os cinco cenários focados e as 30 sequências de diagnóstico. Revisão independente concluída.
  - **Bateria.** Passaram os tipos, as 20 verificações dos scripts, 7.005 testes de unidade e banco em cinco fusos, os catálogos, a auditoria offline antes e depois do pacote e a geração do Linux. Os 1.068 cenários de interface passaram de primeira em 32,8 minutos. As três provas de desempenho passaram em 14,5 segundos. Com 10 mil tarefas, a abertura levou 1.315 ms e a busca, 8 ms. O Painel com 2 mil cartões levou 59 ms. Com 25 mil tarefas, a abertura levou 1.661 ms, a leitura inicial 250 ms e a troca de busca 12 ms. A primeira tela tinha 60 linhas e 3.261 nós no DOM.
- [x] Preparo da v0.47.1, commit `chore: preparo da release v0.47.1`. Versão, correção de semver restrita ao atualizador, ensaio do instalador v0.47.0 → v0.47.1 para o Windows descartável do GitHub, notas, README, matriz, marcos e oito capturas sintéticas. A primeira medição de sugestões falhou entre o fim visual do zoom e o reposicionamento da lista. O E149 agora espera os mesmos 546 × 160. Revisão independente, 15 repetições e contraprova rejeitando o limite permanente de 540 px.
  - **Bateria.** Passaram os tipos, as 20 verificações dos scripts, 7.005 testes de unidade e banco em cinco fusos, os catálogos, a auditoria offline antes e depois do pacote e a geração do Linux. Os 1.068 cenários de interface passaram de primeira em 30,5 minutos. As três provas de desempenho passaram em 12,4 segundos. Com 10 mil tarefas, a abertura levou 1.130 ms e a busca, 10 ms. O Painel com 2 mil cartões levou 46 ms. Com 25 mil tarefas, a abertura levou 1.314 ms, a leitura inicial 222 ms e a troca de busca 25 ms. A primeira tela tinha 60 linhas e 6.762 nós no DOM. No Debian, passaram os três perfis da atualização local, disco cheio e somente leitura, a recuperação de anexos, a matriz de 336 combinações e as 96 adicionais da tela de backups. As cinco aberturas por volume e a conferência interna dos pacotes Linux estão no [plano de confiabilidade](PLANO-CONFIABILIDADE.md#conferência-dos-arquivos-do-preparo).
- [x] R47.1, [publicação da v0.47.1](https://github.com/PedroHenriquePdR/reado/releases/tag/v0.47.1) em 20/12/2026. O [PR #58](https://github.com/PedroHenriquePdR/reado/pull/58) passou nas quatro verificações. Merge `4670169`, tag anotada, Builds da main e da tag aprovados em Linux, Windows e macOS. O instalador preservou os dados nas três atualizações desde a v0.47.0 no Windows descartável. Comparei os ZIPs nas duas leituras, os 12 anexos e as notas no envio sequencial e a distribuição pública com a simulação. Os [11 SHA-256](SHA256SUMS-v0.47.1.txt) e os cinco destinos do README passaram. Conferi os três manifestos, os quatro mapas com 25.751 blocos e os cinco pacotes. Os controles detectaram 12 alterações nos blocos e 30 nos manifestos. Repeti as provas de backup, atualização de perfis e exibição no Debian publicado. O [registro da publicação](PLANO-CONFIABILIDADE.md#publicação-da-v0471) inclui a comparação de abertura e memória em perfis novos da v0.47.0 e da v0.47.1. A matriz manual, a assinatura e a revisão da conta continuam pendentes.
- [x] E158, commit `feat: simular a recuperação de backups em uma cópia isolada (E158)`. Simulação da restauração e da mescla sobre a imagem consistente do SQLite em memória. A correção dos destinos respeita a conexão e o ensaio isola a retenção e os anexos do perfil. A revisão independente reconferiu as sentinelas, a recusa de UTF-8 inválido e as contagens do efeito, inclusive com dados do formato 1.
  - **Bateria.** Passaram os tipos, as 20 provas dos scripts, 7.055 testes de unidade e banco em cinco fusos, os catálogos, a auditoria offline antes e depois do pacote e a geração do Linux. Os 1.068 cenários de interface passaram sem repetição na execução completa em 37,6 minutos. As três provas de desempenho passaram em 13,8 segundos. Com 10 mil tarefas, a abertura levou 1.232 ms e a busca, 12 ms. O Painel com 2 mil cartões levou 50 ms. Com 25 mil tarefas, a abertura levou 1.516 ms, a leitura inicial 234 ms e a troca de busca 44 ms. A primeira tela tinha 60 linhas e 3.261 elementos no DOM.
- [x] E159, commit `feat: conferir o backup e confirmar a recuperação na janela de origem (E159)`. A prévia mostra os efeitos e avisos antes de importar ou mesclar. A autorização só vale uma vez na janela original. A simulação, a cópia prévia e a aplicação conferem a mesma origem e o perfil local, inclusive anexos. Revisão independente, concorrência em duas conexões com WAL, duplo clique e respostas tardias, com 192 combinações de exibição e 16 verificações de acessibilidade adicionais.
  - **Bateria.** Passaram os tipos, as 20 provas dos scripts, 7.080 testes de unidade e banco em cinco fusos, os catálogos, a auditoria offline antes e depois do pacote e a geração do Linux. Os 1.075 cenários de interface passaram sem repetição na execução completa em 38,3 minutos. As três provas de desempenho passaram em 16,2 segundos. Com 10 mil tarefas, a abertura levou 1.485 ms e a busca, 7 ms. O Painel com 2 mil cartões levou 60 ms. Com 25 mil tarefas, a abertura levou 1.965 ms, a leitura inicial 329 ms e a troca de busca 19 ms. A primeira tela tinha 60 linhas e 3.261 elementos no DOM.
- [x] Preparo da v0.48.0, commit `chore: preparo da release v0.48.0`. Versão nos manifestos e nos links, notas, marcos, auditoria, matriz e oito capturas sintéticas. Fixei o repositório e a origem no teste do instalador v0.47.1 → v0.48.0 no Windows descartável. A revisão independente reconferiu o escopo e as contagens.
  - **Bateria.** Passaram os tipos, as 20 provas dos scripts, 7.080 testes de unidade e banco em cinco fusos, os catálogos, a auditoria offline antes e depois do pacote e a geração do Linux. Os 1.075 cenários de interface passaram sem repetição na execução completa em 32,4 minutos. As três provas de desempenho passaram em 12,4 segundos. Com 10 mil tarefas, a abertura levou 1.183 ms e a busca, 6 ms. O Painel com 2 mil cartões levou 54 ms. Com 25 mil tarefas, a abertura levou 1.323 ms, a leitura inicial 224 ms e a troca de busca 19 ms. A primeira tela tinha 60 linhas e 3.261 elementos no DOM. No Debian, conferi três perfis, 192 combinações da prévia, 16 verificações com axe e cinco aberturas por volume. O [registro do preparo](PLANO-CONFIABILIDADE.md#preparo-da-v0480) detalha as provas adicionais e a inspeção dos dois pacotes locais.
- [x] R48, [publicação da v0.48.0](https://github.com/PedroHenriquePdR/reado/releases/tag/v0.48.0) em 20/12/2026. O [PR #60](https://github.com/PedroHenriquePdR/reado/pull/60) passou nas quatro verificações. Merge `810c3ff`, tag anotada e Builds da main e da tag aprovados nos três sistemas. As três atualizações desde a v0.47.1 passaram no Windows descartável. Conferi os 12 anexos, os [11 SHA-256](SHA256SUMS-v0.48.0.txt), os cinco pacotes, os manifestos e os quatro mapas com 25.756 blocos. Repeti a atualização de perfis e as provas de interface no Debian publicado. O [registro da versão](PLANO-CONFIABILIDADE.md#publicação-da-v0480) inclui as contraprovas e as medições de abertura e memória. M7, M8 e M10 continuam em aberto.
- [x] E160, commit `feat: calcular a carga e os conflitos de cada dia (E160)`. O cálculo considera tarefas abertas, estimativas sem hora, blocos entre dias e projeções do calendário. Mede os minutos ocupados e em conflito sem multiplicar as sobreposições. A revisão independente corrigiu séries horárias sem instante válido e conferiu as transições de horário de verão.
  - **Bateria.** Passaram os tipos, as 20 provas dos scripts, 7.155 testes de unidade e banco em cinco fusos, os catálogos, a auditoria offline antes e depois do pacote e a geração do Linux. Os 1.075 cenários de interface passaram sem repetição na execução completa em 33,2 minutos. As três provas de desempenho passaram em 14,9 segundos. Com 10 mil tarefas, a abertura levou 1.370 ms e a busca, 23 ms. O Painel com 2 mil cartões levou 59 ms. Com 25 mil tarefas, a abertura levou 1.631 ms, a leitura inicial 304 ms e a troca de busca 26 ms. A primeira tela tinha 60 linhas e 3.261 elementos no DOM.
- [x] E161, commit `feat: mostrar a previsão, os intervalos ocupados e os conflitos do dia (E161)`. Hoje, Em breve e Calendário usam o recorte antes da paginação. A lista de conflitos abre as tarefas existentes e distingue projeções de leitura. A revisão independente cobriu o foco entre janelas, a consulta da linha 201, a troca de modo e horários com segundos. A matriz adicional inclui 480 combinações e 16 verificações com axe.
  - **Bateria.** Passaram os tipos, as 20 provas dos scripts, 7.155 testes de unidade e banco em cinco fusos, os catálogos, a auditoria offline antes e depois do pacote e a geração do Linux. Os 1.092 cenários de interface passaram sem repetição na execução completa em 38,1 minutos. As três provas de desempenho passaram em 16,3 segundos. Com 10 mil tarefas, a abertura levou 1.474 ms e a busca, 15 ms. O Painel com 2 mil cartões levou 70 ms. Com 25 mil tarefas, a abertura levou 1.754 ms, a leitura inicial 289 ms e a troca de busca 25 ms. A primeira tela tinha 60 linhas e 3.261 elementos no DOM.
- [x] Preparo da v0.49.0, commit `chore: preparo da release v0.49.0`. Atualizei o par do instalador para v0.48.0 e v0.49.0, as notas, o roteiro do M7 e as capturas da versão. O esquema continua em 25. O AppImage e o Debian compartilham o pacote do aplicativo. As três atualizações sintéticas e as provas de geometria, nome acessível e contraste passaram no preparo.
  - **Bateria.** Passaram os tipos, as 20 provas dos scripts, 7.155 testes de unidade e banco em cinco fusos, os catálogos, a auditoria offline antes e depois do pacote e a geração do Linux. Os 1.092 cenários de interface passaram sem repetição na execução completa em 38,0 minutos. As três provas de desempenho passaram em 15,5 segundos. Com 10 mil tarefas, a abertura levou 1.609 ms e a busca, 13 ms. O Painel com 2 mil cartões levou 56 ms. Com 25 mil tarefas, a abertura levou 1.682 ms, a leitura inicial 306 ms e a troca de busca 24 ms. A primeira tela tinha 60 linhas e 3.261 elementos no DOM. O primeiro preparo coincidiu com o limite da cota de temporários. A repetição integral inclui as provas de recusa da troca de visualização e os casos adicionais de acessibilidade. Aceite em máquina física pendente.
- [x] R49, [publicação da v0.49.0](https://github.com/PedroHenriquePdR/reado/releases/tag/v0.49.0) em 20/12/2026. O [PR #62](https://github.com/PedroHenriquePdR/reado/pull/62) passou nas quatro verificações. Merge `fea6306`, tag anotada e Builds da main e da tag aprovados nos três sistemas. As três atualizações desde a v0.48.0 passaram no Windows descartável. Conferi os 12 anexos, os [11 SHA-256](SHA256SUMS-v0.49.0.txt), os cinco pacotes, os manifestos e os quatro mapas com 25.739 blocos. Repeti a atualização de perfis e as provas de interface no Debian publicado. O [registro da versão](PLANO-CONFIABILIDADE.md#publicação-da-v0490) inclui as contraprovas e as medições de abertura e memória. M7, M8 e M10 continuam em aberto.
- [x] E162, commit `feat: persistir e recuperar as sessões de foco por perfil (E162)`. A migração 26 guarda as sessões de foco. O processo principal mede o tempo, serializa as mudanças e pausa ao suspender. A revisão independente encontrou falhas na recuperação, no vínculo com conclusões e no tratamento de respostas antigas. As correções passaram nas contraprovas e na reconferência.
  - **Bateria.** Passaram os tipos, as 22 provas dos scripts, 7.325 testes de unidade e banco em cinco fusos, os catálogos, a auditoria offline antes e depois do pacote e a geração do Linux. Os 1.092 cenários de interface passaram sem repetição na execução completa em 37,9 minutos. As três provas de desempenho passaram em 13,9 segundos. Com 10 mil tarefas, a abertura levou 1.245 ms e a busca, 15 ms. O Painel com 2 mil cartões levou 51 ms. Com 25 mil tarefas, a abertura levou 1.507 ms, a leitura inicial 283 ms e a troca de busca 20 ms. A primeira tela tinha 140 linhas e 6.762 elementos no DOM.
- [x] E163, commit `feat: controlar o foco entre janelas e comparar o tempo por ocorrência (E163)`. Os detalhes, a paleta e a barra acompanham a sessão do perfil. Em Produtividade, o relatório compara a previsão e o tempo por período e ocorrência. A revisão independente cobriu mudanças remotas no meio de um gesto e datas civis históricas. A matriz adicional passou em 384 combinações e 48 varreduras com axe.
  - **Bateria.** Passaram os tipos, as 22 provas dos scripts, 7.350 testes de unidade e banco em cinco fusos, os catálogos, a auditoria offline antes e depois do pacote e a geração do Linux. Os 1.119 cenários de interface passaram sem repetição na execução completa em 37,3 minutos. As três provas de desempenho passaram em 12,8 segundos. Com 10 mil tarefas, a abertura levou 1.130 ms e a busca, 10 ms. O Painel com 2 mil cartões levou 52 ms. Com 25 mil tarefas, a abertura levou 1.393 ms, a leitura inicial 225 ms e a troca de busca 19 ms. A primeira tela tinha 140 linhas e 6.762 elementos no DOM.
- [x] Preparo da v0.50.0, commit `chore: preparo da release v0.50.0`. Atualizei o teste de instalação da v0.49.0 para a v0.50.0. As três migrações de ensaio preservaram os vínculos e as cópias do banco anterior. Documentei como guardar um JSON completo com os anexos antes de atualizar. As capturas mostram a carga do dia e os controles de foco.
  - **Bateria.** Passaram os tipos, as 22 provas dos scripts, 7.350 testes de unidade e banco em cinco fusos, os catálogos, a auditoria offline antes e depois do pacote e a geração do Linux. Os 1.119 cenários de interface passaram sem repetição na execução completa em 36,9 minutos. As três provas de desempenho passaram em 14,8 segundos. Com 10 mil tarefas, a abertura levou 1.363 ms e a busca, 23 ms. O Painel com 2 mil cartões levou 73 ms. Com 25 mil tarefas, a abertura levou 1.695 ms, a leitura inicial 238 ms e a troca de busca 20 ms. A primeira tela tinha 60 linhas e 6.762 elementos no DOM. As contraprovas distinguem a recusa do banco novo, a do JSON de esquema superior e a falha ao criar o índice. A primeira verificação aceitava um arquivo ausente pelo motivo errado. Corrigi e reconferi as duas operações na revisão independente. A suspensão real ainda integra o M7.
- [x] R50, [publicação da v0.50.0](https://github.com/PedroHenriquePdR/reado/releases/tag/v0.50.0) em 20/12/2026. O [PR #64](https://github.com/PedroHenriquePdR/reado/pull/64) passou nas quatro verificações. Merge `e23e225`, tag anotada e Builds da main e da tag aprovados nos três sistemas. As três atualizações desde a v0.49.0 passaram no Windows descartável. Conferi os 12 anexos, os [11 SHA-256](SHA256SUMS-v0.50.0.txt), os cinco pacotes, os manifestos e os quatro mapas com 25.672 blocos. Repeti a atualização de perfis e as provas de interface no Debian publicado. O [registro da versão](PLANO-CONFIABILIDADE.md#publicação-da-v0500) inclui as contraprovas e as medições de abertura e memória. M7, M8 e M10 continuam em aberto.
- [x] E164, commit `test: medir 50 mil tarefas e conferir a troca de busca pelos IDs (E164)`. A bateria de desempenho inclui a busca, a abertura dos detalhes, a reordenação e o desfazer com 25 mil e 50 mil tarefas. O ensaio de memória inclui os três volumes. A revisão independente separou o tempo da primeira linha da espera pelas 200 linhas.
  - **Bateria.** Passaram os tipos, as 22 provas dos scripts, 7.350 testes de unidade e banco em cinco fusos, os catálogos, a auditoria offline antes e depois do pacote e a geração do Linux. Os 1.119 cenários de interface passaram sem repetição na execução completa em 36,7 minutos. As quatro provas de desempenho passaram em 25,8 segundos. Com 10 mil tarefas, a abertura levou 1.249 ms e a busca, 16 ms. O Painel com 2 mil cartões levou 71 ms. Com 25 mil tarefas, a abertura levou 1.495 ms, a leitura inicial 318 ms e a troca de busca 18 ms. A primeira tela tinha 200 linhas e 9.390 elementos no DOM. Com 50 mil tarefas, 4 mil na Entrada, a abertura levou 1.955 ms, a leitura inicial 456 ms, a busca 25 ms, a reordenação 792 ms e o desfazer 792 ms.
- [x] E165, commit `test: acompanhar uma hora de uso e conferir as sessões ao reabrir (E165)`. O comando test:endurance usa uma base sintética de 25 mil tarefas e um perfil por execução. Registra memória por processo, latências, tarefas, conclusões e sessões. A revisão independente corrigiu a prova de fechamento de janelas e a duração medida.
  - **Bateria.** Passaram os tipos, as 22 provas dos scripts, 7.350 testes de unidade e banco em cinco fusos, os catálogos, a auditoria offline antes e depois do pacote e a geração do Linux. Os 1.119 cenários de interface passaram sem repetição na execução completa em 36,5 minutos. As quatro provas de desempenho passaram em 24,3 segundos. Com 10 mil tarefas, a abertura levou 1.200 ms e a busca, 17 ms. O Painel com 2 mil cartões levou 56 ms. Com 25 mil tarefas, a abertura levou 1.365 ms, a leitura inicial 218 ms e a troca de busca 13 ms. A primeira tela tinha 200 linhas e 9.390 elementos no DOM. Com 50 mil tarefas, 4 mil na Entrada, a abertura levou 1.779 ms, a leitura inicial 458 ms, a busca 30 ms, a reordenação 777 ms e o desfazer 663 ms.
- [x] E165b, commit `fix: limitar as tarefas retidas pelos menus da bandeja (E165b)`. O ensaio de uma hora revelou retenção das listas completas de tarefas pelos comandos da bandeja. Separei o cálculo dos dez itens visíveis da montagem do menu. A comparação considera os IDs, as preferências, as prioridades, os grupos, os favoritos, as vistas, os atalhos, o idioma e o total.
  - **Bateria.** Passaram os tipos, as 22 provas dos scripts, 7.365 testes de unidade e banco em cinco fusos, os catálogos, a auditoria offline antes e depois do pacote e a geração do Linux. Os 1.122 cenários de interface passaram sem repetição na execução completa em 35,1 minutos. As quatro provas de desempenho passaram em 28,8 segundos. Com 10 mil tarefas, a abertura levou 1.418 ms e a busca, 16 ms. O Painel com 2 mil cartões levou 92 ms. Com 25 mil tarefas, a abertura levou 1.610 ms, a leitura inicial 265 ms e a troca de busca 29 ms. A primeira tela tinha 200 linhas e 9.390 elementos no DOM. Com 50 mil tarefas, 4 mil na Entrada, a abertura levou 2.248 ms, a leitura inicial 520 ms, a busca 26 ms, a reordenação 839 ms e o desfazer 908 ms.
- [x] E165c, commit `fix: reutilizar o submenu de Favoritos no Linux (E165c)`. Separei a criação do submenu de Favoritos no Linux. O ReaDo o mantém enquanto a lista ordenada e o idioma coincidirem. Cada raiz tem seu próprio item pai. A próxima tentativa após falha usa a última instalação confirmada.
  - **Bateria.** Passaram os tipos, as 22 provas dos scripts, 7.365 testes de unidade e banco em cinco fusos, os catálogos, a auditoria offline antes e depois do pacote e a geração do Linux. Os 1.124 cenários de interface passaram sem repetição na execução completa em 34,3 minutos. As quatro provas de desempenho passaram em 25,6 segundos. Com 10 mil tarefas, a abertura levou 1.241 ms e a busca, 8 ms. O Painel com 2 mil cartões levou 61 ms. Com 25 mil tarefas, a abertura levou 1.516 ms, a leitura inicial 244 ms e a troca de busca 23 ms. A primeira tela tinha 200 linhas e 9.390 elementos no DOM. Com 50 mil tarefas, 4 mil na Entrada, a abertura levou 1.906 ms, a leitura inicial 479 ms, a busca 23 ms, a reordenação 839 ms e o desfazer 718 ms.
- [x] E165d, commit `test: acionar a bandeja no ciclo de eventos do Electron (E165d)`. Corrigi a forma de acionar a bandeja no teste. O inspetor podia interromper uma leitura síncrona do SQLite e iniciar outra na mesma conexão. O teste confere o idioma salvo, a instalação do menu traduzido e os avisos em cada tentativa.
  - **Bateria.** Passaram os tipos, as 22 provas dos scripts, 7.365 testes de unidade e banco em cinco fusos, os catálogos, a auditoria offline antes e depois do pacote e a geração do Linux. Os 1.124 cenários de interface passaram sem repetição na execução completa em 33,2 minutos. As quatro provas de desempenho passaram em 26,6 segundos. Com 10 mil tarefas, a abertura levou 1.301 ms e a busca, 14 ms. O Painel com 2 mil cartões levou 51 ms. Com 25 mil tarefas, a abertura levou 1.583 ms, a leitura inicial 246 ms e a troca de busca 21 ms. A primeira tela tinha 200 linhas e 9.390 elementos no DOM. Com 50 mil tarefas, 4 mil na Entrada, a abertura levou 2.134 ms, a leitura inicial 517 ms, a busca 21 ms, a reordenação 781 ms e o desfazer 753 ms.
- [x] E165e, commit `test: aguardar a saída da janela antes de ler o processo (E165e)`. Na comparação de uma hora, o teste podia consultar o processo de uma janela em encerramento. Separei a contagem da conferência de identidade. A prova ainda recusa uma janela oculta, uma troca de processo e um erro na leitura da janela principal.
  - **Bateria.** Passaram os tipos, as 22 provas dos scripts, 7.365 testes de unidade e banco em cinco fusos, os catálogos, a auditoria offline antes e depois do pacote e a geração do Linux. Os 1.124 cenários de interface passaram sem repetição na execução completa em 32,5 minutos. As quatro provas de desempenho passaram em 25,7 segundos. Com 10 mil tarefas, a abertura levou 1.257 ms e a busca, 16 ms. O Painel com 2 mil cartões levou 57 ms. Com 25 mil tarefas, a abertura levou 1.518 ms, a leitura inicial 251 ms e a troca de busca 26 ms. A primeira tela tinha 200 linhas e 9.390 elementos no DOM. Com 50 mil tarefas, 4 mil na Entrada, a abertura levou 1.955 ms, a leitura inicial 529 ms, a busca 21 ms, a reordenação 792 ms e o desfazer 724 ms.
- [x] Preparo da v0.51.0, commit `chore: preparo da release v0.51.0`. Atualizei a prova de instalação da v0.50.0 para a v0.51.0, a referência de memória com 50 mil tarefas e o roteiro de uso por uma hora. Acrescentei à matriz manual a busca com mudança de resultado, o desfazer e o acompanhamento de janelas e memória. A matriz também pede a conferência do menu da bandeja depois de uma edição.
  - **Bateria.** Passaram os tipos, as 22 provas dos scripts, 7.365 testes de unidade e banco em cinco fusos, os catálogos, a auditoria offline antes e depois do pacote e a geração do Linux. Os 1.124 cenários de interface passaram sem repetição na execução completa em 32,1 minutos. As quatro provas de desempenho passaram em 24,1 segundos. Com 10 mil tarefas, a abertura levou 1.106 ms e a busca, 6 ms. O Painel com 2 mil cartões levou 48 ms. Com 25 mil tarefas, a abertura levou 1.414 ms, a leitura inicial 217 ms e a troca de busca 35 ms. A primeira tela tinha 200 linhas e 9.390 elementos no DOM. Com 50 mil tarefas, 4 mil na Entrada, a abertura levou 1.760 ms, a leitura inicial 431 ms, a busca 26 ms, a reordenação 783 ms e o desfazer 643 ms. Depois da correção da bandeja, as quatro execuções prolongadas usaram perfis separados com 25 mil tarefas. O ensaio alternou as versões e confirmou em cada reabertura as 53 sessões de foco. A conferência em máquina física continua no M7.
- [x] R51, [publicação da v0.51.0](https://github.com/PedroHenriquePdR/reado/releases/tag/v0.51.0) em 21/12/2026. O [PR #68](https://github.com/PedroHenriquePdR/reado/pull/68) passou nas quatro verificações. Merge `3f1c89e`, tag anotada e Builds da main e da tag aprovados nos três sistemas. As três atualizações desde a v0.50.0 passaram no Windows descartável. Conferi os 12 anexos, os [11 SHA-256](SHA256SUMS-v0.51.0.txt), os cinco pacotes, os manifestos e os quatro mapas com 25.796 blocos. Repeti a atualização de perfis e as provas de interface no Debian publicado. O [registro da versão](PLANO-CONFIABILIDADE.md#publicação-da-v0510) inclui as contraprovas e as medições de abertura e memória. M7, M8 e M10 continuam em aberto.
- [x] E166, commit `test: medir a Busca, a fonte de Hoje e a navegação por teclado (E166)`. Medi a Busca e a criação rápida com dados sintéticos. Repeti as seis dimensões de janela e conferi os efeitos da rolagem na posição do título. O Todoist 9.37.0 permaneceu em carregamento sem rede. As medidas anteriores e a validação local estão identificadas separadamente.
  - **Bateria.** Passaram os tipos, as 22 provas dos scripts, 7.365 testes de unidade e banco em cinco fusos, os catálogos, a auditoria offline antes e depois do pacote e a geração do Linux. Os 1.128 cenários de interface passaram sem repetição na execução completa em 33,1 minutos. As quatro provas de desempenho passaram em 35,8 segundos. Com 10 mil tarefas, a abertura levou 1.238 ms e a busca, 10 ms. O Painel com 2 mil cartões levou 61 ms. Com 25 mil tarefas, a abertura levou 1.404 ms, a leitura inicial 215 ms e a troca de busca 23 ms. A primeira tela tinha 200 linhas e 9.390 elementos no DOM. Com 50 mil tarefas, 4 mil na Entrada, a abertura levou 2.244 ms, a leitura inicial 459 ms, a busca 36 ms, a reordenação 1.236 ms e o desfazer 994 ms.
- [x] E167, commit `fix: devolver o foco ao recolher a barra lateral com um diálogo aberto (E167)`. Ao fechar uma caixa aberta pela barra que se recolheu, o teclado volta ao botão de abertura. A origem visível e o foco de outro diálogo têm prioridade. A contraprova que desviava o foco de Carga do dia falhou nos dois idiomas.
  - **Bateria.** Passaram os tipos, as 22 provas dos scripts, 7.365 testes de unidade e banco em cinco fusos, os catálogos, a auditoria offline antes e depois do pacote e a geração do Linux. Os 1.135 cenários de interface passaram sem repetição na execução completa em 33,1 minutos. As quatro provas de desempenho passaram em 25,5 segundos. Com 10 mil tarefas, a abertura levou 1.326 ms e a busca, 6 ms. O Painel com 2 mil cartões levou 49 ms. Com 25 mil tarefas, a abertura levou 1.436 ms, a leitura inicial 231 ms e a troca de busca 14 ms. A primeira tela tinha 200 linhas e 9.390 elementos no DOM. Com 50 mil tarefas, 4 mil na Entrada, a abertura levou 1.892 ms, a leitura inicial 476 ms, a busca 33 ms, a reordenação 771 ms e o desfazer 751 ms.
- [x] E167b, commit `fix: separar arquivamentos no mesmo milissegundo (E167b)`. O Build da main após o PR #69 revelou uma falha no E16c. Reproduzi o retorno de um subprojeto a mais nos cinco fusos e no Debian público da v0.51.0. Cada novo arquivamento passou a ter uma marca própria. A correção cobre tarefas, seções, projetos e a importação de seções em lote. Mantive o esquema 26 e a leitura de cópias antigas. Grupos antigos com a mesma marca podem continuar indistinguíveis.
  - **Bateria.** Passaram os tipos, as 22 provas dos scripts, 7.425 testes de unidade e banco em cinco fusos, os catálogos, a auditoria offline antes e depois do pacote e a geração do Linux. Na primeira execução, o E131 perdeu o foco no menu de filtros. Repeti a bateria de interface no mesmo pacote. Passaram todos os 1.138 cenários em 43,9 minutos. O E167c trata a falha reproduzida. As quatro provas de desempenho passaram em 25,4 segundos. Com 10 mil tarefas, a abertura levou 1.286 ms e a busca, 8 ms. O Painel com 2 mil cartões levou 74 ms. Com 25 mil tarefas, a abertura levou 1.496 ms, a leitura inicial 225 ms e a troca de busca 25 ms. A primeira tela tinha 200 linhas e 9.390 elementos no DOM. Com 50 mil tarefas, 4 mil na Entrada, a abertura levou 1.960 ms, a leitura inicial 454 ms, a busca 31 ms, a reordenação 740 ms e o desfazer 756 ms.
- [x] E167c, commit `fix: manter o foco ao escolher um comando do menu durante o movimento do ponteiro (E167c)`. Corrigi a disputa de foco entre o menu e o diálogo aberto por ele. O teste controlado detectou o retorno indevido do foco ao menu nas 16 tentativas da v0.51.0 pública e do preparo anterior da v0.52.0. Passaram as 12 repetições da versão corrigida e os 28 cenários selecionados, com os controles de teclado e submenu.
  - **Bateria.** Passaram os tipos, as 22 provas dos scripts, 7.425 testes de unidade e banco em cinco fusos, os catálogos, a auditoria offline antes e depois do pacote e a geração do Linux. Os 1.142 cenários de interface passaram sem repetição na execução completa em 32,6 minutos. As quatro provas de desempenho passaram em 24,3 segundos. Com 10 mil tarefas, a abertura levou 1.169 ms e a busca, 10 ms. O Painel com 2 mil cartões levou 47 ms. Com 25 mil tarefas, a abertura levou 1.424 ms, a leitura inicial 228 ms e a troca de busca 26 ms. A primeira tela tinha 200 linhas e 9.390 elementos no DOM. Com 50 mil tarefas, 4 mil na Entrada, a abertura levou 1.839 ms, a leitura inicial 456 ms, a busca 27 ms, a reordenação 761 ms e o desfazer 668 ms.
- [x] Preparo da v0.52.0, commit `chore: preparo da release v0.52.0`. Atualizei o ensaio de instalação da v0.51.0 para a v0.52.0 e a orientação sobre o teclado depois de recolher a barra. Acrescentei à matriz manual os tamanhos de janela, o leitor de tela, as escalas físicas e a navegação entre dois monitores. Registrei o risco de omissão sem aviso ao exportar anexos até a v0.47.0. Documentei como conferir os itens restaurados e o limite das marcas antigas de arquivamento. Incluí a criação e o cancelamento de um filtro pelo menu com o mouse e o teclado.
  - **Bateria.** Passaram os tipos, as 22 provas dos scripts, 7.425 testes de unidade e banco em cinco fusos, os catálogos, a auditoria offline antes e depois do pacote e a geração do Linux. Os 1.142 cenários de interface passaram sem repetição na execução completa em 33,1 minutos. As quatro provas de desempenho passaram em 26,6 segundos. Com 10 mil tarefas, a abertura levou 1.288 ms e a busca, 6 ms. O Painel com 2 mil cartões levou 53 ms. Com 25 mil tarefas, a abertura levou 1.580 ms, a leitura inicial 256 ms e a troca de busca 13 ms. A primeira tela tinha 200 linhas e 9.390 elementos no DOM. Com 50 mil tarefas, 4 mil na Entrada, a abertura levou 2.104 ms, a leitura inicial 500 ms, a busca 33 ms, a reordenação 888 ms e o desfazer 715 ms. O Todoist instalado permaneceu no carregamento sem rede. A referência disponível vem das medidas anônimas anteriores. A comparação com a versão atual e o aceite em hardware real permanecem pendentes.
- [x] R52, [publicação da v0.52.0](https://github.com/PedroHenriquePdR/reado/releases/tag/v0.52.0) em 21/12/2026. O [PR #70](https://github.com/PedroHenriquePdR/reado/pull/70) passou nas quatro verificações. Merge `a3ce301`, tag anotada e Builds da main e da tag aprovados nos três sistemas. As três atualizações desde a v0.51.0 passaram no Windows descartável. Conferi os 12 anexos, os [11 SHA-256](SHA256SUMS-v0.52.0.txt), os cinco pacotes, os manifestos e os quatro mapas com 25.791 blocos. Repeti a atualização de perfis e as provas de interface no Debian publicado. O [registro da versão](PLANO-CONFIABILIDADE.md#publicação-da-v0520) inclui as contraprovas e as medições de abertura e memória. M7, M8 e M10 continuam em aberto.
