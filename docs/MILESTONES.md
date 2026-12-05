# Milestones do ReaDo

Documento de acompanhamento do projeto. Atualizado em **04/12/2026** — M1–M6 concluídos; M7–M10 planejados.

## Status geral

| Milestone | Escopo | Status |
|---|---|---|
| M1 | Fundação: Electron, React, SQLite, IPC, Inbox/Hoje/Em breve, quick add, recorrência | ✅ Concluído |
| M2 | Organização: drag & drop, projetos/seções, favoritos, comentários, anexos, busca, paleta de comandos | ✅ Concluído |
| M3 | Produtividade: filtros, board/calendário, karma/histórico, templates | ✅ Concluído |
| M4 | Paridade desktop: tray, quick add global, notificações, lembretes e deep links | ✅ Concluído |
| M5 | Dados locais: backup/importação JSON com anexos e backup automático | ✅ Concluído |
| M6 | Releases v0.1.0/v0.2.0: tags, changelog, checksums e publicação dos artefatos | ✅ Concluído |
| M7 | Validação manual de UI/instalação em Windows, macOS e Linux | 🚧 Em andamento (Linux validado) |
| M8 | Assinatura de código e distribuição sem avisos do sistema | ⏳ Pendente |
| M9 | Paridade e qualidade: undo, multi-seleção, arquivo, importação Todoist, acessibilidade e E2E | ✅ Concluído |
| M10 | Segurança e manutenção: rotação de credenciais, auditoria e dependências | 🚧 Em andamento (auditoria/Dependabot concluídos; PAT e certificados pendentes) |

---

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

- **Menções (`@pessoa`)**: sem multiusuário/colaboração ainda não há destinatário. Fica para o M5 (sync/colaboração), junto com notificações de menção.
- **Notificações nativas**: fazem parte da paridade desktop. Ficam para o M4, junto com tray, badge e deep links.

## M3 — Produtividade ✅

- [x] Filtros com sintaxe Todoist:
  - `&`, `|`, `!`, parênteses e E implícito
  - `today`, `tomorrow`, `overdue`, `no date`, `due:week`, `due:YYYY-MM-DD`
  - `p1`–`p4`, `@etiqueta`, `#projeto`, `completed`, `recurring`, `subtask`
  - busca textual em conteúdo/descrição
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
- [x] Backup automático em pasta local (ao iniciar e a cada 6 horas, retenção de 30 arquivos)
- [x] Escolher pasta de backup nas preferências
- [x] CLI offline: `--export-backup=...` e `--import-backup=...`
- [x] Importação incremental/merge:
  - adiciona apenas registros que ainda não existem;
  - mantém os dados e preferências atuais;
  - reutiliza etiquetas pelo nome e remapeia `task_labels`;
  - restaura anexos de comentários existentes;
  - ignora IDs já existentes e valida referências com `foreign_key_check`;
  - UI “Mesclar” em Preferências → Dados;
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

### Preparação da v0.3.0

- [x] Versão 0.3.0 e changelog
- [x] Merge incremental e updater opt-in
- [x] Metadados `latest*.yml`, `.zip` do macOS e blockmaps no CI
- [x] Tag `v0.3.0`, CI de release e publicação dos artefatos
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
  - tarefas concluídas ignoradas com aviso;
  - parser testável em `todoist-import.test.ts`;
  - UI em Preferências → Dados → Importar do Todoist;
  - CLI `--import-todoist=...`;
  - fixture `fixtures/todoist-import-sample.csv` usada no smoke test do CI.
- [x] Tela de ajuda de atalhos de teclado:
  - diálogo “Atalhos de teclado” aberto por `?`, botão na sidebar e paleta de comandos;
  - grupos Global, Navegação, Histórico e Edição;
  - foco preso no modal, `Esc` fecha e devolve o foco ao elemento anterior;
  - componentes em `KeyboardShortcutsDialog.tsx`, `shortcuts.ts` e `useFocusTrap.ts`.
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

## M10 — Segurança e manutenção 🚧

Objetivo: reduzir risco operacional e manter o projeto saudável.

- [ ] Revogar o Personal Access Token exposto no chat — **bloqueado: ação do usuário no GitHub**
- [x] CI sem PAT de longa duração: usa `GITHUB_TOKEN` efêmero; repositório sem segredos
- [x] Rodar `npm audit`:
  - `npm audit --omit=dev`: 0 vulnerabilidades;
  - 7 ocorrências apenas em devDependencies do `electron-builder` (`tar` high);
  - CI falha em vulnerabilidade de produção com `--audit-level=high`;
  - detalhes e risco aceito em `docs/security-audit.md`.
- [x] Configurar Dependabot para npm e GitHub Actions (`.github/dependabot.yml`); PR #1 mesclado em `c85a397`
- [x] Auditar chamadas de rede e confirmar modo offline por padrão:
  - `npm run audit:offline` varre o código e falha em APIs de rede;
  - app empacotado bloqueia `http(s)`/`ws(s)`, exceto endpoints do GitHub usados pelo updater opt-in;
  - E2E valida `fetch` externo bloqueado e ausência de recursos externos.
- [x] Revisar IPC/preload/sandbox e validação de caminhos:
  - `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true` nas duas janelas;
  - IPC com validação Zod;
  - anexos usam `basename` + diretório interno;
  - backup valida versão, transação, `foreign_key_check` e nomes de anexos.
- [x] Testar restauração de backup corrompido e versão incompatível:
  - E2E confirma exit code não zero e dados originais intactos.
- [x] Documentar política de retenção e rotação de backups em `docs/security-audit.md`

**Critério de conclusão:** credenciais rotacionadas, auditoria registrada, dependências monitoradas e restore seguro validado.

**Pendências do M10:** rotação do PAT (usuário) e assinatura/notarização (M8, certificados).

---

## Verificação multiplataforma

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
- **Datas**: `due_date` para datas sem hora, `due_datetime` em UTC para datas com hora; exibição no fuso local.
- **Recorrência**: RRULE armazenado em `tasks.recurrence`; concluir uma tarefa recorrente avança a data.
- **Anexos**: copiados para `userData/attachments`; o banco guarda apenas metadados e o caminho interno.
- **Filtros**: avaliados no renderer sobre o snapshot local; a mesma sintaxe deve funcionar offline.
- **Templates**: copiam estrutura aberta (seções, tarefas, subtarefas, prioridades e etiquetas), mas não datas absolutas nem recorrências.
- **Karma**: pontos por prioridade (P1=4, P2=3, P3=2, P4=1), sequência baseada em dias com conclusões.
- **Desktop**: o processo principal é dono de tray, quick add, lembretes, notificações e deep links; o renderer reage a eventos (`app:navigate`, `app:tasks-changed`, `app:open-preferences`).
- **Offline por padrão**: nenhuma chamada de rede em segundo plano; verificação de atualização é opt-in via GitHub. Backup é local. O banco nasce vazio em cada instalação.
- **Backup**: JSON versionado com metadados + arquivos de anexos em base64; importação transacional com `foreign_key_check` e restauração de arquivos. Backup automático local a cada 6h, mantendo 30 arquivos.

## Nota legal

Projeto de estudo/reimplementação. Não distribuir com marca, logo ou assets proprietários do Todoist.
