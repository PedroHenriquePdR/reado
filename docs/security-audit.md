# Auditoria de segurança e modo offline — M10

Data: 04/12/2026
Versão: 0.3.0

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

Além da auditoria estática, o app empacotado instala um bloqueio no
`session.defaultSession.webRequest` para `http(s)`/`ws(s)`, com allowlist
restrita aos hosts do GitHub Releases usados pelo updater. O E2E
“bloqueia rede e não carrega recursos externos” valida que um `fetch` externo
falha e que nenhum recurso `http(s)` é carregado na inicialização.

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

A mesclagem incremental (`--merge-backup` ou **Preferências → Dados → Mesclar**)
não remove nem substitui registros existentes. Ela reutiliza etiquetas com o
mesmo nome, remapeia os vínculos `task_labels`, ignora IDs já existentes e
mantém as preferências atuais.

## Retenção e rotação de backups

- Backup manual: Preferências → Dados → Exportar backup.
- Backup automático: ao iniciar e a cada 6 horas, mantendo os **30 arquivos**
  mais recentes na pasta escolhida.
- O backup é JSON versionado e inclui anexos em base64.
- Recomenda-se manter cópias fora da pasta do app e testar a restauração
  periodicamente. A rotação é feita pelo próprio app ao exceder 30 arquivos.

## Credenciais

- Nenhum token, senha ou chave está no repositório.
- O Personal Access Token colado no chat **precisa ser revogado/rotacionado
  pelo usuário** no GitHub. Essa ação não pode ser feita pelo agente.
- Após a rotação, usar `gh auth login` ou GitHub Secrets para o CI. O workflow
  atual não precisa de PAT para build/testes; usa o `GITHUB_TOKEN` efêmero do
  runner.

## Assinatura e notarização

Pendentes de certificados fornecidos pelo usuário:

- Windows code signing;
- Apple Developer ID + notarização.

Sem esses certificados, o M8 não pode ser concluído.
