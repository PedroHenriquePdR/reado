# ReaDo v0.1.0

Primeira versão offline do ReaDo.

## Destaques

- Electron + React + TypeScript + SQLite local
- Inbox, Hoje, Em breve, projetos, etiquetas, filtros, board e calendário
- Quick add em português com datas, recorrência, prioridades e etiquetas
- Subtarefas, comentários, anexos e lembretes
- Tray, quick add global, deep links, notificações e preferências
- Backup JSON com anexos e backup automático local
- 29 testes, typecheck e CI Ubuntu/Windows/macOS

## Instalação

- **Windows:** execute `ReaDo-0.1.0-x64.exe`
- **macOS arm64:** abra `ReaDo-0.1.0-arm64.dmg` e arraste o ReaDo para Applications
- **Linux:** dê permissão e execute `ReaDo-0.1.0-x86_64.AppImage`

Os instaladores ainda **não são assinados/notarizados**. Windows SmartScreen e macOS Gatekeeper podem exibir avisos; isso será tratado no milestone M8.

## Checksums SHA-256

```text
7041818aeaa44ebc17d9c33295f5ebad1d5fb03718b2a4523a770351af7f9a84  ReaDo-0.1.0-x64.exe
1edb3ae7d66c3d764522892c1c25fa117dfea94fd19b159129aad84ecb8109cb  ReaDo-0.1.0-arm64.dmg
0b757889fbb3bd4f32f1fff2c0e80d3c0ee64b7e3fe7d586e4fa6decfa386aff  ReaDo-0.1.0-x86_64.AppImage
```

## Notas

- Produto 100% offline: sem nuvem, telemetria ou sync.
- O banco SQLite é criado vazio em cada instalação.
- Backup/restauração substitui o banco atual; exporte antes de importar.
