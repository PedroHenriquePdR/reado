# Matriz de validação manual — v0.1.0

Data: 04/12/2026
Tag: `v0.1.0`
Commit validado: `a56edf3`

A CI valida o binário empacotado (inicialização, SQLite nativo e backup/restore via CLI) nas três plataformas. Esta matriz cobre a validação manual de interface e instalação.

> A v0.2.0 reutiliza a matriz manual da v0.1.0 e adiciona validação automatizada de E2E, offline e restore inválido no CI. A validação manual de UI em Windows/macOS continua pendente (M7).

## Linux x86_64

Ambiente: WSL2 + WSLg, Ubuntu 24.04.

| Verificação | Resultado | Evidência |
|---|---|---|
| Abrir o app empacotado | ✅ | janela principal abriu no WSLg |
| Tray criado | ✅ | log `[main] tray ready` |
| Quick add global registrado | ✅ | log `global quick add shortcut ready: Control+Space` |
| Quick add em janela própria | ✅ | janela `index.html?window=quick-add` abriu via `reado://quick-add` |
| Criar tarefa pelo quick add | ✅ | tarefa apareceu na janela principal após evento `tasks-changed` |
| Deep links para tarefa/view | ✅ | `reado://task/<id>` abriu o detalhe; `reado://today` abriu Hoje |
| Fechar para tray e reabrir | ✅ | processo permaneceu vivo; deep link recriou a janela |
| Preferências | ✅ | diálogo abriu e salvou `timeFormat` no SQLite |
| Backup automático | ✅ | arquivo criado em pasta local; retenção 36 → 30 |
| Backup/restore com anexo | ✅ | arquivo restaurado com conteúdo `Anexo do backup M5.` |
| Lembrete | ✅ | `fired_at` gravado pelo scheduler |
| Notificação nativa visível | ⚠️ | WSL não possui serviço de notificação (`org.freedesktop.Notifications`); disparo registrado no banco |
| AppImage | ✅ | artefato `ReaDo-0.1.0-x86_64.AppImage` (147.299.721 bytes) |

### Acessibilidade e atalhos — Linux

| Verificação | Resultado | Evidência |
|---|---|---|
| `?` abre a ajuda de atalhos | ✅ | diálogo `Atalhos de teclado` com foco no botão “Fechar ajuda” |
| Foco preso no modal | ✅ | 12 `Tab`s consecutivos mantiveram o foco dentro do diálogo |
| `Esc` fecha e restaura o foco | ✅ | foco voltou ao botão “Abrir ajuda de atalhos” da sidebar |
| Auditoria axe-core (claro) | ✅ | 0 violações em caixa de entrada, Preferências, paleta, busca, quick add, detalhe e ajuda de atalhos |
| Auditoria axe-core (escuro) | ✅ | 0 violações nos mesmos fluxos |
| Contraste WCAG AA | ✅ | testes de `contrastRatio` com botões, textos e tokens de tema |
| Navegação por teclado | ✅ | `Ctrl+K`, `Ctrl+,`, `Ctrl+Z`, `Ctrl+Shift+P`, `Q`, `I`, `T`, `U` e `?` validados |
| Movimento reduzido | ✅ | regra `prefers-reduced-motion` aplicada globalmente |

### E2E Playwright — Linux

Execução local contra `release/linux-unpacked/rea-todoist` (app empacotado):

```text
Running 4 tests using 1 worker
✓ cria, conclui e desfaz uma tarefa
✓ importa uma exportação CSV do Todoist pelo app empacotado
✓ arquiva e restaura uma tarefa
✓ abre a ajuda de atalhos com ? e fecha com Esc
✓ reordena tarefas por arrastar e desfaz/refaz
✓ cria projeto, arquiva com tarefas e desfaz/refaz
✓ exclui projeto com tarefas e desfaz
✓ edita projeto e desfaz/refaz
✓ reordena projetos e desfaz
✓ primeiro uso mostra onboarding e atalhos
✓ bloqueia rede e não carrega recursos externos
✓ restore inválido não altera os dados existentes
15 passed (20.1s)
```

Cada teste usa um `--user-data-dir` temporário, então o banco SQLite nasce vazio e é descartado ao final. O CI Linux roda a mesma suíte com `xvfb-run -a npx playwright test` após o empacotamento. Run `47441469687`: etapa E2E verde, 9 testes em 15,2 s.

### Undo/redo de reordenação e projetos — Linux

| Verificação | Resultado | Evidência |
|---|---|---|
| Arrastar tarefas e desfazer | ✅ | ordem Alpha/Beta inverteu, undo restaurou e redo inverteu novamente |
| Reordenar projetos e desfazer | ✅ | arrastar na sidebar gerou histórico e restaurou a ordem |
| Criar projeto e desfazer | ✅ | projeto sumiu ao desfazer e voltou ao refazer |
| Editar projeto e desfazer | ✅ | nome renomeado foi restaurado pelo undo |
| Excluir projeto com tarefas | ✅ | undo restaurou projeto e tarefa |
| Arquivar projeto com tarefas | ✅ | undo restaurou projeto e tarefas arquivadas |
| Payload de projeto | ✅ | testes de `parseProjectHistoryPayload` e `planHistory` |

