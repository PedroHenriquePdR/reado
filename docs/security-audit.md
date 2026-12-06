# Auditoria de segurança e modo offline

Data: 04/12/2026
Versão: 0.3.1

## Dependências (`npm audit`)

Saída em 04/12/2026:

```text
npm audit --omit=dev
found 0 vulnerabilities

npm audit
7 vulnerabilities (6 moderate, 1 high)
```

As 7 ocorrências são **exclusivamente de desenvolvimento**, em dependências do
`electron-builder`:

- `tar@7.5.24` (high), usado para extrair ferramentas de build;
- `@electron/universal`, `app-builder-lib`, `dmg-builder`,
  `electron-builder-squirrel-windows` e `minimatch` (moderate), todos
  transitivos do empacotador.

Não há exposição em runtime: o app empacotado não carrega esses módulos.
O `electron-builder` está na versão mais recente disponível (26.18.0) e ainda
não publicou uma faixa compatível com `tar@8`. A correção forçada exigiria
`npm audit fix --force`/override de major, com risco de quebrar o empacotamento.

Mitigação:

- o CI executa `npm audit --omit=dev --audit-level=high` (falha em qualquer
  vulnerabilidade de produção);
- Dependabot acompanha npm e GitHub Actions semanalmente;
- o risco de devDependency fica restrito à máquina/CI que executa o build.

## Rede e modo offline

Comando:

```bash
npm run audit:offline
```

O script percorre `src/` e `electron.vite.config.ts` e falha se encontrar
`fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource`, `sendBeacon`,
`net.request`, `https.request`, `https.get` ou `axios`.

Resultado:

```text
[offline] auditado 89 arquivos: nenhuma API de rede no runtime do app.
[offline] links externos usam shell.openExternal apenas após ação explícita do usuário.
[offline] a única integração de rede é o updater opt-in via GitHub Releases (src/main/updates.ts).
```

Além da auditoria estática, o app empacotado aplica a política de
`src/main/network-policy.ts`:

- a sessão padrão (a interface) cancela todo `http(s)`/`ws(s)`, sem exceção;
- a allowlist dos hosts do GitHub Releases vale só na sessão `electron-updater`,
  que é a partition usada pelo `electron-updater` para as suas requisições.

Até a v0.3.0 a allowlist estava na sessão padrão: ela liberava o GitHub para a
interface e não restringia o updater, que usa outra sessão. Corrigido na
v0.3.1. O E2E “bloqueia rede e não carrega recursos externos” valida que um
`fetch` da interface para `example.com` e para `api.github.com` falha, que a
sessão do updater recusa hosts fora da allowlist e que nenhum recurso `http(s)`
é carregado na inicialização.

Como os instaladores ainda não são assinados (M8), uma atualização baixada só é
instalada pelo botão “Instalar e reiniciar” (`autoInstallOnAppQuit=false`).

A verificação de atualizações é opt-in: manual pelo botão ou automática apenas
se “Verificar ao iniciar” estiver habilitado. Links externos continuam abrindo
no navegador somente quando o usuário clica, via `shell.openExternal`.

## Restore de backup

O E2E “restore inválido não altera os dados existentes” cobre:

1. criar uma tarefa em um perfil;
2. tentar importar um arquivo que não é JSON — o CLI sai com código diferente de zero;
3. tentar importar um backup com `formatVersion: 999` — o CLI sai com código diferente de zero;
4. reabrir o app no mesmo perfil e confirmar que a tarefa continua lá.

A validação de versão e a transação de importação impedem que um arquivo
inválido apague o banco. A importação também executa `foreign_key_check` e
restaura anexos somente depois de validar o backup.

A mesclagem incremental (`--merge-backup` ou **Preferências → Backups → Mesclar**)
não remove nem substitui registros existentes. Ela reutiliza etiquetas com o
mesmo nome, remapeia os vínculos `task_labels`, ignora IDs já existentes e
mantém as preferências atuais.

## Retenção e rotação de backups

- Backup manual: Preferências → Backups → Exportar.
- Backup automático: a cada 6 horas, 12 horas ou uma vez por dia (padrão: 6 horas), mantendo as cópias mais recentes (padrão: **30 arquivos**); pulado quando nada mudou
  desde a cópia mais recente da pasta escolhida.
- O backup é JSON versionado e inclui anexos em base64.
- Recomenda-se manter cópias fora da pasta do app e testar a restauração
  periodicamente. A rotação é feita pelo próprio app ao exceder 30 arquivos.
- A rotação apaga só backups automáticos (`ReaDo-backup-AAAA-MM-DDTHH-MM-SS-mmmZ.json`).
  Até a v0.3.0 ela também apagava backups manuais salvos na mesma pasta
  (`ReaDo-backup-AAAA-MM-DD.json`); corrigido na v0.3.1.
- “Restaurar padrões” nas Preferências preserva a pasta e o liga/desliga do
  backup automático (v0.3.1).

## Credenciais e CI

- Nenhum token, senha ou chave está no repositório (working tree e histórico
  verificados em 04/12/2026).
- O CI não exige PAT de longa duração: usa o `GITHUB_TOKEN` efêmero do runner.
- Para operações locais, prefira `gh auth login` ou chave SSH a tokens em texto.
- **Revogado (M10):** o Personal Access Token colado no chat em 04/12/2026 foi
  revogado pelo Pedro em 05/12/2026; o `gh` local passou a recusar o token
  (HTTP 401). Os assets das releases v0.3.1 e v0.4.0 batem com os
  `SHA256SUMS` (digest informado pelo GitHub).
- **Pendente (M10):** `gh auth login --web` (sem token em texto plano) e, com
  ele, revisar o audit log, os assets das releases v0.1.0 a v0.3.0 contra os
  `SHA256SUMS`, as tags, os secrets e as deploy keys.

## Assinatura e notarização

Pendentes de certificados fornecidos pelo usuário:

- Windows code signing;
- Apple Developer ID + notarização.

Sem esses certificados, o M8 não pode ser concluído.
