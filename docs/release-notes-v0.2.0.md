# ReaDo v0.2.0

Atualização de paridade e qualidade sobre a v0.1.0, ainda 100% offline.

## Destaques

- **Undo/redo** de tarefas, reordenação, projetos e etiquetas.
- **Arquivados** para tarefas e projetos, com restauração.
- **Seleção múltipla** e ações em lote.
- **Importação do Todoist** em CSV e JSON.
- **Ajuda de atalhos (`?`)** e onboarding de primeiro uso.
- **Acessibilidade**: foco em modais, ARIA e contraste WCAG AA.
- **Performance**: listas grandes renderizam em blocos de 200; benchmark com 10.000 tarefas.
- **Segurança**: bloqueio de rede no app empacotado, Dependabot e restore inválido testado.

## Instalação

- **Windows x64:** execute `ReaDo-0.2.0-x64.exe`
- **macOS arm64:** abra `ReaDo-0.2.0-arm64.dmg` e arraste o ReaDo para Applications
- **Linux:** dê permissão e execute `ReaDo-0.2.0-x86_64.AppImage`

Os instaladores ainda **não são assinados/notarizados**. Windows SmartScreen e macOS Gatekeeper podem exibir avisos; isso será tratado no milestone M8.

## Atualizando da v0.1.0

Instale por cima da versão anterior. O banco SQLite em `userData/reado.db` é preservado e as migrações são aplicadas automaticamente. O formato de backup continua o mesmo (versão 1).

## Checksums SHA-256

```text
0477901fc61b2b06299e7e313ae4bb96509c697d30c62bb886c1f2386d95a651  ReaDo-0.2.0-x86_64.AppImage
bf297e7880c0cb8e8d8dd9dba1171626c5eb69525f28924df0ca595fc926413e  ReaDo-0.2.0-x64.exe
9bc6483647b227feb6bc610c1974420e7268595c7c7a1fecafa2cf6b3310ad15  ReaDo-0.2.0-arm64.dmg
```

## Notas

- Produto 100% offline: sem nuvem, telemetria ou sync.
- O banco SQLite é criado vazio em cada instalação nova.
- Backup/restauração substitui o banco atual; exporte antes de importar.
- `npm audit --omit=dev` sem vulnerabilidades; pendências de dev estão em `docs/security-audit.md`.