### Performance — 10 mil tarefas

Teste automatizado `e2e/performance.spec.ts` contra o binário empacotado:

| Verificação | Resultado | Evidência |
|---|---|---|
| Importar backup com 10 mil tarefas | ✅ | 306 ms |
| Abrir a lista | ✅ | 599 ms até a primeira tarefa visível |
| IPC `bootstrap` | ✅ | 71 ms para 10.000 tarefas |
| Busca por tarefa específica | ✅ | 28 ms |
| Arrastar e reordenar | ✅ | 697 ms |
| Undo da reordenação | ✅ | 191 ms |
| Renderização inicial | ✅ | 200 linhas / 5.393 nós DOM |
| “Mostrar mais” | ✅ | 400 linhas |

### Onboarding e segurança — Linux

| Verificação | Resultado | Evidência |
|---|---|---|
| Onboarding de primeiro uso | ✅ | “Bem-vindo ao ReaDo”, dicas e ações |
| Atalhos pelo onboarding | ✅ | “Ver atalhos” abre o diálogo |
| Bloqueio de rede no app empacotado | ✅ | `fetch` externo falha; nenhum recurso `http(s)` no DOM |
| Restore corrompido | ✅ | exit code não zero e tarefa original preservada |
| Backup de versão incompatível | ✅ | exit code não zero e banco intacto |
| Mesclar backup | ✅ | dados atuais preservados, projeto/tarefa adicionados e etiqueta existente reutilizada |
| Mesclar duas vezes | ✅ | sem duplicação de projeto, tarefa ou etiqueta |
| Abrir página de releases | ✅ | `shell.openExternal` recebeu a URL do release mais recente |

### Undo/redo de etiquetas — Linux

| Verificação | Resultado | Evidência |
|---|---|---|
| Criar etiqueta e desfazer/refazer | ✅ | etiqueta some no undo e volta no redo |
| Editar etiqueta e desfazer/refazer | ✅ | nome restaurado pelo undo |
| Reordenar etiquetas e desfazer | ✅ | arrastar na sidebar restaura a ordem |
| Excluir etiqueta vinculada | ✅ | undo restaura etiqueta, tarefa e chip `@etiqueta` |
| Payload de etiqueta | ✅ | `parseLabelHistoryPayload` e `planHistory` |

No CI (`47456790965`): startup 1.415 ms, bootstrap 119 ms, busca 52 ms, drag 919 ms e undo 268 ms. O CI também gera `latest*.yml`, `.zip` do macOS e blockmaps para o updater.

## Release v0.2.0

Run de CI da tag **47453277603** (commit `c35d835`), três jobs verdes:

| Artefato | Tamanho | SHA-256 |
|---|---:|---|
| `ReaDo-0.2.0-x86_64.AppImage` | 147.324.246 | `0477901f...95a651` |
| `ReaDo-0.2.0-x64.exe` | 135.965.593 | `bf297e78...26413e` |
| `ReaDo-0.2.0-arm64.dmg` | 141.488.137 | `9bc64836...0ad15` |

Release: https://github.com/PedroHenriquePdR/reado/releases/tag/v0.2.0

## Windows x64

| Verificação | Resultado | Evidência |
|---|---|---|
| Empacotamento NSIS | ✅ | CI Ubuntu/Windows runner |
| Smoke test do binário empacotado | ✅ | `--export-backup` e `--import-backup` com exit 0 |
| Instalação pelo `.exe` | ⏳ pendente | precisa de máquina/VM Windows com sessão gráfica |
| Tray, quick add, notificações, UI | ⏳ pendente | precisa de máquina/VM Windows |
| Uninstall | ⏳ pendente | precisa de máquina/VM Windows |
| Instalador | ✅ | `ReaDo-0.1.0-x64.exe` (135.949.612 bytes) |

## macOS arm64

| Verificação | Resultado | Evidência |
|---|---|---|
| Empacotamento DMG | ✅ | CI macOS runner arm64 |
| Smoke test do app empacotado | ✅ | `--export-backup` e `--import-backup` com exit 0 |
| Montar DMG e arrastar para Applications | ⏳ pendente | precisa de Mac com sessão gráfica |
| Gatekeeper, tray/menu bar, quick add | ⏳ pendente | precisa de Mac |
| Notificações e backup | ⏳ pendente | precisa de Mac |
| DMG | ✅ | `ReaDo-0.1.0-arm64.dmg` (141.470.813 bytes) |

## Pendências para concluir o M7

1. Instalar e validar a UI no Windows (tray, quick add, notificações, uninstall).
2. Instalar e validar a UI no macOS (DMG, Gatekeeper, tray/menu bar, notificações).
3. Registrar falhas encontradas e abrir issues.

O M8 (assinatura/notarização) também depende de certificados e de uma máquina Windows/macOS para validar a instalação sem avisos.
