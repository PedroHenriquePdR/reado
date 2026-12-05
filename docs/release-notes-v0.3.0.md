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

> **Requisito do auto-update:** o repositório precisa ser público para o updater acessar os releases sem token. Enquanto `reado` for privado, use o download manual do instalador; o botão “Abrir releases” também exigirá login no GitHub.

## Checksums SHA-256

```text
da90d1957b518a2d28a4a03e24937963fba7947b2071077d4778d16e841de8be  ReaDo-0.3.0-x86_64.AppImage
03a29e215685043e098642df3a1d54b53cb659fa3c67754846db6498dccaa35f  latest-linux.yml
22bfa77dbf95b6aa6ba09241d23e85b9a9c6cedaaf2dad9f740292e293462fab  ReaDo-0.3.0-x64.exe
b1ccd31e518dda04fb41c6a6ac678d516cc8d4c173467409157a060fd5794d00  ReaDo-0.3.0-x64.exe.blockmap
16129bea847a02551aecb94975963eeb5651609e8138613e8368dce6ed3f15e1  latest.yml
2e2dcd6197221ba63cd3b15030acc711cccae53c4b572e02dcd1148672299a09  ReaDo-0.3.0-arm64.dmg
1338a73b0c90c5ea4fc07e396d82ace24f485d605ff8e19ff67913904db33398  ReaDo-0.3.0-arm64.dmg.blockmap
46962d3e7227bd2d14c03f2b085acf61324d5846a5136f87e679c1a026c3d2c1  ReaDo-0.3.0-arm64.zip
be29cf4d5252ca11258a3865c20201340feedd6b40ceac828d3fb8bb4c5e3736  ReaDo-0.3.0-arm64.zip.blockmap
7a4c5e67ab1c6e735b934e44efe2e7cb9ffca583890328d634eb00a8aebd60f9  latest-mac.yml
```

## Notas

- Produto offline por padrão: sem nuvem, telemetria ou sync.
- O banco SQLite é criado vazio em cada instalação nova.
- Backup/restauração substitui o banco atual; use **Mesclar** para unir dados.
- `npm audit --omit=dev` sem vulnerabilidades; pendências de dev estão em `docs/security-audit.md`.
