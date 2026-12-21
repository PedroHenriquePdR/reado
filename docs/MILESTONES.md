# Milestones do ReaDo

M1 a M6 e M9 foram concluídos. Permanecem em aberto a validação manual
(M7), a assinatura de código (M8) e a revisão de segurança (M10).
A [fase de refinamento](PLANO-REFINAMENTO.md) reúne as medições de
interface e as entregas da v0.33.0 à v0.37.0. A [fase de fidelidade](PLANO-FIDELIDADE.md)
abrange da v0.38.0 à v0.42.0. A [fase de seletores e interações](PLANO-INTERACOES.md)
cobre da v0.43.0 à v0.47.0. O [plano de confiabilidade](PLANO-CONFIABILIDADE.md)
detalha a v0.47.1 e as cinco versões seguintes.

O plano detalhado, etapa por etapa, está em [PLANO.md](PLANO.md); ambiente e publicação, em [DESENVOLVIMENTO.md](DESENVOLVIMENTO.md).

## Status geral

| Milestone | Escopo | Status |
|---|---|---|
| M1 | Fundação: Electron, React, SQLite, IPC, Inbox/Hoje/Em breve, quick add, recorrência | ✅ Concluído |
| M2 | Organização: drag & drop, projetos/seções, favoritos, comentários, anexos, busca, paleta de comandos | ✅ Concluído |
| M3 | Produtividade: filtros, board/calendário, karma/histórico, templates | ✅ Concluído |
| M4 | Paridade desktop: tray, quick add global, notificações, lembretes e deep links | ✅ Concluído |
| M5 | Dados locais: backup/importação JSON com anexos e backup automático | ✅ Concluído |
| M6 | Releases v0.1.0 a v0.5.0: tags, changelog, checksums e publicação dos artefatos | ✅ Concluído |
| M7 | Validação manual de UI/instalação em Windows, macOS e Linux | 🚧 Em andamento (Linux validado; Windows só no teste rápido) |
| M8 | Assinatura de código e distribuição sem avisos do sistema | ⏳ Pendente |
| M9 | Paridade e qualidade: undo, multi-seleção, arquivo, importação Todoist, acessibilidade e E2E | ✅ Concluído |
| M10 | Segurança e manutenção: credenciais, rede, auditoria e dependências | 🚧 Em andamento (PAT revogado; falta a revisão pós-revogação) |
| Estudo | Estudo do Todoist original: 150 recursos comparados, catálogos de filtros, quick add e atalhos ([ESTUDO-TODOIST.md](ESTUDO-TODOIST.md)) | ✅ Concluído em 05/12/2026 |
| v0.4.0 | Bugs e lacunas do dia a dia: histórico, recorrência, filtros, menus, teclado, subtarefas, i18n | ✅ Publicada em 05/12/2026 |
| v0.5.0 | Subprojetos, opções de visão, favoritos de etiquetas e filtros, esquema de cores do original | ✅ Publicada em 05/12/2026 (escopo reduzido; o restante foi redistribuído entre a v0.6.0 e a v0.8.0) |
| v0.6.0 | Captura e rotina do dia: filtros, quick add e lembretes do original, adiar, calendário semanal, comentários | ✅ Publicada em 05/12/2026 (o teclado do original, E41, passou para a v0.7.0) |
| v0.7.0 | Planejamento e visões: prazo, duração, desfazer completo, opções de visão, layouts em todas as visões, busca única | ✅ Publicada em 06/12/2026 (M7 pendente) |
| v0.8.0 | Organização, histórico e dados: seções arquiváveis, atividade, metas e karma, datas que faltam, importação completa e CSV | ✅ Publicada em 06/12/2026 (M7 pendente) |
| v0.9.0 | Preferências, desktop e idioma: preferências do original, atalhos globais, menus e bandeja, inglês completo | ✅ Publicada em 06/12/2026 |
| v0.10.0 | Telas como no Todoist instalado: barra lateral, Filtros e Etiquetas, painel da tarefa em modal | ✅ Publicada em 07/12/2026 |
| v0.11.0 | Projeto e Relatórios como no Todoist; backup .zip do Todoist | ✅ Publicada em 07/12/2026 |
| v0.12.0 | Menus do projeto e dos Relatórios como no Todoist | ✅ Publicada em 07/12/2026 |
| v0.13.0 | Em breve, anexos e subtarefas como no Todoist | ✅ Publicada em 07/12/2026 |
| v0.14.0 | Painel, datas, comentários e mais telas como no Todoist | ✅ Publicada em 07/12/2026 |
| v0.15.0 | Mais detalhes como no Todoist | ✅ Publicada em 08/12/2026 |
| v0.16.0 | Ajustes do que ficou de fora | ✅ Publicada em 08/12/2026 |
| v0.17.0 | Espelhamento contínuo | ✅ Publicada em 08/12/2026 |
| v0.18.0 | Espelhamento contínuo 2 | ✅ Publicada em 08/12/2026 |
| v0.19.0 | Espelhamento contínuo 3 | ✅ Publicada em 08/12/2026 |
| v0.20.0 | Espelhamento medido | ✅ Publicada em 08/12/2026 |
| v0.21.0 | Espelhamento medido 2 | ✅ Publicada em 09/12/2026 |
| v0.22.0 | Calendário em semana | ✅ Publicada em 11/12/2026 |
| v0.23.0 | Adição rápida e fuso | ✅ Publicada em 12/12/2026 |
| v0.24.0 | Quadro, atalhos e menus | ✅ Publicada em 12/12/2026 |
| v0.25.0 | Adição de tarefas, datas e filtros | ✅ Publicada em 12/12/2026 |
| v0.26.0 | Calendário e horários | ✅ Mesclada em 12/12/2026, publicada em 13/12/2026 |
| v0.27.0 | Hora flutuante | ✅ Publicada em 13/12/2026 |
| v0.28.0 | Navegação e organização | ✅ Publicada em 13/12/2026 |
| v0.29.0 | Importação e dados | ✅ Publicada em 13/12/2026 |
| v0.30.0 | Interface e tipografia | ✅ Publicada em 13/12/2026 |
| v0.31.0 | Edição e interações | ✅ Publicada em 13/12/2026 |
| v0.32.0 | Verificação de paridade | ✅ Publicada em 14/12/2026 |
| v0.33.0 | Auditoria visual e controles de filtros | ✅ Publicada em 14/12/2026 |
| v0.34.0 | Temas e acabamento visual | ✅ Publicada em 14/12/2026 |
| v0.35.0 | Seleção e interações | ✅ Mesclada em 14/12/2026, publicada em 15/12/2026 |
| v0.36.0 | Busca e planejamento | ✅ Publicada em 15/12/2026 |
| v0.37.0 | Desempenho e distribuição | ✅ Publicada em 15/12/2026 |
| v0.38.0 | Navegação e ações da lista | ✅ Publicada em 15/12/2026 |
| v0.39.0 | Criação de tarefas e comentários | ✅ Publicada em 16/12/2026 |
| v0.40.0 | Tabela e cartões do Painel | ✅ Publicada em 16/12/2026 |
| v0.41.0 | Calendário e reagendamento | ✅ Publicada em 16/12/2026 |
| v0.42.0 | Exibição, pacotes e atualização | ✅ Publicada em 16/12/2026 |
| v0.43.0 | Data, duração e lembretes | ✅ Publicada em 17/12/2026 |
| v0.44.0 | Mostrar e escolher destinos | ✅ Publicada em 17/12/2026 |
| v0.45.0 | Calendário mensal e Em breve | ✅ Publicada em 17/12/2026 |
| v0.46.0 | Histórico, conversas e modelos | ✅ Publicada em 17/12/2026 |
| v0.47.0 | Adição rápida, janelas e atualização no Windows | ✅ Publicada em 17/12/2026 |
| v0.47.1 | Backups confiáveis e avisos de recuperação | ✅ Publicada em 20/12/2026 |
| v0.48.0 | Prévia de restauração e mescla | ✅ Publicada em 20/12/2026 |
| v0.49.0 | Carga do dia | ✅ Publicada em 20/12/2026 |
| v0.50.0 | Sessões de foco e tempo efetivo | ✅ Publicada em 20/12/2026 |
| v0.51.0 | Desempenho com 50 mil tarefas e uso prolongado | ✅ Publicada em 21/12/2026 |
| v0.52.0 | Comparação com o Todoist e ajustes comprovados | ✅ Publicada em 21/12/2026 |

