# Estudo do Todoist original

> Comparação, recurso por recurso, entre o Todoist e o ReaDo. Feita em **05/12/2026** para orientar as etapas E40 em diante do [PLANO.md](PLANO.md). Registra só comportamento: regras, palavras-chave da sintaxe, atalhos e limites.

## Fontes

- **Todoist desktop 9.37.0 no Linux** (AppImage, com login feito), lido sem abrir nem fechar o app:
  - **Casca Electron** (`app.asar`): só carrega `app.todoist.com` e cuida de bandeja, atalhos globais, notificações, deep links, menus e atualização. Arquivos citados: `electron.js` e `resources/i18n/en/strings.json`.
  - **Cache do service worker** (`Service Worker/CacheStorage` e `ScriptCache`), onde fica a interface web de verdade.
  - **HTTP Cache**, onde estão, comprimidos com zstd, o motor de filtros (Filterist), as regras de datas (dateist) e as extensões do quick add.
  - **Estrutura dos dados locais** (IndexedDB, Local Storage, `settings.json`, `state.json`), lida a partir de uma cópia. Dela só entram nomes de campos, tipos e valores possíveis de enums.
- **Central de Ajuda** (páginas públicas, em inglês e pt-BR). As principais:
  - atalhos: https://www.todoist.com/help/articles/use-keyboard-shortcuts-in-todoist-Wyovn2
  - filtros: https://www.todoist.com/help/articles/introduction-to-filters-V98wIH (e a versão `pt-BR`)
  - quick add: https://www.todoist.com/help/articles/use-task-quick-add-in-todoist-va4Lhpzz
  - limites de uso: https://todoist.com/help/articles/205064592
  - recorrência: https://www.todoist.com/help/articles/introduction-to-recurring-due-dates-YUYVJJAV
  - datas: https://www.todoist.com/help/articles/introduction-to-dates-and-time-q7VobO
  - lembretes: https://www.todoist.com/help/articles/introduction-to-reminders-9PezfU
  - duração: https://www.todoist.com/help/articles/set-a-task-duration-L1kYkZv8d
  - prazos: https://www.todoist.com/help/todoist/features/introduction-to-deadlines-in-todoist-uMqbSLM6U
  - tarefas: https://www.todoist.com/help/todoist/features/introduction-to-tasks-080OAXric
  - seções: https://www.todoist.com/help/articles/introduction-to-sections-rOrK0aEn
  - busca: https://www.todoist.com/help/articles/introduction-to-search-fAfiDSAp
  - CSV: https://www.todoist.com/help/articles/import-or-export-a-project-as-a-csv-file-in-todoist-YC8YvN
  - várias tarefas de uma vez: https://www.todoist.com/help/articles/add-or-manage-multiple-tasks-in-todoist-PcPoskdUp
  - formatação: https://www.todoist.com/help/todoist/features/format-text-in-a-todoist-task-e5dHw9
  - tarefa não concluível: https://www.todoist.com/help/todoist/features/create-an-uncompletable-task-in-todoist-QxQosZuF
  - karma: https://www.todoist.com/help/todoist/features/introduction-to-karma-OgWkWy
  - registro de atividades: https://www.todoist.com/help/articles/view-the-activity-log-in-todoist-oOra6D
- **Documentação de desenvolvedores**: https://developer.todoist.com/api/v1/ (com `sync/tasks.md`) e o `openapi.json` publicado no mesmo site.
- **ReaDo**: código da branch `release/v0.6.0` (HEAD `79689d3`), lido sem executar.

Códigos usados nas evidências (arquivos do cache do service worker, salvo indicação):

| Código | Arquivo | O que tem |
|---|---|---|
| `[5622]` | `5622.5d81c645aecd7551.js` | mapa de atalhos e ações |
| `[3673]` | `3673.3844a5c6324e8a3d.js` | esquemas de dados, preferências padrão, limites |
| `[7959]` | `7959.139b150583308915.js` | visões (Hoje, calendário, quadro) |
| `[5818]` | `5818.19cdeed0fcb941b4.js` | concluídas, atividade, modelos |
| `[9598]` | `9598.30a7bc0075d7e520.js` | limites de nome |
| `[939]` | `939.7545a5789f14e2ed.js` | presets de "filtrar por" |
| `[app]` | `app.bb6e2c96071e7c53.js` | aplicação principal |
| `[ptBR]` | `pt_BR_gettext.14bdc4d4aac238e6.js` | textos em pt-BR |
| `[theme]` | `init-theme.b9ed74249a161f66.js` | temas |
| `[worker]` | `b177c22ba8c17f11.worker.js` | dateist: datas, lembretes, duração, prazo |
| `[16b3]` | `vendors~app~add~electron-login~…16b3b87acdeca3cf.js` (HTTP Cache) | Filterist (filtros) e regras de datas, em 19 idiomas |
| `[26c8]` | `vendors.26c88f19740f214b.js` (HTTP Cache) | gatilhos do quick add |
| `[tmpl]` | `vendors~app~template-preview…js` | editor rico |
| `[electron]` | `electron.js` do `app.asar` | casca desktop |
| `[asar]` | `resources/i18n/en/strings.json` do `app.asar` | textos dos menus da casca |

## Regras seguidas

