# Matriz de validação manual — v0.1.0

Data: 04/12/2026
Tag: `v0.1.0`
Commit validado: `a56edf3`

A CI valida o binário empacotado (inicialização, SQLite nativo e backup/restore via CLI) nas três plataformas. Esta matriz cobre a validação manual de interface e instalação.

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