## M1 — Fundação ✅

- [x] Shell Electron + React + TypeScript + Vite
- [x] SQLite local com migrações versionadas
- [x] API IPC tipada com validação Zod
- [x] Modelo de tarefas, projetos, seções, etiquetas e filtros
- [x] Caixa de entrada, Hoje, Em breve
- [x] Quick add com linguagem natural em português
- [x] Recorrência com RRULE
- [x] Detalhe da tarefa
- [x] Tema claro/escuro/sistema

## M2 — Organização ✅

- [x] Drag & drop de tarefas (`@dnd-kit`)
- [x] Mover tarefas entre seções
- [x] Reordenar projetos e seções
- [x] Editar projeto (nome/cor), favoritos
- [x] CRUD de seções
- [x] Comentários com anexos locais
- [x] Busca global
- [x] Paleta de comandos

### Itens que ficaram de fora do M2

- **Menções (`@pessoa`) e colaboração**: fora do escopo por decisão de produto (04/12/2026). O ReaDo é local-first, sem contas, nuvem ou multiusuário, então não há destinatário para menções. `@` continua sendo a sintaxe de etiquetas.
- **Notificações nativas**: fazem parte da paridade desktop. Ficam para o M4, junto com tray, badge e deep links.

## M3 — Produtividade ✅

- [x] Filtros com sintaxe Todoist:
  - `&`, `|`, `!`, parênteses e E implícito
  - `today`, `tomorrow`, `overdue`, `no date`, `due:week`, `due:YYYY-MM-DD`
  - `p1`–`p4`, `@etiqueta`, `#projeto`, `completed`, `recurring`, `subtask`
  - busca textual em conteúdo/descrição
  - v0.4.0: palavras em português, `próximos 7 dias` (hoje até hoje+6), `esta semana` pela semana do calendário, `overdue` considerando a hora, nomes com espaço entre aspas e avisos para termos desconhecidos
- [x] Filtros salvos com nome, cor, edição, exclusão e preview ao vivo
- [x] Visão board por seções, com criação de tarefas e drag & drop entre colunas
- [x] Visão calendário mensal em “Em breve”
- [x] Produtividade: karma por prioridade, conclusões da semana, sequência e gráfico de 7 dias
- [x] Histórico de conclusões dos últimos 30 dias
- [x] Templates de projeto: salvar estrutura e criar projeto a partir do template
- [x] Testes de filtros e produtividade (29 testes no total)

## M4 — Paridade desktop ✅

- [x] Tray + “stay in tray”, com menu de navegação, quick add, preferências e sair
- [x] Quick add global em janela própria (`Ctrl+Space`, fallback `Ctrl+Shift+Space`)
- [x] Janela de quick add sem moldura, sempre no topo, com parser e preview
- [x] Notificações nativas para lembretes
- [x] Badge de tarefas de hoje (macOS/Linux via `app.setBadgeCount`) e tooltip do tray
- [x] Lembretes de tarefas com data/hora, listagem e exclusão
- [x] Deep links `reado://task/...`, `reado://project/...`, `reado://today`, `reado://quick-add`, etc.
- [x] Preferências (tema, hora, semana, tray, startup, notificações)
- [x] Atualizações opcionais via GitHub Releases; sem rede por padrão
- [x] Inicialização com o sistema via `app.setLoginItemSettings`
- [x] Reabrir/recriar a janela principal pelo tray/deep link
- [x] Atualização automática da janela principal quando o quick add cria tarefas

## M5 — Dados locais ✅

O projeto é **local-first por decisão de produto**. Não há nuvem, sync remoto, telemetria, login ou multiusuário. A única integração opcional de rede é a verificação de atualizações via GitHub; ela fica desligada por padrão. O banco fica em cada instalação.

- [x] Exportar backup JSON completo (projetos, seções, tarefas, etiquetas, filtros, templates, comentários, lembretes e preferências)
- [x] Importar backup com validação de versão, transação e checagem de referências
- [x] Diálogos locais de salvar/abrir arquivo
- [x] Incluir arquivos de anexos no backup (base64) e restaurá-los no diretório local
- [x] Backup automático local a cada 6, 12 ou 24 horas. O padrão guarda até 30 cópias completas e 30 parciais, com conferência a cada 6 horas.
- [x] Escolher pasta de backup nas preferências
- [x] CLI offline: `--export-backup=...` e `--import-backup=...`
- [x] Importação incremental/merge:
  - adiciona apenas registros que ainda não existem;
  - mantém os dados e preferências atuais;
  - reutiliza etiquetas pelo nome e remapeia `task_labels`;
  - recupera anexos dos comentários ativos inseridos pela mescla.
  - ignora IDs já existentes e valida referências com `foreign_key_check`;
  - “Mesclar” em Configurações → Backups.
  - CLI `--merge-backup=...`;
  - E2E cobre merge, reutilização de etiqueta, dados atuais preservados e idempotência.

## M6 — Releases ✅

Objetivo: transformar o run verde da CI em uma versão baixável e rastreável.

- [x] Criar `CHANGELOG.md` com M1–M5
- [x] Criar tag anotada `v0.1.0` no commit validado pela CI
- [x] Baixar os artefatos do run `47430321247`
- [x] Gerar `SHA256SUMS` para AppImage, instalador Windows e DMG
- [x] Criar GitHub Release `v0.1.0` com notas e os três artefatos
- [x] Adicionar links de download e checksums no README
- [x] Confirmar que a tag aponta para o commit com CI verde

**Release:** https://github.com/PedroHenriquePdR/reado/releases/tag/v0.1.0

### Release v0.2.0

- [x] Atualizar versão para 0.2.0 e `appVersion` dinâmico no backup
- [x] Criar changelog e notas de release
- [x] Validar typecheck, 59 testes unitários, 14 E2E e benchmark de 10 mil tarefas
- [x] Criar tag anotada `v0.2.0`
- [x] Baixar os três artefatos do run da tag `47453277603`
- [x] Gerar `SHA256SUMS-v0.2.0.txt`
- [x] Criar GitHub Release `v0.2.0` com notas, instaladores e checksums
- [x] Atualizar links de download no README

**Release v0.2.0:** https://github.com/PedroHenriquePdR/reado/releases/tag/v0.2.0

### Release v0.3.0

- [x] Versão 0.3.0 e changelog
- [x] Merge incremental e updater opt-in
- [x] Metadados `latest*.yml`, `.zip` do macOS e blockmaps no CI
- [x] Tag `v0.3.0` e CI de release `47457682814`
- [x] Notas de release e checksums finais
- [x] Atualizar links de download do README

**Release v0.3.0:** https://github.com/PedroHenriquePdR/reado/releases/tag/v0.3.0

**Critério de conclusão:** release publicada com três instaladores, checksums e tag apontando para um commit validado.

## M7 — Validação manual de UI/instalação 🚧

Objetivo: validar o que a CI não consegue clicar — a interface e o instalador real.