- Só comportamento: regras, palavras-chave funcionais da sintaxe (como `today`, `overdue`, `p1`), atalhos, limites e ordem de opções.
- Nada de código, CSS, ícones, imagens ou textos de interface copiados, além de palavras-chave curtas. A evidência de bundle é o nome do arquivo do cache e um identificador curto.
- Nenhum dado pessoal: dos dados do usuário só entram nomes de campos, tipos e valores possíveis de enums. Nenhum título de tarefa, projeto, seção, etiqueta ou filtro, nenhum comentário, nome, e-mail, id, token ou cookie.
- Os dois apps não foram executados. Os dados de usuário do Todoist só foram lidos a partir de cópias.
- Quando o app e a documentação divergem, vale o app (ver [Conflitos entre fontes](#conflitos-entre-fontes)).
- Cada item da matriz foi conferido nos dois lados. Os que ficaram com um lado sem prova estão marcados como *não confirmado*. Afirmações que não se sustentaram na conferência ficaram de fora.

## Resumo por área

"Igual" quer dizer que o ReaDo já se comporta como o original. "Diferente" quer dizer que o ReaDo faz de outro jeito, às vezes de propósito (está indicado na tabela da área).

| Área | Igual | Parcial | Falta | Diferente | Fora do escopo | Total |
|---|---|---|---|---|---|---|
| Tarefas | 4 | 3 | 5 | 5 | 0 | 17 |
| Projetos e seções | 4 | 0 | 6 | 2 | 1 | 13 |
| Datas e recorrência | 2 | 5 | 2 | 0 | 0 | 9 |
| Adicionar tarefa (quick add) | 1 | 4 | 6 | 1 | 1 | 13 |
| Lembretes | 1 | 1 | 3 | 0 | 1 | 6 |
| Filtros e etiquetas | 4 | 5 | 8 | 3 | 1 | 21 |
| Visões | 1 | 9 | 4 | 0 | 0 | 14 |
| Comentários e anexos | 0 | 1 | 2 | 1 | 1 | 5 |
| Busca e comandos | 0 | 1 | 1 | 1 | 0 | 3 |
| Teclado | 3 | 3 | 4 | 2 | 0 | 12 |
| Produtividade | 0 | 2 | 3 | 1 | 0 | 6 |
| Histórico, atividade e desfazer | 0 | 0 | 1 | 1 | 0 | 2 |
| Preferências e temas | 2 | 1 | 4 | 0 | 0 | 7 |
| Desktop | 2 | 4 | 3 | 1 | 1 | 11 |
| Dados | 0 | 2 | 1 | 1 | 0 | 4 |
| Acessibilidade e idiomas | 0 | 3 | 0 | 0 | 0 | 3 |
| Fora do escopo (conta e nuvem) | 0 | 0 | 0 | 0 | 4 | 4 |
| **Total** | **24** | **44** | **53** | **19** | **10** | **150** |

Quatro itens ficaram *não confirmados* (duplicar seção, texto não reconhecido no filtro, temas nomeados e integrações). As etapas E40 a E51 e os refinamentos das etapas pendentes estão no [PLANO.md](PLANO.md); a coluna "Etapa" das tabelas abaixo aponta para elas. "Backlog" é um item sem release definida.

## Recursos por área

Em cada tabela: o comportamento do Todoist com a evidência curta, a situação no ReaDo com o arquivo onde foi conferida e a etapa que cobre a diferença.

### Tarefas

| Recurso | No Todoist | No ReaDo | Etapa |
|---|---|---|---|
| Criar, editar, concluir e reabrir tarefa | Concluir tira a tarefa da lista e conta no histórico e no karma; reabre-se pelas concluídas visíveis. Evid.: [5622] TASK_ACTIONS_COMPLETE_TASK. | **igual** (`main/db/tasks.ts:678-700`) | M1, E7 |
| Limites de nome (500) e descrição (16383) com contador e transbordo do texto colado para a descrição | Nome até 500, descrição até 16383; texto colado que passa do limite do título vai para a descrição. Evid.: [3673] constantes 500 e 16383; página de limites. | **diferente** — O ReaDo aceita 2000/20000, sem contador e sem transbordo. A página de limites, reaberta, confirma 500/16.383. (`main/ipc/validation.ts:7-8`) | E47 (decisão 23) |
| Profundidade de subtarefas | Recuo de 1 a 5 (raiz + 4 níveis). Evid.: [3673] constante de recuo máximo 5. | **igual** (`shared/tree.ts:7`) | E14 |
| Tarefa não concluível (prefixo '* ') | Conteúdo começando com '* ' não tem caixa de conclusão; o filtro 'uncompletable' a encontra. Evid.: [3673] prefixo "* ". | **falta** (sem ocorrência no código) | E40c |
| Tarefa de continuação (follow-up ao concluir) | Uma linha especial na descrição cria uma nova tarefa quando a atual é concluída (campo _follow_up_of). Evid.: [3673] marcador "When completed, add task". | **falta** — Não foi conferido se o recurso está liberado para todos ou atrás de flag. | Backlog |
| Prioridades p1–p4 e teclas 1–4 | 4 níveis (API 4 = p1); teclas 1–4 na tarefa em foco. Evid.: [5622] TASK_ACTIONS_SET_PRIORITY_LEVEL_1..4. | **igual** (`lib/commands.ts:52-55`) | E15 |
| Duração da tarefa | {amount, unit: minute\|day}; em minutos, de 1 a 1439. Evid.: [3673] unit minute/day. | **falta** — O E35b só prevê aviso na importação. (sem ocorrência no código) | E43 |
| Prazo (deadline) | Data-limite separada do vencimento, só dia (sem hora); teclas d e shift+d. Evid.: [worker] recusa prazo com hora. | **falta** — O E35b só prevê aviso na importação. (sem ocorrência no código) | E42 |
| Duplicar tarefa | A cópia entra logo abaixo e leva só as subtarefas ativas; não copia comentários nem lembretes personalizados. Evid.: [5622] TASK_ACTIONS_DUPLICATE_TASK; doc (só ativas). | **diferente** — O ReaDo também copia as subtarefas concluídas. O lado Todoist do 'só ativas' vem da doc. (`main/db/tasks.ts:852-888`) | E40d |
| Copiar link e copiar como texto | Copiar link (shift+ctrl+c) e 'Copy as text' em Markdown. Evid.: [7959] "Copy as text". | **parcial** — Não existe 'copiar como texto' nem o atalho shift+ctrl+c. (`components/TaskMenu.tsx:104-227`) | E40e |
| Mover tarefa para projeto/seção | 'Move to…' (tecla v), leva as subtarefas. Evid.: [5622] TASK_ACTIONS_CHANGE_PROJECT (v). | **igual** — A tecla é outra (m no ReaDo); ver o item de teclado. (`commands.ts:57`) | E11b, E14; tecla no E41 |
| Excluir tarefa | Exclusão permanente (shift+del), sem desfazer. Evid.: [5622] TASK_ACTIONS_DELETE_TASK (shift+del). | **diferente** — O ReaDo pede confirmação e permite desfazer. (`shared/history-actions.ts:14`) | E11 (mantida); tecla no E41 |
| Seleção múltipla e ações em lote | ctrl+clique, shift+setas, ctrl+a, x; vírgula leva o foco à barra; barra com data, mover, etiquetas, excluir e mais. Evid.: [5622] FOCUS_MULTISELECT_TOOLBAR (,). | **parcial** — As ações em lote existem. Faltam x, vírgula, shift+setas e ctrl+a. (`shared/api.ts:110-123`) | E41 |
| Subtarefas ao concluir uma tarefa-mãe recorrente | Preferência reset_recurring_subtasks (padrão desligada) reabre as subtarefas. Evid.: [3673] reset_recurring_subtasks (padrão falso). | **diferente** — No ReaDo a reabertura é sempre ligada, sem preferência. (`main/db/tasks.ts:650-657`) | E40g (decisão 21) |
| Colar várias linhas cria várias tarefas | Pergunta 'Add {count} tasks?' e oferece uma tarefa ou uma por linha. Evid.: [5622] "Add {count} tasks?". | **falta** (sem ocorrência no código) | E40f |
| Etiquetas por tarefa (limite) | Até 100 etiquetas por tarefa. Evid.: help/articles/205064592 (Labels per task: 100). | **diferente** — O ReaDo aceita até 50. (`validation.ts:35`) | E47 |
| Expandir/recolher subtarefas | shift+e expande ou recolhe; is_collapsed por tarefa. Evid.: [5622] TASK_ACTIONS_EXPAND_OR_COLLAPSE_TASK (shift+e). | **parcial** — Recolhe, mas sem atalho, e o estado fica no localStorage. (`store/appStore.ts:185`) | E41 |

### Projetos e seções

| Recurso | No Todoist | No ReaDo | Etapa |
|---|---|---|---|
| Projetos com cor (20 nomes), favorito e layout | 20 cores nomeadas, favorito, layout lista/quadro/calendário/tabela. Evid.: [16b3] enum de 20 cores. | **igual** — O layout do ReaDo fica só em lista/quadro (ver visões). (`shared/palette.ts:14`) | E16, E39 |
| Limites de nome (projeto 120, etiqueta 60, filtro 60) | Projeto 120, etiqueta 60, filtro 60, consulta de filtro 1024. Evid.: [9598] constantes 120/60/60; página de limites. | **diferente** — O ReaDo aceita 200 em todos os nomes e 1000 na consulta. Limite do nome de seção no Todoist: 2.048 pela doc; o app não mostrou limite (ver conflitos). (`validation.ts:6`) | E47 (decisão 23) |
| Profundidade de subprojetos | Raiz + 3 níveis de recuo (maxLevel 4 com indent iniciando em 1). Evid.: [app] maxLevel do arrasto; [3673] constante 4. | **diferente** — O ReaDo vai até a raiz + 2 níveis (decisão 8). A doc reaberta diz 'three indent levels'. (`shared/project-tree.ts:9`) | E47 (decisão 19) |
| Arquivar e desarquivar projeto | Projetos arquivados aparecem em 'Archived projects only' e podem ser restaurados. Evid.: [app] "Archived projects only". | **igual** (`main/db/archive.ts:25-172`) | M9, E16c |
| Duplicar projeto | Cópia com 'Copy of', leva seções e tarefas ativas. Evid.: menu do projeto no app; doc de projetos. | **falta** (sem ocorrência no código) | E25c |
| Seções: criar, renomear, reordenar, excluir | Seções com renomear, arrastar e excluir (exclui as tarefas). Evid.: [5622] PROJECT_ADD_SECTION (s). | **igual** — No ReaDo as seções não entram no desfazer (E24a). (`main/db/sections.ts:24-113`) | M2; desfazer no E24a |
| Arquivar seção | Seções arquiváveis (is_archived, archived_at), com confirmação. Evid.: [ptBR] "+1 archived section". | **falta** (sem ocorrência no código) | E25a (decisão 22) |
| Mover seção para outro projeto | 'Move section?' leva as tarefas. Evid.: [5622] "Move section?". | **falta** (sem ocorrência no código) | E25b |
| Duplicar seção e copiar link da seção *(não confirmado)* | Duplicar (prefixo 'Copy of') e copiar link. Evid.: só a doc (introduction-to-sections). | **falta** — Lado ReaDo conferido; lado Todoist sem evidência no bundle. (sem ocorrência no código) | E25d |
| Comentários de projeto | Comentários no projeto (tecla c sem tarefa selecionada). Evid.: [5622] PROJECT_VIEW_OPEN_COMMENTS (c). | **falta** (`main/db/comments.ts:23-27`) | Backlog |
| Ícones de projeto | Catálogo de ícones em categorias. Evid.: [16b3] catálogo de ícones (ex.: day_and_night). | **falta** (`shared/types.ts:7-20`) | Backlog |
| Reordenar projetos por arrasto | Ordem manual por arrasto, sem ordenação por data. Evid.: [app] arrasto com maxLevel. | **igual** (`components/Sidebar.tsx:353`) | E16 |
| Limites de quantidade (20 seções, 300 tarefas por projeto, projetos por plano) | max_sections=20, max_tasks=300; projetos 5/300 conforme o plano. Evid.: [3673] max_sections 20; página de limites. | **fora do escopo** — São limites do plano comercial. O ReaDo não tem limite. | Fora do escopo |

### Datas e recorrência

| Recurso | No Todoist | No ReaDo | Etapa |
|---|---|---|---|
| Datas em linguagem natural | dateist em 19 idiomas mais inglês; today, next monday, 3rd monday in may, in 2 months, -2 days etc. Evid.: [3673] opções us_dates, am_pm, next_week. | **parcial** — Só pt e en. Não foi conferido expressões como 'mid January' e 'end of month'. (`shared/parser.ts:344-600`) | E48 |
| Recorrências (every N, workday, n-ésimo dia, starting/ending/for, every N hours) | Ampla sintaxe, inclusive horas, início e fim. Evid.: [16b3] regra composta starting/ending. | **parcial** — Faltam 'starting/ending/for' no texto (E20e) e a recorrência por hora. (`parser.ts:184-273`) | E20f, E48 |
| Recorrência a partir da conclusão (every!) | '!' depois da palavra de recorrência passa a contar da conclusão. Evid.: [worker] from_completion. | **parcial** — O modo existe no motor e no editor; falta a sintaxe 'every!' no quick add. (`validation.ts:34`) | E20e |
| Preferências de início da semana, 'next week' e fim de semana | start_day, next_week e weekend_start_day (1–7). Evid.: [3673] next_week, start_day, weekend_start_day. | **parcial** — O ReaDo só tem início da semana (segunda ou domingo). (`shared/types.ts:144`) | E50 |
| Reagendar atrasadas em lote (Hoje) | Bloco de atrasadas com 'Reschedule'. Evid.: [7959] RESCHEDULE_OVERDUE. | **igual** (`MainView.tsx:1118`) | E12a |
| Adiar (postpone) | Ação 'Postpone' leva tarefas à próxima data ('Postponed {count} tasks'). Evid.: [7959] "Postponed {count} tasks". | **falta** — A semântica exata (próxima ocorrência ou amanhã) vem só da doc. (sem ocorrência no código) | E40a |
| Concluir para sempre (recorrente) | 'Complete forever' encerra a recorrência. Evid.: [5818] "Complete forever". | **falta** — No ReaDo, dá para remover a recorrência e concluir. (sem ocorrência no código) | E40b |
| Tipos de data (dia inteiro, hora flutuante, fuso fixo) | due.date com ou sem hora, campo timezone para fuso fixo. Evid.: API v1 (Due dates): campo timezone. | **parcial** — Não há fuso fixo efetivo. (`shared/types.ts:31-56`) | Mantida (decisão 17) |
| Cor da data por proximidade | Atrasada, hoje, amanhã, até 7 dias, depois. Evid.: E39 (valores do app instalado). | **igual** (`lib/format.ts:96-110`) | E39 |

### Adicionar tarefa (quick add)

| Recurso | No Todoist | No ReaDo | Etapa |
|---|---|---|---|
| #projeto no quick add (com criação de novo) | # ou № abre seletor com busca e 'create-new'. Evid.: [26c8] gatilho # (e №) com create-new. | **parcial** — O ReaDo reconhece #projeto e #"nome". Não foi conferido se cria projeto novo nem se há seletor ao digitar. (`parser.ts:286-320`) | E20a |
| /seção no quick add | / abre seletor de seção, com criar nova. Evid.: [26c8] gatilho / com create-new. | **falta** (`parser.ts` sem o recurso) | E20a |
| Etiqueta com @ e % | Gatilho @ com alternativa %, cria a etiqueta se não existir. Evid.: [26c8] gatilho @ e alternativo %. | **parcial** — Falta o %; a doc diz que o @ será aposentado. (`parser.ts:286-320`) | E20g |
| Prioridade no texto | p1–p4 e gatilho '!!'; '!' sozinho é lembrete. Evid.: [26c8] prioridade !! e lembrete !. | **diferente** — O '!1–!4' do ReaDo usa o gatilho de lembrete do Todoist. O E20c já prevê exigir unidade no lembrete. (`parser.ts:286-320`) | E20d (decisão 20) |
| Lembrete no texto (!30mb, !15m, !later, !tomorrow) | ! cria lembrete relativo ou absoluto, com presets. Evid.: [worker] "Absolute reminder has no time". | **falta** — Depende do E21a. (`parser.ts` sem o recurso) | E20c (decisão 20) |
| {prazo} no quick add | {data} define o deadline; {no deadline} remove. Evid.: [26c8] gatilho { (prazo). | **falta** (sem ocorrência no código) | E42 |
| Duração no texto (for 30min, [45m]) | 'for …' ou colchetes; 'no duration' remove. Evid.: [worker] DURATION_PATTERN. | **falta** (`parser.ts:349`) | E43 |
| Reconhecimento inteligente de data e como desligá-lo | Destaque da data; preferência dateist_inline_disabled; dateist_lang separado. Evid.: [3673] parseFreeText; dateist_inline_disabled. | **parcial** — O ReaDo mostra a prévia, mas não tem preferência para desligar. Não foi conferido o desligar por palavra. (`QuickAddPreview.tsx`) | E20h |
| Personalização dos botões do quick add | Escolhe botões e ordem; mostra ou esconde etiquetas e descrição. Evid.: [3673] quick_add.features. | **falta** | Backlog |
| Salvar e criar a próxima (Enter / Shift+Enter / Ctrl+Enter) | Enter salva e abre outra; Shift+Enter abaixo; Ctrl+Enter acima. Evid.: [5622] SAVE_NEW, SAVE_AND_CREATE_BELOW/ABOVE. | **parcial** — O ReaDo põe 'acima/abaixo' só no menu. (`TaskComposer.tsx:52-61`) | E20i |
| Janela global de quick add | Janela própria (quick_add.html). Evid.: casca Electron (quick_add.html). | **igual** (`main/index.ts:231-256`) | M4 |
| Descrição no quick add | Campo de descrição (seta para baixo). Evid.: [5622] QUICK_ADD_DESCRIPTION (seta para baixo). | **falta** — O E20b prevê '//descrição'. (sem ocorrência no código) | E20b |
| +responsável | + atribui colaborador. Evid.: [26c8] gatilho + (colaborador). | **fora do escopo** | Fora do escopo |

### Lembretes

| Recurso | No Todoist | No ReaDo | Etapa |
|---|---|---|---|
| Lembrete absoluto e notificação nativa | Data e hora; a notificação abre a tarefa. Evid.: [electron] notificação de lembrete. | **igual** (`main/db/reminders.ts:26-120`) | M4, E21 |
| Lembrete relativo (minutos antes) | minute_offset, exige tarefa com hora. Evid.: [worker] "Nm/Nh before". | **falta** (`shared/types.ts:106-112`) | E21a |
| Lembrete automático | auto_reminder em minutos para tarefas com hora. Evid.: [3673] auto_reminder. | **falta** — Decisão 13: desligado; quando ligado, padrão de 30 min. (sem ocorrência no código) | E21b |
| Ações na notificação (concluir, adiar 30 min/3 h/amanhã 9h) | Só macOS/Windows; no Linux só o clique. Evid.: [electron] ações de adiar (macOS/Windows). | **falta** — No Linux o comportamento já é igual (só o clique). (`reminder-notifications.ts` sem o recurso) | E21c |
| Canais de notificação | reminder_push/desktop/email e 'Send test reminder'. Evid.: [3673] reminder_desktop/email/push. | **parcial** — Push e e-mail ficam fora do escopo. Falta o lembrete de teste. (`types.ts:147`) | E21d |
| Lembrete por local e urgente | location on_enter/on_leave com raio; is_urgent. Evid.: [3673] loc_trigger on_enter/on_leave. | **fora do escopo** — Só o celular entrega. | Fora do escopo |

### Filtros e etiquetas

| Recurso | No Todoist | No ReaDo | Etapa |
|---|---|---|---|
| Operadores & \| ! ( ) | Tokens AND, OR, NOT, LEFT, RIGHT. Evid.: [16b3] tokens AND, OR, NOT, LEFT, RIGHT. | **igual** — O ReaDo aceita também o E implícito. (`lib/filter.ts:73-79`) | E6 |
| Vírgula separa a consulta em listas | Divide em vírgula não escapada; uma lista por parte. Evid.: [16b3] divisão na vírgula não escapada. | **falta** (`filter.ts` sem o recurso) | E22j |
| Curinga * em nomes | Valor com * vira regex (#*Work, @home*). Evid.: [16b3] curinga * vira ".*". | **falta** — No ReaDo '*' sozinho significa 'todas'. A decisão 6 prevê aviso no upgrade. (`shared/i18n/keywords.ts:8`) | E22e |
| Escape de caracteres especiais | Barra invertida escapa ( ) \| & ! , no argumento. Evid.: [16b3] barra invertida escapa ( ) \| & ! ,. | **diferente** — O ReaDo usa aspas e não tem escape com barra. (`filter.ts:81`) | E22f |
| Qualquer data em linguagem natural como critério (monday, 3 may, date: X) | Todo texto do dateist vale como critério de data. Evid.: [3673] parseMultiple do dateist. | **parcial** (`filter.ts:365-374`) | E22a |
| date/due/created before\|after | Tokens DATE_BEFORE/AFTER, DUE_BEFORE/AFTER, CREATED_BEFORE/AFTER. Evid.: [16b3] DUE_BEFORE, DATE_AFTER, CREATED_BEFORE…. | **falta** (`filter.ts:395-433`) | E22a |
| Filtros de prazo (deadline:, deadline before/after, no deadline) | Tokens DEADLINE*, NO_DEADLINE. Evid.: [16b3] DEADLINE, NO_DEADLINE. | **falta** (sem ocorrência no código) | E42 |
| no time, no priority, no labels, no due date | Tokens NO_TIME, NO_PRIORITY, NO_LABELS, NO_DUE_DATE. Evid.: [16b3] NO_TIME, NO_PRIORITY, NO_LABELS, NO_DUE_DATE. | **falta** (`keywords.ts:7-31`) | E22d |
| Próximos N dias (next/within N days, -N days) | N variável, inclusive negativo. Evid.: [16b3] WITHIN_DAYS. | **parcial** — No ReaDo, só 7 dias fixos. (`keywords.ts:24`) | E22h |
| Períodos (this/next/last week, month, quarter, year) | 12 tokens de período; 'this week' ativo no lexer. Evid.: [16b3] THIS_WEEK … LAST_YEAR. | **parcial** — O ReaDo só tem this week e next week. (`keywords.ts:26-27`) | E22g |
| ##Projeto com subprojetos | PROJECT '## <X>' ou 'p: <X>'. Evid.: [16b3] PROJECT (## e p:). | **falta** (`filter.ts:404-409`) | E22b |
| /Seção no filtro | SECTION '/ <X>'; '!/*' = fora de seção. Evid.: [16b3] SECTION (/). | **falta** (`filter.ts` sem o recurso) | E22c |
| Busca textual no filtro (search:, q:) | search: e q:. Evid.: [16b3] SEARCH (search: e q:). | **parcial** — Falta 'q:'. (`filter.ts:411`) | E22i |
| created: X | Qualquer data em linguagem natural. Evid.: [16b3] CREATED (created: e added:). | **parcial** — Falta 'added:'. (`filter.ts:376-381`) | E22a, E22i |
| Termos básicos (overdue, today, no date, recurring, subtask, p1–p4, @etiqueta, #projeto) | Tokens equivalentes, com palavras-chave por idioma. Evid.: [16b3] OVERDUE (overdue, over due, od). | **igual** — Faltam 'od', 'over due', '%etiqueta', 'label:' e 'priority: N'. Overdue no ReaDo considera a hora (decisão 3). (`keywords.ts:7-31`) | E6; apelidos no E22i |
| uncompletable no filtro | Token UNCOMPLETABLE. Evid.: [16b3] UNCOMPLETABLE. | **falta** — Depende da tarefa não concluível. | E40c |
| Texto não reconhecido na consulta *(não confirmado)* | O motor tem as exceções UnrecognizedSymbolException e GrammarException. Evid.: [16b3] UnrecognizedSymbolException. | **diferente** — Não foram conferidos a mensagem nem o comportamento visível no Todoist. (`filter.ts:427-431`) | Mantida (E6) |
| Concluídas em filtros | Filtros não mostram concluídas. Evid.: doc de filtros (concluídas não suportadas). | **diferente** — O ReaDo vai além do original. (`keywords.ts:28`) | Mantida (vai além) |
| Filtros salvos (nome, consulta, cor, ordem, favorito) | Esquema com query, color, item_order, is_favorite, is_frozen. Evid.: [3673] esquema do filtro (query, is_frozen). | **igual** — Não há is_frozen (vem do plano). Os filtros não entram no desfazer (E24b). (`shared/types.ts:71-90`) | E18; desfazer no E24b |
| Etiquetas pessoais com cor, ordem e favorito | Etiquetas pessoais (até 500) e criação pelo seletor. Evid.: [5622] personalLabels. | **igual** (`shared/types.ts:71-90`) | E18 |
| Etiquetas compartilhadas e tokens de colaboração (assigned, shared, workspace) | sharedLabels, assigned to/by, added by, shared, workspace:. Evid.: [5622] sharedLabels; [16b3] ASSIGNED_TO, SHARED. | **fora do escopo** | Fora do escopo |

### Visões

| Recurso | No Todoist | No ReaDo | Etapa |
|---|---|---|---|
| Layouts por visão (lista, quadro, calendário, tabela) | LIST/BOARD/CALENDAR/TABLE em projeto, etiqueta, filtro, Hoje e Em breve. Evid.: [3673] LIST, BOARD, CALENDAR, TABLE. | **parcial** — O quadro só existe em projetos; o calendário, só no Em breve. (`types.ts:7`) | E45 |
| Layout de tabela | TABLE com colunas configuráveis (property_settings). Evid.: [3673] TABLE. | **falta** (sem ocorrência no código) | Backlog |
| Calendário semana e mês com barra 'sem data' | WEEK/MONTH, faixa de dia inteiro; soltar na barra lateral remove a data. Evid.: [7959] anúncio "Dropped here, it has no date". | **parcial** (`CalendarView.tsx:39-67`) | E23a |
| Ordenar por | MANUAL, ALPHABETICALLY, ASSIGNEE, DUE_DATE, DEADLINE, ADDED_DATE, PRIORITY, PROJECT, WORKSPACE; ASC/DESC. Evid.: [3673] enum de ordenação. | **parcial** — O ReaDo tem manual, data, prioridade, nome e criação. Falta ordenar por projeto. (`shared/view-options.ts:11`) | E44c |
| Agrupar por | ASSIGNEE, ADDED_DATE, DUE_DATE, DEADLINE, LABEL, PRIORITY, PROJECT, WORKSPACE. Evid.: [3673] enum de agrupamento. | **parcial** — Falta agrupar por data de criação. (`view-options.ts:13,34-40`) | E44d |
| Filtrar por, dentro da visão (filtered_by com presets) | Presets de data, prazo e criação. Evid.: [939] presets de "filtrar por". | **falta** | E44a |
| Mostrar concluídas na visão | show_completed_tasks, desligado por padrão. Evid.: [3673] show_completed_tasks (falso). | **parcial** — Não foi conferido se o ReaDo tem um interruptor. (`lib/selectors.ts:146,260`) | E44b |
| Barra lateral configurável (ocultar visões, contadores) | navigation.features e counts_shown. Evid.: [3673] navigation.counts_shown/features. | **parcial** — As visões existem, mas a barra lateral não é configurável. (`types.ts:247-255`) | E50 |
| Visão inicial (start_page) | Home view configurável. Evid.: start_page no app e na doc. | **falta** (sem ocorrência no código) | E50 |
| Em breve: semana, voltar a hoje, atrasadas no topo | Navegação semanal (shift+setas), t volta a hoje, atrasadas antes. Evid.: [5622] UPCOMING_VIEW_PREVIOUS_WEEK. | **parcial** (`MainView.tsx:177`) | E23a, E23f |
| Quadro por seções | Colunas por seção, coluna '(No Section)', colunas recolhíveis. Evid.: [7959] "(No Section)". | **parcial** — Não foi conferido o recolhimento de colunas no ReaDo. (`BoardView.tsx:1-33`) | E34b |
| Resumo da visão personalizada e 'Reset all' | Rótulo 'Sorted by…' e 'Reset all'. Evid.: [7959] "Reset all". | **falta** | E44e |
| Visão de concluídas | Visão 'Completed' (g c). Evid.: [5622] GO_TO_COMPLETED (g c). | **parcial** | E44f |
| Arrastar para reagendar entre dias | Arrastar no Em breve ou no calendário reagenda. Evid.: doc do Em breve. | **igual** (`MainView.tsx:304`) | E12b, E12c |

### Comentários e anexos

| Recurso | No Todoist | No ReaDo | Etapa |
|---|---|---|---|
| Comentários em tarefa | Criar, editar e excluir; reações; notificar pessoas. Evid.: [3673] posted_uid, file_attachment, reactions. | **parcial** — Reações e notificações ficam fora do escopo. (`main/db/comments.ts:23-74`) | E19a |
| Limites de comentário e anexo | Comentário até 15.000 caracteres e 1 anexo. Evid.: página de limites (15.000). | **diferente** — O '1 anexo por comentário' vem só da doc. (`validation.ts:177-178`) | E19e, E47 |
| Colar/arrastar anexo e colar arquivo para criar tarefa | Arquivo colado vira tarefa com anexo; imagem aberta pelo SO vai ao quick add. Evid.: [electron] "Sending opened file to Quick Add". | **falta** (sem ocorrência no código) | E19b |
| Formatação Markdown | Editor rico (títulos, tachado etc.) no nome, na descrição e nos comentários. Evid.: [tmpl] enums de formatação (tachado, títulos). | **falta** (`shared/markdown.ts` sem o recurso) | E19d |
| Reações, menções e notificar pessoas | reactions, uids_to_notify. Evid.: IndexedDB (uids_to_notify, reactions). | **fora do escopo** | Fora do escopo |

### Busca e comandos

| Recurso | No Todoist | No ReaDo | Etapa |
|---|---|---|---|
| Busca global | Tarefas, projetos, seções, comentários e etiquetas; aceita sintaxe de filtro. Evid.: [5622] OPEN_QUICK_FIND (f, /, shift+/). | **parcial** — Não busca em comentários nem aceita sintaxe de filtro. Faltam as teclas f e shift+/. (`lib/search.ts:5-98`) | E19c, E46 |
| Buscar tarefas concluídas | 'Search completed tasks'. Evid.: [5818] "Search completed tasks". | **falta** (`search.ts` sem o recurso) | E46 |
| Quick Find / menu de comandos | ctrl+k abre menu único de busca e comandos. Evid.: [5622] OPEN_COMMAND_MENU (ctrl+k). | **diferente** — No ReaDo, busca e comandos ficam separados. (`commands.ts:35-36`) | E46 (decisão 25) |

### Teclado

| Recurso | No Todoist | No ReaDo | Etapa |
|---|---|---|---|
| Ações de uma tecla na tarefa em foco | e concluir, ctrl+e editar, t data, d prazo, v mover, x selecionar, shift+del excluir, y prioridade, l etiquetas, c comentar. Evid.: [5622] TASK_ACTIONS_* (e, t, d, v, y, l, c). | **diferente** — O mesmo E tem ação oposta. Faltam y, l, c e shift+t. (`commands.ts:50-63`) | E41 (decisão 18) |
| Sequências g+letra e o+letra | g i/t/u/v/c/l/p//, h; o p/h/n/u/s/t. Evid.: [5622] GO_TO_INBOX (g i) e outros. | **diferente** (`commands.ts:39-41`) | E41 |
| m alterna barra lateral; F6 alterna foco | TOGGLE_APP_SIDEBAR m; MOVE_FOCUS_BETWEEN_SIDEBAR_AND_VIEW f6. Evid.: [5622] TOGGLE_APP_SIDEBAR, MOVE_FOCUS_BETWEEN_SIDEBAR_AND_VIEW. | **falta** — No ReaDo, m é mover. (sem ocorrência no código) | E41 |
| Recuo Ctrl+] / Ctrl+[ | INCREASE/DECREASE_INDENT. Evid.: [5622] TASK_ACTIONS_INCREASE/DECREASE_INDENT_TASK. | **igual** (`commands.ts:60-61`) | E14a |
| Navegação j/k, setas, Home/End | NEXT_TASK down/j; SCROLL_TO_HOME home. Evid.: [5622] TASK_ACTIONS_NEXT_TASK (down, j). | **igual** (`commands.ts:46-49`) | E15a |
| ? para a ajuda de atalhos e Esc | OPEN_KEYBOARD_SHORTCUTS_MODAL ?, DISMISS Escape. Evid.: [5622] OPEN_KEYBOARD_SHORTCUTS_MODAL, DISMISS. | **igual** (`commands.ts:38`) | E15, E31 |
| Desfazer (z e ctrl+z) | UNDO z, ctrl+z. Evid.: [5622] UNDO (z, ctrl+z). | **parcial** — Falta o 'z'. O ReaDo tem também refazer. (`commands.ts:44-45`) | E41 |
| q quick add; a/shift+a nova tarefa no fim/topo | OPEN_QUICK_ADD q; ADD_TASK_BOTTOM a; ADD_TASK_TOP shift+a. Evid.: [5622] OPEN_QUICK_ADD, ADD_TASK_BOTTOM/TOP. | **parcial** (`commands.ts:35`) | E41 |
| Arrasto pelo teclado (shift+space, setas, F6, space) | PICK_UP_TASK shift+space; KEYBOARD_DRAG_TO_SIDEBAR F6. Evid.: [5622] TASK_ACTIONS_PICK_UP_TASK, KEYBOARD_DRAG_*. | **parcial** — O ReaDo usa as teclas padrão do dnd-kit, sem shift+space nem F6. No quadro fica pendente (E34b). (`MainView.tsx:186`) | E41, E34b |
| Atalhos de projeto (s, shift+v, d/p/n/r, w, c, i) | PROJECT_ADD_SECTION s, PROJECT_TOGGLE_VIEW shift+v, PROJECT_SORT_*. Evid.: [5622] PROJECT_ADD_SECTION, PROJECT_TOGGLE_VIEW, PROJECT_SORT_*. | **falta** (`commands.ts` sem o recurso) | E41 |
| Atalhos de calendário/Em breve (t, shift+setas) | CALENDAR_GO_TO_TODAY t; CALENDAR_NEXT_WEEK_OR_MONTH shift+right. Evid.: [5622] CALENDAR_GO_TO_TODAY, CALENDAR_NEXT_WEEK_OR_MONTH. | **falta** (`commands.ts` sem o recurso) | E23a |
| Imprimir (ctrl+p) e zoom (ctrl+= / - / 0) | PRINT_VIEW ctrl+p; zoom no menu Exibir. Evid.: [5622] PRINT_VIEW (ctrl+p); menu Exibir. | **falta** (`main/index.ts:576-578`) | E51 |

### Produtividade

| Recurso | No Todoist | No ReaDo | Etapa |
|---|---|---|---|
| Karma e níveis | Níveis 0–7: Beginner 0, Novice 500, Intermediate 2500, Professional 5000, Expert 7500, Master 10000, Grand Master 20000, Enlightened 50000. Evid.: [3673] tabela de níveis (0 a 7). | **diferente** — O ReaDo não tem níveis nem perde pontos por atraso. (`main/db/completions.ts:88-117`) | E26c (decisão 24) |
| Metas diária e semanal e sequências | daily_goal, weekly_goal, streaks. Evid.: [3673] daily_goal, weekly_goal. | **parcial** (`lib/productivity.ts:17-80`) | E26a |
| Dias de folga e modo férias | days_off, karma_vacation. Evid.: [ptBR] texto do modo férias; days_off. | **falta** (sem ocorrência no código) | E26b |
| Desligar karma e comemorações | karma_disabled, is_celebrations_enabled. Evid.: esquema do usuário (karma_disabled, is_celebrations_enabled). | **falta** | E26d |
| Gráficos de 7 dias e 4 semanas | Concluídas por dia e semana, por cor de projeto. Evid.: days_items, week_items no app; doc de produtividade. | **parcial** — Falta a visão de 4 semanas. (`productivity.ts:17-80`) | E26e |
| Insights do projeto | PROJECT_VIEW_TOGGLE_INSIGHTS (i). Evid.: [5622] PROJECT_VIEW_TOGGLE_INSIGHTS (i). | **falta** | Backlog |

### Histórico, atividade e desfazer

| Recurso | No Todoist | No ReaDo | Etapa |
|---|---|---|---|
| Desfazer | Toast/z/ctrl+z em conclusão, arrasto e mudanças de visão; exclusão não se desfaz. Evid.: [5622] UNDO; doc (exclusão sem desfazer). | **diferente** — O ReaDo vai além em tarefas e projetos, mas seções, filtros, comentários e lembretes ficam fora (E24). (`shared/history-actions.ts:8-36`) | E9, E24 (vai além) |
| Registro de atividades | Visão /app/activity com filtros por ação e projeto e exportação. Evid.: [5818] "Global Activity Log". | **falta** (sem ocorrência no código) | E25e |

### Preferências e temas

| Recurso | No Todoist | No ReaDo | Etapa |
|---|---|---|---|
| Temas nomeados *(não confirmado)* | todoist, moonstone, tangerine, kale, blueberry, lavender, gold, dark, raspberry, old_school. Evid.: [theme] mapa de temas (não reaberto). | **falta** — O arquivo `[theme]` não foi reaberto. A doc lista 7 temas mais um extra. Lado ReaDo conferido. (`types.ts:142`) | Backlog |
| Aparência clara/escura/sistema | theme_appearance light\|dark\|system. Evid.: theme_appearance light/dark/system. | **igual** (`types.ts:142`) | M1 |
| Formato de data | date_format DD-MM-YYYY ou MM-DD-YYYY. Evid.: [3673] date_format. | **falta** | E50 |
| Formato de hora 12/24 h | time_format. Evid.: time_format. | **igual** (`types.ts:143`) | M4 |
| Idioma e fuso | lang e tz_info escolhidos pelo usuário. Evid.: lang e tz_info. | **parcial** — O fuso segue o do sistema. (`shared/i18n/index.ts:9-10`) | E27c2 |
| Som ao concluir | completed_sound_desktop. Evid.: [app] completed_sound_desktop. | **falta** | E50 |
| Ligar/desligar o reconhecimento inteligente de datas | dateist_inline_disabled e dateist_lang. Evid.: [3673] dateist_inline_disabled, dateist_lang. | **falta** | E20h |

### Desktop

| Recurso | No Todoist | No ReaDo | Etapa |
|---|---|---|---|
| Ícone e menu da bandeja | No Linux: lista de tarefas, atalhos de visões, favoritos, projetos, configurações, ficar na bandeja, sair. Evid.: [electron] menu da bandeja no Linux. | **parcial** — Faltam favoritos, a lista de tarefas e Filtros e Etiquetas. Os textos estão fixos em português. (`main/index.ts:299-330`) | E51 |
| Atalho global de quick add configurável | quick_add configurável; sem padrão no Linux, mas registra o que estiver configurado. Evid.: [electron] registro do atalho quick_add. | **parcial** (`index.ts:65,360-383`) | E27a |
| Atalho global para mostrar/ocultar a janela | activate (Super+Alt+S no Windows). Evid.: [electron] registro do atalho activate. | **falta** | E27a |
| Deep links | todoist:// com today, inbox, upcoming, project, task, openquickadd, filter, label, search, notifications etc. Evid.: [electron] deepLinkEndpoints. | **parcial** — O esquema reado:// é próprio (nota legal). (`index.ts:385-427`) | E28b |
| Contador no ícone (badge) | Linux setBadgeCount; mac dock; Windows overlay. Evid.: [electron] setBadgeCount no Linux. | **igual** — No Windows fica para o E28a. (`index.ts:352-353`) | M4; Windows no E28a |
| Iniciar com o sistema, minimizado, ficar na bandeja | open_on_system_startup, system_startup_minimized (--hidden), stay_in_tray. Evid.: [electron] setLoginItemSettings com --hidden. | **parcial** — Falta iniciar minimizado. Os dois usam setLoginItemSettings, API do Electron que só funciona em macOS/Windows, então no Linux nenhum dos dois inicia com o sistema. (`index.ts:646`) | E51 |
| Várias janelas, janela no topo, voltar/avançar | ctrl+shift+n, ctrl+alt+shift+n, ctrl+f11, alt+setas. Evid.: [5622] TOGGLE_FLOATING_WINDOW (ctrl+f11). | **falta** (`index.ts:131`) | E51; várias janelas no Backlog |
| Menu da aplicação (Linux/Windows) | App, Arquivo, Editar, Exibir (zoom, recarregar), Janela, Ajuda, solução de problemas. Evid.: [asar] strings mainMenu.*. | **falta** — O ReaDo só tem menu no macOS. (`index.ts:576-578`) | E51 |
| Atualização automática | electron-updater com canais; baixa e instala ao sair. Evid.: [electron] canais latest/beta/alpha. | **diferente** — No ReaDo é opt-in, sem canais (decisão 15). (`main/updates.ts:41`) | Mantida (decisão 15) |
| Instância única | O segundo processo repassa deep link ou arquivos. Evid.: [electron] instância única. | **igual** (`index.ts:605-612`) | M4 |
| Ressincronizar ao acordar | powerMonitor 'resume' pede sincronização. Evid.: [electron] powerMonitor resume. | **fora do escopo** — Não há sincronização; o ReaDo reaproveita o evento para os lembretes. (`reminder-notifications.ts:71-72`) | Fora do escopo |

### Dados (importar, exportar, backup, modelos)

| Recurso | No Todoist | No ReaDo | Etapa |
|---|---|---|---|
| Exportar projeto em CSV | Exporta com datas relativas opcionais. Evid.: [ptBR] texto sobre datas relativas no CSV. | **falta** (sem ocorrência no código) | E49 |
| Importar CSV para um projeto | Importa CSV UTF-8 para projeto ou como modelo. Evid.: [5622] PROJECT_VIEW_IMPORT ("Import from CSV"). | **parcial** — O ReaDo importa tudo de uma vez, não por projeto. (`main/todoist-import-core.ts:49,116`) | E49 |
| Backups automáticos e manuais | Backup diário e 'Create backup'. Evid.: [ptBR] "Create backup". | **diferente** — Formato e intervalo diferentes. O ZIP de CSV com 21 cópias vem só da doc. (`main/auto-backup.ts:11,13`) | E27b |
| Modelos (templates) | Galeria, salvar projeto como modelo, importar, limite 100. Evid.: [5818] "Save as template". | **parcial** — A galeria pública fica fora do escopo. (`main/db/templates.ts:62-195`) | E49; galeria fora do escopo |

### Acessibilidade e idiomas

| Recurso | No Todoist | No ReaDo | Etapa |
|---|---|---|---|
| Idiomas da interface | Pacotes por idioma (há pt_BR). Evid.: [ptBR] pacote pt_BR. | **parcial** (`shared/i18n/index.ts:9-10`) | E27c2 |
| Palavras-chave de filtro e datas em 19 idiomas | Filterist e dateist em cs, da, de, en, es, fi, fr, it, ja, ko, nb, nl, pl, pt, ru, sv, tr, zh_cn, zh_tw. Evid.: [16b3] tokens em 19 idiomas. | **parcial** (`keywords.ts:1-6`) | Backlog |
| Arrasto acessível e anúncios para leitor de tela | Anúncios no arrasto; F6 entre barra lateral e visão. Evid.: [7959] anúncios de arrasto. | **parcial** — Falta o F6. (`lib/dndAccessibility.ts:19`) | E41 |

### Fora do escopo (itens da matriz)

| Recurso | No Todoist | No ReaDo | Etapa |
|---|---|---|---|
| Sincronização na nuvem e conta (sync, login OAuth, MFA) | sync_token, com.todoist://oauth2redirect. Evid.: [electron] com.todoist:// (OAuth). | **fora do escopo** | Fora do escopo |
| Colaboração, workspaces, pastas de equipe e projetos públicos | Compartilhar projeto, responsáveis, workspaces, folders. Evid.: [5818] folderId, workspaceId. | **fora do escopo** | Fora do escopo |
| Ramble e Todoist Assist (IA) | OPEN_QUICK_ADD_RAMBLE shift+q; quick_add_ramble global. Evid.: [5622] OPEN_QUICK_ADD_RAMBLE; [electron] quick_add_ramble. | **fora do escopo** | Fora do escopo |
| Integrações (Google Calendar, iCal do projeto, e-mail para projeto, extensões) *(não confirmado)* | Assinar calendário, encaminhar e-mail, integrações. Evid.: rotas integrations e calendars no app e na doc (não reabertas). | **fora do escopo** — Não foi reaberto essas rotas. | Fora do escopo |

## Diferenças mantidas de propósito

O ReaDo segue diferente do original nestes pontos, por decisão já registrada no plano:

| Ponto | Todoist | ReaDo | Motivo |
|---|---|---|---|
| Excluir tarefa | exclusão permanente, sem desfazer | pede confirmação e entra no desfazer | o histórico local é um ganho do ReaDo (M9, E9) |
| Desfazer | toast, `z` ou `ctrl+z`, por alguns segundos | histórico persistente com refazer | idem |
| Concluídas em filtros | filtros não mostram concluídas | `completed`/`concluída` funciona | o ReaDo vai além sem quebrar consultas do original |
| `overdue` | o avaliador do original não foi encontrado; a doc só dá o exemplo `overdue & !no time` | considera a hora | decisão 3 |
| Fuso fixo da data | campo `timezone` faz a hora valer num fuso fixo | `dueTimezone` só informativo | decisão 17 |
| Atualização | baixa e instala ao sair, com canais latest/beta/alpha | opt-in, instala só pelo botão | decisão 15 (sem assinatura) |
| Texto não reconhecido no filtro | o motor tem exceções de símbolo não reconhecido (*não confirmado* o que aparece na tela) | vira busca de texto com aviso | E6 |
| Esquema de deep link | `todoist://` | `reado://` | nota legal |
| Superfície principal no tema escuro | `#1f1f1f` com diálogos em `#282828` | `#282828` | E39 (fica para o passe de a11y) |

## Catálogo: sintaxe de filtros

Fonte principal: o Filterist do app (`[16b3]`), que tem as palavras-chave em 19 idiomas e sempre aceita o inglês junto. As formas em português são as do próprio pacote pt do app. Na coluna ReaDo, "igual" quer dizer que a forma já funciona hoje.

| Em inglês | Em português | Significado | ReaDo hoje | Etapa |
|---|---|---|---|---|
| `&` | `&` | E | igual (o ReaDo aceita também o E implícito) | E6 |
| `\|` | `\|` | OU | igual | E6 |
| `!` | `!` | NÃO (`!subtask`, `!no date`) | igual | E6 |
| `( )` | `( )` | agrupa, avaliado primeiro | igual | E6 |
| `,` | `,` | divide a consulta em listas, uma por parte; vírgula escapada não divide | falta | E22j |
| `\` | `\` | escapa `( ) \| & ! ,` dentro de um nome (`#One \& Two`) | falta (o ReaDo usa aspas) | E22f |
| `*` dentro de um nome (`#*Work`, `@home*`, `/*Work*`) | igual | curinga | falta (no ReaDo, `*` sozinho quer dizer "todas") | E22e |
| texto de data (`today`, `monday`, `3 may`, `-2 days`) | `hoje`, `segunda`, `3 maio`, `-2 dias` | tarefas com essa data | parcial (só palavras fixas) | E22a |
| `overdue`, `over due`, `od` | `atrasadas`, `atrasada`, `atrasado`, `vencidas`, `vencida` | atrasadas | parcial (faltam `od` e `over due`) | E22i |
| `no date` | `sem data` | sem data | igual | E6 |
| `no due date` | `sem data de vencimento` | sem data de vencimento | falta | E22d |
| `no time` | `sem horário` | com data, sem hora | falta | E22d |
| `no priority` | `sem prioridade`, `nenhuma prioridade` | p4 | falta | E22d |
| `no labels`, `no label` | `sem etiquetas`, `sem etiqueta` | sem etiqueta | falta | E22d |
| `recurring` | `recorrente` | recorrentes | igual | E6 |
| `subtask` | `subtarefa` | só subtarefas (`!subtask`: só tarefas-mãe) | igual | E6 |
| `uncompletable`, `incompletable` | `não completável`, `incompletável` | tarefas não concluíveis | falta | E40c |
| `view all` | `ver todas`, `ver todos`, `ver tudo` | todas as tarefas ativas | parcial (o ReaDo usa `all` e `*`) | E22i |
| `p1`–`p4`, `priority: N`, `priority N` | `prioridade: N`, `prioridade N` | prioridade | parcial (falta `priority:`) | E22i |
| `#Projeto`, `project: X` | `projeto: X` | só o projeto, sem subprojetos | parcial (falta `project:`) | E22i |
| `##Projeto`, `p: X` | iguais | projeto e subprojetos | falta | E22b |
| `/Seção`, `!/*` | iguais | seção com esse nome em qualquer projeto; `!/*` = fora de seção | falta | E22c |
| `@etiqueta`, `%etiqueta`, `label: X` | `etiqueta: X` | com a etiqueta | parcial (só `@`) | E22i |
| `search: X`, `q: X` | `pesquisar: X`, `buscar: X` | texto no conteúdo | parcial (só `search:`) | E22i |
| `date: X` | `vencimento: X` | data igual a X | falta | E22a |
| `date before: X`, `date after: X` | `vencimento antes de: X`, `vencimento depois de: X` | data antes ou depois de X | falta | E22a |
| `due: X`, `due before: X`, `due after: X` | `com vencimento em:`, `para fazer:`, `com vencimento antes de:`, `para fazer antes de:`, `com vencimento depois de:` | vencimento em, antes ou depois de X | parcial (`due:` só com valores fixos) | E22a |
| `deadline: X`, `{X}`, `deadline before: X`, `deadline after: X` | `prazo: X`, `prazo antes de:`, `prazo depois de:` | prazo | falta | E42 |
| `no deadline` | `sem prazo`, `sem deadline` | sem prazo | falta | E42 |
| `created: X`, `added: X` | `criada em:`, `criado em:`, `adicionada em:`, `adicionado em:` | criada na data X | parcial (só `today` e AAAA-MM-DD) | E22a, E22i |
| `created before: X`, `created after: X` | `criada antes de:`, `criada depois de:` | criada antes ou depois de X | falta | E22a |
| `next N days`, `within N days`, `N days` | `próximos N dias`, `dentro de N dias`, `em N dias`, `N dias` | nos próximos N dias; N negativo conta para trás | parcial (só N = 7) | E22h |
| `this week`, `this month`, `this quarter`, `this year` | `esta semana`, `este mês`, `este trimestre`, `este ano` | período corrente | parcial (só a semana) | E22g |
| `next week`, `next month`, `next quarter`, `next year` | `próxima semana`, `semana que vem`, `próximo mês`, `mês que vem`, `próximo trimestre`, `próximo ano`, `ano que vem` | próximo período | parcial (só a semana) | E22g |
| `last week`, `last month`, `last quarter`, `last year` | `semana passada`, `mês passado`, `trimestre passado`, `ano passado` (e `anterior`) | período anterior | falta | E22g |
| `assigned`, `assigned to:`, `assigned by:`, `added by:`, `to me`, `to others`, `shared`, `workspace:`, `personal` | `delegada a:`, `compartilhado`, `espaço de trabalho:` | colaboração e equipes | fora do escopo | — |

Outras regras do original:
- Um argumento (o texto depois de `#`, `@`, `/`, `search:` e afins) não pode conter `( ) | & ! ,` sem escape.
- A visão Hoje é montada com a consulta "atrasadas ou hoje" (excluindo as atribuídas a outras pessoas). Evid.: `[3673]`.
- Consulta com até 1.024 caracteres; nome do filtro com até 60 (página de limites).
- A documentação diz que `this week` não é suportado, mas o app 9.37.0 aceita (ver conflitos).

## Catálogo: sintaxe do quick add

Fonte: extensões do quick add (`[26c8]`) e o dateist (`[worker]`, `[16b3]`). Ao digitar `#`, `/` ou `@`, o original abre um seletor com busca e uma opção para criar o item.

| Marcador | Significado | Em português | ReaDo hoje | Etapa |
|---|---|---|---|---|
| texto de data (`today`, `tomorrow at 3pm`, `next monday`, `3rd may`) | vencimento, com hora | `hoje`, `amanhã às 15:00`, `próxima segunda`, `3 de maio` | parcial (pt e en, com chrono como reserva) | E33, E48 |
| `every …`, `every other …`, `every N …` | recorrência a partir da data agendada | `todo`, `toda`, `todos`, `todas`, `cada`, `a cada`, `diariamente`, `semanalmente`, `mensalmente`, `anualmente` | parcial | E33, E48 |
| palavra de recorrência terminada em `!` (`every!`) | recorrência a partir da conclusão | `a cada!` e afins | falta (o modo existe só no editor) | E20e |
| `after N days` (só doc) | vira `every! N days` | `depois de N dias` | falta | E20e |
| `starting X`, `ending X`, `for N months` | início e fim da recorrência | `começando a partir de X`, `terminando em X`, `durante N meses` | falta | E20f |
| `workday`, `every 3rd workday` | dias úteis | `dia útil`, `todo 3º dia útil` | parcial | E48 |
| `#Projeto` (ou `№Projeto`) | projeto, com criar novo | `#` | parcial (aceita `#"nome com espaço"`) | E20a |
| `/Seção` | seção, com criar nova; a doc diz que exige o projeto antes | `/` | falta | E20a |
| `@etiqueta`, `%etiqueta` | etiqueta, criada se não existir; a doc avisa que o `@` será aposentado | `@`, `%` | parcial (só `@`) | E20g |
| `p1`–`p4`, `!!1`–`!!4` | prioridade | `p1`–`p4` | diferente (o ReaDo usa `!1`–`!4`) | E20d |
| `!30mb`, `!1db`, `!1wb` | lembrete relativo: N antes do vencimento (`b` = before) | `!30ma`, `!1da`, `!1sa` (`a` = antes) | falta | E20c |
| `!15m`, `!2h` | lembrete daqui a N | iguais | falta | E20c |
| `!later`, `!tomorrow`, `!nextweek` | presets: +4 h arredondadas, amanhã 9h, próxima semana 9h | `!depois`, `!amanhã`, `!próxima semana` | falta | E20c |
| `{data}`, `{no deadline}` | prazo, só dia; remove o prazo | `{data}`, `{sem prazo}` | falta | E42 |
| `for 30min`, `for 1h 30m`, `[45m]`, `no duration` | duração; remove a duração | `por 30min`, `por 2 horas`, `[45m]`, `sem duração` | falta | E43 |
| `9:30-10:00`, `from 21:00 to 22:00` (só doc) | hora de início e duração | — | falta | E43 |
| `+Nome` | responsável | — | fora do escopo | — |
| `* ` no início | tarefa não concluível | igual | falta | E40c |
| várias linhas coladas | pergunta se cria uma tarefa por linha | — | falta | E40f |
| seta para baixo | abre o campo de descrição | — | falta | E20b |
| clicar na data destacada ou Backspace logo depois (só doc) | devolve a data reconhecida ao texto | — | falta | E20h |
| preferência "reconhecimento inteligente de datas" | desliga o reconhecimento; idioma de datas separado do da interface | — | falta | E20h |

Regras do original sobre lembretes no texto (`[worker]`): lembrete absoluto sem hora é recusado; o relativo exige tarefa com hora. Duração colada logo depois de `!` não conta como duração. O deep link `openquickadd` aceita `content`, `description`, `date` e `priority`.

## Catálogo: atalhos de teclado (Todoist × ReaDo)

Fonte: o mapa de atalhos do app (`[5622]`) e o `electron.js`. No original, os atalhos de uma tecla ficam suspensos enquanto se digita, e cada um tem também a tecla equivalente no layout russo. Na coluna ReaDo, "—" quer dizer que não há atalho.

| Todoist | Ação | ReaDo hoje | Etapa |
|---|---|---|---|
| `q` | abrir o quick add | `Q` | igual |
| `a` / `shift+a` | nova tarefa no fim / no topo da lista | — | E41 |
| `alt+p` | adicionar projeto | — | E41 |
| `f`, `/`, `shift+/` | busca | `/` e `Ctrl+K` | E41 |
| `ctrl+k` | Quick Find: busca e comandos num menu só | `Ctrl+K` busca; `Ctrl+Shift+P` paleta | E46 |
| `m` | mostrar ou ocultar a barra lateral | `M` = mover | E41 |
| `f6`, `shift+f6` | alternar o foco entre barra lateral e visão | — | E41 |
| `?` | ajuda de atalhos | `?` | igual |
| `z`, `ctrl+z` | desfazer | `Ctrl+Z` (e refazer `Ctrl+Shift+Z`/`Ctrl+Y`) | E41 |
| `Escape` | dispensar | `Esc` | igual |
| `home`, `end`, `ctrl+home`, `ctrl+end` | rolar ao início ou ao fim | `Home`/`End` na lista | E41 |
| `ctrl+alt+0` | recolher ou expandir tudo na visão | — | E41 |
| `g h` (ou `h`) | ir para a visão inicial | — | E41, E50 |
| `g i`, `g t`, `g u` | Entrada, Hoje, Em breve | `I`, `T`, `U` sozinhos | E41 |
| `g c` | Concluídas | — | E41, E44f |
| `g p`, `g l`, `g /` | abrir projeto, etiqueta ou seção por um seletor | — | E41 |
| `g v` | Filtros e Etiquetas | — (não há essa visão) | Backlog |
| `o p`, `o s` | abrir Produtividade, configurações | `Ctrl+,` (Preferências) | E41 |
| `o t`, `o h`, `o n`, `o u` | temas, ajuda, notificações, menu do usuário | — | Backlog (temas) e sem equivalente |
| `shift+ctrl+c` | copiar link da tarefa ou da visão | — (só pelo menu) | E40e |
| `ctrl+p` | imprimir a visão | — | E51 |
| `j`/`↓`, `k`/`↑` | próxima / anterior tarefa | `J`/`K`, `↑`/`↓` | igual |
| `enter` | abrir a tarefa | `Enter` | igual |
| `ctrl+e` | editar a tarefa | `E` | E41 (decisão 18) |
| `e` | concluir | `Ctrl+Enter` | E41 (decisão 18) |
| `c` | comentar | — | E41 |
| `t` / `shift+t` | definir / remover data | `D` (definir) | E41 |
| `d` / `shift+d` | definir / remover prazo | — | E42, E41 |
| `y` | trocar prioridade | — | E41 |
| `1`–`4` | prioridade 1 a 4 | `1`–`4` | igual |
| `l` | etiquetas | — | E41 |
| `shift+!` | lembretes | — | E41 |
| `shift+e` | expandir ou recolher subtarefas | — | E41 |
| `v` | mover para… | `M` | E41 |
| `shift+g` | abrir a tarefa no projeto dela | — | E41 |
| `shift+del` | excluir | `Delete` (com confirmação e desfazer) | E41 |
| `.` | mais ações da tarefa | `Shift+F10` ou tecla Menu | E41 |
| `ctrl+↑` / `ctrl+↓` | editar a tarefa acima / abaixo | — | E41 |
| `ctrl+]` / `ctrl+[` | recuar / promover | iguais | igual |
| `x` | selecionar | `Espaço` | E41 |
| `ctrl+clique`, `shift+↑`/`shift+↓`, `ctrl+a` | selecionar várias, estender, todas | — ("Selecionar tudo" na barra de lote) | E41 |
| `,` | foco na barra de seleção múltipla | — | E41 |
| `shift+r` | atribuir | — | fora do escopo |
| `Enter` / `Shift+Enter` / `Ctrl+Enter` no editor | salvar e criar outra abaixo / abaixo / acima | `Enter` mantém o editor aberto | E20i |
| `ctrl+enter` na edição | salvar edições | — | E41 |
| `shift+space`, setas, `F6`, `space`, `Esc` | arrasto pelo teclado: pegar, mover, levar à barra lateral, soltar, cancelar | teclas padrão do dnd-kit | E41 |
| `←` / `→` no quadro | foco na coluna vizinha | — | E34b |
| `s` | adicionar seção | — | E41 |
| `shift+v` | trocar layout | — | E41, E45 |
| `d`, `p`, `n` (projeto) | ordenar por data, prioridade, nome | — | E41 |
| `w` | ações do projeto | — | E41 |
| `c` sem tarefa em foco | comentários do projeto | — | Backlog |
| `i` | insights do projeto | — | Backlog |
| `t` (ou `alt+shift+y`) no Em breve/calendário | voltar a hoje | — | E23a |
| `shift+→` / `shift+←` | próxima / anterior semana ou mês | — | E23a |
| `ctrl+shift+n`, `ctrl+alt+shift+n` | abrir em nova janela, nova janela inicial | — | Backlog |
| `ctrl+f11` | manter a janela no topo | — | E51 |
| `alt+←` / `alt+→` | voltar / avançar | — | E51 |
| `ctrl+=`, `ctrl+-`, `ctrl+0` (só doc) | zoom | — | E51 |
| atalho global de quick add | Windows `Control+Space`, macOS `Alt+Space`, **sem padrão no Linux** (registra o que estiver configurado) | `Ctrl+Space` em todos, com reserva `Ctrl+Shift+Space`; fixo | E27a |
| atalho global "mostrar o app" | Windows `Super+Alt+S`, macOS `Control+Cmd+T`, sem padrão no Linux | — | E27a |
| `shift+q`, `Alt+Shift+R` | Ramble (ditado com IA) | — | fora do escopo |

Atalhos que só a documentação cita (não achados no mapa do app): `Ctrl+N` (quick add no desktop), `Ctrl+F` (busca), `Ctrl+Shift+L` (nova etiqueta), `Ctrl+Shift+F` (novo filtro), `Ctrl+1/2/3` (Entrada, Hoje, Em breve), `Ctrl+,` (configurações) e `Ctrl+S` (sincronizar, fora do escopo).

## Limites

| Item | Todoist | ReaDo hoje | Fonte |
|---|---|---|---|
| Nome da tarefa | 500 caracteres; o excesso colado vai para a descrição | 2.000, sem contador | `[3673]` e página de limites |
| Descrição da tarefa | 16.383 | 20.000 | `[3673]` e página de limites |
| Nome de projeto | 120 | 200 | `[9598]` |
| Nome de etiqueta | 60 | 200 | `[9598]` |
| Nome de filtro | 60 | 200 | `[9598]` |
| Consulta de filtro | 1.024 | 1.000 | página de limites |
| Nome de seção | 2.048 pela doc; o app não mostrou limite | 200 | página de limites |
| Comentário | 15.000 | 10.000 | página de limites |
| Anexos por comentário | 1 (só doc) | 5 | página de comentários |
| Etiquetas por tarefa | 100 | 50 | página de limites |
| Etiquetas pessoais | 500 | sem limite | `[3673]` e doc de etiquetas |
| Modelos do usuário | 100 | sem limite | `[5818]` e doc de modelos |
| Subtarefas | recuo de 1 a 5 (raiz + 4 níveis) | 5 níveis (igual) | `[3673]` |
| Subprojetos | raiz + 3 níveis de recuo | raiz + 2 (decisão 8) | `[app]`, `[3673]` e doc de subprojetos |
| Duração | em minutos, de 1 a 1.439; a doc fala em no máximo 24 h | não há | `[3673]` e doc de duração |
| Por plano (fora do escopo) | 20 seções e 300 tarefas por projeto; 5 ou 300 projetos; 3 ou 150 filtros; anexo de 5 ou 100 MB; atividade de 7 dias no gratuito | sem limite | `[3673]` e página de limites |

## Estrutura de dados útil para importar

Nomes de campos e valores possíveis, tirados da API v1, do `openapi.json` e da estrutura do IndexedDB (sem nenhum valor do usuário). Servem ao E35b e ao E49.

| Entidade | Campos | Observações |
|---|---|---|
| Tarefa (`item`) | `id`, `project_id`, `section_id`, `parent_id`, `content`, `description`, `due`, `deadline`, `duration`, `priority`, `labels`, `child_order`, `order_key`, `day_order`, `is_collapsed`, `checked`, `is_deleted`, `added_at`, `updated_at`, `completed_at`, `note_count`, `completed_count`, `postponed_count` | `priority` de 1 a 4, com **4 = p1**; `labels` é lista de **nomes**, não de ids; `day_order = -1` quando a tarefa não foi ordenada no Hoje; `child_order` e `day_order` estão sendo trocados por `order_key` (ordem fracionária). Campos de colaboração (`responsible_uid`, `assigned_by_uid`, `added_by_uid`) ficam fora. |
| Vencimento (`due`) | `date`, `timezone`, `string`, `lang`, `is_recurring` | `date` em três formas: `AAAA-MM-DD` (dia inteiro), `AAAA-MM-DDTHH:MM:SS` (hora flutuante) ou com `Z` mais `timezone` (fuso fixo). Em recorrente, `date` é a ocorrência atual e a regra fica em `string`; `every!` vira `from_completion`. |
| Prazo (`deadline`) | `date`, `lang` | só `AAAA-MM-DD`, sem hora |
| Duração (`duration`) | `amount`, `unit` | `unit`: `minute` ou `day` |
| Lembrete | `id`, `item_id`, `type`, `due`, `minute_offset`, `is_deleted` | `type`: `absolute`, `relative` (exige tarefa com hora) ou `location` (fora do escopo, com `loc_trigger` `on_enter`/`on_leave` e raio); `is_urgent` também fora |
| Projeto | `id`, `name`, `color`, `parent_id`, `child_order`, `is_collapsed`, `is_archived`, `is_deleted`, `is_favorite`, `view_style`, `inbox_project`, `icon`, `description` | `color` é um dos 20 nomes da paleta (padrão `charcoal`); `view_style`: `list`, `board`, `calendar` ou `table` |
| Seção | `id`, `project_id`, `name`, `section_order`, `is_collapsed`, `is_archived`, `archived_at`, `is_deleted`, `added_at` | o projeto guarda também a lista de seções arquivadas |
| Etiqueta | `id`, `name`, `color`, `item_order`, `is_favorite`, `is_deleted` | as tarefas apontam pelo nome |
| Filtro | `id`, `name`, `query`, `color`, `item_order`, `is_favorite`, `is_deleted`, `is_frozen` | `is_frozen` (somente leitura por limite de plano) fica fora |
| Comentário (`note`) | `id`, `item_id` ou `project_id`, `content`, `posted_at`, `file_attachment`, `is_deleted` | `content` em Markdown; `file_attachment` tem `file_name`, `file_size`, `file_type`, `file_url`, `resource_type` (`image` ou `file`), `image_width`, `image_height`, `upload_state`; `reactions` e `uids_to_notify` ficam fora |
| Opções de visão (`view_options`) | `view_type`, `object_id`, `view_mode`, `sorted_by`, `sort_order`, `grouped_by`, `filtered_by`, `show_completed_tasks`, `calendar_settings`, `property_settings` | `view_mode`: `LIST`, `BOARD`, `CALENDAR`, `TABLE`; `sort_order`: `ASC`/`DESC`; calendário `WEEK`/`MONTH`; `property_settings` guarda ordem e largura das colunas da tabela |
| Preferências do usuário | `start_day`, `next_week`, `weekend_start_day`, `date_format`, `time_format`, `start_page`, `theme_id`, `theme_appearance`, `lang`, `tz_info`, `auto_reminder`, `dateist_inline_disabled`, `dateist_lang`, `reset_recurring_subtasks`, `completed_sound_desktop`, `navigation`, `quick_add` | dias de 1 (segunda) a 7 (domingo); `date_format` 0 = DD-MM-AAAA, 1 = MM-DD-AAAA; `time_format` 0 = 24 h, 1 = 12 h; `theme_appearance`: `light`, `dark`, `system` |
| Metas | `daily_goal`, `weekly_goal`, `ignore_days`/`days_off`, `vacation_mode`, `karma_disabled`, sequências diária e semanal (`count`, `start`, `end`, atual e maior) | `days_off` de 1 (segunda) a 7 (domingo) |
| Evento de atividade | `object_type`, `object_id`, `event_type`, `event_date`, `parent_project_id`, `parent_item_id`, `extra_data` | `object_type`: `project`, `item`, `note`, `section`; `event_type`: `added`, `updated`, `deleted`, `completed`, `uncompleted`, `archived`, `unarchived`, `moved` (e `shared`/`left`, fora do escopo) |
| CSV de projeto (só doc) | `TYPE`, `CONTENT`, `DESCRIPTION`, `PRIORITY`, `INDENT`, `AUTHOR`, `RESPONSIBLE`, `DATE`, `DATE_LANG`, `TIMEZONE`, `DURATION`, `DURATION_UNIT`, `DEADLINE`, `DEADLINE_LANG`, `IS_COLLAPSED` | `TYPE` em minúsculas (`task`, `section`, `note`); `PRIORITY` de 1 a 4 com **1 = p1** (o inverso da API; a doc diz que vazio vale p1, o que precisa de um export real para confirmar); `INDENT` de 1 a 4; uma linha meta guarda `view_style`; UTF-8 e até 300 tarefas; o backup do servidor é um ZIP com um CSV por projeto |
| Casca desktop (`settings.json`) | `stay_in_tray`, `open_on_system_startup`, `system_startup_minimized`, `global_shortcuts` (`activate`, `quick_add`, `quick_add_ramble`) | `stay_in_tray` vem ligado só no Windows; iniciar minimizado passa `--hidden` |

## Fora do escopo

| Recurso do Todoist | Motivo |
|---|---|
| Conta, login (OAuth), MFA, sincronização com o servidor, sincronizar manualmente (`Ctrl+S`), sincronizar tema e visão inicial, ressincronizar ao acordar | O ReaDo é local-first: sem conta, nuvem nem rede fora do updater opt-in. |
| Compartilhar projeto, responsáveis (`+Nome`, `assigned to/by`, `added by`, `shared`, `to me`/`to others`), menções, notificar pessoas, reações, etiquetas compartilhadas, notificações de colaboração | Menções e colaboração ficaram fora por decisão do mantenedor: não há outros usuários. |
| Equipes e workspaces, pastas, filtros de equipe, `workspace:`, papéis, convidados, projetos e links públicos | Dependem de servidor e de vários usuários. |
| Todoist Assist e outros recursos de IA, Ramble (ditado), assistente de filtros, automações | São serviços de IA e regras que rodam no servidor. |
| Sincronização com Google Calendar, contas de calendário, assinatura iCal do projeto, e-mail para projeto, extensões e integrações de terceiros (*não confirmado* no app) | Dependem de contas e serviços externos. |
| Lembretes por local e urgentes, notificações push e por e-mail, resumo diário | Só o celular ou o servidor entregam. |
| Galeria pública de modelos e modelos de equipe | Conteúdo hospedado na nuvem. |
| Planos, cobrança e limites por plano, filtros "congelados" | Modelo comercial; num app local não se aplica. |
| Backups diários no servidor | O equivalente local é o backup automático do ReaDo (E27b). |
| Apps móveis e widgets | Fora da plataforma desktop do ReaDo. |

## Conflitos entre fontes

| Ponto | O que cada fonte diz | Como ficou |
|---|---|---|
| `this week` em filtros | A doc diz que não é suportado. No app, o token `THIS_WEEK` está ativo, sem flag experimental (`[16b3]`). | Vale o app: funciona no 9.37.0. A semântica do ReaDo segue a decisão 2. |
| Limite do nome de seção | Uma leitura do bundle deu 120, mas a constante é usada no formulário de pastas de equipe. A doc diz 2.048. | Fica a doc como referência, sem confirmação no app. |
| Adiar lembrete | A doc diz que não há adiar no web nem no desktop. O `electron.js` tem Adiar 30 min, 3 h e amanhã 9h na notificação do macOS e do Windows. | Vale o app. No Linux não há botões, o que bate com a doc só nesse sistema. |
| Subtarefas de tarefa recorrente | A doc diz que voltam a ficar ativas ao concluir a mãe. No app isso depende de `reset_recurring_subtasks`, que vem desligada. | Vale o app. |
| Quick add global no Linux | A doc diz "não suportado". O app não tem atalho padrão no Linux, mas registra o que estiver configurado. | Vale o app em parte: falta só o padrão. Não foi visto se a tela de configurações deixa configurar no Linux. |
| Gatilho de etiqueta | Uma fonte cita só `@`, outra `%` e `@`. | O app aceita `@` e `%` no quick add e `label:`, `%`, `@` no filtro. |
| Prioridade no quick add | A página do quick add cita p1–p3; a de atalhos, p1–p4. | Vale o app: 4 níveis, com gatilho `!!`. |
| Nome do último nível de karma | "Enlightenment" numa leitura, "Enlightened" na doc. | A tabela do app usa "Enlightened" (nível 7, 50.000 pontos) e confirma os cortes de 5.000 e 7.500. |
| Profundidade de subprojetos | Uma leitura deu 4, a doc diz 3. | Não há conflito: o recuo começa em 1 e o máximo é 4, ou seja, raiz + 3 níveis. |
| Meta semanal padrão | A doc diz 25. O bundle tem 0 no estado inicial e 30 num objeto de exemplo. | Em aberto. |
| Curinga `*` e vírgula | Uma leitura não achou; a doc afirma. | O app confirma os dois: `*` vira curinga e a consulta é dividida na vírgula não escapada. |
| Duração sem hora | O glossário da doc fala em data e hora; o artigo de duração diz o contrário. Uma leitura do app dizia que só vale com hora, mas o trecho citado (`[3673]`) só limita o valor (1 a 1.439 min). | **Resolvido na 2ª conferência (05/12/2026):** o artigo "Set a task duration" diz que a duração vale com ou sem data e hora (exemplo: "Write paper for 1h" cria uma tarefa de 1 h sem data). Prevalece o artigo. |

## Lacunas de estudo

O que ainda precisa de observação manual (com o Todoist aberto) ou de mais leitura:

1. **Agendador:** ordem e conteúdo das opções rápidas (Hoje, Amanhã, Fim de semana, Próxima semana, Adiar). `withPostponeDate` aparece no bundle, sem o mapa das opções.
2. **Adiar e Concluir para sempre:** só os textos foram achados no app; o cálculo da data vem da doc.
3. **`overdue` com hora:** o avaliador do token no Filterist não foi localizado.
4. **Texto não reconhecido no filtro:** só o nome da exceção; a mensagem e o comportamento não foram vistos.
5. **Duração:** resolvida na 2ª conferência (vale com ou sem data e hora, pelo artigo de duração). Falta observar no app como ela aparece numa tarefa sem data.
6. **Markdown:** quais elementos valem no nome, na descrição e nos comentários vem da doc; os enums do editor não foram mapeados campo a campo.
7. **Desktop no Linux:** se a interface deixa configurar os atalhos globais; como fica a notificação sem botões; zoom e impressão só apareceram no menu e nos textos.
8. **Busca:** escopo real (comentários), buscas recentes e sintaxe de filtro na busca vêm só da doc.
9. **Quick add do ReaDo:** não foi conferido se `#projeto` cria projeto novo, se há seletor ao digitar o gatilho, nem se dá para desligar o reconhecimento por palavra.
10. **ReaDo:** não foi conferido se o quadro tem colunas recolhíveis, se há interruptor de concluídas por visão, nem as teclas exatas do arrasto pelo teclado nas listas.
11. **Registro de atividades:** tipos de evento e filtros vêm da doc e de textos; a estrutura no app não foi aberta.
12. **Temas:** o arquivo `[theme]` não foi reaberto; uma leitura dá 10 temas, a doc dá 7 mais um por nível de karma.
13. **CSV e backup:** colunas, ZIP e as 21 cópias vêm só da doc. O E35b continua precisando de um export real.
14. **Comportamento visual:** nenhum dos dois apps foi executado; a ordem dos itens no menu da tarefa e no quick add não foi observada.
15. **Agrupamento por dia nos filtros:** uma leitura do Filterist indica que consultas só de data são agrupadas por dia (atrasadas primeiro) e as outras ficam em lista plana; não foi reconferido.
16. **Karma:** os pontos ganhos por tarefa e a perda por atraso (a doc fala em tarefas atrasadas há 5 dias ou mais) não foram achados no bundle.
17. **Prazo na tela:** como o original exibe o prazo (contagem regressiva, cor) não foi estudado.
