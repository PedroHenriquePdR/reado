# ReaDo v0.3.0

Primeira versão com atualizações opcionais via GitHub Releases.

## Destaques

- **Mesclar backup**: une dois bancos sem substituir os dados atuais.
- **Etiquetas compartilhadas**: reutiliza etiquetas pelo nome e remapeia vínculos.
- **Verificar atualizações**: consulta o GitHub Releases pelo próprio app.
- **Auto-update opt-in**: baixar e instalar atualizações, desligado por padrão.
- **Abrir releases**: link manual para a página do GitHub.
- **Metadados de atualização**: `latest*.yml`, `.zip` do macOS e blockmaps no CI.
- **Segurança**: allowlist restrita aos hosts do GitHub usados pelo updater.

## Instalação

- **Windows x64:** execute `ReaDo-0.3.0-x64.exe`
- **macOS arm64:** abra `ReaDo-0.3.0-arm64.dmg` e arraste o ReaDo para Applications
- **Linux:** dê permissão e execute `ReaDo-0.3.0-x86_64.AppImage`

Os instaladores ainda **não são assinados/notarizados**. Windows SmartScreen e macOS Gatekeeper podem exibir avisos; isso será tratado no milestone M8.

## Atualizações

Esta é a primeira versão com o updater embutido. Quem estiver na v0.2.0 precisa instalar a v0.3.0 manualmente uma vez. A partir dela:

- **Preferências → Atualizações → Verificar agora** consulta o release mais recente;
- **Verificar ao iniciar** e **Baixar automaticamente** ficam desligados por padrão;
- quando houver uma atualização baixada, use **Instalar e reiniciar**.

No macOS, a instalação automática exige assinatura/notarização (M8).

## Checksums SHA-256

```text
{{CHECKSUMS}}
```

## Notas

- Produto offline por padrão: sem nuvem, telemetria ou sync.
- O banco SQLite é criado vazio em cada instalação nova.
- Backup/restauração substitui o banco atual; use **Mesclar** para unir dados.
- `npm audit --omit=dev` sem vulnerabilidades; pendências de dev estão em `docs/security-audit.md`.