- [ ] **Windows 11:** instalar pelo `.exe`, abrir, fechar para tray, reabrir, desinstalar
- [ ] Windows: atalho global, quick add, notificações, backup automático e diálogos nativos
- [ ] **macOS arm64:** montar o DMG, arrastar para Applications, abrir sem bypass, fechar/reabrir
- [ ] macOS: tray/menu bar, atalho global, notificações e backup
- [x] **Linux:** executar AppImage, tray, quick add, deep links, preferências e backup
- [x] Registrar resultados em `docs/manual-test-matrix.md`
- [ ] Abrir issues para falhas visuais ou de plataforma encontradas

**Critério de conclusão:** fluxos críticos executados nos três sistemas; falhas registradas e priorizadas.

**Bloqueio atual:** Windows e macOS exigem uma máquina/VM com sessão gráfica para a validação manual.

## M8 — Assinatura e distribuição ⏳

Objetivo: instalar sem SmartScreen/Gatekeeper bloqueando.

- [ ] Windows: certificado de code signing e configuração `signtool`
- [ ] Windows: validar com `signtool verify /pa` e testar em máquina limpa
- [ ] macOS: certificado Developer ID Application
- [ ] macOS: `hardenedRuntime`, entitlements e notarização
- [ ] macOS: `codesign --verify`, `spctl -a -vv` e `xcrun stapler validate`
- [ ] Guardar certificados/segredos apenas em GitHub Secrets
- [ ] Documentar processo de renovação e expiração

**Critério de conclusão:** instaladores assinados, notarizados e abrindo sem aviso de segurança.

## M9 — Paridade e qualidade ✅

Objetivo: fechar lacunas funcionais em relação ao Todoist e elevar a qualidade.

- [x] Undo/redo de tarefas usando `change_log`:
  - criar, editar, concluir/reabrir, avançar recorrência e excluir;
  - snapshots completos de tarefa, subtarefas e etiquetas;
  - atalhos `Ctrl+Z`, `Ctrl+Shift+Z`/`Ctrl+Y`;
  - botões no cabeçalho e comandos na paleta;
  - testes de payload/plano em `history-payload.test.ts`.
- [x] Undo/redo de reordenação de tarefas e projetos:
  - arrastar tarefas dentro da lista e entre seções gera uma única entrada de histórico;
  - snapshots incluem subtarefas movidas junto com o pai;
  - reordenação de projetos na sidebar com restauração da ordem;
  - redo invalidado por qualquer nova alteração de tarefa ou projeto.
- [x] Undo/redo de ações de projeto:
  - criar, editar nome/cor, excluir, arquivar e restaurar;
  - exclusão restaura projeto, seções, tarefas, subtarefas e etiquetas;
  - arquivamento restaura o projeto e suas tarefas arquivadas;
  - payload `entity: 'project'` com snapshots do projeto e dos filhos;
  - botões de desfazer/refazer atualizam também a visão “Arquivados”.
- [x] Undo/redo de etiquetas:
  - criar, editar nome/cor, excluir e reordenar na sidebar;
  - exclusão restaura a etiqueta e os vínculos com tarefas;
  - payload `entity: 'label'` com snapshots e `taskIds`;
  - API `labels:reorder` com validação Zod;
  - testes de payload em `history-payload.test.ts`;
  - E2E de criação/edição/reordenação e exclusão com vínculo.
- [x] Seleção múltipla e ações em lote:
  - modo de seleção no cabeçalho e checkboxes nas tarefas;
  - concluir/reabrir, prioridade, etiquetas, mover e excluir;
  - barra flutuante com contagem e “Selecionar tudo”;
  - API `tasks:bulk` com validação Zod;
  - diálogos de mover e etiquetas;
  - testes de estado/diff de etiquetas em `bulk.test.ts`.
  - Observação: cada tarefa gera sua própria entrada de histórico; o undo em lote é feito por tarefa.
- [x] Arquivar/restaurar tarefas e projetos:
  - colunas `archived_at` com migração v7;
  - arquivamento de tarefas com subtarefas e etiquetas;
  - arquivamento de projeto com suas tarefas;
  - visão “Arquivados” com restauração individual;
  - ação “Arquivar” na barra de seleção e no menu da tarefa;
  - “Arquivar projeto” no menu do projeto;
  - undo/redo para arquivamento/restauração de tarefas;
  - validação de integração: arquivar, listar, restaurar e undo.
- [x] Importar exportação do Todoist (CSV/JSON) com mapeamento:
  - CSV de projeto com seções, tarefas, subtarefas, notas, prioridade e datas;
  - JSON de sync com projetos, seções, etiquetas, items, notes e due;
  - prioridade Todoist (4=urgente) convertida para o padrão ReaDo (1=urgente);
  - cores de projeto/etiqueta mapeadas;
  - notas anexadas à descrição;
  - tarefas concluídas ignoradas com aviso (v0.4.0: concluídas, excluídas e arquivadas contadas num relatório; importação atômica e com um único Desfazer);
  - parser testável em `todoist-import.test.ts`;
  - UI em Preferências → Dados → Importar do Todoist;
  - CLI `--import-todoist=...`;
  - fixture `fixtures/todoist-import-sample.csv` usada no smoke test do CI.
- [x] Tela de ajuda de atalhos de teclado:
  - diálogo “Atalhos de teclado” aberto por `?`, botão na sidebar e paleta de comandos;
  - grupos Global, Navegação, Histórico e Edição;
  - foco preso no modal, `Esc` fecha e devolve o foco ao elemento anterior;
  - componentes em `KeyboardShortcutsDialog.tsx`, `commands.ts` e `useFocusTrap.ts`.
- [x] Auditoria de acessibilidade: foco, ARIA, contraste e navegação por teclado:
  - tokens `--accent-text`, `--accent-solid` e `--accent-solid-hover` com contraste WCAG AA;
  - textos secundários ajustados para 4,5:1;
  - rótulos ARIA em campos de data, prioridade, projeto e seção;
  - `aria-haspopup`, `aria-expanded`, `aria-keyshortcuts` e descrição de prioridade;
  - foco preso em Preferências, confirmação e ajuda de atalhos;
  - respeito a `prefers-reduced-motion`;
  - testes de contraste/atalhos em `accessibility.test.ts`;
  - auditoria axe-core sem violações nas visões, detalhes e diálogos, em tema claro e escuro.
- [x] Testes E2E com Playwright no app empacotado:
  - fluxo criar → concluir → desfazer tarefa;
  - importação CSV do Todoist via CLI do binário empacotado e verificação na UI;
  - arquivar → abrir “Arquivados” → restaurar tarefa;
  - ajuda de atalhos com `?`, foco no diálogo e fechamento com `Esc`;
  - arrastar tarefas e desfazer/refazer a ordem;
  - criar, editar, excluir e arquivar projeto com tarefas, desfazendo/refazendo;
  - arrastar projetos e etiquetas na sidebar e desfazer a ordem;
  - criar/editar/excluir etiqueta vinculada a tarefa, restaurando o vínculo;
  - perfil SQLite isolado por teste;
  - executado no CI Linux com `xvfb-run` após o empacotamento;
  - artefatos de trace/screenshot enviados em caso de falha.
- [x] Teste de performance com 10 mil tarefas:
  - backup JSON com 10.000 tarefas importado no binário empacotado;
  - métricas de startup, bootstrap, busca, drag, undo e DOM;
  - renderização progressiva em blocos de 200 com “Mostrar mais” e auto-load;
  - reordenação por `childOrder` fracionário envia apenas a tarefa movida;
  - resultado local: startup 599 ms, bootstrap 71 ms, busca 28 ms, drag 697 ms, undo 191 ms;
  - detalhes em `docs/performance.md`.
- [x] Revisar textos, estados vazios e onboarding:
  - card de primeiro uso “Bem-vindo ao ReaDo” com dicas de `Q`, `Ctrl+K`, `?` e backup local;
  - ação “Criar primeira tarefa” e “Ver atalhos”;
  - textos de estados vazios revisados (Arquivados e Produtividade);
  - E2E específico de onboarding.

