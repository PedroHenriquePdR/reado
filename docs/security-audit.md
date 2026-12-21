# Auditoria de segurança e modo offline

O registro inicial é de 04/12/2026, na v0.3.1. Para a v0.47.1,
consulte a [revisão do atualizador](#atualizador-da-v0471) e as
[orientações sobre cópias](#retenção-e-rotação-de-backups).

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

Medidas adotadas

- O CI executa `npm audit --omit=dev --audit-level=high`. O comando informa
  também as ocorrências moderadas e falha se houver uma de gravidade alta ou crítica.
- O Dependabot acompanha npm e GitHub Actions semanalmente.
- A auditoria de produção exclui as ferramentas de desenvolvimento.
  Examinar também o que é executado para gerar os pacotes.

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

## Restauração e mescla de backup

Desde a v0.48.0, o seletor nativo pertence à janela solicitante. A interface
recebe as diferenças, contagens, metadados normalizados e um identificador de
uso único. O caminho da origem e os resumos de integridade ficam no processo
principal. A linha de comando continua sem interação.

A simulação ocorre numa imagem SQLite privada em memória, incluindo páginas
do WAL. A retenção real e a gravação de anexos ficam fora da simulação.
A confirmação compara os bytes do JSON, da base e dos anexos locais legíveis.
Revalida o perfil após a gravação de segurança e aplica o conteúdo já lido.
Uma alteração externa posterior à última verificação ainda é possível.
Não altere os arquivos do perfil diretamente enquanto o aplicativo o utiliza.
Conferir o conteúdo e a consistência do JSON não autentica quem o gerou.
Os arquivos de backup podem conter informações pessoais. Guarde-os em local
privado.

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

Atualização desta seção em 20/12/2026 para a v0.47.1. A auditoria histórica
das demais seções mantém as respectivas datas.

- Em Configurações → Backups, **Exportar** cria uma cópia manual. Guarde
  outra fora do perfil. O app e a CLI reservam os padrões com carimbo
  completo de data e hora das cópias automáticas e das prévias. Arquivos
  anteriores ou renomeados externamente que coincidam com o padrão da
  pasta entram na rotação. Teste a restauração em um perfil de demonstração.
- O automático confere as mudanças a cada 6, 12 ou 24 horas. O padrão
  é de 6 horas e até 30 arquivos por categoria. O nome de uma íntegra é
  `ReaDo-backup-AAAA-MM-DDTHH-MM-SS-mmmZ.json`. O de uma parcial termina
  em `Z.partial.json`. O nome manual padrão, com apenas a data, fica de
  fora da rotação. A pasta e a opção de ativação sobrevivem à restauração
  dos padrões de preferências.
- O formato 2 guarda arquivos em base64. Se uma referência estiver
  ausente ou for rejeitada pela proteção do diretório de anexos, o
  JSON registra a contagem em `omittedAttachments`. Referências
  descartadas por versões antigas sem essa informação são indetectáveis.
  Falhas de leitura de um arquivo aceito interrompem a cópia.
- A escrita usa um temporário exclusivo, sincroniza seu conteúdo e valida
  o conjunto de tabelas antes da publicação. Em volumes sem links físicos,
  a criação exclusiva impede substituir outro arquivo, mas um leitor pode
  ver a nova cópia durante a transferência. Aguarde a confirmação antes
  de usá-la. Não se garante persistência depois de falta de energia.
- A restauração exige que o ReaDo grave uma cópia de segurança antes
  de substituir os dados. A mescla pode continuar com aviso se essa gravação
  falhar. Na interface, as duas operações exigem uma simulação bem-sucedida.
  A retenção normal é de cinco
  íntegras e cinco parciais em `backups/pre-import`. A origem escolhida e
  a cópia recém-gravada ficam protegidas. Uma falha de limpeza pode
  deixar cópias adicionais.
- O aviso discrimina omissões de origem, anexos sem conteúdo registrado,
  colunas desconhecidas e problemas da cópia de segurança. Uma mescla repetida não
  trata duplicatas como nova perda. Os avisos de backup usam categorias
  e contagens, sem exibir nomes de campos arbitrários ou caminhos do
  sistema de arquivos. O perfil em uso recusa os três comandos de backup.

## Atualizador da v0.47.1

Em 20/12/2026, `npm audit --omit=dev` identificou duas ocorrências
moderadas ligadas ao mesmo [aviso do semver](https://github.com/advisories/GHSA-rfgr-cjwv-66j6).
A dependência `electron-updater` 6.8.11 usava a versão 7.7.4. A regra em
`package.json` limita a substituição ao intervalo afetado da série 7
sob o atualizador. A instalação limpa com Node 24 usa a versão 7.8.6
também em produção e a mesma auditoria voltou sem ocorrências.
Reavaliar a regra ao atualizar `electron-updater`. Retirá-la quando
a resolução normal usar uma versão corrigida e as provas do atualizador
e dos pacotes passarem sem ela.

Com as dependências de desenvolvimento, a consulta da mesma data
registrou 13 ocorrências, 12 moderadas e uma alta em `tar` 7.5.24.
O `semver` 7.7.4 ainda aparece sob `app-builder-lib`, na cadeia de
empacotamento. A auditoria de produção exclui essa cadeia. As correções
automáticas propostas pelo npm envolvem mudar a versão principal de
`@electron/asar` ou voltar o `electron-builder` para 26.0.20. Reavaliar
as ferramentas em uma atualização própria com provas dos três sistemas.
O alcance da correção da v0.47.1 se limita ao atualizador distribuído.

## Carga do dia na v0.49.0

O resumo usa as tarefas já carregadas na janela. A lista de conflitos
seleciona uma tarefa pelos mesmos controles dos detalhes e não grava
estimativas. As projeções são de leitura. O cálculo não cria tabelas,
canais de IPC, arquivos de telemetria ou serviços de rede.

## Tempo de foco na v0.50.0

O perfil e a exportação guardam as tarefas, suas estimativas, datas de
trabalho, tempos e vínculos com conclusões. Esses dados também aparecem
nas cópias automáticas. Considere o conteúdo antes de compartilhar um
backup. As medições ficam no dispositivo.

Ao iniciar, o processo principal confere a tarefa, a previsão e a vaga do
perfil. Nos demais comandos, confere a sessão, o estado e a revisão.
Uma sessão em pausa também ocupa a vaga. A importação
valida os dias, os totais e os vínculos. Sessões importadas chegam
encerradas. A mescla preserva a sessão local. Os avisos entre janelas
não expõem o caminho do banco.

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