**Critério de conclusão:** fluxos principais cobertos por E2E, atalhos documentados, importação Todoist funcional e performance aceitável.

**Progresso atual:** M9 concluído. Undo/redo de tarefas, reordenação, projetos e etiquetas, ações em lote, arquivamento, importação Todoist, ajuda de atalhos, acessibilidade, onboarding, E2E Playwright e performance com 10 mil tarefas implementados. Migrações v5→v6 e v6→v7 testadas em bancos existentes. E2E e benchmark de 10 mil tarefas rodam no app Linux empacotado dentro do CI (run `47456790965`: 59 unitários, 16 E2E e 1 perf verdes); Windows/macOS seguem cobertos por smoke test.

## v0.4.0 — Bugs e lacunas do dia a dia ✅

Publicada em 05/12/2026 (PR #3). Cada etapa do plano tem um commit e uma entrada no CHANGELOG.

- [x] Base de testes: SQLite real em memória, 5 fusos, axe nos temas claro e escuro (E37)
- [x] CSP no build (E4c); backup v2 e merge seguro (E1)
- [x] Histórico v2: uma ação = um passo, poda, entradas inválidas não travam (E9); transações e validação (E30)
- [x] i18n: catálogo pt-BR/en e ratchet no CI (E27c1)
- [x] Recorrência sem erro de fuso, modo “a partir da conclusão”, COUNT/UNTIL (E8); conclusões registradas (E7)
- [x] Assistente de P1 e undo de “Criar projeto” (E29.4); filtros reescritos (E6)
- [x] Infra de UI: camadas, Dialog, Menu, Popover, toasts, DueDatePicker (E31)
- [x] Subtarefas (E14), menu da tarefa (E11), reagendar e Em breve contínuo (E12, E23b), editor de recorrência (E13), teclado (E15)
- [x] Consistência entre store e visões (E32), parser do Adicionar tarefa (E33), quadro (E34a), importação do Todoist (E35a), lembretes (E21), textos (E10)
- [x] Desempenho com 10 mil tarefas (E36), logger e roteiro de validação manual (E2)
- [x] Release: screenshots, notas, tag e publicação. M7 no Windows só com o teste rápido (ver `docs/manual-test-matrix.md`).

## v0.5.0 — Organização e cores ✅

Publicada em 05/12/2026 a pedido do mantenedor, com parte do escopo planejado. Cada etapa tem um commit e uma entrada no CHANGELOG.

- [x] Subprojetos (E16)
- [x] Opções de visão e ordem do dia; banco no esquema 12 (E17)
- [x] Favoritos de etiquetas e filtros, filtros reordenáveis (E18)
- [x] Esquema de cores do Todoist atual, conferido no app instalado (E39)
- [x] Release: screenshots, notas, tag e publicação. M7 no Windows ainda não feito para esta versão.
- O restante foi redistribuído entre a v0.6.0 e a v0.9.0 pelo estudo do Todoist (ver abaixo e o [PLANO](PLANO.md)).

## v0.6.0 — Captura e rotina do dia ✅

Publicada em 05/12/2026 a pedido do mantenedor. Uma etapa do plano = um commit e uma entrada no CHANGELOG. Banco no esquema 14.

- [x] Base de testes restante: CI completo, helpers de E2E, E2E no Windows em tags, testes de migração e de tabelas (E37 restante)
- [x] Filtros com a sintaxe do original: datas antes/depois, `##`, `/Seção`, curingas, escape, vírgula, períodos, N dias e apelidos; aviso único no upgrade (E22)
- [x] Lembretes relativos e automáticos, ações Concluir e Adiar na notificação, lembrete de teste; banco no esquema 13 (E21)
- [x] Quick add do original: seletores com "criar", `/Seção`, descrição, lembrete com `!`, `!!` para prioridade, `every!`, início e fim de recorrência, `%etiqueta`, desligar o reconhecimento (E20)
- [x] Ações da tarefa: adiar, concluir para sempre, tarefa não concluível, duplicar só ativas, copiar como texto, colar várias linhas, preferência de subtarefas recorrentes (E40)
- [x] Calendário semanal, barra "Sem data", "+N mais", Atrasadas e Hoje no topo do Em breve, títulos com data (E23)
- [x] Comentários editáveis, colar e arrastar anexos, Markdown, busca em comentários; banco no esquema 14 (E19, E24c)
- O teclado do original (E41) e o passe de acessibilidade passaram para a v0.7.0. O teste de desempenho (E36) rodou verde em cada etapa.
- [ ] M7 no Windows (inclusive os botões da notificação, itens 5.5–5.9)
- [x] Release: notas, tag e publicação

## v0.7.0 — Planejamento e visões ✅

Publicada em 06/12/2026 a pedido do mantenedor. Banco no esquema 16 (migrações v15 e v16).

- [x] Teclado do original, com apelidos do ReaDo e arrasto pelo teclado (E41, vindo da v0.6.0)
- [x] Prazo (deadline) no painel, no quick add (`{data}`), nos filtros e nas opções de visão; banco no esquema 15 (E42)
- [x] Desfazer de seções, filtros, lembretes e templates (E24)
- [x] Opções de visão do original: filtrar por, mostrar concluídas, ordenar e agrupar por prazo, projeto e criação, "Redefinir tudo", visão Concluídas (E44)
- [x] Duração no painel, no quick add e no calendário semanal; banco no esquema 16 (E43)
- [x] Busca e Quick Find num menu só, com sintaxe de filtros e busca nas concluídas (E46)
- [x] Quadro pelo teclado, colunas recolhíveis e perf com 2 mil cartões (E34b)
- [x] Lista, quadro e calendário em projetos, etiquetas, filtros, Hoje e Em breve (E45)
- [x] Passe de desempenho e de acessibilidade (E36)
- [ ] M7 no Windows (não feito antes da publicação)
- [x] Release: screenshots, notas, tag e publicação

**Critério de conclusão:** prazo e duração em toda a cadeia (painel, quick add, filtros, visões, backup), desfazer cobrindo seções, filtros, comentários e lembretes, opções de visão do original e busca única com comandos.

## v0.8.0 — Organização, histórico e dados ✅

Publicada em 06/12/2026 a pedido do mantenedor. Banco no esquema 19 (migrações v17, v18 e v19). A importação foi conferida com um export real do Todoist em CSV fornecido pelo mantenedor.

- [x] Arquivar e mover seção, duplicar projeto e seção, registro de atividades com filtros; banco nos esquemas 17 e 18 (E25)
- [x] Metas diária e semanal, sequências, dias de folga, modo férias, níveis de karma, gráfico de 4 semanas (E26)
- [x] Limites de texto e profundidade de subprojetos (E47)
- [x] Formas de data e de recorrência que faltam, inclusive recorrência por hora (E48)
- [x] Importação completa do Todoist, com prazo, duração, lembretes e seções arquivadas, sem duplicar ao reimportar; banco no esquema 19 (E35b)
- [x] Exportar e importar CSV por projeto; modelo a partir de CSV (E49)
- [x] Passe de desempenho e de acessibilidade (E36)
- [ ] M7 no Windows (não feito antes da publicação)
- [x] Release: screenshots, notas, tag e publicação

**Critério de conclusão:** seções arquiváveis e móveis, atividade navegável, produtividade com metas e níveis, parser com as formas de data do original, importação validada com o export real e CSV de ida e volta.

## v0.9.0 — Preferências, desktop e idioma ✅

Publicada em 06/12/2026, a pedido do mantenedor. Sem migração (esquema 19).

- [x] Preferências do original: formato de data, próxima semana e fim de semana, página inicial, barra lateral configurável, som ao concluir e o diálogo de dois painéis, aplicando na hora (E50)
- [x] Atalhos globais configuráveis (quick add e mostrar o app) e backup automático configurável, pulado quando nada mudou (E27a/b)
- [x] Contador no Windows e deep links novos, inclusive quick add com parâmetros e `reado://section/<id>` (E28)
- [x] Menus da aplicação no Linux e no Windows, zoom, impressão, voltar e avançar, janela no topo, iniciar com o sistema no Linux, bandeja como a do original (E51)
- [x] Interface completa em inglês e seletor de idioma, inclusive bandeja, menus, diálogos e datas (E27c2)
- [x] Textos, docs e screenshots (E10); as screenshots são refeitas depois de subir a versão
- [x] Preparo da assinatura (E3; conclusão segue no M8)
- [x] Passe de desempenho e de acessibilidade (E36)
- [ ] M7 no Windows (pendente; publicada sem ele, a pedido)
- [x] Release: screenshots, notas, tag e publicação

**Critério de conclusão:** preferências do original disponíveis, atalhos globais configuráveis, menus e bandeja nos três sistemas, interface completa em inglês com seletor de idioma e documentação atualizada.

## v0.52.0 — Comparação com o Todoist e ajustes comprovados ✅

[Publicada em 21/12/2026](https://github.com/PedroHenriquePdR/reado/releases/tag/v0.52.0) · [SHA-256](SHA256SUMS-v0.52.0.txt) ·
[Notas da versão](release-notes-v0.52.0.md) · [Plano e provas](PLANO-CONFIABILIDADE.md)

A comparação usa medições anônimas de etapas anteriores. O Todoist
9.37.0 permaneceu na tela de carregamento sem rede. Ainda falta comparar
a interface com a versão atual.

- [x] Conferir a fonte efetiva, a geometria e o teclado no ReaDo com as medidas anônimas disponíveis (E166).
- [x] Devolver o foco ao controle visível quando a barra se recolhe e conferir a matriz de exibição (E167).
- [x] Separar novos arquivamentos no mesmo milissegundo, preservando a leitura de cópias antigas (E167b).
- [x] Preservar o foco ao sair de uma ação escolhida durante o movimento pelo menu (E167c).
- [x] Conferir a atualização desde a v0.51.0 nos três ensaios do Windows descartável.
- [x] Publicar e conferir os 11 arquivos da distribuição e a lista de resumos.

## v0.51.0 — Desempenho com 50 mil tarefas e uso prolongado ✅

[Publicada em 21/12/2026](https://github.com/PedroHenriquePdR/reado/releases/tag/v0.51.0) · [SHA-256](SHA256SUMS-v0.51.0.txt) ·
[Notas da versão](release-notes-v0.51.0.md) · [Plano e provas](PLANO-CONFIABILIDADE.md)

- [x] Conferir totais, busca, identidade da tarefa, reordenação, desfazer e memória nas bases grandes (E164).
- [x] Medir quatro sessões de uma hora com aquecimento, repouso e conferência ao reabrir (E165).
- [x] Corrigir a retenção de tarefas pela bandeja e confirmar os comandos do menu (E165b).
- [x] Reutilizar o submenu de Favoritos no Linux e verificar idioma, ordem e destino dos cliques (E165c).
- [x] Agendar as interações do teste no processo principal e detectar avisos de atualização da bandeja (E165d).
- [x] Conferir a saída da janela da lista antes de medir a identidade e o processo das janelas restantes (E165e).
- [x] Conferir a atualização desde a v0.50.0 nos três ensaios do Windows descartável.
- [x] Publicar e conferir os 11 arquivos da distribuição e a lista de resumos.

## v0.50.0 — Sessões de foco e tempo efetivo ✅

[Publicada em 20/12/2026](https://github.com/PedroHenriquePdR/reado/releases/tag/v0.50.0) · [SHA-256](SHA256SUMS-v0.50.0.txt) ·
[Notas da versão](release-notes-v0.50.0.md) · [Plano e provas](PLANO-CONFIABILIDADE.md)

- [x] Migrar o perfil, guardar uma sessão por vez e preservar os vínculos e o tempo na recuperação (E162).
- [x] Usar os controles pelo teclado e comparar a previsão com o tempo por ocorrência em Produtividade (E163).
- [x] Conferir a atualização desde a v0.49.0 nos três ensaios do Windows descartável.
- [x] Publicar e conferir os 11 arquivos da distribuição e a lista de resumos.

## v0.49.0 — Carga do dia ✅

[Publicada em 20/12/2026](https://github.com/PedroHenriquePdR/reado/releases/tag/v0.49.0) · [SHA-256](SHA256SUMS-v0.49.0.txt) ·
[Notas da versão](release-notes-v0.49.0.md) · [Plano e provas](PLANO-CONFIABILIDADE.md)

- [x] Contar estimativas e unir os intervalos ocupados e em conflito por dia civil (E160).
- [x] Conferir a carga antes da paginação, navegar pelos conflitos e preservar o foco (E161).
- [x] Conferir a atualização desde a v0.48.0 nos três ensaios do Windows descartável.
- [x] Publicar e conferir os 11 arquivos da distribuição e a lista de resumos.

## v0.48.0 — Prévia de restauração e mescla ✅

[Publicada em 20/12/2026](https://github.com/PedroHenriquePdR/reado/releases/tag/v0.48.0) · [SHA-256](SHA256SUMS-v0.48.0.txt) ·
[Notas da versão](release-notes-v0.48.0.md) · [Plano e provas](PLANO-CONFIABILIDADE.md)

- [x] Simular a recuperação em SQLite isolado e conferir as diferenças e os anexos (E158).
- [x] Confirmar a operação uma única vez na janela de origem, com aviso de mudanças e cancelamento por teclado (E159).
- [x] Conferir a atualização desde a v0.47.1 nos três ensaios do Windows descartável.
- [x] Publicar e conferir os 11 arquivos da distribuição e a lista de resumos.

## v0.47.1 — Backups confiáveis ✅

[Publicada em 20/12/2026](https://github.com/PedroHenriquePdR/reado/releases/tag/v0.47.1),
sem migração. O esquema permanece na versão 25. O formato 2 aceita a
contagem opcional de anexos omitidos. Os formatos 1 e 2 anteriores
continuam legíveis.

- [x] Confirmar a gravação, proteger cópias completas, identificar parciais e manter a próxima tentativa automática (E156).
- [x] Informar perdas e campos ignorados na recuperação, preservar a origem e recusar comandos em um perfil já aberto (E157).
- [x] Reservar os nomes automáticos e das prévias na interface e na linha de comando para manter as exportações manuais fora da rotação (E157b).
- [x] Preservar o foco ao clicar no item de um submenu já aberto, inclusive em Importar e exportar (E157c).
- [x] Corrigir a versão de `semver` usada pelo atualizador e preparar o ensaio do Windows entre a v0.47.0 e a v0.47.1.
- [x] Conferir a atualização desde a v0.47.0 nos três ensaios do Windows descartável.
- [x] Publicar e conferir os 11 arquivos da distribuição e a [lista de resumos](SHA256SUMS-v0.47.1.txt).

As [provas da publicação](PLANO-CONFIABILIDADE.md#publicação-da-v0471)
incluem os pacotes e a conferência do Debian público. A validação manual
do M7 continua pendente no Windows 11 e no macOS.

## v0.47.0 — Adição rápida, janelas e atualização no Windows ✅

Publicada em 17/12/2026, a pedido do mantenedor. Sem migração (esquema 25).

- [x] Ajustes visuais da Adição rápida, movimento reduzido, atalhos, bandeja e restauração em vários monitores. Medições com 10 mil e 25 mil tarefas (E154)
- [x] Conferência dos instaladores e dos dados de um perfil de teste durante a atualização da v0.46.0 no Windows e limpeza do perfil da prova com esquema mais novo (E155)
- [x] Capturas, notas, tag e publicação com os 11 checksums conferidos

## v0.46.0 — Histórico, conversas e modelos ✅

Publicada em 17/12/2026, a pedido do mantenedor. Sem migração (esquema 25).

- [x] Concluídas, Relatórios e Arquivados com filtros, navegação por páginas e proteção contra confirmações desatualizadas (E152)
- [x] Comentários e anexos locais, biblioteca de modelos e configurações que preservam o trabalho em outras janelas (E153)
- [x] Teste de reenvio após uma recusa ao criar um projeto por modelo (E153b)
- [x] Capturas, notas, tag e publicação com os 11 checksums conferidos

## v0.45.0 — Calendário mensal e Em breve ✅

Publicada em 17/12/2026, a pedido do mantenedor. Sem migração (esquema 25).

- [x] Navegação pelo mês, pela semana e por três dias, prévias de repetição, paginação de tarefas sem data e arraste entre semanas (E150)
- [x] Faixa de dias em Em breve, seleção de mês com rolagem e proteção ao reagendar em várias janelas (E151)
- [x] Capturas, notas, tag e publicação com os 11 checksums conferidos

## v0.44.0 — Mostrar e escolher destinos ✅

Publicada em 17/12/2026, a pedido do mantenedor. Sem migração (esquema 25).

- [x] Opções de visualização, grupos, ordenação e filtros acessíveis pelo teclado, com proteção das escolhas de cada tela (E148)
- [x] Seletores de projeto, seção, prioridade e etiquetas na criação e na edição, com caminhos para projetos de mesmo nome (E149)
- [x] Capturas, notas, tag e publicação com os 11 checksums conferidos

## v0.43.0 — Data, duração e lembretes ✅

Publicada em 17/12/2026, a pedido do mantenedor. Sem migração (esquema 25).

- [x] Rolagem de meses, edição de hora, término e duração, com proteção contra alterações simultâneas (E146)
- [x] Atalhos de repetição, prévia e lembretes na criação e na edição (E147)
- [x] Capturas, notas, tag e publicação com os 11 checksums conferidos

## v0.42.0 — Exibição, pacotes e atualização ✅

Publicada em 16/12/2026, a pedido do mantenedor. Sem migração (esquema 25).

- [x] SQLite por sistema e arquitetura e ensaio automatizado da instalação (E144)
- [x] Fontes, escalas de tela, dimensões e desempenho (E145)
- [x] Capturas, notas, tag e publicação com os 11 checksums conferidos

## v0.41.0 — Calendário e reagendamento ✅

Publicada em 16/12/2026, a pedido do mantenedor. Sem migração (esquema 25).

- [x] Grade da semana, horários simultâneos e ajuste de duração (E142)
- [x] Mudança de dia, limites de repetição e lembretes (E143)
- [x] Capturas, notas, tag e publicação com os 11 checksums conferidos

## v0.40.0 — Tabela e cartões do Painel ✅

Publicada em 16/12/2026, a pedido do mantenedor. Sem migração (esquema 25).

- [x] Propriedades, ordenação e larguras das colunas da Tabela (E140)
- [x] Abertura, ações e destino de cartões em colunas distantes do Painel (E141)
- [x] Capturas, notas, tag e publicação com os 11 checksums conferidos

## v0.39.0 — Criação de tarefas e comentários ✅

Publicada em 16/12/2026, a pedido do mantenedor. Sem migração (esquema 25).

- [x] Seleção, colagem, contador e retorno do foco na Adição rápida e na lista (E138)
- [x] Detalhes, edição dos textos e proteção de comentários com anexos (E139)
- [x] Retorno do foco e proteção da edição seguinte enquanto o painel salva (E139b)
- [x] Capturas, notas, tag e publicação com os 11 checksums conferidos

## v0.38.0 — Navegação e ações da lista ✅

Publicada em 15/12/2026, a pedido do mantenedor. Sem migração (esquema 25).

- [x] Dicas com os comandos e atalhos da aplicação (E136)
- [x] Ações compactas, menus, Entrada vazia e retorno do foco (E137)
- [x] Reenvio de comentários após uma falha simulada (E137b)
- [x] Abertura sem animação com a preferência por movimento reduzido (E137c)
- [x] Capturas, notas, tag e publicação com os 11 checksums conferidos

## v0.37.0 — Desempenho e distribuição ✅

Publicada em 15/12/2026, a pedido do mantenedor. Sem migração (esquema 25).

- [x] Desempenho da lista e das operações em volume (E133)
- [x] Estabilidade da instalação e das atualizações (E134)
- [x] Conferência final do pacote, da interface e dos fluxos locais (E135)
- [x] Cores de filtros, preferências e produtividade na folha global (E135b)
- [x] Capturas, notas, tag e publicação com os 11 checksums conferidos

## v0.36.0 — Busca e planejamento ✅

Publicada em 15/12/2026, a pedido do mantenedor. Sem migração (esquema 25).

- [x] Busca, organização e duplicação de filtros (E131)
- [x] Recorrências, calendário e produtividade nos limites de data (E132)
- [x] Capturas, notas, tag e publicação com os 11 checksums conferidos

## v0.35.0 — Seleção e interações ✅

Data da versão em 14/12/2026 pelo dia da mesclagem (C9). Publicada em 15/12/2026 às 00h06, a pedido do mantenedor. Sem migração (esquema 25).

- [x] Duplicar tarefas em lote com hierarquia e desfazer (E129)
- [x] Menus, foco, seleção e arraste por teclado e ponteiro (E130)
- [x] Capturas, notas, tag e publicação com os 11 checksums conferidos

## v0.34.0 — Temas e acabamento visual ✅

Publicada em 14/12/2026, a pedido do mantenedor. Sem migração (esquema 25).

- [x] Sete paletas locais com aparência clara, escura e do sistema (E127)
- [x] Ícones, tipografia, bordas e contraste dos controles comuns (E128)
- [x] Capturas, notas, tag e publicação com os 11 checksums conferidos

## v0.33.0 — Auditoria visual e controles de filtros ✅

Publicada em 14/12/2026, a pedido do mantenedor. Sem migração (esquema 25).

- [x] Testes de unidade e banco sem instalação simultânea do Electron (E123)
- [x] Ações de linha, foco e alinhamento de Filtros e Etiquetas (E124)
- [x] Formulários de filtros e etiquetas nas janelas pequenas (E125)
- [x] Geometria das telas, menus e diálogos em seis larguras (E126)
- [x] Capturas, notas, tag e publicação com os 11 checksums conferidos

## v0.32.0 — Verificação de paridade ✅

Publicada em 14/12/2026, a pedido do mantenedor. Sem migração (esquema 25).

- [x] Comparação final e regressão visual automatizada (E122)
- [x] Aguardar a liberação da Adição rápida antes de repetir Enter (E121c)
- [x] Capturas, notas, tag e publicação com os 11 checksums conferidos

## v0.31.0 — Edição e interações ✅

Publicada em 13/12/2026, a pedido do mantenedor. Sem migração (esquema 25).

- [x] Editar na linha e formatar texto (E120)
- [x] Transições, foco e estados de interação (E121)
- [x] Impedir descarte ou envio repetido enquanto o título é limpo (E121b)
- [x] Capturas, notas, tag e publicação com os 11 checksums conferidos

## v0.30.0 — Interface e tipografia ✅

Publicada em 13/12/2026, a pedido do mantenedor. Sem migração (esquema 25).

- [x] Barra lateral e listas nas larguras medidas (E118)
- [x] Detalhes, busca, preferências e controles comuns (E119)
- [x] Capturas, notas, tag e publicação com os 11 checksums conferidos

## v0.29.0 — Importação e dados ✅

Publicada em 13/12/2026, a pedido do mantenedor. As migrações 24 e 25 preservam as origens de importação, as subtarefas recolhidas e a fila local de anexos.

- [x] Comentários de projeto, layouts e estado das subtarefas (E116)
- [x] Ciclo de vida dos anexos de comentários (E117)
- [x] Capturas, notas, tag e publicação com os 11 checksums conferidos

## v0.28.0 — Navegação e organização ✅

Publicada em 13/12/2026, a pedido do mantenedor. Sem migração (esquema 23).

- [x] Teclado em cartões, tabela e menus (E113)
- [x] Ordenação de seções e dos quadros por dia (E114)
- [x] Paginação, seleção e prazo em lote (E115)
- [x] Troca de idioma com o sistema em inglês ou português (E113b)
- [x] Capturas, notas, tag e publicação com os 11 checksums conferidos

## v0.27.0 — Hora flutuante ✅

Publicada em 13/12/2026, a pedido do mantenedor. Migração 23 com a hora civil das tarefas.

- [x] Hora local flutuante, lembretes e restauração (E112)
- [x] Capturas, notas, tag e publicação com os 11 checksums conferidos

## v0.26.0 — Calendário e horários ✅

Data da versão em 12/12/2026 pelo dia da mesclagem (C9). Publicada em 13/12/2026 às 00h04, a pedido do mantenedor. Sem migração (esquema 22).

- [x] Calendário com hora pela posição e destino do arrasto no mês (E111)
- [x] Capturas, notas, tag e publicação com os 11 checksums conferidos

## v0.25.0 — Adição de tarefas, datas e filtros ✅

Publicada em 12/12/2026, a pedido do mantenedor. Sem migração (esquema 22).

- [x] Datas, recorrências, projetos e filtros (E108)
- [x] Seletor de data sem perda de recorrência nem leitura parcial (E109)
- [x] Barra de ações nos editores de criação (E110)
- [x] Capturas, notas, tag e publicação com os 11 checksums conferidos

## v0.24.0 — Quadro, atalhos e menus ✅

Publicada em 12/12/2026, a pedido do mantenedor. Sem migração (esquema 22).

- [x] Arrasto dos cartões e das colunas, paginação de 50 em 50 (E103)
- [x] Atalhos de navegação, links de visões e ajuda do teclado (E104)
- [x] Menus de contexto e inserção de tarefas no Painel do projeto (E105)
- [x] Teste da reordenação de etiquetas com Desfazer (E106)
- [x] Remoção de código, estilos e traduções sem uso (E107)
- [x] Capturas, notas, tag e publicação com os 11 checksums conferidos

## v0.23.0 — Adição rápida e fuso ✅

Publicada em 12/12/2026, a pedido do mantenedor. Sem migração (esquema 22).

- [x] Personalizar a Adição rápida pelo menu "+" e pelas Configurações (E101)
- [x] Fuso do sistema em Geral → Data & Hora, somente leitura (E102)
- [x] Capturas, notas, tag e publicação com os 11 checksums conferidos

## v0.22.0 — Calendário em semana ✅

Publicada em 11/12/2026, a pedido do mantenedor. Sem migração (esquema 22).

- [x] Testes da cadeia de migrações com limite explícito (E98)
- [x] Calendário em semana com horas (E99)
- [x] Testes de interface independentes da data (E100)
- [x] Arrastar tarefa com hora na semana (E100b)
- [x] Release: screenshots, notas, tag e publicação

## v0.21.0 — Espelhamento medido 2 ✅

Publicada em 09/12/2026, a pedido do mantenedor. Sem migração (esquema 22).

- [x] Quadro com as regras do Todoist (E94)
- [x] Busca com as regras do Todoist (E95)
- [x] Seletor de data com as regras do Todoist (E96)
- [x] Comentários com as regras do Todoist (E97)
- [x] Release: screenshots, notas, tag e publicação

## v0.20.0 — Espelhamento medido ✅

Publicada em 08/12/2026, a pedido do mantenedor. Sem migração (esquema 22).

- [x] Em breve com as medidas do Todoist (E91)
- [x] Filtros e Etiquetas com as medidas do Todoist (E92)
- [x] Configurações com as medidas do Todoist (E93)
- [x] Release: screenshots, notas, tag e publicação

## v0.19.0 — Espelhamento contínuo 3 ✅

Publicada em 08/12/2026, a pedido do mantenedor. Sem migração (esquema 22).

- [x] Linha de tarefa como no Todoist (E81)
- [x] Adição rápida e painel como no Todoist (E82, rodada 6)
- [x] Investigar a falha do teste do calendário (não reproduzida; causa desconhecida)
- [x] Menus de projeto como no Todoist (E83, rodada 7)
- [x] Menus com as medidas do Todoist (E84, rodada 8 medida)
- [x] "+" da adição rápida como menu de ações (E85)
- [x] Linha de tarefa com as medidas do Todoist (E86)
- [x] Barra lateral com as medidas do Todoist (E87)
- [x] Cabeçalho e títulos de grupo com as medidas do Todoist (E88)
- [x] Botões extras do ReaDo como opção (E89)
- [x] Painel da tarefa com as medidas do Todoist (E90)
- [x] Release: screenshots, notas, tag e publicação

## v0.18.0 — Espelhamento contínuo 2 ✅

Publicada em 08/12/2026, a pedido do mantenedor. Sem migração (esquema 22).

- [x] Barra lateral e contagem como no Todoist (E79)
- [x] Busca como no Todoist (E80, rodada de comparação 4)
- [x] Relatórios com a cor do projeto e o check; layout Tabela (E80)
- [x] Release: screenshots, notas, tag e publicação

## v0.17.0 — Espelhamento contínuo ✅

Publicada em 08/12/2026, a pedido do mantenedor. Migração v22 (esquema 22).

- [x] Editar no menu das linhas de Filtros e Etiquetas (E75)
- [x] Quadro como no Todoist (E76)
- [x] Descrição do filtro (E77, migração v22)
- [x] Adicionar etiqueta acima ou abaixo (E78)
- [x] Release: screenshots, notas, tag e publicação

## v0.16.0 — Ajustes do que ficou de fora ✅

Publicada em 08/12/2026, a pedido do mantenedor. Sem migração (esquema 21).

- [x] Comentário de projeto editável e a atividade dentro do quadro (E72)
- [x] Mesclar backup traz os comentários de projeto (E73)
- [x] Rodada de comparação 3 (E74)
- [ ] M7 da v0.16.0 no Windows
- [x] Release: screenshots, notas, tag e publicação

## v0.15.0 — Mais detalhes como no Todoist ✅

Publicada em 08/12/2026, a pedido do mantenedor. Migração v21 (esquema 21).

- [x] Título pequeno na barra do topo ao rolar (E67)
- [x] Remover anexo ao editar comentário (E68)
- [x] Rodada de comparação 2 (E69)
- [x] Abrir em nova janela (E70)
- [x] Comentários de projeto, migração v21 (E71)
- [ ] M7 da v0.15.0 no Windows
- [x] Release: screenshots, notas, tag e publicação

## v0.14.0 — Painel, datas, comentários e mais telas como no Todoist ✅

Publicada em 07/12/2026, a pedido do mantenedor. Sem migração (esquema 20). Ordem aprovada pelo mantenedor: E61 a E66.

- [x] Coluna direita do painel como no original (E61)
- [x] Datas nas linhas como no original (E62)
- [x] Comentar, editar comentários e ações ao passar o mouse como no original (E63)
- [x] Rodada de comparação das telas restantes (E64)
- [x] Em breve contínuo como no original (E65)
- [x] Topo da barra lateral como no original (E66)
- [ ] M7 da v0.14.0 no Windows
- [x] Release: screenshots, notas, tag e publicação

**Critério de conclusão:** cada item conferido com o Todoist instalado, e as diferenças que sobrarem escritas.

## v0.13.0 — Em breve, anexos e subtarefas como no Todoist ✅

Publicada em 07/12/2026, a pedido do mantenedor. Sem migração (esquema 20). Pedido do mantenedor: espelhamento máximo da interface e da experiência do Todoist.

- [x] Em breve como no original (E59)
- [x] Abrir anexos e subtarefas como no original (E60)
- [ ] M7 da v0.13.0 no Windows
- [x] Release: screenshots, notas, tag e publicação

**Critério de conclusão:** o Em breve, a abertura de anexos e a de subtarefas conferidas com o Todoist instalado.

## v0.12.0 — Menus como no Todoist instalado ✅

Publicada em 07/12/2026, a pedido do mantenedor. Sem migração (esquema 20).

- [x] Menus do projeto e dos Relatórios como no original (E58)
- [ ] M7 da v0.12.0 no Windows
- [x] Release: screenshots, notas, tag e publicação

**Critério de conclusão:** os menus do projeto e dos Relatórios conferidos com o Todoist instalado, menos o que depende de nova janela, comentários de projeto e nuvem.

## v0.11.0 — Projeto, Relatórios e backup do Todoist ✅

Publicada em 07/12/2026, a pedido do mantenedor. Migração v20 (esquema 20).

- [x] Importar o backup .zip do Todoist (E57)
- [x] Projeto como no original (E55): caminho, descrição (migração v20) e "Inspire-se"
- [x] Relatórios como no original (E56)
- [ ] M7 da v0.11.0 no Windows
- [x] Release: screenshots, notas, tag e publicação

**Critério de conclusão:** o backup do Todoist entra inteiro de uma vez; a tela do projeto e a de Relatórios conferidas com o Todoist instalado.

## v0.10.0 — Telas como no Todoist instalado ✅

Publicada em 07/12/2026, a pedido do mantenedor. Sem migração (esquema 19).

- [x] Setas ‹ ›, título das visões, Adicionar tarefa compacto, títulos dos dias e correções de busca e menus
- [x] Barra lateral e navegação do original (E52)
- [x] Visão Filtros e Etiquetas (E53)
- [x] Painel da tarefa em modal de duas colunas (E54)
- [ ] Projeto como no original (E55) e Relatórios (E56): passaram para a v0.11.0
- [ ] M7 da v0.9.0 e da v0.10.0 no Windows
- [x] Release: tag e publicação

**Critério de conclusão:** as telas principais comparadas com o Todoist instalado e iguais a ele, salvo o que é da nuvem, e as diferenças restantes registradas como decisão.

## M10 — Segurança e manutenção 🚧

Objetivo: reduzir risco operacional e manter o projeto saudável.

- [x] **Revogar o Personal Access Token exposto no chat** — revogado pelo Pedro em 05/12/2026; o `gh` local passou a recusar o token (HTTP 401).
- [ ] Depois da revogação: `gh auth login --web`; revisar o audit log, os assets das releases v0.1.0 a v0.3.0 contra os `SHA256SUMS` (v0.3.1, v0.4.0 e v0.5.0 já conferidos), as tags, os secrets e as deploy keys.
- [x] CI sem PAT de longa duração (usa o `GITHUB_TOKEN` efêmero do runner)
- [x] `npm audit --omit=dev` sem vulnerabilidades e Dependabot (PR #1 mesclado)
- [x] Auditoria offline (`npm run audit:offline`) e restore inválido testado
- [x] v0.3.1: a allowlist do GitHub fica só na sessão `electron-updater`; a interface (sessão padrão) volta a bloquear toda a rede. Antes ela liberava o GitHub para a interface e não restringia o updater.
- [x] v0.3.1: atualização só é instalada pelo botão "Instalar e reiniciar" (`autoInstallOnAppQuit=false`), já que os instaladores não são assinados (M8).
- [x] v0.3.1: CI também em pull requests (`.github/workflows/ci.yml`).

**Critério de conclusão:** credenciais rotacionadas, rede restrita ao updater opt-in, auditoria registrada e dependências monitoradas.

## Verificação multiplataforma

Na execução histórica **47470676688**, de 05/12/2026, a branch `hotfix/v0.3.1` passou no empacotamento e no teste de abertura dos três sistemas.

Run de CI **47430321247** (04/12/2026), tag `v0.1.0` / commit `a56edf3`:

| Runner | Empacotamento | Smoke test do app empacotado |
|---|---|---|
| Ubuntu Linux | AppImage ✅ | backup/export/import via CLI ✅ |
| Windows | NSIS `.exe` ✅ | backup/export/import via CLI ✅ |
| macOS arm64 | DMG ✅ | backup/export/import via CLI ✅ |

Artefatos publicados no run:

- `reado-ubuntu-latest` (~147 MB)
- `reado-windows-latest` (~136 MB)
- `reado-macos-latest` (~141 MB)

Os scripts de empacotamento usam `--publish never`; os artefatos são enviados pelo `actions/upload-artifact`, sem criar releases automáticas.

## Decisões de arquitetura

- **Local-first**: SQLite é a fonte da verdade; o renderer nunca acessa o banco diretamente.
- **Datas.** O dia fica em `due_date` e a hora local opcional em `due_local_time`. O banco guarda também o instante de gravação em `due_datetime`. Ao mudar o fuso, a tarefa das 9h continua às 9h e os lembretes relativos a acompanham.
- **Recorrência**: RRULE armazenado em `tasks.recurrence`, calculado em “UTC flutuante” (o dia não muda com o fuso); concluir avança para a primeira ocorrência depois de max(vencimento, hoje), ou a partir da conclusão (`recurrence_mode`). Subtarefas reabrem e os lembretes acompanham a data.
- **Anexos**: copiados para `userData/attachments`; o banco guarda apenas metadados e o caminho interno.
- **Filtros**: avaliados no renderer sobre o snapshot local, com palavras em português e inglês; a consulta é compilada uma vez (cache) e os avisos são códigos traduzidos pelo catálogo.
- **Templates**: copiam estrutura aberta (seções, tarefas, subtarefas, prioridades e etiquetas), mas não datas absolutas nem recorrências.
- **Karma**: pontos por prioridade (P1=4, P2=3, P3=2, P4=1), sequência baseada em dias com conclusões.
- **Desktop**: o processo principal é dono de tray, quick add, lembretes, notificações e deep links; o renderer reage a eventos (`app:navigate`, `app:tasks-changed`, `app:reminders-changed`, `app:open-preferences`, `history:status-changed`).
- **Offline por padrão**: nenhuma chamada de rede em segundo plano; verificação de atualização é opt-in via GitHub. Backup é local. O banco nasce vazio em cada instalação.
- O **backup** em JSON usa o formato 2, com `schemaVersion`, anexos em
  base64 e a contagem opcional de omissões. A importação transacional
  confere as colunas pelo `PRAGMA table_info` e os vínculos com
  `foreign_key_check`. Há cópia prévia à restauração e `VACUUM INTO`
  antes de migrar. O automático verifica mudanças a cada 6, 12 ou 24 horas.
  O padrão é de 6 horas, com até 30 cópias completas e 30 parciais.
- **Histórico**: `change_log` com `seq`, `action` e `undoable`; `mutation()` faz de cada ação uma transação e um passo de desfazer; o journal é podado em 500 passos ou 64 MB.
- **Textos**: catálogo em `src/shared/i18n` (pt-BR é a fonte, en o espelho); o `check-i18n` impede que o número de textos fixos aumente.

## Nota legal

Projeto de estudo/reimplementação. Não distribuir com marca, logo ou assets proprietários do Todoist.

