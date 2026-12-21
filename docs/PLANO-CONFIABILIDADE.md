# Confiabilidade e planejamento do ReaDo

As seis versões deste ciclo foram publicadas em 20 e 21/12/2026. As
datas seguem o horário de São Paulo. A [lista de execução](#todolist)
reúne as etapas e as entregas. A [visão geral](PLANO.md) mantém o histórico.

## Objetivo e limites

Desde a v0.47.1, se faltar um anexo no backup automático, o ReaDo avisa,
salva uma cópia parcial e preserva as completas. As cinco versões seguintes
acrescentaram a prévia da recuperação, a carga do dia, o tempo de foco,
as provas de uso prolongado e os ajustes de teclado e restauração.
A comparação da interface usou medições anônimas de etapas anteriores.
O ReaDo continua local, sem conta, telemetria ou sincronização. A
interface não faz chamadas de rede.

### Resultado das cinco versões após a v0.47.1

O quadro mostra uma execução por versão no Linux do Build da tag. A
contagem de unidade e banco inclui os cinco fusos. Cada publicação tem 11
arquivos de distribuição e uma lista de resumos. Conferi os 60 anexos
públicos e as 15 atualizações de instalador no Windows descartável, três
por par de versões.

| Versão | Entrega | Esquema | Unidade e banco | Interface | Arquivos |
|---|---|---:|---:|---:|---|
| [v0.48.0](https://github.com/PedroHenriquePdR/reado/releases/tag/v0.48.0) | Conferir antes de restaurar ou mesclar uma cópia | 25 | 7.080 | 1.075 | [SHA-256](SHA256SUMS-v0.48.0.txt) |
| [v0.49.0](https://github.com/PedroHenriquePdR/reado/releases/tag/v0.49.0) | Consultar carga e conflitos no dia | 25 | 7.155 | 1.092 | [SHA-256](SHA256SUMS-v0.49.0.txt) |
| [v0.50.0](https://github.com/PedroHenriquePdR/reado/releases/tag/v0.50.0) | Medir o tempo de foco e consultar o relatório | 25 → 26 | 7.350 | 1.119 | [SHA-256](SHA256SUMS-v0.50.0.txt) |
| [v0.51.0](https://github.com/PedroHenriquePdR/reado/releases/tag/v0.51.0) | Reduzir a memória retida pela bandeja e medir até 50 mil tarefas | 26 | 7.365 | 1.124 | [SHA-256](SHA256SUMS-v0.51.0.txt) |
| [v0.52.0](https://github.com/PedroHenriquePdR/reado/releases/tag/v0.52.0) | Recuperar o foco na barra e nos menus e separar novos arquivamentos no mesmo milissegundo | 26 | 7.425 | 1.142 | [SHA-256](SHA256SUMS-v0.52.0.txt) |

Para atualizar da v0.49.0 ou de uma versão anterior, guarde um JSON
completo da versão anterior antes de abrir o perfil no aplicativo
atualizado. A migração para o esquema 26 pode prosseguir se a gravação da
cópia prévia falhar. Até a v0.47.0 um anexo podia faltar sem gerar aviso.
Confira os arquivos. O [ensaio no
Linux](#atualização-direta-no-linux-com-a-versão-publicada) inclui o
retorno ao esquema 25 em outro perfil.

Faltam a comparação com a interface atual do Todoist sem rede e o [aceite
físico](manual-test-matrix.md). No Linux, renomear repetidamente o próprio
favorito ainda retém itens do menu nativo. Os [resultados de
memória](performance.md) separam esse caso das edições de tarefas. A
assinatura e a revisão de conta seguem nos [marcos M8 e
M10](MILESTONES.md).

### Decisões do mantenedor

- **U22, 20/12/2026.** Começar pela v0.47.1 e planejar até a v0.52.0 com
  revisão adversarial e a validação das fases anteriores. “Autorizadas as
  migrações e atualizações no github também”. A entrega atual abrange a
  implementação da v0.47.1 e o plano das cinco versões seguintes.
- **U23.** Na v0.47.1, as ferramentas podem movimentar e remover os próprios
  arquivos de ensaio em `/tmp/reado-0471-20261220/`, inclusive a pasta ao
  final, os sockets e travas da própria tela virtual e os equivalentes
  temporários nos ambientes descartáveis do GitHub. Preservar perfis reais,
  pacotes anteriores e arquivos alheios. Não estender a outras versões.
- **U24.** Se faltar um anexo, “Salvar uma cópia marcada como parcial,
  avisar e preservar as completas.”
- **U25.** Autorizado o teste v0.47.0 → v0.47.1 no Windows descartável
  do GitHub. Pode substituir `%RUNNER_TEMP%\reado-e144\app`, mover e
  limpar `%TEMP%\…\old-install`, atualizar o atalho ReaDo do menu Iniciar,
  o Registro do app e `%LOCALAPPDATA%\rea-todoist-updater`. Limitar a esse
  par de versões e a esse ambiente.

- **U26, 20/12/2026.** Prosseguir com a execução até a v0.52.0, inclusive
  migrações e atualizações no GitHub. Repetir a revisão adversarial e a
  validação em cada etapa.
- **U27.** Nas cinco versões, as ferramentas podem movimentar e remover
  apenas o que esta execução gerar em `/tmp/reado-048-052-20261220/`,
  inclusive essa pasta ao final, os sockets e travas das próprias telas
  virtuais e os equivalentes temporários nos ambientes descartáveis do
  GitHub. Conservar os perfis reais e os pacotes anteriores.
- **U28.** Repetir o ensaio de U25 com as mesmas operações e caminhos
  no Windows descartável do GitHub para cada par consecutivo na sequência
  v0.47.1 → v0.48.0 → v0.49.0 → v0.50.0 → v0.51.0 → v0.52.0.
- **U29.** No E166, medir o Todoist sem rede, em tela virtual, a partir
  de uma cópia privada do perfil em `referencia/` dentro da pasta de U27.
  Não editar a conta, confirmar ações ou trocar visualizações. Eliminar
  a cópia e as saídas após extrair apenas medidas anônimas.

### Decisões de desenho

- **C1.** Manter o esquema 25 e o formato 2 na correção. A exportação só
  precisa de uma contagem opcional na raiz do JSON. Formatos 1 e 2 antigos
  permanecem legíveis. Uma cópia anterior que já omitiu um anexo sem
  registrá-lo não permite reconstruir esse fato.
- **C2.** Diferenciar gravação, ausência de mudanças, opção desativada e
  falha no processo principal. Só confirmar o botão depois da gravação.
  Manter a próxima tentativa agendada mesmo quando a primeira falhar.
  O aviso de erro da pasta fica disponível em Backups durante a sessão.
  Os avisos usam categorias e contagens nos dois idiomas. Não reproduzir
  caminhos, chaves desconhecidas ou conteúdo de anexos nos avisos e logs.
- **C3.** Identificar a cópia parcial no JSON e na lista. Uma parcial não
  deve consumir a vaga de uma completa. Aplicar a retenção separadamente,
  proteger o nome recém-publicado mesmo se o relógio voltar e ignorar
  arquivos manuais. Usar o sufixo `.partial.json` nas cópias geradas pelo
  app para a pasta e para a segurança prévia. Informar o limite por
  categoria no README, nos marcos, em `security-audit.md` e nos catálogos.
  Uma falta de espaço não pode substituir a cópia válida.
- **C4.** Manter a regra do E134. Sem cópia prévia gravada, a restauração
  para antes de tocar no banco. Na mescla aditiva, permitir continuar com
  aviso. Uma cópia prévia que não encontrou todos os anexos disponíveis
  deve ser identificada e informada, inclusive para permitir recuperar
  um perfil já danificado. Diferenciar anexo sem bytes de comentário
  duplicado. Base64 inválido continua sendo erro, arquivo vazio é válido.
- **C5.** A entrega termina com as provas da v0.47.1 e o plano revisto.
  As interfaces futuras são propostas para conferir na base de cada
  versão. A primeira migração prevista é a de sessões de foco. Se a 26
  tiver sido ocupada, usar a próxima versão contígua.
- **C6.** Na preparação da v0.47.1, `npm audit --omit=dev` apontou duas
  ocorrências moderadas para a mesma causa. A resolução de produção de
  `electron-updater` 6.8.11 usava `semver` 7.7.4, afetada pelo
  [aviso GHSA-rfgr-cjwv-66j6](https://github.com/advisories/GHSA-rfgr-cjwv-66j6).
  Usar 7.8.6, já presente no lock. Limitar a regra ao intervalo afetado
  sob o atualizador, testar instalações limpas e exigir a versão corrigida
  nos arquivos distribuídos. Registrar separadamente as ferramentas de
  desenvolvimento na [auditoria](security-audit.md).

## D6 — Base e inventário de impacto

Base local e remota em 20/12/2026, `70b343eac8cacfa2e6a4767fbe70a72dbae32ff1`,
última tag publicada v0.47.0. Árvore limpa. Branch `release/v0.47.1`.
Um escritor no clone principal, revisores em leitura e uma cópia isolada
dos arquivos rastreados em cada bateria. A cópia precisa de um diretório
real de dependências e da URL do origin para gerar o pacote Debian.

Na simulação em memória com o código de 70b343e, a escrita normal gerou
um arquivo, a troca de pasta retornou recusa, e ENOSPC e EACCES resultaram
em zero arquivos com “Backup feito.”. Com duas referências e um arquivo
ausente, só uma entrou no JSON. A mesma mensagem apareceu ao importar
com e sem aviso. A prova de interface deve repetir os cenários no pacote.

A revisão independente do desenho encontrou quatro riscos centrais. A
retenção de uma parcial podia tirar a única completa. A ordenação por uma
data futura podia ocultar uma mudança. Um aviso da restauração podia
sumir ao navegar. Uma consulta de lista atrasada podia passar pela troca
de pasta. C2–C4 e as contraprovas E156 e E157 cobrem os quatro. No plano
seguinte, a revisão exigiu isolar a simulação, vincular a confirmação aos
dados lidos, limitar cada ocorrência no resumo diário, manter uma única
sessão de foco e medir uso prolongado com dados controlados. Plano
reconferido sem pendências materiais de desenho.

As linhas abaixo referem-se à base. As buscas abrangem `src`, `e2e`,
`scripts`, `.github` e a documentação. Os nomes novos da folha de
interfaces foram conferidos contra a base.

| Busca | Consumidor e efeito | Tratamento |
|---|---|---|
| `runAutoBackup`, `startAutoBackup` | `src/main/auto-backup.ts:66–107` e `src/main/ipc/index.ts:277,412–433` agendam na abertura e depois de salvar preferências | E156 separa a falha da cópia da gravação da preferência |
| `automaticBackupsToPrune`, `autoBackupDelay` | `src/main/backup-names.ts:23–44`, `auto-backup.ts:35–44` e `backup-names.test.ts` usam data do arquivo. O limite 1 é válido em `ipc/validation.ts:591` | E156 protege a nova e limita a espera com hora futura |
| `backupRunNow`, `backupNow` | `ipc/index.ts:212–225,585–592`, `src/preload/index.ts:115`, `src/shared/api.ts:538` e `PreferencesDialog.tsx:383–399` aceitam um caminho nulo como sucesso | E156 recusa e exige destino na resposta |
| `listAutomaticBackups`, `showBackupFile` | `ipc/index.ts:593–600`, `PreferencesDialog.tsx:324–332,1051–1083` e `usePreferenceWrites.ts:9–44` controlam lista e escolha pendente | E156 liga a resposta ao destino confirmado e descarta leituras antigas |
| `readableAttachment`, `readAttachment` | `db/attachment-retention.ts:66–70`, `db/backup.ts:78–84`, `db/backup-core.ts:387–421` excluem referências externas | E156 conta a falta sem reabrir caminhos rejeitados |
| `backupFingerprint`, `writeBackupPayload` | `db/backup-core.ts:370–384`, `db/backup-fingerprint.db.test.ts`, `db/backup.ts:70–93` e `auto-backup.ts:73–83` | E156 distingue parciais e não perde o destino em falha de escrita |
| `exportData`, `writeBackupToFile` | `PreferencesDialog.tsx:401–410,1191` atende também à revisão de prioridades. CLI em `src/main/index.ts:743–747` | E156 avisa inclusive fora da tela de Backups |
| `backupBeforeImport`, `restoreBackup`, `mergeBackup` | `db/backup.ts:100–197`, `db/pre-import.db.test.ts:73–105` e `e2e/app.spec.ts:6695–6774` protegem os dados anteriores | E157 mantém a transação e a recusa do E134 |
| `warnings`, `summary.skipped` | `db/backup-core.ts:296–298,529–535,725–729`, `db/backup.db.test.ts:202–219,729–746` e `db/backup-builder.db.test.ts:90` | E157 separa campos, anexos e duplicatas, mantém a prova de que uma coluna estranha não entra no SQL |
| `backupImported`, `importData`, `mergeData` | `ipc/index.ts:629–637`, `src/main/index.ts:957–960`, `App.tsx:313`, `PreferencesDialog.tsx:412–425,455–481` e `Toast.tsx:14–45` | E157 entrega o aviso mesmo se a navegação desmontar Configurações |
| `Fazer backup agora`, `Backup feito.` | `e2e/app.spec.ts:4173–4213` e `e2e/secondary.spec.ts:1271–1308,1363–1372` conferem a lista, a deduplicação e a pasta efetiva | Manter as mensagens de sucesso completo e o bloqueio do E153 |
| `runBackupExport`, `--export-backup` | `e2e/data.spec.ts:299–329`, `e2e/helpers.ts:162–214`, `scripts/check-windows-profile.mjs:12–26`, `.github/workflows/build.yml` | E117 exige preservar o anexo válido e ignorar o externo. Conferir a CLI, o esquema e os dados |
| `buildViewData`, `timedSlots` | `lib/selectors.ts:254,332,364` filtra e separa atrasadas. `lib/calendarGrid.ts:145` impõe o mínimo visual de 30 min | E160 mede tempo real antes de paginar |
| `recordCompletion`, `productivityStats` | `src/main/db/completions.ts:61,95`, `TaskDetailPanel.tsx`, `ProductivityView.tsx` | E162 e E163 preservam a ocorrência antes de avançar a série |
| `writePerformanceBackup`, `perf-task-` | `e2e/perf-fixture.ts:68,104`, `performance.spec.ts:413–482`, `memory.bench.ts:28–93` | E164 reaproveita o gerador e controla o tamanho real |

Os caminhos abreviados de banco e IPC partem de `src/main/`. Os
componentes e bibliotecas da interface partem de `src/renderer/src/`.

### Linha de base de 20/12/2026

No código de `70b343e`, passaram os tipos, as 20 provas dos scripts, os
6.790 testes de unidade e banco em cinco fusos, os catálogos e as duas
auditorias offline. A primeira tentativa de gerar o Debian na cópia de
teste parou por falta do origin. Ao indicar o mesmo repositório público,
o pacote Linux foi gerado com um SQLite x64. Os 1.039 cenários de interface
passaram de primeira em 32 minutos. Os três de desempenho passaram em
17 segundos. Com 10 mil tarefas, a abertura levou 1.748 ms e a busca,
16 ms. O Painel com 2 mil cartões abriu em 53 ms. Com 25 mil tarefas,
a abertura levou 1.502 ms, a leitura inicial 262 ms e a troca de busca
18 ms. Havia outra bateria isolada em andamento. Estes tempos servem
para conferir os limites, sem inferir diferença de velocidade entre bases.

Repeti a verificação nos 11 arquivos publicados da v0.47.0. Os resumos,
as três listas de atualização, os 25.737 blocos, os executáveis, os módulos
SQLite e as 10.075 entradas internas de cada um dos cinco pacotes conferiram.
O verificador recusou 12 mudanças de blocos e 30 de manifesto em memória.

## Interfaces e arquivos

| Etapa | Contrato e arquivos |
|---|---|
| E156 | Em `src/main/db/backup-core.ts`, `BackupFile.omittedAttachments?: number`. Em `src/main/db/backup.ts`, gravação e exportação. Em `src/main/backup-names.ts` e `src/main/auto-backup.ts`, nomes, retenção, `runAutoBackup` e agenda |
| E156 | `src/shared/backup.ts` define o estado da pasta e os avisos. `src/shared/api.ts`, `src/shared/ipc.ts`, `src/main/ipc/index.ts`, `src/main/index.ts` e `src/preload/index.ts` ligam `backupNow`, `listAutomaticBackups` e `onBackupChanged`. Avisos em `App.tsx`, `PreferencesDialog.tsx`, seu CSS e catálogos `pt-BR.ts` e `en.ts` |
| E157 | `restoreBackup` e `mergeBackup` devolvem contagens para a CLI e a interface. `backupBeforeImport` informa se a cópia prévia tem ressalvas. Mesmo caminho tipado do E156, sem expor texto livre vindo do arquivo |
| Provas do hotfix | `src/main/auto-backup.db.test.ts`, `src/main/backup-names.test.ts`, `src/main/db/backup.db.test.ts`, `src/main/db/pre-import.db.test.ts`, `e2e/backups.spec.ts` e os vizinhos do inventário |
| E158–E159 | `inspectBackup` em `src/main/db/backup-preview.ts`. Operações `backupPreview` e `backupApply` em IPC, ponte e API. `BackupPreviewDialog.tsx` consome o resumo e um identificador opaco |
| E160–E161 | `dayWorkload` em `src/renderer/src/lib/dayWorkload.ts`. `DayWorkload.tsx` recebe a coleção filtrada e o dia de referência |
| E162–E163 | `focus_sessions`, `src/main/db/focus.ts`, `src/main/focus.ts`, `src/shared/focus.ts`, `FocusControls.tsx`. Ações de iniciar, pausar, retomar e encerrar usam ID e revisão esperada |
| E164–E165 | `e2e/performance.spec.ts`, `e2e/memory.bench.ts`, `e2e/endurance.bench.ts`, configuração dedicada do Playwright e `docs/performance.md` |
| E166–E167 | `scripts/sondas/README.md`, `e2e/display.spec.ts`, `e2e/a11y.spec.ts` e arquivos dos componentes com desvio comprovado |

## Provas de cada etapa

Um commit por E na branch da versão, com CHANGELOG e o progresso no
[plano principal](PLANO.md). Linguagem da interface em português e inglês.
Não gravar dados reais, identificadores pessoais ou credenciais em
amostras, commits, anexos e registros. Fazer os ensaios negativos na
cópia anterior ou no executável empacotado anterior. Para funções novas,
comparar com o comportamento anterior pela rota real ou por um adaptador
de assinatura equivalente. Falha de importação não comprova o defeito.

Na abertura de cada versão, anotar a base, conferir o diff local e a
versão publicada e repetir a linha de base. Se houver uma divergência de
SHA, uma falha sem explicação, um teste não coletado ou um dado privado
no diff, resolver antes da publicação. Investigar intermitências segundo
o [plano de continuação](PLANO-CONTINUACAO.md). Exigir revisão independente
do desenho quando houver risco para dados, e do código e das provas de
cada E. Registrar achado, decisão e contraprova antes de marcar a caixa.

Na cópia isolada do Linux, com HOME, XDG e TMPDIR exclusivos e dependências
instaladas, rodar a bateria abaixo em cada E e no preparo.

```bash
npm run typecheck
npm test -- --maxWorkers=5
npm run check:i18n
npm run audit:offline
npm run package:linux
npm run audit:offline
env -u WAYLAND_DISPLAY -u XDG_SESSION_TYPE TZ=America/Sao_Paulo xvfb-run -a -s "-screen 0 1440x900x24" npm run test:e2e
env -u WAYLAND_DISPLAY -u XDG_SESSION_TYPE TZ=America/Sao_Paulo xvfb-run -a -s "-screen 0 1440x900x24" npm run test:perf
```

Cada comando deve sair com código zero. Conferir contagens, cinco fusos,
ausência de testes pulados, uma única versão do SQLite no pacote, tradução
e bloqueio de rede tanto no fonte como nos arquivos gerados. Os testes
focados usam os mesmos ambientes com `npm test -- --maxWorkers=5 backup pre-import`
e `npm run test:e2e -- --grep 'E156|E157|E134|E117|E27b|E153: .*backup'`.
Conferir os nomes coletados. Não trocar a bateria pelo filtro.

## v0.47.1 — Cópias confiáveis

### E156 — Escrita e agendamento

- Criar provas para falha de pasta, falta de espaço, permissão negada e
  falha ao publicar o arquivo temporário. Na base, o botão confirma sem
  gravar. Exigir alerta traduzido, ausência da confirmação, pasta salva,
  botão reutilizável e arquivo realmente legível na próxima tentativa.
  Cancelar Exportar não é erro. O sucesso normal preserva “Backup feito.”.
- Ensaio de rotação com limite 1, hora futura e empate. O arquivo novo
  precisa existir após a poda. Conferir um arquivo manual de controle,
  uma cópia completa anterior e uma parcial com dois anexos, um ausente.
  Exigir os bytes do anexo válido, zero leitura externa, contagem e aviso.
  Instrumentar a leitura de uma referência válida e de duas rejeitadas.
  Distinguir uma ausência de arquivo de uma falha de leitura. A repetição
  sem alteração não cria outra cópia, mesmo com um arquivo de data futura.
  Alterar os dados de X para Y e de volta a X, com retenção superior a um,
  para detectar tanto uma duplicação como uma falsa igualdade.
- Exercitar o agendamento com relógio controlado. Uma falha não desliga
  a preferência nem cancela a tentativa seguinte. Comparar a pasta atual
  com uma leitura antiga entregue por último em duas janelas. Confirmar
  o aviso também após reabrir a tela, a retirada após êxito e a lista
  atualizada. Assinar antes de ler, inverter respostas de lista e exigir
  um alerta por tentativa. Para Mostrar na pasta, simular um clique da
  pasta A depois de B ser salva, com nomes idênticos. O sistema não pode
  receber a ação. Verificar a janela de 600 × 480 e os dois idiomas.
- Rever a propagação até a CLI e a interface, executar a bateria e
  registrar o commit `fix: confirmar a gravação e proteger as cópias de backup (E156)`.

#### Resultado do E156

Na base, 12 das 16 verificações iniciais de unidade falharam, assim
como sete cenários do pacote. O botão confirmava uma operação sem arquivo
e uma resposta antiga devolvia a lista de outra pasta. Para confirmar o
defeito sem substituir funções de escrita, abri o Debian público da
v0.47.0 sem rede em um perfil sintético. Um volume de 4 KiB já ocupado
por uma cópia válida provocou `ENOSPC`. Outro, somente para leitura,
provocou `EROFS`. O app exibiu “Backup feito.” nos dois casos e deixou
um temporário vazio no primeiro. O mesmo controle em pasta gravável
produziu um JSON legível.

Na primeira correção passaram 73 testes focados e 20 cenários do pacote.
A revisão independente de dados e interface identificou casos de
retenção, relógio, concorrência, persistência do aviso e exposição de
erros. A primeira rodada de contraprovas encontrou cinco falhas de
unidade e quatro da interface. A segunda detectou duas de unidade.
Uma publicação concorrente podia sobrescrever o destino e uma leitura
sem mudanças apagava o aviso de escrita. A versão revista passou nos
410 testes focados em cinco fusos. Os dois revisores reconferiram as
correções.

A escrita valida as tabelas, cria um temporário exclusivo e sincroniza
o conteúdo. Na substituição solicitada de uma cópia manual completa,
a troca ocorre por renomeação. Para um novo arquivo automático ou uma
parcial, o link físico evita substituir uma criação concorrente. Se o
volume não oferecer links físicos, a cópia usa criação exclusiva. Nesse
caso o arquivo pode aparecer durante a transferência. O ensaio não
simula uma queda de energia. Na repetição de `ENOSPC` e `EROFS` com o
pacote E156, o botão, a tentativa automática e a CLI informaram a falha.
O arquivo anterior conservou os mesmos bytes, sem sobras no destino.
O controle gravou o JSON na pasta válida e retirou o aviso.

### E157 — Alertas de recuperação

- Com um arquivo válido e outro sem conteúdo registrado no JSON, exigir um anexo recuperado
  e aviso de um ausente na importação e na mescla. Na base a confirmação
  simples oculta a perda. Provar que uma segunda mescla não atribui a
  mesma falta a um comentário que não foi inserido.
- Incluir uma chave desconhecida repetida. Conferir uma coluna ignorada,
  nenhum texto livre do arquivo no aviso ou na saída da CLI, nenhum
  falso alerta para arquivo vazio e nenhuma gravação parcial em erro
  fatal. Separar três contagens de anexo, na origem, na operação atual
  e na cópia de segurança prévia. Uma segunda mescla pode repetir a
  informação da origem sem indicar nova falta. Testar um arquivo renomeado,
  contador inválido e cinco prévias de cada categoria antes da próxima
  parcial. Não expulsar nenhuma íntegra. Mostrar as categorias em conjunto.
- Bloquear o destino da cópia prévia. Comparar os dados, o histórico e os
  bytes anteriores após a recusa, e o efeito aditivo da mescla com aviso.
  Conferir que o aviso sobrevive à navegação e que uma resposta tardia
  não fecha um diálogo reaberto. Rodar bateria e revisão antes de
  `fix: informar o que ficou de fora ao recuperar backups (E157)`.

#### Resultado do E157

Na cópia do E156, seis verificações de unidade e oito de interface
detectaram os avisos ausentes. Na primeira correção passaram 88 testes
focados e 32 de interface. As revisões encontraram três problemas
adicionais. Um seletor nativo pendente podia fechar outra abertura ou
mudar o foco de uma janela. A lista de prévias podia retirar o arquivo
escolhido antes mesmo de uma transação que falharia. Um comando de
backup com o perfil em uso podia terminar com sucesso sem executar.

As contraprovas produziram seis falhas de banco, três de interface e
três na CLI. Após as correções passaram 94 testes focados e 38 de
interface, incluindo a CLI com conferência de código de saída, saída de
erro e registro do aplicativo. Uma falha ao avisar uma janela depois do
commit não afeta o resultado nem impede a notificação das demais.

O teste da origem usa cinco prévias e seleciona a mais antiga. Conferi
os bytes antes e depois do sucesso, da falha por base64 inválido e da
falha ao gravar o anexo. Ao trocar a comparação de identidade de arquivo
por uma comparação textual em uma cópia do código, só as duas provas com
link físico falharam, na restauração e na mescla. Os seis controles
passaram. Com a identidade restaurada passaram 480 testes em cinco fusos.
Os revisores de dados e interface reconferiram o resultado.

### E157b — Nomes reservados às cópias gerenciadas

A revisão do preparo identificou um risco ligado ao E156. A retenção e
a lista usam o nome do arquivo. Uma exportação manual com carimbo igual
ao das automáticas ou das prévias entrava na rotação. Uma parcial podia
até parecer completa. A contraprova no E157 falhou em seis casos de
unidade e nas duas entradas do app empacotado. O botão aceitou o
destino de uma automática e a CLI devolveu sucesso para uma prévia.

A verificação de `writeBackupToFile` em `src/main/db/backup.ts` é
compartilhada pela CLI e pelo botão. O nome sugerido e os nomes próprios
continuam disponíveis. Reservar os padrões em qualquer pasta evita que
a escolha posterior dessa pasta para o automático mude o tratamento da
exportação. A recusa cobre ainda variações de caixa, pontos e espaços no
fim do nome. O reconhecimento para apagar arquivos continua estrito.
Arquivos antigos ou renomeados fora do aplicativo com o nome reservado
ainda participam da rotação. O README e a auditoria registram esse limite.

Passaram 520 testes focados nos cinco fusos e cinco cenários de interface
na primeira conferência. A revisão independente aprovou a proteção. Em
perfil sintético isolado, o Debian público da v0.47.0 criou três anexos.
Na versão com a correção, retirei um deles após a gravação completa.
Com limite um, três gravações parciais preservaram a completa byte a byte.
A parcial com outro nome restaurou um binário de 8.192 bytes e um arquivo
vazio. As duas mesclagens seguidas em inglês avisaram sobre a omissão de
origem e mantiveram uma tarefa e um comentário. A cópia completa ainda
restaurou os três anexos. Integridade e vínculos conferidos sem rede.

### E157c — Foco no submenu já aberto

A bateria de preparo com o E157b passou em 1.065 dos 1.066 cenários.
O E149 falhou em `e2e/destinations.spec.ts`. Depois de abrir **Importar
e exportar**, End não levou o foco a **Exportar para CSV**. A execução
isolada passou três vezes. No registro, End veio poucos milissegundos
após abrir o submenu. Repeti o gesto com o ponteiro sobre o item antes
do clique na v0.47.0 pública e no candidato. O submenu abria e recebia
o foco. Ao pressionar o botão principal do mouse, o navegador devolvia o
foco ao item pai. O registro de teclado confirmou o destino incorreto.

A correção em `src/renderer/src/components/Menu.tsx` impede essa mudança
de foco apenas no clique primário sobre o acionador já expandido. O E149
original continua ativo. Os dois cenários novos do E157c falharam com
os dois pacotes locais anteriores, no submenu com ações e no que contém
apenas um aviso. Com a correção passaram os dois, o original e os dois
cenários vizinhos.

Na primeira sonda adicional, colocar o foco por código não reproduzia
o item ativo por teclado. Corrigi a sonda para percorrer os itens com
as setas e conferir o foco a cada passo. Passaram seis repetições de
cada uma das cinco sequências, incluindo clique rápido, clique demorado
e teclado. Revisão independente reconferida. A publicação exige a nova
bateria inteira com os 1.068 cenários.

### Preparo e publicação

Conferir os dois manifestos do npm, notas, README, changelog, marcos,
capturas sintéticas, matriz manual e a lista de arquivos. O preparo é um
commit com bateria completa. Seguir C8–C10 e R22 da continuação, o envio
sequencial do [R34](PLANO-REFINAMENTO.md) e a
[conferência da fase anterior](PLANO-INTERACOES.md#resultado-das-publicações).
Conferir o conteúdo público antes do push e manter os destinos de publicação
dentro da autorização do ciclo. Aplicar U25 em
`scripts/check-windows-install.mjs`, `.github/workflows/ci.yml` e
`.github/workflows/build.yml` só no preparo. Conferir as duas instalações,
o Registro, o esquema, as chaves estrangeiras e as seis tabelas da amostra
antes e depois. Ensaiar a passagem da v0.47.0 à v0.47.1 na CLI do Linux
com três perfis sintéticos e troca de fuso. No Debian publicado, repetir
a matriz de 336 combinações e as cinco aberturas de cada base do E154.

Exigir CI da branch e do PR no SHA conferido, merge e tag anotada no
commit correto, Builds da main e da tag nos três sistemas. Conferir os
ZIPs do Build por origem, tamanho e resumo, simular e repetir a transferência.
Comparar as notas e os 12 anexos do rascunho antes de publicar. Baixar a
versão pública, validar os 11 SHA-256, destinos do README, manifestos,
mapas de blocos, pacotes e SQLite. Registrar os resumos num PR de docs,
acompanhar o Build e conferir a main. Interromper a publicação em qualquer
divergência. Depois de publicada, corrigir em versão nova preservando a
tag e os arquivos publicados. Não abrir um banco mais novo em versão antiga.

#### Medição de sugestões durante o preparo

Com o foco corrigido, passaram os três testes de submenu. Na bateria
seguinte passaram 1.067 dos 1.068 cenários. O E149 de sugestões mediu 540 × 160 na lista assim que a
caixa atingiu 580 × 97. No Debian público da v0.47.0 e no candidato,
a animação controlada a 66,66 ms reproduziu os mesmos 540 × 160 entre
o fim visual do zoom e o evento `animationend`. O seletor reposicionou
a lista em 546 × 160 assim que recebeu o evento. A prova aguarda até
1,5 s pela medida exata da lista, como já fazia para a caixa. O app
não mudou nessa etapa.

Na primeira contraprova o observador de tamanho corrigiu uma largura
artificial. Com um teto persistente de 540 px, o teste falhou na
asserção esperada. No pacote inalterado passaram 15 repetições. A
revisão independente conferiu o registro, as duas sondas, o contrato
de [interações](PLANO-INTERACOES.md) e o teste de rolagem e foco.

#### Provas adicionais da tela de backups

No Debian extraído, sem rede, usei um perfil sintético com uma referência
de anexo ausente e um caminho longo. Abri **Backups** e acionei
**Fazer backup agora** com Enter. A cópia parcial recebeu um alerta e a
lista exibiu **Parcial**. Tab levou o foco a **Mostrar na pasta**.
Em português e inglês, nos temas claro e escuro, conferi nas seis janelas
e quatro escalas do E145 que o texto do aviso e a linha da lista cabiam
na largura disponível e que o botão focado estava visível. São 96
combinações adicionais. Nas larguras de 600 e 1.440 px e escala de 100%,
as oito varreduras com as regras do E37f no axe não encontraram violações
graves nem críticas. O M7 ainda deve conferir os anúncios por leitor de tela.

#### Conferência dos arquivos do preparo

A instalação limpa com o lock revisado passou com as séries 22 e 24 do
Node. A bateria do preparo usou Node 24.24.0 e npm 11.21.3. A auditoria
de produção terminou sem ocorrência. Incluindo desenvolvimento, ficaram
12 moderadas e uma alta. A [auditoria](security-audit.md#atualizador-da-v0471)
registra o escopo da mudança e as dependências que ainda requerem revisão.

No AppImage do preparo local, conferi os 6.709 blocos e recusei três
alterações dirigidas. O manifesto Linux passou e as 12 versões com
divergências foram recusadas. AppImage e Debian continham os mesmos
10.077 arquivos no ASAR e 60 externos, com o módulo x64 do SQLite e
`semver` 7.8.6 no atualizador. As pastas extraídas do aplicativo
coincidiram antes e depois de ajustar a prova de animação. Foram revistas
as oito capturas de 1.439 × 871 com dados sintéticos, os cinco destinos
de download do README, as notas, os marcos e os casos 9.8–9.13 da matriz.

Antes de usar os arquivos do GitHub, testei a conferência com os três
ZIPs do Build da tag v0.47.0 e os 11 arquivos publicados. Na simulação,
as provas recusaram 24 divergências de origem, conteúdo, aprovações e
estado do rascunho. O ensaio de instalação e atualização continua restrito ao par e ao ambiente de U25.

Repeti sem rede a passagem da v0.47.0 pública ao Debian local em
três perfis sintéticos. Entre abertura e reabertura, alternei português
e inglês nos fusos de São Paulo, UTC e Kiritimati. O esquema 25, a
integridade, os vínculos e o conteúdo das seis tabelas foram preservados.
Na CLI, no botão e no automático, a pasta somente para leitura e o volume
cheio preservaram a cópia anterior com aviso. O controle gravável retirou
o alerta. Com retenção um, as três parciais consecutivas mantiveram a
íntegra. A parcial restaurou o anexo de 8.192 bytes e o vazio. A segunda
mescla não duplicou dados. A íntegra restaurou os três arquivos.

No Debian extraído passaram os 27 cenários de backup, os 11 dos recortes
E27b, E117 e E134, os três casos de submenu repetidos cinco vezes e os
14 de tela em seis larguras e quatro escalas, 336 combinações.

Depois das baterias, medi cinco aberturas por base no Debian local
extraído, sem rede. Os valores são medianas do `npm run test:memory`.
O perfil novo tinha 4 mil tarefas na Entrada. Em cada uma das dez
aberturas, conferi o total do banco, a quantidade na Entrada e as
200 linhas exibidas. A leitura de memória ocorre 1,5 s depois de
a primeira tarefa aparecer.

| Tarefas | Abertura (ms) | Mín. a máx. (ms) | PSS (KiB) | RSS (KiB) | PSS da janela (KiB) | Linhas | Elementos |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 10.000 | 1.119 | 1.078 a 1.150 | 452.458 | 746.328 | 205.964 | 200 | 9.390 |
| 25.000 | 1.369 | 1.332 a 1.377 | 551.758 | 845.356 | 242.968 | 200 | 9.390 |

### Publicação da v0.47.1

O [PR #58](https://github.com/PedroHenriquePdR/reado/pull/58) passou nas
quatro verificações de Linux e Windows, na [branch](https://github.com/PedroHenriquePdR/reado/actions/runs/50590321958)
e no [PR](https://github.com/PedroHenriquePdR/reado/actions/runs/50590326158).
A árvore de `c48ecd9` coincidiu com a do merge `4670169`. A tag anotada
`v0.47.1` aponta para esse merge. Os Builds da
[main](https://github.com/PedroHenriquePdR/reado/actions/runs/50594196116)
e da [tag](https://github.com/PedroHenriquePdR/reado/actions/runs/50594220641)
passaram em Linux, Windows e macOS. Acompanhei até o final, inclusive após
duas consultas interrompidas à API. As quatro execuções passaram na primeira
tentativa.

Em cada sistema dessas execuções passaram os 20 testes dos scripts e os
7.005 de unidade e banco. No Linux foram 1.068 cenários de interface por
execução, sem repetição, e três de desempenho em cada Build. Na tag,
o Windows também executou os dez cenários específicos. O ensaio da
v0.47.0 → v0.47.1 passou no Windows descartável três vezes, na branch,
no PR e na tag. Conferi os registros de SHA-256 e SHA-512, Registro do
Windows, SQLite, esquema 25, integridade e conteúdo das seis tabelas antes
e depois da atualização. A matriz manual M7 continua pendente.

#### Arquivos enviados ao GitHub

O Build da tag forneceu os ZIPs `17354566576` (Linux), `17352808421`
(Windows) e `17353660053` (macOS). Comparei repositório, execução, tag,
commit, tamanho, SHA-256 e conteúdo dos ZIPs na simulação e na segunda
transferência. As duas cópias das notas e dos 12 anexos coincidiram.
No Debian da tag, sem rede, repeti os 27 testes de backup, os três de
submenu cinco vezes e os 11 de E27b, E117 e E134 antes do envio.

A comparação com a compilação local encontrou nomes de classes e arquivos
diferentes no Windows. Havia quebras de linha CRLF no HTML e nos estilos.
Recompilei a tag numa cópia isolada, alterando somente os finais de linha
dos 63 arquivos CSS e HTML em `src`. Comparei os bytes das 12 saídas
em `out` e o manifesto empacotado. O Windows coincidiu com essa compilação.
Os dois formatos do Linux e os dois do macOS coincidiram com a original
em LF. Cada pacote continha apenas o binário SQLite de sua arquitetura,
`electron-updater` 6.8.11 e `semver` 7.8.6.

A primeira consulta após a criação ainda não listava o rascunho.
Confirmei o número `489813045`, a tag, a ausência de anexos e as notas
antes de prosseguir no mesmo rascunho. O envio foi sequencial. Conferi o
tamanho, o SHA-256 e as notas no GitHub a cada envio.

Depois da [publicação](https://github.com/PedroHenriquePdR/reado/releases/tag/v0.47.1),
baixei os 12 arquivos e comparei cada um com as duas leituras do Build.
A [lista de resumos](SHA256SUMS-v0.47.1.txt) é idêntica à publicada.
Passaram os 11 SHA-256, os cinco destinos do README, os três manifestos
e os quatro mapas de atualização com 25.751 blocos no total. Os controles
detectaram as 12 alterações de blocos e as 30 de manifestos feitas em
memória. Repeti a conferência de cada um dos cinco pacotes. São 10.077
arquivos internos por ASAR e 60 externos no Linux e no macOS. Os 70
externos no Windows incluem dez arquivos adicionais do processo de
compilação do SQLite no Visual Studio.

A página, os quatro links de instaladores e o link da lista de SHA-256
do README responderam também sem autenticação. Por essa rota, conferi
os primeiros 4.096 bytes de cada instalador e a lista toda.

#### Debian publicado

Repeti as provas no Debian público, em tela virtual sem rede. Os três
perfis sintéticos da v0.47.0 conservaram as seis tabelas e os vínculos
ao atualizar e ao reabrir em outro idioma e fuso. A CLI, o botão e o
agendamento identificaram a falta de espaço e o destino somente para
leitura. O controle positivo voltou a gravar e limpou o alerta.
Com limite um, três cópias parciais conservaram a íntegra byte a byte.
Conferi o aviso da origem em português e em inglês, os 8.192 bytes do
binário, o anexo vazio, a segunda mescla e a restauração dos três anexos
pela íntegra.

Passaram novamente os 27 testes de backup, os 15 de submenu contando
as repetições de controle, os 11 do recorte E27b, E117 e E134 e as
336 combinações de tela do E145. As 96 combinações adicionais de Backups
passaram nos dois idiomas e temas, com o aviso, a lista e o foco. As
oito varreduras do axe não indicaram violações graves ou críticas.

Na mesma máquina e tela virtual, o comando `npm run test:memory`
mediu cinco aberturas de cada base na v0.47.1 publicada. O PSS atribui
a cada processo sua parcela da memória compartilhada. O RSS soma páginas
residentes e pode contar a mesma página em mais de um processo.

| Tarefas | Abertura (ms) | Mín. a máx. (ms) | PSS (KiB) | RSS (KiB) | PSS da janela (KiB) | Linhas | Elementos |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 10.000 | 1.084 | 1.063 a 1.096 | 454.113 | 748.280 | 208.164 | 200 | 9.390 |
| 25.000 | 1.328 | 1.305 a 1.350 | 545.278 | 839.280 | 236.240 | 200 | 9.390 |

Em seguida, usei o protocolo de [alternância do E154](PLANO-INTERACOES.md#comparação-com-alternância-de-versões).
Para cada volume, gerei uma única massa com `writePerformanceBackup`.
Conferi a igualdade dos bytes antes de cada importação em perfil novo
e ao final. Cada par abriu os dois Debians públicos, alternando qual
vinha primeiro. Os pacotes informaram suas versões e as 32 aberturas
confirmaram os totais, as 4 mil tarefas na Entrada e as 200 linhas.
As colunas de versão mostram as medianas de oito medidas. Para a diferença,
subtraí a v0.47.0 da v0.47.1 dentro de cada par antes de tomar a mediana.

| Tarefas | Medida | v0.47.0 | v0.47.1 | Diferença por par | Faixa das diferenças | Aumento em quantos pares |
|---:|---|---:|---:|---:|---:|---:|
| 10.000 | Abertura (ms) | 1.103 | 1.093 | −9 | −88 a +40 | 2 de 8 |
| 10.000 | PSS total (KiB) | 451.415 | 451.065,5 | +607 | −5.114 a +14.209 | 6 de 8 |
| 10.000 | PSS da janela (KiB) | 206.341 | 205.536,5 | +120,5 | −4.739 a +13.049 | 4 de 8 |
| 25.000 | Abertura (ms) | 1.345,5 | 1.353,5 | −3 | −52 a +45 | 3 de 8 |
| 25.000 | PSS total (KiB) | 544.268,5 | 545.155 | +3.172,5 | −22.384 a +8.833 | 6 de 8 |
| 25.000 | PSS da janela (KiB) | 235.032 | 235.450,5 | +1.286 | −19.570 a +7.980 | 6 de 8 |

A mediana das diferenças de abertura ficou em −9 ms com 10 mil tarefas
e −3 ms com 25 mil. As faixas incluem os dois sentidos. O PSS total aos
1,5 s ficou maior em seis dos oito pares em cada volume. Com 25 mil,
a diferença mediana foi de cerca de 3,1 MiB. Essa amostra mede o início
do app. Para verificar se a diferença persiste durante o uso, repetir as
séries na v0.51.0 junto com o ensaio prolongado do E165.

## v0.48.0 — Conferir antes de recuperar

### Abertura e revisão do desenho

A `main` local e a remota coincidiram em `afee33d`, após o PR dos
resumos. A v0.47.1 continuava pública em `4670169`, com 12 anexos.
A instalação limpa pela trava do npm encontrou zero ocorrências em produção
e 13 no conjunto com as ferramentas de desenvolvimento.

- A revisão do banco apontou que a imagem de uma base em WAL conserva o
  modo do arquivo. A sonda com uma inserção recente devolveu
  `SQLITE_CANTOPEN` no clone. Alterar apenas os bytes 18 e 19 da cópia
  privada para 1 permitiu ler a linha. A conexão original manteve o WAL.
  Separar o acesso à retenção real do processamento dos bytes importados.
  Contar o efeito no banco, inclusive correções e conclusões retroativas.
- A revisão da interface identificou seletores simultâneos e janelas que
  apenas se ocultam ao fechar. Vincular a escolha à janela desde a chamada
  nativa. Invalidar também escolhas pendentes e retirar os canais antigos
  de aplicação direta. Preservar a CLI, projetar os campos da resposta e
  limitar os erros a mensagens traduzidas.
- A revisão de distribuição indicou que os testes do Windows fixavam o
  esquema 25. Usar em cada par a versão esperada antes e depois, com uma
  amostra não vazia de foco assim que a versão anterior o exportar.
  Uma gravação periódica de foco também deve ser considerada no E162 ao
  conferir a validade de uma prévia.

#### Linha de base da v0.48.0

Passaram os tipos, as 20 provas dos scripts, 7.005 testes de unidade e banco
em cinco fusos, os catálogos, a auditoria offline antes e depois do pacote e
a geração do Linux. Os 1.068 cenários de interface passaram sem repetição na
execução completa em 38,7 minutos. As três provas de desempenho passaram em
23,4 segundos. Com 10 mil tarefas, a abertura levou 2.332 ms e a busca, 13
ms. O Painel com 2 mil cartões levou 94 ms. Com 25 mil tarefas, a abertura
levou 2.254 ms, a leitura inicial 398 ms e a troca de busca 23 ms. A primeira
tela tinha 60 linhas e 3.261 elementos no DOM.
As medições coincidiram com outras baterias em cópias separadas.
Conferi 541 arquivos de produto, configuração, testes e suporte com
a árvore de `afee33d`. Os cinco pacotes da tag anterior passaram
novamente na inspeção dos três manifestos, quatro mapas e 25.751 blocos.
A conferência recusou em memória nota trocada, título de tag divergente,
rascunho, anexo ausente e anexo duplicado.

### Plano de execução

**E158, simulação isolada.** A pessoa escolhe o arquivo e a operação antes de
substituir dados. Em `db/backup-preview.ts`, usar `parseBackup`,
`validateBackupTables` e o mesmo código de escrita de `db/backup-core.ts`
sobre uma cópia SQLite consistente com armazenamento de anexos isolado.
Ler arquivos em modo local, sem seguir caminhos do JSON. O mecanismo deve
contar novos, preservados, reutilizados, ignorados e itens que sairiam na
substituição, mais avisos do E157. Mostrar em separado o volume e o conteúdo
verificado dos anexos. Sem um resumo original confiável não se pode
garantir a procedência do arquivo.

O argumento de conexão em `restoreBackup` e `mergeBackup` é insuficiente.
As rotinas de correção em `db/tasks.ts:266–303` consultam `getSqlite()`.
Injetar a conexão em toda a cadeia, conferir as migrações retroativas e
impedir que a simulação chame o sistema de arquivos real da retenção.
Prova em `src/main/db/backup-preview.db.test.ts`, “prévia não altera o
perfil ativo”. Colocar no banco ativo sintético uma tarefa em projeto
arquivado com o mesmo ID da cópia. A versão que usa a conexão global a
move para a Entrada. Comparar linha por linha, histórico, diretório de
anexos, retenção e pasta de cópias prévias antes e depois de cancelar.
Provar que a cópia de teste precisou, de fato, da correção de destino.
Na mescla, que ignora IDs existentes, usar ainda uma tarefa inédita em
projeto arquivado e verificar seu destino corrigido apenas na cópia.
Incluir formato 1, 2, referência inválida, arquivo truncado e ciclo.

**E159, confirmação na janela de origem.** Em `ipc/index.ts`, `preload`,
API e `BackupPreviewDialog.tsx`, exibir data, versão, operação, diferenças e
avisos. Confirmar com identificador de uso único vinculado à janela, operação,
bytes lidos e estado local. Invalidar ao cancelar, fechar, alterar o arquivo
ou mudar dados locais, inclusive em outra janela. Revalidar antes da escrita
e manter a cópia prévia. Não usar `backupFingerprint` como prova de igualdade
exata. Ele ignora a data e as preferências locais. Incluir uma alteração
externa dos anexos na análise do estado local. Não devolver caminhos
internos ao renderer. A CLI sem interação mantém o contrato de saída.

Em `e2e/backups.spec.ts`, “prévia não autoriza outra operação”, trocar o
arquivo por outro de mesmo tamanho, editar na segunda janela e repetir
com a troca de um anexo de mesmo tamanho. Usar identificadores novos para
exercitar janela errada, operação trocada e cancelamento. Exigir zero
escritas indevidas e exatamente uma aplicação em duplo clique válido. Na aplicação válida, comparar
prévia e resultado para etiquetas homônimas, comentários, anexos e segunda
mescla. A segunda deve ter zero tarefas novas depois de a primeira inserir
pelo menos uma. Aceite visual por teclado nos dois temas e em 600 × 480.

### Revisão e contraprovas do E158

- A restauração em uma segunda conexão corrigia o destino de uma tarefa
  no perfil aberto. A mescla não corrigia o destino da nova tarefa na
  segunda conexão. Reproduzi as duas falhas na base. Passei a conexão às
  duas rotinas e verifiquei os destinos no perfil ativo e no isolado.
- O teste de retenção passava com uma referência de outra pasta. Incluí
  uma sentinela no diretório simulado. Ao retirar a proteção na cópia de
  controle, a prova passou a denunciar a consulta ao disco. Com a proteção,
  nenhuma chamada de arquivo foi registrada. A base em WAL manteve tabelas,
  histórico, retenção, anexos e cópias anteriores inalterados.
- Um byte inválido no meio do título mantinha o JSON legível com outro
  texto. As duas operações agora recusam esse conteúdo antes de decodificar.
  A prova aceita o caractere de substituição quando ele faz parte do texto.
- A troca de duas tarefas por outras duas pode esconder remoção, substituição
  e inclusão. Conferi as três contagens, o histórico local e as conclusões
  geradas no formato 1. A mescla distingue etiquetas reaproveitadas de
  duplicatas. O resumo de itens ignora preferências e referências de origem,
  detalhadas por tabela. A segunda mescla acrescentou zero tarefas.
- A revisão independente reconferiu os três achados. Passaram 570 testes
  focados em cinco fusos, além das 20 provas dos scripts.

#### Bateria do E158

Passaram os tipos, as 20 provas dos scripts, 7.055 testes de unidade e
banco em cinco fusos, os catálogos, a auditoria offline antes e depois do
pacote e a geração do Linux. Os 1.068 cenários de interface passaram sem
repetição na execução completa em 37,6 minutos. As três provas de
desempenho passaram em 13,8 segundos. Com 10 mil tarefas, a abertura levou
1.232 ms e a busca, 12 ms. O Painel com 2 mil cartões levou 50 ms. Com 25
mil tarefas, a abertura levou 1.516 ms, a leitura inicial 234 ms e a troca
de busca 44 ms. A primeira tela tinha 60 linhas e 3.261 elementos no DOM.
Dois processos de interface encerrados por sinal depois dos cenários 279 e
499 ficaram fora da contagem. Repeti a execução desde o primeiro cenário.
Os 543 arquivos de produto, configuração, testes e suporte conferiram com
o conteúdo preparado para o commit. Houve outras baterias isoladas em
paralelo.

### Revisão e contraprovas do E159

- A v0.47.1 abria a confirmação genérica. A nova janela mostra também os
  avisos de uma cópia parcial, o total de bytes disponíveis, anexos vazios
  e os efeitos por tabela. Os dados da confirmação ficam no processo
  principal. A CLI usa a operação direta e mantém os avisos.
- A revisão encontrou uma janela de tempo entre a simulação e a leitura
  da base local. Uma segunda conexão em WAL demonstrou o risco. Agora o
  SHA-256 parte da imagem usada na simulação. A confirmação
  verifica os bytes do arquivo, do banco e dos anexos inclusive depois
  da cópia de segurança. Recusei trocas de arquivo e de anexo de tamanho
  idêntico e uma alteração na segunda janela. Um erro de leitura do anexo
  impede a restauração e gera aviso na mescla.
- Só a janela da escolha confirma aquela operação. Troca de operação ou
  janela, recarga, ocultação, cancelamento e erro após a tentativa não
  permitem aplicar uma autorização antiga. Duas chamadas simultâneas e
  um duplo clique no botão produziram uma aplicação válida em cada prova.
  A resposta tardia fechava a seção aberta nesse meio tempo. Conferir
  o botão de origem preservou a nova seção e o aviso global.
- Uma prova esperava a Entrada logo após uma recarga. Corrigi o teste para
  conferir a tela Hoje e navegar para a Entrada. Uma captura anterior
  media de novo em 1.440 px. A nova captura via protocolo do Chromium
  conferiu as dimensões do PNG e da janela antes da avaliação. Passaram
  192 combinações dos dois modos, dois idiomas, dois temas, seis dimensões
  e quatro escalas. As 16 verificações com axe não apontaram violações
  graves ou críticas. Conferi teclado e retorno de foco em 600 × 480.
- A revisão independente reconferiu as correções. Passaram 595 testes
  focados em cinco fusos e 50 cenários no aplicativo empacotado.

#### Bateria do E159

Passaram os tipos, as 20 provas dos scripts, 7.080 testes de unidade e
banco em cinco fusos, os catálogos, a auditoria offline antes e depois do
pacote e a geração do Linux. Os 1.075 cenários de interface passaram sem
repetição na execução completa em 38,3 minutos. As três provas de
desempenho passaram em 16,2 segundos. Com 10 mil tarefas, a abertura levou
1.485 ms e a busca, 7 ms. O Painel com 2 mil cartões levou 60 ms. Com 25
mil tarefas, a abertura levou 1.965 ms, a leitura inicial 329 ms e a troca
de busca 19 ms. A primeira tela tinha 60 linhas e 3.261 elementos no DOM.
A execução inicial de interface foi interrompida por sinal depois do
cenário 25. A contagem usa apenas a nova execução integral sobre o mesmo
pacote. Outras baterias em cópias separadas estavam em andamento.

### Preparo da v0.48.0

Conferi a instalação limpa com Node 22.23.4 e npm 10.9.9. Nenhuma
ocorrência nas dependências de produção. Com as ferramentas de
desenvolvimento, o npm indicou 12 moderadas e uma alta. A versão de
`semver` sob o atualizador permaneceu em 7.8.6. Mantive o esquema 25
e os formatos 1 e 2.

- O AppImage e o Debian têm o mesmo `app.asar`. Conferi 10.077 entradas
  internas, 60 externas, 12 saídas do compilador e o manifesto de cada
  pacote. Conferi também os dois destinos da lista de atualização e 6.709
  blocos do AppImage. Três controles no mapa e 12 na lista falharam como
  esperado.
- Abri três perfis sintéticos no Debian público da v0.47.1 e duas vezes
  no Debian do preparo, alternando São Paulo, UTC e Kiritimati, português
  e inglês. As nove leituras conferiram a versão, o esquema, a integridade
  e as seis tabelas com vínculos.
- No Debian local, em tela virtual sem rede, repeti as 192 combinações
  da prévia, as 16 verificações com axe e a geração das oito capturas
  de demonstração. A bateria inclui os 14 cenários de exibição em 336
  combinações. Um sinal interrompeu a primeira execução de interface
  depois do cenário 587. Repeti todos os cenários no mesmo pacote e
  conferi o código de saída e a sequência completa.
- A revisão independente corrigiu a orientação sobre a cópia anterior
  à migração e os números da amostra importada. A amostra do ensaio
  tem um projeto, duas seções, sete tarefas e duas etiquetas. A matriz
  distingue a conferência das tabelas da conferência de itens ignorados.
  O teste do instalador exige a origem do projeto e o par exato de U28.

Medi cinco aberturas por volume no Debian do preparo em tela virtual
sem rede, em perfis novos, depois das outras baterias. A tabela apresenta
as medianas e a faixa observada na abertura.

| Tarefas | Abertura (ms) | Mín. a máx. (ms) | PSS (KiB) | RSS (KiB) | PSS da janela (KiB) | Linhas | Elementos |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 10.000 | 1.184 | 1.130 a 1.226 | 449.469 | 743.952 | 204.780 | 200 | 9.390 |
| 25.000 | 1.376 | 1.359 a 1.409 | 544.680 | 837.392 | 235.776 | 200 | 9.390 |

#### Bateria do preparo da v0.48.0

Passaram os tipos, as 20 provas dos scripts, 7.080 testes de unidade e
banco em cinco fusos, os catálogos, a auditoria offline antes e depois do
pacote e a geração do Linux. Os 1.075 cenários de interface passaram sem
repetição na execução completa em 32,4 minutos. As três provas de
desempenho passaram em 12,4 segundos. Com 10 mil tarefas, a abertura levou
1.183 ms e a busca, 6 ms. O Painel com 2 mil cartões levou 54 ms. Com 25
mil tarefas, a abertura levou 1.323 ms, a leitura inicial 224 ms e a troca
de busca 19 ms. A primeira tela tinha 60 linhas e 3.261 elementos no DOM.

### Publicação da v0.48.0

O [PR #60](https://github.com/PedroHenriquePdR/reado/pull/60) passou nas
quatro verificações do CI, na
[branch](https://github.com/PedroHenriquePdR/reado/actions/runs/50667550911)
e no
[PR](https://github.com/PedroHenriquePdR/reado/actions/runs/50667555910).
O merge `810c3ff` e o commit `e68752f` do preparo têm a mesma árvore. A
tag anotada `v0.48.0` aponta para o merge. Os Builds da
[main](https://github.com/PedroHenriquePdR/reado/actions/runs/50677130379)
e da
[tag](https://github.com/PedroHenriquePdR/reado/actions/runs/50677147147)
passaram em Linux, Windows e macOS. As quatro execuções passaram na
primeira tentativa.

Cada sistema executou 20 provas dos scripts e 7.080 testes de unidade e
banco. No Linux passaram os 1.075 testes de interface sem repetição. Na
ordem acima, levaram 27,4 min, 35,0 min, 31,5 min e 31,6 min. Cada Build
também passou nas três provas de desempenho. Na tag, o Windows passou nos
10 cenários específicos.

O instalador atualizou da v0.47.1 para a v0.48.0 no Windows descartável da
branch, do PR e da tag. As três execuções conferiram os resumos dos dois
instaladores, o Registro, os pacotes, os esquemas do banco, a integridade,
os vínculos e os dados das seis tabelas da amostra. O esquema permaneceu
em 25. A validação em máquina física continua no M7.

#### Distribuição da v0.48.0

O Build da tag forneceu três ZIPs, Linux `17387718928`, Windows
`17387340425`, macOS `17386932438`. Na simulação e na segunda
transferência, conferi origem, execução, commit, tamanho, SHA-256 e
conteúdo. Os 12 arquivos e as notas coincidiram. O Debian da tag passou
nos 50 cenários selecionados e nos 15 exercícios de submenu antes do
envio.

No rascunho `490420891`, conferi cada anexo pelo nome, tamanho e SHA-256
durante o envio sequencial. Depois da [publicação da
v0.48.0](https://github.com/PedroHenriquePdR/reado/releases/tag/v0.48.0),
baixei os 12 arquivos. Todos coincidiram com as duas leituras do Build. A
lista dos [11 SHA-256](SHA256SUMS-v0.48.0.txt) é a mesma no GitHub e no
repositório. Também conferi os cinco downloads do README sem autenticação,
com a lista inteira e os primeiros 4.096 bytes de cada instalador.

Os três manifestos de atualização e os quatro mapas passaram com 25.756
blocos. Os controles recusaram 12 mudanças nos mapas e 30 nos manifestos,
em memória. Comparei o conteúdo dos cinco pacotes antes e depois de
publicar. Conferi o módulo SQLite e o executável de cada arquitetura, o
manifesto, o atualizador 6.8.11 com semver 7.8.6 e as saídas do
compilador. O Windows coincidiu com a compilação local em CRLF nos
arquivos CSS e HTML. Linux e macOS coincidiram com a compilação em LF.

| Pacote | Entradas internas | Externas | Saídas do compilador |
|---|---:|---:|---:|
| `ReaDo-0.48.0-x86_64.AppImage` | 10.077 | 60 | 12 |
| `ReaDo-0.48.0-amd64.deb` | 10.077 | 60 | 12 |
| `ReaDo-0.48.0-x64.exe` | 10.077 | 70 | 12 |
| `ReaDo-0.48.0-arm64.zip` | 10.077 | 60 | 12 |
| `ReaDo-0.48.0-arm64.dmg` | 10.077 | 60 | 12 |

Na primeira simulação, um nome local ocultou a função de leitura do
SHA-256 no programa usado para conferir a transferência. A falha ocorreu
depois da geração dos arquivos. Conferi os resumos por outra leitura,
corrigi o programa de conferência e repeti a simulação completa. A
primeira cópia, a nova simulação e a transferência para envio coincidiram
nas notas, nos arquivos e nos dados de origem. A conferência dos cinco
pacotes retornou os mesmos resultados. Não houve substituição de anexo
no GitHub.

#### Debian público da v0.48.0

Em tela virtual sem rede, atualizei três perfis sintéticos da v0.47.1. As
nove leituras por linha de comando em português e inglês, com São Paulo,
UTC e Kiritimati, confirmaram as tabelas, os vínculos e a integridade. Os
50 cenários selecionados de recuperação e anexos e os 15 de submenu
passaram no Debian baixado. A matriz da prévia reuniu 192 combinações com
teclado e 16 verificações com axe. Iniciei também uma atualização contínua
do mesmo perfil desde a v0.47.1. Em UTC e inglês, a v0.48.0 conservou sete
tabelas. Conferi os três anexos da cópia completa, incluindo um vazio, e
os dois restantes da parcial. A alteração de um byte na cópia de controle
foi detectada. Os 14 cenários de exibição cobriram seis tamanhos e quatro
escalas emuladas, num total de 336 combinações.

O comando `npm run test:memory` mediu cinco aberturas por volume no Debian
publicado. A tabela apresenta medianas e os extremos do tempo de abertura.
O PSS distribui a memória compartilhada pelos processos. O RSS pode
contá-la várias vezes.

| Tarefas | Abertura (ms) | Mín. a máx. (ms) | PSS (KiB) | RSS (KiB) | PSS da janela (KiB) | Linhas | Elementos |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 10.000 | 1.129 | 1.106 a 1.256 | 447.669 | 745.096 | 205.035 | 200 | 9.390 |
| 25.000 | 1.398 | 1.368 a 1.416 | 544.959 | 842.020 | 240.771 | 200 | 9.390 |

Também comparei os dois Debians públicos pelo [protocolo do
E154](PLANO-INTERACOES.md#comparação-com-alternância-de-versões). Cada
volume usou a mesma massa nos dois aplicativos, com 4 mil tarefas na
Entrada e 200 linhas na tela. Conferi os bytes da massa, os totais e a
versão informada pelo aplicativo. Alternei a ordem em oito pares por
volume, sempre em perfis novos. As colunas de versão mostram as medianas.
Para a diferença, calculei a v0.48.0 menos a v0.47.1 dentro de cada par e
tomei a mediana.

| Tarefas | Medida | v0.47.1 | v0.48.0 | Diferença por par | Faixa das diferenças | Aumento em quantos pares |
|---:|---|---:|---:|---:|---:|---:|
| 10.000 | Abertura (ms) | 1.149 | 1.136,5 | +1 | −268 a +87 | 4 de 8 |
| 10.000 | PSS total (KiB) | 404.415 | 448.678,5 | +44.197 | +41.528 a +49.498 | 8 de 8 |
| 10.000 | PSS da janela (KiB) | 183.605 | 205.745,5 | +22.037,5 | +19.317 a +26.676 | 8 de 8 |
| 25.000 | Abertura (ms) | 1.394,5 | 1.395,5 | −6,5 | −107 a +125 | 4 de 8 |
| 25.000 | PSS total (KiB) | 496.899,5 | 547.566 | +51.564,5 | +37.737 a +56.996 | 8 de 8 |
| 25.000 | PSS da janela (KiB) | 212.668,5 | 241.904,5 | +28.794 | +18.699 a +38.684 | 8 de 8 |

A abertura variou nos dois sentidos. No PSS, porém, o aumento inicial
apareceu nos oito pares de cada volume. Antes de atribuí-lo à prévia,
conferi as páginas do executável Electron que o Linux mantinha em memória.
As duas cópias têm 235.257.160 bytes e são idênticas byte a byte. No
início, o `fincore` encontrou 27.475 páginas residentes na da v0.47.1 e
57.436 na da v0.48.0. As pastas tinham sido extraídas em momentos
diferentes no sistema de arquivos temporário.

Em dois pares adicionais por volume, li o `smaps` dos processos do
aplicativo. Com 25 mil tarefas, a mediana de PSS das regiões do executável
foi de 103.549 KiB na v0.47.1 e 143.682,5 na v0.48.0. O PSS anônimo foi de
379.411 e 379.060 KiB. A diferença estava sobretudo nas páginas do mesmo
binário.

Li todos os arquivos das duas instalações antes de repetir o ensaio. As
duas cópias do executável passaram a ter 57.436 páginas residentes. A
tabela a seguir registra os oito novos pares por volume.

| Tarefas | Medida | v0.47.1 | v0.48.0 | Diferença por par | Faixa das diferenças | Aumento em quantos pares |
|---:|---|---:|---:|---:|---:|---:|
| 10.000 | Abertura (ms) | 1.117 | 1.160,5 | +20 | −3 a +93 | 7 de 8 |
| 10.000 | PSS total (KiB) | 447.179,5 | 448.931,5 | +2.555 | −1.207 a +8.155 | 7 de 8 |
| 10.000 | PSS da janela (KiB) | 204.852 | 206.164,5 | +1.521,5 | −2.737 a +6.541 | 5 de 8 |
| 25.000 | Abertura (ms) | 1.397 | 1.434,5 | +43 | −112 a +155 | 6 de 8 |
| 25.000 | PSS total (KiB) | 543.558 | 539.025,5 | −1.928,5 | −23.095 a +8.173 | 3 de 8 |
| 25.000 | PSS da janela (KiB) | 235.162,5 | 234.152 | −707 | −20.641 a +8.417 | 3 de 8 |

Com os arquivos lidos por inteiro, a diferença mediana do PSS total caiu
de +44.197 para +2.555 KiB com 10 mil tarefas e de +51.564,5 para
−1.928,5 KiB com 25 mil. Os dois intervalos incluem zero. As diferenças
no tempo de abertura foram de +20 e +43 ms, com inversões nos dois
volumes. A primeira diferença de memória é sensível à residência do
binário no sistema de arquivos. Esses dados de abertura não medem
retenção durante uso prolongado. Nas próximas comparações vou ler os dois
pacotes antes de iniciar os pares.

## v0.49.0 — O que cabe no dia

**E160, cálculo da carga.** Em `lib/dayWorkload.ts`, receber as tarefas
abertas no recorte de `buildViewData` após os filtros e antes da paginação.
Distinguir atrasadas do dia atual, contar uma vez cada tarefa e ocorrência
projetada e não duplicar uma subtarefa quando também aparecer como raiz.
Somar minutos estimados independentemente de haver hora. Calcular tempo
ocupado pela união dos intervalos com início e duração e o tempo em conflito
pela união dos trechos com pelo menos duas tarefas. Intervalos contíguos
não conflitam. Mostrar separadamente durações em dias, sem estimativa e
sem horário. Para um bloco entre dias, repartir o tempo no limite civil
de cada dia. Compartilhar o recorte com o caminho de calendário de
`MainView.tsx:807–819`. Só contar projeções quando a opção de ocorrências
futuras estiver ligada. `calendarGrid.ts:79–109` fornece apenas o dia.
Para séries com horário civil fixo usar esse horário no dia projetado.
Mostrar as marcas de séries horárias separadamente sem atribuir minutos
a uma hora presumida. Incluir o bloco da véspera na página que começa
no segundo dia, dez minutos em cada dia no exemplo abaixo.

Em `dayWorkload.test.ts`, “o mínimo visual da grade não é uma estimativa”,
duas tarefas de dez minutos às 9h e 9h10 somam 20 min, sem conflito.
Às 9h e 9h05, são 20 min estimados, 15 ocupados, 5 em conflito. Com três
tarefas simultâneas de dez minutos, são 30, 10 e 10. O cálculo pelas faixas
visuais de `timedSlots` falha no primeiro exemplo. Incluir 23h50 mais 20 min,
horário de verão, fim de recorrência, etiquetas múltiplas e uma tarefa
concluída na mesma hora de uma aberta. Nenhuma migração prevista.

**E161, resumo acessível.** Integrar `DayWorkload.tsx` a `MainView.tsx`,
Hoje, Em breve e `CalendarView.tsx`. A ação de conflito revela as tarefas
envolvidas sem mover nenhuma. Em `e2e/workload.spec.ts`, “a tarefa 201 muda
a carga antes de mostrar mais”, pôr a única estimativa na linha 201,
filtrar, alterar na segunda janela, reagendar e desfazer. Comparar o resumo
nos modos de exibição. Assegurar foco, leitura por teclado, textos nos dois
idiomas, temas e espaço para o título em 600 × 480. Conservar o calendário
de três dias e a ordem independente de Hoje.

### Abertura, desenho e linha de base da v0.49.0

A `main` local e a remota coincidiram em `8439813`, após o PR dos resumos.
A versão pública era a v0.48.0, com 12 anexos. Conferi contra esse commit
todos os arquivos do produto, dos testes, das ferramentas e da
configuração usados na bateria da base. A instalação limpa não apresentou
ocorrências na auditoria de produção.

A revisão da regra de duração mostrou que usar a altura desenhada do
cartão aumentaria a previsão de blocos curtos. Escolhi calcular os
intervalos nas datas civis da tarefa e compartilhar com a grade apenas a
seleção e as projeções. Para o resumo respeitar o filtro e a paginação,
a entrada do cálculo precisa preceder o corte das primeiras 200 linhas.

A revisão de interface destacou três situações em que o teclado pode
perder o ponto de leitura. Elas ocorrem ao carregar mais conflitos, abrir
os detalhes de uma tarefa ou remover um participante em outra janela.
O ensaio deve conferir o foco real, a ordem das tarefas e o histórico
antes e depois de consultar o resumo. A base e o formato de backup
permanecem inalterados.

Passaram os tipos, as 20 provas dos scripts, 7.080 testes de unidade e
banco em cinco fusos, os catálogos, a auditoria offline antes e depois do
pacote e a geração do Linux. Os 1.075 cenários de interface passaram sem
repetição na execução completa em 32,0 minutos. As três provas de
desempenho passaram em 15,1 segundos. Com 10 mil tarefas, a abertura levou
1.389 ms e a busca, 11 ms. O Painel com 2 mil cartões levou 63 ms. Com 25
mil tarefas, a abertura levou 1.688 ms, a leitura inicial 292 ms e a troca
de busca 23 ms. A primeira tela tinha 60 linhas e 3.261 elementos no DOM.

### Revisão e contraprovas do E160

Na primeira prova, um adaptador usou o mesmo caminho de `timedSlots` da
grade. Duas tarefas de dez minutos, às 9h e às 9h10, produziram 60 minutos
previstos, 40 ocupados e 20 em conflito. O resultado correto é 20, 20 e
zero. Em `dayWorkload.ts`, o fim de um bloco é processado antes de outro
início no mesmo instante. O cálculo soma uma vez cada intervalo ocupado
e uma vez cada trecho com duas ou mais tarefas. A lista guarda todos os
participantes. Comparei os resultados com uma contagem minuto a minuto
independente.

- Conclusões ficam fora. O mesmo ID em mais de um grupo só entra uma vez.
  A previsão inclui durações em minutos sem hora. Estimativas em dias,
  tarefas sem hora e tarefas sem estimativa aparecem em contagens próprias.
  O trecho que passa pela meia-noite fica no dia seguinte.
- Na mudança para o horário de verão de Nova York, 23h59 de duração podem
  passar por três datas civis. A prova exige 10, 1.380 e 49 minutos. Ao
  voltar o relógio, as duas ocorrências das 1h30 continuam distintas.
  Cobri a meia-noite inexistente, o relógio flutuante e a passagem para
  a primeira data visível a partir de um dia anterior.
- A revisão independente encontrou uma série horária sem instante
  utilizável. Com a hora da própria consulta como referência, a grade
  podia criar uma marca indevida. A contraprova falhou nos cinco fusos.
  A guarda em `calendarGrid.ts` exige uma âncora válida. Conferi a
  ausência de marca no caso inválido e sua presença no controle. Nas
  projeções horárias a marca permanece sem minutos atribuídos.
- Passaram 815 provas no recorte final em cinco fusos, além das 20 dos
  scripts. O arquivo novo tem 15 casos. A revisão foi reconferida.

#### Bateria do E160

Passaram os tipos, as 20 provas dos scripts, 7.155 testes de unidade e
banco em cinco fusos, os catálogos, a auditoria offline antes e depois do
pacote e a geração do Linux. Os 1.075 cenários de interface passaram sem
repetição na execução completa em 33,2 minutos. As três provas de
desempenho passaram em 14,9 segundos. Com 10 mil tarefas, a abertura levou
1.370 ms e a busca, 23 ms. O Painel com 2 mil cartões levou 59 ms. Com 25
mil tarefas, a abertura levou 1.631 ms, a leitura inicial 304 ms e a troca
de busca 26 ms. A primeira tela tinha 60 linhas e 3.261 elementos no DOM.

### Revisão e contraprovas do E161

No Debian anterior, o caso da tarefa 201 falhou por falta do controle.
O novo resumo lê os grupos filtrados antes do corte de 200. Na Lista de
Em breve, ele acompanha a data visível. No Painel e na Tabela, volta ao
dia atual. No Calendário, usa o dia em foco. Os blocos em conflito abrem
os detalhes sem alterar a data nem a ordem. Uma projeção é somente para
leitura.

- Uma edição na segunda janela muda o total de 10 para 20 minutos, com
  15 ocupados e cinco em conflito antes de exibir a tarefa 201. O filtro
  e o reagendamento fazem o total voltar a dez. Desfazer repõe a ordem,
  a data e o horário. Na primeira versão, duas chaves iguais no React
  acumulavam cópias do botão. Separei as chaves. Também corrigi a
  expectativa da prova para a expansão da lista ao desfazer.
- A revisão independente reproduziu a perda de foco ao paginar 21 e
  41 conflitos e ao retirar em outra janela o item em leitura. Os três
  casos falharam antes da correção. Agora o primeiro novo bloco recebe
  foco e o botão de fechar o recupera se a linha some. Outra prova
  mostrou que Esc nos detalhes não voltava ao resumo. A ação de abrir
  fixa a origem antes de trocar de diálogo. Conferi também o retorno a
  hoje ao sair da lista de outro dia.
- Um conflito de 11 segundos perdia informação nos horários. A prova
  do intervalo falhou. Mostro os segundos e as frações do relógio
  quando presentes e identifico a meia-noite do dia seguinte.
  A nova execução passou junto com os controles de calendário.
- A medição de Em breve em 751 × 480 deixou apenas 35 px para o título
  com rolagem. Reduzi os intervalos na faixa estreita e preservei os
  74 px mínimos da prova anterior. O recorte final passou nos 14 casos.
  A matriz adicional em português e inglês, temas claro e escuro,
  cinco estados, seis tamanhos e quatro escalas totalizou 480 combinações
  e 16 varreduras do axe. A revisão de interface foi reconferida.
- Uma prova adicional de teclado depois de fechar a Adição rápida
  encontrou a falha `label-content-name-mismatch` no botão do resumo em
  tela larga. Os quatro casos com e sem conflito falharam nos dois
  idiomas. As palavras ficavam coladas no conteúdo de texto, e o tempo
  ocupado se interpunha entre previsão e conflito no nome acessível.
  Acrescentei espaços explícitos e mantive as duas informações visíveis
  juntas também na leitura. Conferi a frase inteira e o axe a 1.440 px.
  Mais 480 combinações com 42 blocos de 23h59 incluíram a passagem de
  1.320 a 1.321 px, onde aparece a frase. O título em Em breve manteve
  74 px em português e 82 em inglês, sem recorte.
- Durante o primeiro preparo a cota de temporários se esgotou. Na troca
  da Lista para o Calendário o resumo conservou a data da Lista. Depois
  de liberar espaço a troca passou 12 vezes no mesmo pacote. Simulei a
  recusa de gravação. Em três repetições o app avisou do erro e preservou
  a Lista e o dia escolhido. Ao aceitar a nova gravação abriu a grade
  com a data de hoje. A primeira sonda também contava a grade da semana.
  Passei a distinguir a célula do Calendário. Incorporei a recusa e a
  nova tentativa ao cenário. O recorte de cinco testes passou três vezes.
  A revisão independente reconferiu os resultados. Conferi também o marcador
  próprio da Lista, do Painel, da Tabela e do Calendário em três
  repetições do teste de alternância.

#### Bateria do E161

Passaram os tipos, as 20 provas dos scripts, 7.155 testes de unidade e
banco em cinco fusos, os catálogos, a auditoria offline antes e depois do
pacote e a geração do Linux. Os 1.092 cenários de interface passaram sem
repetição na execução completa em 38,1 minutos. As três provas de
desempenho passaram em 16,3 segundos. Com 10 mil tarefas, a abertura levou
1.474 ms e a busca, 15 ms. O Painel com 2 mil cartões levou 70 ms. Com 25
mil tarefas, a abertura levou 1.754 ms, a leitura inicial 289 ms e a troca
de busca 25 ms. A primeira tela tinha 60 linhas e 3.261 elementos no DOM.
Outras baterias em cópias independentes estavam em execução. Os tempos de
cada bateria servem para conferir os orçamentos. A comparação entre
versões usa os pacotes publicados na mesma máquina.

### Preparo da v0.49.0

Conferi a instalação limpa com Node 22.23.4 e npm 10.9.9. Nenhuma
ocorrência nas dependências de produção. Com as ferramentas de
desenvolvimento, o npm indicou 12 moderadas e 1 de gravidade alta. O
atualizador continua com semver 7.8.6.

O AppImage e o Debian têm o mesmo `app.asar`. Conferi 10.077 entradas
internas, 60 externas, 12 saídas do compilador e o manifesto de cada
pacote. A lista de atualização tem dois destinos. Conferi 6.709 blocos do
AppImage. Três controles no mapa e 12 na lista falharam como esperado.

Abri três perfis sintéticos no Debian público da v0.48.0 e duas vezes no
preparo, alternando São Paulo, UTC e Kiritimati, português e inglês. As
nove leituras conferiram a versão, o esquema, a integridade, os vínculos e
os dados de cada tabela da amostra. O banco continua no esquema 25. Em
tela virtual sem rede, gerei e conferi as oito capturas de demonstração.

Conferi 480 combinações do resumo em três modos de Hoje, no Calendário e
em Em breve com a lista rolada. Cada modo teve seu próprio marcador. As 16
varreduras do axe cobriram a caixa de conflitos. Repeti 480 combinações
perto do limite de exibição da frase longa. A bateria cobriu também os
quatro casos de nome acessível em tela larga e os 14 cenários de exibição
nas 336 combinações habituais.

A primeira bateria de preparo passou em 1.087 dos 1.088 casos de
interface. A falha ao trocar de visualização coincidiu com o limite da
cota por usuário na pasta temporária. A análise e a recusa controlada
estão no E161. Liberei espaço das cópias de teste geradas nesta execução,
corrigi o nome acessível e refiz a bateria integral. A contagem final
inclui os quatro novos casos. O primeiro conjunto de capturas usava o
resumo sem estimativas porque a amostra de demonstração ainda não incluía
durações. A v0.50.0 amplia essa amostra.

Instalei as dependências da cópia inicial antes de alterar o número da
versão. Para conferir a ordem inversa, fiz outra instalação limpa depois
de atualizar os dois manifestos para 0.49.0. As árvores de produção
coincidiram nas 16 dependências diretas e nas transitivas. Repeti a
auditoria sem as ferramentas de desenvolvimento na versão do preparo.

A revisão independente do preparo encontrou uma interferência entre os
casos manuais. Uma tarefa de 45 min do caso anterior podia somar tempo
ao exemplo do conflito. O 15.12 agora começa com carga zero. O 15.13
usa duas datas sem tarefas e o 15.14 volta ao exemplo original.

Medi cinco aberturas por volume na mesma máquina, usando o Debian do
preparo. A tabela mostra as medianas e a faixa da abertura.

| Tarefas | Abertura (ms) | Mín. a máx. (ms) | PSS (KiB) | RSS (KiB) | PSS da janela (KiB) | Linhas | Elementos |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 10.000 | 1.106 | 1.097 a 1.125 | 447.332 | 743.840 | 204.670 | 200 | 9.390 |
| 25.000 | 1.385 | 1.367 a 1.443 | 546.238 | 843.020 | 239.859 | 200 | 9.390 |

#### Bateria do preparo da v0.49.0

Passaram os tipos, as 20 provas dos scripts, 7.155 testes de unidade e
banco em cinco fusos, os catálogos, a auditoria offline antes e depois do
pacote e a geração do Linux. Os 1.092 cenários de interface passaram sem
repetição na execução completa em 38,0 minutos. As três provas de
desempenho passaram em 15,5 segundos. Com 10 mil tarefas, a abertura levou
1.609 ms e a busca, 13 ms. O Painel com 2 mil cartões levou 56 ms. Com 25
mil tarefas, a abertura levou 1.682 ms, a leitura inicial 306 ms e a troca
de busca 24 ms. A primeira tela tinha 60 linhas e 3.261 elementos no DOM.

### Publicação da v0.49.0

O [PR #62](https://github.com/PedroHenriquePdR/reado/pull/62) passou nas
quatro verificações do CI, na
[branch](https://github.com/PedroHenriquePdR/reado/actions/runs/50689170699)
e no
[PR](https://github.com/PedroHenriquePdR/reado/actions/runs/50689176652).
O merge `fea6306` e o commit `2484026` do preparo têm a mesma árvore. A
tag anotada `v0.49.0` aponta para o merge. Os Builds da
[main](https://github.com/PedroHenriquePdR/reado/actions/runs/50693668778)
e da
[tag](https://github.com/PedroHenriquePdR/reado/actions/runs/50693688564)
passaram em Linux, Windows e macOS. As quatro execuções passaram na
primeira tentativa.

Cada sistema executou 20 provas dos scripts e 7.155 testes de unidade e
banco. No Linux passaram os 1.092 testes de interface sem repetição. Na
ordem acima, levaram 37,9 min, 37,0 min, 30,3 min e 37,4 min. Cada Build
também passou nas três provas de desempenho. Na tag, o Windows passou nos
10 cenários específicos.

O instalador atualizou da v0.48.0 para a v0.49.0 no Windows descartável da
branch, do PR e da tag. As três execuções conferiram os resumos dos dois
instaladores, o Registro, os pacotes, os esquemas do banco, a integridade,
os vínculos e os dados das seis tabelas da amostra. O esquema permaneceu
em 25. A validação em máquina física continua no M7.

#### Distribuição da v0.49.0

O Build da tag forneceu três ZIPs, Linux `17394848292`, macOS
`17393950140`, Windows `17393721051`. Na simulação e na segunda
transferência, conferi origem, execução, commit, tamanho, SHA-256 e
conteúdo. Os 12 arquivos e as notas coincidiram. O Debian da tag passou
nos 59 cenários selecionados antes do envio.

No rascunho `490529290`, conferi cada anexo pelo nome, tamanho e SHA-256
durante o envio sequencial. Depois da [publicação da
v0.49.0](https://github.com/PedroHenriquePdR/reado/releases/tag/v0.49.0),
baixei os 12 arquivos. Todos coincidiram com as duas leituras do Build. A
lista dos [11 SHA-256](SHA256SUMS-v0.49.0.txt) é a mesma no GitHub e no
repositório. Também conferi os cinco downloads do README sem autenticação,
com a lista inteira e os primeiros 4.096 bytes de cada instalador.

Os três manifestos de atualização e os quatro mapas passaram com 25.739
blocos. Os controles recusaram 12 mudanças nos mapas e 30 nos manifestos,
em memória. Comparei o conteúdo dos cinco pacotes antes e depois de
publicar. Conferi o módulo SQLite e o executável de cada arquitetura, o
manifesto, o atualizador 6.8.11 com semver 7.8.6 e as saídas do
compilador. O Windows coincidiu com a compilação local em CRLF nos
arquivos CSS e HTML. Linux e macOS coincidiram com a compilação em LF.

| Pacote | Entradas internas | Externas | Saídas do compilador |
|---|---:|---:|---:|
| `ReaDo-0.49.0-x86_64.AppImage` | 10.077 | 60 | 12 |
| `ReaDo-0.49.0-amd64.deb` | 10.077 | 60 | 12 |
| `ReaDo-0.49.0-x64.exe` | 10.077 | 70 | 12 |
| `ReaDo-0.49.0-arm64.zip` | 10.077 | 60 | 12 |
| `ReaDo-0.49.0-arm64.dmg` | 10.077 | 60 | 12 |

#### Debian público da v0.49.0

Em tela virtual sem rede, atualizei três perfis sintéticos da v0.48.0. As
nove leituras por linha de comando em português e inglês, com São Paulo,
UTC e Kiritimati, confirmaram as tabelas, os vínculos e a integridade. Os
59 cenários selecionados passaram no Debian publicado. Conferi os nomes e
a ordem das 17 provas do E161, das 41 do E122 e da regressão do submenu do
E149. A matriz de carga reuniu 480 combinações de modo, tamanho, escala,
idioma e tema. As 16 verificações com axe na caixa de conflitos não
apontaram violações graves ou críticas.

Continuei com o mesmo perfil sintético da v0.47.1, atualizado pela
v0.48.0. Em português e com o fuso de Kiritimati, o Debian da v0.49.0
preservou as sete tabelas do ensaio e os dois anexos ainda disponíveis. A
parcial indicou uma omissão. A restauração da cópia completa
de origem recuperou os três em outro perfil. Os 14 cenários de exibição
cobriram seis tamanhos e quatro escalas emuladas, num total de 336
combinações.

O comando `npm run test:memory` mediu cinco aberturas por volume no Debian
publicado. A tabela apresenta medianas e os extremos do tempo de abertura.
O PSS distribui a memória compartilhada pelos processos. O RSS pode
contá-la várias vezes.

| Tarefas | Abertura (ms) | Mín. a máx. (ms) | PSS (KiB) | RSS (KiB) | PSS da janela (KiB) | Linhas | Elementos |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 10.000 | 1.103 | 1.081 a 1.130 | 447.937 | 744.744 | 204.826 | 200 | 9.390 |
| 25.000 | 1.367 | 1.362 a 1.500 | 545.144 | 842.208 | 239.506 | 200 | 9.390 |

Também comparei os dois Debians públicos pelo [protocolo do
E154](PLANO-INTERACOES.md#comparação-com-alternância-de-versões). Cada
volume usou a mesma massa nos dois aplicativos, com 4 mil tarefas na
Entrada e 200 linhas na tela. Conferi os bytes da massa, os totais e a
versão informada pelo aplicativo. Alternei a ordem em oito pares por
volume, sempre em perfis novos. As colunas de versão mostram as medianas.
Para a diferença, calculei a v0.49.0 menos a v0.48.0 dentro de cada par e
tomei a mediana.

| Tarefas | Medida | v0.48.0 | v0.49.0 | Diferença por par | Faixa das diferenças | Aumento em quantos pares |
|---:|---|---:|---:|---:|---:|---:|
| 10.000 | Abertura (ms) | 1.105,5 | 1.101 | −2,5 | −48 a +42 | 3 de 8 |
| 10.000 | PSS total (KiB) | 448.622 | 447.997 | −419 | −4.761 a +1.526 | 3 de 8 |
| 10.000 | PSS da janela (KiB) | 205.889,5 | 205.188 | −787 | −5.833 a +2.726 | 3 de 8 |
| 25.000 | Abertura (ms) | 1.330,5 | 1.367 | +43,5 | −5 a +106 | 6 de 8 |
| 25.000 | PSS total (KiB) | 543.304 | 544.991 | +2.760 | −4.129 a +22.538 | 6 de 8 |
| 25.000 | PSS da janela (KiB) | 236.207 | 239.873,5 | +2.776,5 | −3.292 a +23.861 | 5 de 8 |

Para controlar o efeito das páginas residentes observado na v0.48.0, li os
arquivos das duas instalações antes dos pares. O executável do Electron
era idêntico e o Linux informou 57.436 páginas residentes em cada cópia.

Com 10 mil tarefas, as diferenças medianas ficaram em −2,5 ms na abertura
e −419 KiB no PSS. Com 25 mil, a v0.49.0 levou mais tempo para abrir em
seis dos oito pares. A diferença mediana foi de +43,5 ms. O PSS aumentou
2.760 KiB na mediana, com diferenças nos dois sentidos. Nas 32 aberturas
alternadas, o tempo variou de 1.073 a 1.430 ms. É uma diferença local a
acompanhar na série ampliada. A medição de abertura não informa como a
memória evolui ao longo de uma sessão.

## v0.50.0 — Foco e tempo efetivo

**E162, sessão por perfil.** Em `db/database.ts`, acrescentar, se ainda
livre, a migração 26. A tabela `focus_sessions` deve identificar tarefa,
ocorrência, estimativa inicial, instantes, tempo acumulado, estado e revisão.
Um índice parcial garante no máximo uma sessão aberta por perfil. No
processo principal, serializar as transições, contar tempo ativo por
relógio monotônico e pausar ao suspender. Após saída inesperada, apresentar
a última medição confirmada em pausa. A interface nunca soma tempo por
contagem de quadros. A edição de uma estimativa posterior não reescreve
o passado.

Aplicar o [checklist de propagação](PLANO.md#regras-de-execução) a
`db/schema.ts`, mapeadores, desfazer, ações e payloads antigos, API, zod,
duplicação, arquivamento, conclusão recorrente e remoção. Não duplicar
sessões ao copiar tarefas ou modelos. Atualizar `TABLES`, resumo da mescla,
CLI, interface, `src/shared/testing/backup-builder.ts:19,39,187`, fábricas,
fixtures, scripts de captura e provas de esquema. Exportar o tempo acumulado,
restaurar sessões importadas como encerradas e preservar a sessão local
ao mesclar. Uma pausa local também ocupa a vaga. Concluir encerra a sessão
e a vincula ao ID da conclusão e à ocorrência anterior ao avanço
(`db/tasks.ts:872–915`). Desfazer retira o vínculo, conserva os minutos e
não reinicia o timer. Distinguir duas conclusões no mesmo dia. Ajustar o
ensaio de atualização entre versões para conferir os dois esquemas por
separado. `scripts/check-windows-profile.mjs:15` fixa 25 na base.

Em `src/main/db/focus.db.test.ts`, “duas janelas não iniciam duas sessões”,
verificar diretamente o índice único e a recusa da segunda criação.
Separadamente, pausar, retomar e repetir a pausa com a revisão inicial,
quando o estado voltou a ser o mesmo. Exigir a recusa por revisão.
Inverter as respostas de duas solicitações pendentes na prova da interface. Simular 12 min ativos, 7 em pausa e
3 ativos. O total esperado é 15 min, inclusive após mudar o relógio civil.
Cobrir encerramento duplicado, reinício, conclusão recorrente com avanço,
desfazer, banco 25, restauração e duas mesclas. Remover a guarda de revisão
na cópia deve deixar a resposta antiga mudar a sessão.

**E163, controles e relatório.** Levar `FocusControls.tsx` aos detalhes,
aos comandos e à navegação por teclado. Mostrar tempo previsto e realizado
em `ProductivityView.tsx` por tarefa e período, distinguindo o que ficou
sem estimativa. Seguir a ocorrência de `recordCompletion` sem duplicar o
Karma. Em `e2e/focus.spec.ts`, “encerrar na segunda janela atualiza a
primeira”, testar atraso, suspensão, reinício e a mudança de dia. O tempo
da ocorrência anterior permanece acessível. Uma sessão não altera a próxima
recorrência, a conclusão nem o foco de teclado em outro editor.

### Abertura, desenho e linha de base da v0.50.0

A `main` local e a remota coincidiram em `ce9e27a`, após o PR dos resumos.
A versão pública era a v0.49.0, com 12 anexos. Conferi contra esse commit
todos os arquivos do produto, dos testes, das ferramentas e da
configuração usados na bateria da base. A instalação limpa não apresentou
ocorrências na auditoria de produção.

A revisão prévia apontou quatro riscos que atingem o histórico. Um segundo
pedido de pausa pode chegar quando a sessão já retomou. Duas conclusões
no mesmo instante podem se referir a ocorrências distintas. Uma falha ao
gravar durante a suspensão pode somar o tempo de repouso. Por fim, uma
mescla pode ocupar um identificador necessário para refazer uma conclusão.

A regra de persistência usa uma vaga por perfil, inclusive durante a
pausa. O relógio monotônico do processo principal mede o tempo ativo.
O relógio civil serve para distribuir os trechos entre dias. A sessão
guarda a estimativa que havia no início e o relatório usa a primeira da
ocorrência. As conclusões continuam responsáveis pelos pontos de Karma.

A migração 26 acrescenta a tabela e os índices em uma transação. O ensaio
precisa partir de uma base 25, conferir a cópia anterior, provocar uma
falha de criação de índice e reabrir a base. O teste do instalador deve
decidir o esquema esperado pela versão do aplicativo de cada lado da
atualização.

Passaram os tipos, as 20 provas dos scripts, 7.155 testes de unidade e
banco em cinco fusos, os catálogos, a auditoria offline antes e depois do
pacote e a geração do Linux. Os 1.092 cenários de interface passaram sem
repetição na execução completa em 36,2 minutos. As três provas de
desempenho passaram em 15,9 segundos. Com 10 mil tarefas, a abertura levou
1.455 ms e a busca, 12 ms. O Painel com 2 mil cartões levou 76 ms. Com 25
mil tarefas, a abertura levou 1.818 ms, a leitura inicial 319 ms e a troca
de busca 30 ms. A primeira tela tinha 60 linhas e 3.261 elementos no DOM.

### Revisão e contraprovas do E162

Os dez ensaios de migração falharam antes da mudança e passaram nos cinco
fusos após a criação da tabela `focus_sessions`. A migração 26 mantém os
dados da base 25. Verifiquei a cópia prévia, a reabertura e a reversão da
transação quando já existe um índice com o nome reservado. O índice
parcial `focus_one_open` impede uma segunda sessão sem data de término,
inclusive se a primeira estiver em pausa.

- A sequência de 12 minutos de trabalho, sete em pausa e três de trabalho
  somou 15. Um salto no relógio civil preservou o total. Ao retirar a
  conferência da revisão na cópia, a pausa antiga foi aceita depois de
  retomar. A prova falhou nos cinco fusos. Também recusei o início com
  dados de uma ocorrência ou de uma vaga anterior.
- A revisão independente encontrou a cobrança da suspensão quando a
  gravação falhava. Na prova de 65 segundos apareceram 10.865 segundos.
  O processo principal agora congela a medição mesmo se falhar a primeira
  leitura do banco. O aviso de gravação pendente permanece até nova
  confirmação. Uma falha ao avisar outra janela depois do commit não
  transforma uma gravação concluída em erro para quem a pediu.
- A ocorrência usa o ID da última conclusão inserida para a tarefa. Isso
  separa dois avanços no mesmo instante e resiste a um relógio que voltou.
  Concluir, gravar o tempo e associar a conclusão pertencem à mesma
  transação. Desfazer desfaz o vínculo. Não apaga o tempo nem reinicia
  o relógio. A prova de falha ao gravar a conclusão verificou a reversão
  conjunta. Duplicar uma tarefa não copia o histórico de foco.
- O backup inclui a medição até a leitura. A restauração encerra sessões
  importadas. A mescla conserva a vaga local e respeita os identificadores
  reservados pelo histórico. Verifiquei duas mesclas e uma colisão com
  uma conclusão que seria refeita. A prévia avisa sobre os pontos de
  gravação de 15 em 15 segundos que podem invalidar uma confirmação.
- Na reconferência da importação, 20 casos nos cinco fusos falharam com
  dias inválidos ou vínculos contraditórios. A leitura agora confere as
  datas e a tarefa da conclusão. O recorte final passou em 720 provas.
  Os testes de notificação passaram em 55 provas no recorte próprio.
  As correções foram reconferidas na revisão independente.

#### Bateria do E162

Passaram os tipos, as 22 provas dos scripts, 7.325 testes de unidade e
banco em cinco fusos, os catálogos, a auditoria offline antes e depois do
pacote e a geração do Linux. Os 1.092 cenários de interface passaram sem
repetição na execução completa em 37,9 minutos. As três provas de
desempenho passaram em 13,9 segundos. Com 10 mil tarefas, a abertura levou
1.245 ms e a busca, 15 ms. O Painel com 2 mil cartões levou 51 ms. Com 25
mil tarefas, a abertura levou 1.507 ms, a leitura inicial 283 ms e a troca
de busca 20 ms. A primeira tela tinha 140 linhas e 6.762 elementos no DOM.
A prova de migração usa bases e cópias sintéticas. O pacote desta etapa
ainda leva a versão anterior. A atualização pelo instalador fica no
preparo e na publicação da v0.50.0. O limite por usuário na pasta
temporária interrompeu a primeira execução de interface durante a
inicialização do processo gráfico. Repeti a bateria inteira com a cota
livre e o ajuste da v0.49.0.

### Revisão e contraprovas do E163

A primeira prova de controle entre janelas falhou pela ausência do botão.
Depois de criar os controles, encerrar na segunda janela ainda fazia o
teclado se perder na primeira. O destino agora depende da superfície que
recebeu a ação. O botão principal dos detalhes, o controle de fechar ou a
barra continuam acessíveis mesmo se a sessão desaparecer.

- O revisor de interface reproduziu três perdas de foco em 600 e 1.280 px
  e em duas janelas. Outras quatro provas mostraram que um gesto começado
  antes da pausa remota podia retomar a sessão ao soltar o botão ou a
  tecla. A intenção guarda a ação, a sessão e a revisão no início do
  gesto. A nova medição exige uma nova ação. Conferi Espaço, Enter,
  repetição, mouse e a passagem do atalho para a paleta.
- Inverti a chegada de duas respostas. O estado mais novo prevaleceu.
  Na cópia que ignorava a ordem e a identidade da sessão, os dois casos
  falharam. Também conferi a seleção preservada em outro editor durante a
  pausa e o retorno ao controle depois de repetir uma consulta com erro.
- O relatório agrupa por tarefa e ocorrência. A primeira previsão vale
  mesmo que a sessão inicial seja anterior ao período. O realizado usa os
  trechos dos dias incluídos. Minutos, dias e itens sem estimativa ficam
  separados. Concluir uma série e desfazer o avanço conservaram o tempo
  e mantiveram o Karma de acordo com as conclusões.
- A revisão de dados identificou uma data inválida. Os cinco casos
  falharam antes da validação, e o recorte corrigido passou em 25. No
  teste histórico, o ano 99 virava 1999 e o dia 30 virava 31 em Apia
  em dezembro de 2011. A formatação preserva o dia civil. Os três casos
  passaram com a correção.
- Ao examinar a barra sem o painel aberto, o axe detectou que o nome
  do atalho não incluía o texto do relógio. Falharam os quatro pares de
  idioma e tema. Separei o botão do relógio. O nome inclui o estado e a
  tarefa e a descrição traz o tempo, sem uma região viva que anuncie a
  passagem de cada segundo. A prova confere um avanço real do relógio,
  a descrição, o foco, o clique sobre o tempo e a tecla Enter em pausa.
  Uma tentativa de iniciar o recorte antes do fim do empacotamento ficou
  fora da contagem. As quatro provas passaram no pacote pronto.
- Na reconferência, o revisor encontrou a perda do teclado ao recolher
  a barra com os detalhes abertos pelo atalho. Ao reduzir a janela de
  1.280 para 600 px, Esc falhou com a sessão ativa e depois de encerrá-la.
  O retorno agora verifica a presença do botão, a visibilidade da barra
  e o foco de outra camada. Quando a barra se recolhe, o controle para
  reabri-la recebe o teclado. Os dois casos passaram com a correção.
- A execução final reuniu 27 casos do E163 e quatro de regressão. A
  matriz adicional verificou a sessão ativa, a pausa, o início e o fim do
  relatório em seis tamanhos, quatro escalas, dois idiomas e dois temas.
  Foram 384 combinações e 48 verificações com axe. Os revisores de
  interface e dados reconferiram as mudanças.

#### Bateria do E163

Passaram os tipos, as 22 provas dos scripts, 7.350 testes de unidade e
banco em cinco fusos, os catálogos, a auditoria offline antes e depois do
pacote e a geração do Linux. Os 1.119 cenários de interface passaram sem
repetição na execução completa em 37,3 minutos. As três provas de
desempenho passaram em 12,8 segundos. Com 10 mil tarefas, a abertura levou
1.130 ms e a busca, 10 ms. O Painel com 2 mil cartões levou 52 ms. Com 25
mil tarefas, a abertura levou 1.393 ms, a leitura inicial 225 ms e a troca
de busca 19 ms. A primeira tela tinha 140 linhas e 6.762 elementos no DOM.
As provas de suspensão usam um evento simulado. A verificação em
computador físico com suspensão real continua no M7. A cota de temporários
interrompeu a primeira execução de interface. A tela virtual deixou de
aceitar a conexão. A contagem é da bateria repetida desde o início.

### Preparo da v0.50.0

Conferi a instalação limpa com Node 22.23.4 e npm 10.9.9. Nenhuma
ocorrência nas dependências de produção. Com as ferramentas de
desenvolvimento, o npm indicou 12 moderadas e 1 de gravidade alta. O
atualizador continua com semver 7.8.6.

O AppImage e o Debian têm o mesmo `app.asar`. Conferi 10.077 entradas
internas, 60 externas, 12 saídas do compilador e o manifesto de cada
pacote. A lista de atualização tem dois destinos. Conferi 6.705 blocos do
AppImage. Três controles no mapa e 12 na lista falharam como esperado.

Abri três perfis sintéticos no Debian público da v0.49.0 e duas vezes no
preparo, alternando São Paulo, UTC e Kiritimati, português e inglês. As
nove leituras conferiram a versão, o esquema, a integridade, os vínculos e
os dados de seis tabelas da amostra. A primeira atualização migrou cada
perfil do esquema 25 para o 26. Em tela virtual sem rede, gerei e conferi
as oito capturas de demonstração.

A amostra de demonstração passou pela CLI e pela leitura do banco. Conferi
duas buscas, sete conclusões e a sessão encerrada de 45 minutos ligada à
tarefa. No pacote, Hoje mostrou 2h30 de previsão, 1h45 de tempo ocupado e
30 min em conflito. Os dois blocos apareceram na lista. A sessão de ontem
apareceu em Últimos 7 dias, com a previsão original de uma hora, e ficou
de fora do período de hoje. O caso 2.4 da matriz permite repetir o
exemplo.

Conferi a sessão em andamento, a pausa, a escolha do período do relatório
e o botão de paginação em 384 combinações de tamanho, escala, idioma e
tema, com 48 verificações do axe. O atalho da barra lateral passou em
outras oito verificações, em atividade e em pausa. A suspensão no ensaio
automatizado foi simulada. A matriz manual reserva o teste com o
computador real.

Em quatro perfis do esquema 25 com três anexos, provoquei também os casos
de falha. Um arquivo ocupando o destino da cópia em `pre-migration`
impediu a cópia. A migração prosseguiu e o JSON completo anterior
restaurou as sete tabelas e os anexos em outro perfil da v0.49.0. Uma
colisão com o nome do índice único abortou a migração com código 1. A
versão anterior reabriu o esquema 25 sem tabela de foco parcial.

Depois da migração normal, a v0.49.0 recusou o banco com código 3 e
preservou os bytes de `reado.db`. Também recusou importar e mesclar o JSON da v0.50.0
em outro perfil, com os anexos anteriores intactos. Conferi a cópia do
banco e a nova abertura do esquema 26. O teste foi feito primeiro com os
dois executáveis candidatos e repetido com o Debian público anterior e o
Debian do preparo.

A revisão independente mostrou que o código de erro 1 e um aviso genérico
da CLI também aceitavam um arquivo ausente. Reproduzi os dois falsos
sucessos. A prova revista exige a frase específica sobre a versão mais
nova, compara os bytes do banco e das cópias prévias e importa o mesmo
JSON no esquema 26. As duas tentativas com o arquivo ausente foram
detectadas. O controle positivo refez a exportação com os três anexos.

Em outro perfil, combinei o relógio de foco com a rotação dos backups.
Ajustei a retenção para um arquivo de cada categoria, tornei a cópia
completa elegível para nova verificação pelo horário e deixei um caminho
de anexo sem arquivo. Iniciei o foco antes da verificação agendada. A
lista marcou a parcial e avisou que faltava um anexo. Guardei os bytes
dessa primeira parcial antes de pedir a segunda por `backupNow` via IPC. A
segunda substituiu apenas a primeira parcial.

O relógio gravou 14.604 e 29.619 ms. Quando a aplicação saiu com código
27, a leitura em memória já indicava 30.835 ms. Ao reabrir, a sessão
estava em pausa com 29.619 ms. Depois de retomar e sair pelo fluxo normal,
ficaram 31.085 ms. As duas parciais registraram 4.841 e 15.445 ms.
Restaurei cada uma em um novo perfil. Ambas preservaram os dois anexos
disponíveis e trouxeram a sessão encerrada com o tempo correspondente. A
cópia completa permaneceu intacta e restaurou os três anexos.

O ensaio usa `app.exit(27)` para omitir o tratamento de saída normal. A
versão de controle que solicitava uma saída normal gravou a medição
posterior e falhou na conferência do ponto anterior. Não houve corte de
energia. No piloto, a primeira leitura do código de saída tentou acessar
um identificador que o Playwright já havia liberado. A prova passou a
guardar a referência ao processo antes de sair.

A revisão independente constatou que o caminho inicial seria ignorado pelo
nome mesmo com o arquivo presente. Confirmei a falha ao repor os bytes e
corrigi a referência para um nome gerenciado pelo app. Repeti a prova e
comparei as linhas e os bytes dos anexos. Quando recoloquei o conteúdo no
mesmo caminho, a exportação voltou a incluir o terceiro anexo. A
reconferência independente aprovou as três restaurações.

Em um segundo percurso, abri pelo teclado uma das duas tarefas em
conflito. A carga continuou com 70 minutos de previsão, 50 de tempo
ocupado e 20 em conflito. Iniciei o foco nos detalhes e gravei a cópia aos
1.367 ms. A prévia avisou sobre a gravação periódica e perdeu a validade
após o registro de 14.382 ms. O ReaDo recusou a confirmação e preservou os
dados e as cópias prévias. Após a pausa e uma nova conferência, a
restauração conservou os 15.188 ms locais na cópia de segurança. A sessão
do arquivo entrou encerrada com 1.367 ms. O relatório mostrou a tarefa, a
estimativa de 40 minutos e a duração recuperada em segundos.

No controle com o foco ainda em andamento, confirmei antes da primeira
gravação periódica. O banco tinha zero milissegundos e a leitura ao vivo
já mostrava 1.579 ms. O ReaDo aceitou a prévia, guardou 1.591 ms na
segurança prévia e restaurou os 1.347 ms do arquivo. A criação da cópia e
a pausa usaram a API do aplicativo. Simulei a seleção do arquivo. Naveguei
pela interface para abrir o conflito, iniciar o foco, consultar a prévia,
confirmar e conferir o relatório.

Entre a prévia e a recusa, comparei o JSON e as demais tabelas do banco.
Na contraprova, a mudança da preferência de retenção também invalidou a
prévia, mas falhou na comparação das tabelas. A revisão independente pediu
o controle positivo para excluir um bloqueio geral com o foco em andamento
e reconferiu o resultado. Restringi a coleta ao nome exato de cada arquivo
depois de um filtro inicial ter incluído o controle negativo junto com o
caso normal.

A revisão do preparo encontrou uma sessão que continuava em pausa no
roteiro manual e impedia o passo seguinte. O caso 15.16 agora termina
liberando a vaga. O 15.17 mede duas ocorrências e o 15.18 provoca uma
mudança explícita entre a prévia e a confirmação. Também distingui a
validação da tarefa ao iniciar da validação dos comandos seguintes e
explicitei o limite da recuperação na v0.49.0.

Medi cinco aberturas por volume na mesma máquina, usando o Debian do
preparo. A tabela mostra as medianas e a faixa da abertura.

| Tarefas | Abertura (ms) | Mín. a máx. (ms) | PSS (KiB) | RSS (KiB) | PSS da janela (KiB) | Linhas | Elementos |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 10.000 | 1.122 | 1.110 a 1.134 | 453.491 | 750.776 | 210.297 | 200 | 9.390 |
| 25.000 | 1.387 | 1.346 a 1.449 | 543.493 | 841.016 | 238.774 | 200 | 9.390 |

#### Bateria do preparo da v0.50.0

Passaram os tipos, as 22 provas dos scripts, 7.350 testes de unidade e
banco em cinco fusos, os catálogos, a auditoria offline antes e depois do
pacote e a geração do Linux. Os 1.119 cenários de interface passaram sem
repetição na execução completa em 36,9 minutos. As três provas de
desempenho passaram em 14,8 segundos. Com 10 mil tarefas, a abertura levou
1.363 ms e a busca, 23 ms. O Painel com 2 mil cartões levou 73 ms. Com 25
mil tarefas, a abertura levou 1.695 ms, a leitura inicial 238 ms e a troca
de busca 20 ms. A primeira tela tinha 60 linhas e 6.762 elementos no DOM.

### Publicação da v0.50.0

O [PR #64](https://github.com/PedroHenriquePdR/reado/pull/64) passou nas
quatro verificações do CI, na
[branch](https://github.com/PedroHenriquePdR/reado/actions/runs/50704520730)
e no
[PR](https://github.com/PedroHenriquePdR/reado/actions/runs/50704526358).
O merge `e23e225` e o commit `d1de6ac` do preparo têm a mesma árvore. A
tag anotada `v0.50.0` aponta para o merge. Os Builds da
[main](https://github.com/PedroHenriquePdR/reado/actions/runs/50709334342)
e da
[tag](https://github.com/PedroHenriquePdR/reado/actions/runs/50709348189)
passaram em Linux, Windows e macOS. As quatro execuções passaram na
primeira tentativa.

Cada sistema executou 22 provas dos scripts e 7.350 testes de unidade e
banco. No Linux passaram os 1.119 testes de interface sem repetição. Na
ordem acima, levaram 29,8 min, 37,0 min, 38,4 min e 38,8 min. Cada Build
também passou nas três provas de desempenho. Na tag, o Windows passou nos
10 cenários específicos.

O instalador atualizou da v0.49.0 para a v0.50.0 no Windows descartável da
branch, do PR e da tag. As três execuções conferiram os resumos dos dois
instaladores, o Registro, os pacotes, os esquemas do banco, a integridade,
os vínculos e os dados das seis tabelas da amostra. O perfil migrou do
esquema 25 para o 26. A prova abriu a cópia prévia e a comparou com a
exportação anterior. A validação em máquina física continua no M7.

#### Distribuição da v0.50.0

O Build da tag forneceu três ZIPs, Linux `17401637076`, macOS
`17400205752`, Windows `17399369091`. Na simulação e na segunda
transferência, conferi origem, execução, commit, tamanho, SHA-256 e
conteúdo. Os 12 arquivos e as notas coincidiram. O Debian da tag passou
nos 42 cenários selecionados antes do envio.

No rascunho `490628717`, conferi cada anexo pelo nome, tamanho e SHA-256
durante o envio sequencial. Depois da [publicação da
v0.50.0](https://github.com/PedroHenriquePdR/reado/releases/tag/v0.50.0),
baixei os 12 arquivos. Todos coincidiram com as duas leituras do Build. A
lista dos [11 SHA-256](SHA256SUMS-v0.50.0.txt) é a mesma no GitHub e no
repositório. Também conferi os cinco downloads do README sem autenticação,
com a lista inteira e os primeiros 4.096 bytes de cada instalador.

Os três manifestos de atualização e os quatro mapas passaram com 25.672
blocos. Os controles recusaram 12 mudanças nos mapas e 30 nos manifestos,
em memória. Comparei o conteúdo dos cinco pacotes antes e depois de
publicar. Conferi o módulo SQLite e o executável de cada arquitetura, o
manifesto, o atualizador 6.8.11 com semver 7.8.6 e as saídas do
compilador. O Windows coincidiu com a compilação local em CRLF nos
arquivos CSS e HTML. Linux e macOS coincidiram com a compilação em LF.

| Pacote | Entradas internas | Externas | Saídas do compilador |
|---|---:|---:|---:|
| `ReaDo-0.50.0-x86_64.AppImage` | 10.077 | 60 | 12 |
| `ReaDo-0.50.0-amd64.deb` | 10.077 | 60 | 12 |
| `ReaDo-0.50.0-x64.exe` | 10.077 | 70 | 12 |
| `ReaDo-0.50.0-arm64.zip` | 10.077 | 60 | 12 |
| `ReaDo-0.50.0-arm64.dmg` | 10.077 | 60 | 12 |

#### Recuperação no Debian público da v0.50.0

Em perfil sintético, combinei a agenda de backups com o relógio de foco.
Com retenção de uma cópia por categoria, a nova parcial substituiu a
anterior e preservou a completa. Confirmei a volta de todos os anexos
depois de repor os bytes no mesmo local. A saída com código 27 simula o
encerramento do app sem a pausa de saída normal.

O relógio gravou 14.563 e 29.579 ms. Quando a aplicação saiu com código
27, a leitura em memória já indicava 30.871 ms. Ao reabrir, a sessão
estava em pausa com 29.579 ms. Depois de retomar e sair pelo fluxo normal,
ficaram 31.044 ms. As duas parciais registraram 4.821 e 15.388 ms.
Restaurei cada uma em um novo perfil. Ambas preservaram os dois anexos
disponíveis e trouxeram a sessão encerrada com o tempo correspondente. A
cópia completa permaneceu intacta e restaurou os três anexos.

Repeti o percurso da tarefa em conflito até o relatório. Usei a API do
aplicativo para solicitar a cópia e a pausa e simulei a seleção do
arquivo. As demais verificações combinaram a interface e a leitura do
SQLite.

Em um segundo percurso, abri pelo teclado uma das duas tarefas em
conflito. A carga continuou com 70 minutos de previsão, 50 de tempo
ocupado e 20 em conflito. Iniciei o foco nos detalhes e gravei a cópia aos
1.355 ms. A prévia avisou sobre a gravação periódica e perdeu a validade
após o registro de 14.296 ms. O ReaDo recusou a confirmação e preservou os
dados e as cópias prévias. Após a pausa e uma nova conferência, a
restauração conservou os 14.369 ms locais na cópia de segurança. A sessão
do arquivo entrou encerrada com 1.355 ms. O relatório mostrou a tarefa, a
estimativa de 40 minutos e a duração recuperada em segundos.

No controle com o foco ainda em andamento, confirmei antes da primeira
gravação periódica. O banco tinha zero milissegundos e a leitura ao vivo
já mostrava 1.606 ms. O ReaDo aceitou a prévia, guardou 1.621 ms na
segurança prévia e restaurou os 1.339 ms do arquivo.

#### Debian público da v0.50.0

Em tela virtual sem rede, atualizei três perfis sintéticos da v0.49.0. As
nove leituras por linha de comando em português e inglês, com São Paulo,
UTC e Kiritimati, confirmaram as tabelas, os vínculos e a integridade. O
primeiro acesso de cada perfil produziu a cópia do esquema 25 e migrou
para o 26. O Debian publicado passou em 42 cenários selecionados, com 27
do foco e 15 de recuperação e de interação. Conferi 384 combinações de
estado, idioma, tema, tamanho e escala, 48 verificações do axe e oito
percursos pelo atalho da barra lateral.

O perfil que percorreu os pacotes públicos desde a v0.47.1 manteve as sete
tabelas da amostra e os três anexos. O banco anterior ficou em uma única
cópia prévia. Registrei uma sessão e deixei o relógio em pausa para as
próximas versões. Restaurei também os dois anexos da cópia parcial em
outro perfil.

Repeti os ensaios de falha em quatro perfis. A versão anterior recusou o
esquema 26, tanto ao abrir o perfil como na restauração e na mescla do
JSON. A falha simulada ao criar o índice desfez a migração e o esquema 25
permaneceu utilizável. Ao impedir a criação do arquivo prévio, confirmei a
recuperação pelo JSON completo salvo antes de migrar. Os 14 cenários de
exibição cobriram seis tamanhos e quatro escalas emuladas, num total de
336 combinações.

O comando `npm run test:memory` mediu cinco aberturas por volume no Debian
publicado. A tabela apresenta medianas e os extremos do tempo de abertura.
O PSS distribui a memória compartilhada pelos processos. O RSS pode
contá-la várias vezes.

| Tarefas | Abertura (ms) | Mín. a máx. (ms) | PSS (KiB) | RSS (KiB) | PSS da janela (KiB) | Linhas | Elementos |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 10.000 | 1.184 | 1.158 a 1.227 | 447.258 | 745.564 | 205.095 | 200 | 9.390 |
| 25.000 | 1.455 | 1.404 a 1.538 | 543.715 | 842.656 | 240.186 | 200 | 9.390 |

Também comparei os dois Debians públicos pelo [protocolo do
E154](PLANO-INTERACOES.md#comparação-com-alternância-de-versões). Cada
volume usou a mesma massa nos dois aplicativos, com 4 mil tarefas na
Entrada e 200 linhas na tela. Conferi os bytes da massa, os totais e a
versão informada pelo aplicativo. Alternei a ordem em oito pares por
volume, sempre em perfis novos. As colunas de versão mostram as medianas.
Para a diferença, calculei a v0.50.0 menos a v0.49.0 dentro de cada par e
tomei a mediana.

| Tarefas | Medida | v0.49.0 | v0.50.0 | Diferença por par | Faixa das diferenças | Aumento em quantos pares |
|---:|---|---:|---:|---:|---:|---:|
| 10.000 | Abertura (ms) | 1.163,5 | 1.172,5 | −1,5 | −42 a +145 | 4 de 8 |
| 10.000 | PSS total (KiB) | 447.532,5 | 448.722,5 | +1.878 | −1.422 a +14.522 | 6 de 8 |
| 10.000 | PSS da janela (KiB) | 206.018,5 | 206.858 | +1.421 | −1.775 a +14.522 | 6 de 8 |
| 25.000 | Abertura (ms) | 1.431 | 1.442 | +23 | −77 a +117 | 5 de 8 |
| 25.000 | PSS total (KiB) | 545.070 | 546.206,5 | +2.341 | −3.906 a +20.567 | 5 de 8 |
| 25.000 | PSS da janela (KiB) | 240.151,5 | 241.270,5 | +1.223 | −3.337 a +20.335 | 6 de 8 |

Antes da comparação, li os arquivos de ambas as distribuições. Os dois
executáveis tinham o mesmo SHA-256 e as mesmas 57.436 páginas residentes.
Com 10 mil tarefas, a abertura demorou mais em quatro dos oito pares, com
diferença mediana de −1,5 ms. Com 25 mil, demorou mais em cinco, com
mediana de +23 ms. O PSS total teve diferenças medianas de +1.878 e +2.341
KiB. Todas as faixas incluíram aumentos e reduções. Os oito pares não
permitem atribuir essas variações a uma operação específica.

Os testes de abertura não medem o uso ao longo de uma hora. Na primeira
comparação do E165, com 25 mil tarefas, o PSS mediano do processo
principal da v0.50.0 durante o trabalho passou de 135,8 MiB no primeiro
bloco a 161,5 MiB no sexto. O ensaio usou o Debian do preparo, com o mesmo
`app.asar` da distribuição pública. A
[v0.51.0](#v0510--volume-e-uso-prolongado) inclui a investigação da
memória retida pelo menu da bandeja.

## v0.51.0 — Volume e uso prolongado

**E164, cinquenta mil tarefas.** Repetir as séries de 10 e 25 mil antes de
ampliar `writePerformanceBackup`. Em `performance.spec.ts`, “busca até a
tarefa 49999”, exigir 50 mil no snapshot, 4 mil na Entrada para a distribuição
da série maior e apenas o ID esperado depois de trocar a busca de 09999
para 49999. Abrir os detalhes e conferir o título. Na cópia de controle,
truncar a base e, em ensaio separado, manter a resposta antiga. As duas falhas precisam
ser detectadas. Registrar geração, importação, primeira linha, bootstrap,
busca, DOM, reordenação e desfazer separadamente. Preservar os orçamentos
existentes e medir antes de definir limites adicionais. Incluir a série
de 50 mil em `npm run test:memory` sob a mesma tela virtual.

**E165, sessão extensa.** Criar `e2e/endurance.bench.ts` fora da bateria
padrão, com configuração própria e comando `npm run test:endurance`.
Adicionar `playwright.endurance.config.ts` a `tsconfig.e2e.json` e reservar
tempo para aquecimento, ensaio e encerramento. Os 300 segundos do orçamento
de desempenho não bastam. Usar Linux, carga e máquina comparáveis. Como protocolo inicial, rodar uma
hora após aquecimento, em ciclos de abrir e fechar outra janela, editar,
desfazer, buscar, iniciar e encerrar foco. Registrar a cada ciclo o total de
janelas, processos, DOM, PSS, latências e contagens da base. Reservar períodos
de repouso e comparar a evolução com a execução anterior, alternando a ordem
das versões. A referência do [E154](PLANO-INTERACOES.md#comparação-com-alternância-de-versões)
mediu abertura. A diferença recuperável após coleta forçada não demonstra
vazamento. Não forçar coleta na medição de uso normal.

A prova “fechar a janela libera o recurso” deve detectar uma janela mantida
por engano numa cópia. Conferir persistência depois de reabrir. Registrar
medianas e dispersão em `docs/performance.md`. Otimizar somente um gargalo
reproduzido e repetir a mesma carga após o ajuste.

**E165b, memória da bandeja.** A primeira rodada de uso prolongado
mostrou crescimento também na v0.50.0. Isolei o efeito de editar e
desfazer. O menu nativo mantinha referências às listas completas de
tarefas de hoje e atrasadas. Separar o preparo dos dez itens visíveis
da criação do menu e conferir se houve mudança antes de instalá-lo.
Preservar IDs, títulos, grupos, cores, atalhos, favoritos, idioma e
preferências. Testar a troca de tarefas com o mesmo título, a redução
e a expansão das listas, o total de Ver todas e a repetição depois
de falha. Medir de novo edições de itens visíveis e de itens fora da
bandeja. Repetir o protocolo completo com o pacote corrigido.

**E165c, Favoritos na bandeja do Linux.** Depois de limitar as tarefas,
continuou crescendo a contagem de itens nativos quando o título exibido
mudava. Isolar a troca de submenus. No Linux, reutilizar o submenu de
Favoritos quando idioma, tipo, ID, nome e ordem coincidirem. Criar a raiz
e o item pai a cada atualização visível. Verificar o destino dos cliques,
a opção vazia, a tradução, o checkbox e a nova tentativa após falha.
Medir as mudanças de favoritos separadamente.

**E165d, acionamento da bandeja no teste.** Investigar a falha
intermitente de tradução no preparo. Separar a gravação do idioma
da instalação do menu. Comparar o acionamento pelo inspetor com o
temporizador normal do aplicativo e detectar os avisos mesmo quando
o menu deve permanecer igual.

**E165e, leitura da janela após fechar.** Separar a contagem de janelas
da leitura dos processos durante o fechamento. Reproduzir a indisponibilidade
do conteúdo da janela, conferir a identificação das janelas ocultas e
a troca do processo. Repetir as quatro sessões de uso prolongado com a
mesma prova corrigida.

### Abertura, desenho e linha de base da v0.51.0

A `main` local e a remota coincidiram em `d7c8967`, após o PR dos resumos.
A versão pública era a v0.50.0, com 12 anexos. Conferi contra esse commit
todos os arquivos do produto, dos testes, das ferramentas e da
configuração usados na bateria da base. A instalação limpa não apresentou
ocorrências na auditoria de produção.

A revisão de desenho identificou três falsos sucessos possíveis no teste
de busca. A primeira página pode parecer correta com a base truncada. A
caixa pode mostrar a nova consulta e conservar a resposta anterior. O
texto de um resultado pode estar correto e abrir outra tarefa. Por isso
a prova confere totais pela API, identifica os resultados e abre o detalhe.

Para as séries prolongadas, defini como unidade de comparação o pacote
Debian do preparo. Vou alternar as versões, manter a massa e o fuso,
separar trabalho e repouso e conferir as sessões no banco após a
reabertura. A contagem de janelas inclui as ocultas. O PSS reúne os
processos e a coleta normal permanece sob controle do motor JavaScript.
Evito misturar a medida da primeira linha com a espera pelas 200 linhas
e o tempo de fechar uma janela com o intervalo de consulta do teste.

Passaram os tipos, as 22 provas dos scripts, 7.350 testes de unidade e
banco em cinco fusos, os catálogos, a auditoria offline antes e depois do
pacote e a geração do Linux. Os 1.119 cenários de interface passaram sem
repetição na execução completa em 32,2 minutos. As três provas de
desempenho passaram em 13,5 segundos. Com 10 mil tarefas, a abertura levou
1.182 ms e a busca, 15 ms. O Painel com 2 mil cartões levou 48 ms. Com 25
mil tarefas, a abertura levou 1.598 ms, a leitura inicial 270 ms e a troca
de busca 17 ms. A primeira tela tinha 140 linhas e 6.762 elementos no DOM.

### Revisão e contraprovas do E164

O gerador de `perf-fixture.ts` já aceita a quantidade solicitada. Repeti a
série anterior antes de ampliar os testes. A interface antiga expunha o
texto do resultado, mas não permitia confirmar o ID pelo mesmo caminho
até o detalhe. O E164 acrescenta os atributos de identificação na opção
de busca e na tarefa aberta. Os títulos e a ordem de exibição permanecem
iguais.

- Na cópia de controle, retirei `perf-task-20009` do gerador. A última
  tarefa e as 4 mil da Entrada continuaram presentes. O total lido pela
  API foi 49.999 e a prova falhou.
- Em outra cópia, deixei o ID da tarefa 09999 sob o texto da 24999. A
  verificação pelo identificador recusou a troca. Com 50 mil tarefas,
  conservar a resposta anterior até o fim da espera também falhou. O
  percurso normal exige um único ID, abre a tarefa 49999 e confere tanto
  o título como a identidade dos detalhes.
- A revisão independente destacou a variação do primeiro quadro. Podiam
  aparecer 60 ou 140 linhas durante a montagem. A abertura termina ao
  aparecer a primeira. Depois, o teste espera as 200 para medir o DOM.
  Os tempos de geração, importação, leitura pela API, busca, reordenação
  e desfazer são independentes. As duas bases grandes também conferem a
  quantidade da Entrada.
- Mantive os limites vigentes para 10 mil tarefas e para o Painel.
  A nova série fornece medidas e critérios de correção. Ainda não há
  base para fixar um orçamento de tempo com 50 mil. O Build dos três
  sistemas conserva a prova de desempenho no Linux.

#### Bateria do E164

Passaram os tipos, as 22 provas dos scripts, 7.350 testes de unidade e
banco em cinco fusos, os catálogos, a auditoria offline antes e depois do
pacote e a geração do Linux. Os 1.119 cenários de interface passaram sem
repetição na execução completa em 36,7 minutos. As quatro provas de
desempenho passaram em 25,8 segundos. Com 10 mil tarefas, a abertura levou
1.249 ms e a busca, 16 ms. O Painel com 2 mil cartões levou 71 ms. Com 25
mil tarefas, a abertura levou 1.495 ms, a leitura inicial 318 ms e a troca
de busca 18 ms. A primeira tela tinha 200 linhas e 9.390 elementos no DOM.
Com 50 mil tarefas, 4 mil na Entrada, a abertura levou 1.955 ms, a leitura
inicial 456 ms, a busca 25 ms, a reordenação 792 ms e o desfazer 792 ms.

### Revisão e contraprovas do E165

O ensaio usa um único processo de teste, uma tentativa e limite de 80
minutos. O perfil de teste recebe 25 mil tarefas, 4 mil na Entrada e
5 mil conclusões. Em cada ciclo ativo, o ReaDo abre e fecha outra janela,
edita e desfaz, busca uma tarefa e inicia e encerra o foco. O banco é
consultado em modo de leitura e fechado entre as ações. Depois de
reiniciar, confiro as sessões completas em ordem de gravação.

- No ensaio curto, o título da busca também aparecia entre os comandos.
  Restringi a verificação ao resultado em Tarefas. Na cópia que ocultava a
  janela em vez de fechar, restava um segundo identificador. A prova
  recusou a janela escondida.
- A revisão independente pediu a verificação explícita de visibilidade,
  5 mil conclusões, nenhuma tarefa removida e o fim do último minuto
  inteiro. A latência de fechamento usa o evento da janela. A checagem da
  lista de janelas acontece em seguida, fora desse tempo.
- A prova reduzida de controle encerrou com três sessões e seis registros
  de atividade. O erro provocado voltou a ser detectado. A execução
  normal conserva os cinco minutos de aquecimento e seis blocos de oito
  minutos de trabalho e dois de repouso. Não há coleta forçada. O
  resultado das quatro execuções completas fica em
  [desempenho](performance.md).

#### Bateria do E165

Passaram os tipos, as 22 provas dos scripts, 7.350 testes de unidade e
banco em cinco fusos, os catálogos, a auditoria offline antes e depois do
pacote e a geração do Linux. Os 1.119 cenários de interface passaram sem
repetição na execução completa em 36,5 minutos. As quatro provas de
desempenho passaram em 24,3 segundos. Com 10 mil tarefas, a abertura levou
1.200 ms e a busca, 17 ms. O Painel com 2 mil cartões levou 56 ms. Com 25
mil tarefas, a abertura levou 1.365 ms, a leitura inicial 218 ms e a troca
de busca 13 ms. A primeira tela tinha 200 linhas e 9.390 elementos no DOM.
Com 50 mil tarefas, 4 mil na Entrada, a abertura levou 1.779 ms, a leitura
inicial 458 ms, a busca 30 ms, a reordenação 777 ms e o desfazer 663 ms.

### Revisão e contraprovas do E165b

#### Da medição ao ajuste

Nos dois primeiros ensaios, o processo principal cresceu cerca de 25 MiB
entre o primeiro e o último bloco. A janela principal continuava com
9.390 elementos e o total voltava a quatro processos. Separei as
operações em perfis novos, sempre com as mesmas 25 mil tarefas. Houve
72 repetições por grupo de janelas, leitura inicial e edição com desfazer,
além do controle em repouso. No grupo de busca e foco, houve 36.
Fiz mais duas leituras, após 12 e mais 15 segundos sem nova ação.
Na última, a memória em uso no heap JavaScript do processo principal
chegava a 60,6 MiB no grupo de edição e ficava entre 17,0 e 18,4 MiB
nos demais.

Uma prova separada com dados sintéticos registrou os objetos acessíveis
ao motor. Ela interfere na coleta de lixo e ficou fora dos tempos de uso
normal. A primeira edição do ensaio trabalha com uma tarefa sem data.
A bandeja não a exibe. Ainda assim, editar e desfazer podia recriar o
menu. Um comando nativo de clique mantinha o contexto de
`buildTrayTemplate`, que por sua vez continha as listas de atrasadas e
de hoje. Mesmo uma tarefa bem depois da décima posição seguia acessível.
Na amostra inicial havia 6.516 objetos de tarefas. Após seis ciclos
havia 45.612. Após 24, 175.932.

Passei a separar os itens que entram no menu e o total antes de construir
os comandos. A comparação conserva a identidade de cada ação e o título
visível. A instalação bem-sucedida confirma o estado. Se o usuário
acionar Manter na bandeja, a marca já pode ter mudado no sistema. O
ReaDo invalida o estado e confere novamente a preferência mesmo que ela
volte ao valor anterior antes da atualização.

#### Revisão independente e controles

- A revisão do desenho identificou duas provas que usavam uma tarefa
  sem data para forçar o menu e o risco de reverter a opção de bandeja
  durante os 300 ms de espera. As duas provas agora criam tarefas
  atrasadas. O teste novo controla a espera e usa o menu nativo no Linux.
- No pacote anterior ao ajuste, uma tarefa sem vencimento produziu duas
  montagens onde se esperava uma. Os controles de falha de instalação
  e troca de preferência passaram. A primeira escrita da preferência
  no ensaio usou a forma errada do pedido. Corrigi o campo `patch`
  antes de considerar o resultado.
- A criação direta pela API não renovava a lista da janela de origem.
  O comando do menu enviava o ID correto, mas a janela ainda desconhecia
  a tarefa. Recarreguei a lista antes de clicar. Por sugestão da revisão,
  conferi o ID tanto no evento quanto nos detalhes.
- Em três controles no mesmo pacote de teste, fixei o ID, confirmei o
  estado antes de uma instalação que falhou e omiti a invalidação do
  checkbox. Cada cenário detectou a falha correspondente. Na versão
  correta, os três passaram em quatro repetições, incluindo a mudança de
  11 para 12 e depois dez tarefas, a entrada da tarefa antes oculta e a
  saída de Ver todas.
- Alterar a navegação de Ver todas para Entrada e cortar os favoritos
  no décimo gerou as duas falhas esperadas em cada um dos cinco fusos.
  Na versão corrigida, passaram os 40 testes selecionados de unidade.
  A revisão independente reconferiu o resultado.

Os [dados de desempenho](performance.md) separam as provas de retenção
das novas execuções de uma hora. A validação física de posição, clique
e comportamento da bandeja em cada sistema continua no M7.

#### Bateria do E165b

Passaram os tipos, as 22 provas dos scripts, 7.365 testes de unidade e
banco em cinco fusos, os catálogos, a auditoria offline antes e depois do
pacote e a geração do Linux. Os 1.122 cenários de interface passaram sem
repetição na execução completa em 35,1 minutos. As quatro provas de
desempenho passaram em 28,8 segundos. Com 10 mil tarefas, a abertura levou
1.418 ms e a busca, 16 ms. O Painel com 2 mil cartões levou 92 ms. Com 25
mil tarefas, a abertura levou 1.610 ms, a leitura inicial 265 ms e a troca
de busca 29 ms. A primeira tela tinha 200 linhas e 9.390 elementos no DOM.
Com 50 mil tarefas, 4 mil na Entrada, a abertura levou 2.248 ms, a leitura
inicial 520 ms, a busca 26 ms, a reordenação 839 ms e o desfazer 908 ms.

### Revisão e contraprovas do E165c

Depois do E165b, 24 edições de tarefas visíveis mantiveram apenas dez
objetos com ID da amostra, mas a quantidade de itens nativos de menu no
processo principal foi de 62 a 782. Sem instalar o menu, ficou em 62.
Retirar o menu da bandeja antes de instalar o seguinte continuou dando
782. Investiguei o efeito da instalação em outra bandeja de ensaio, no
Linux em tela virtual.

#### Controles com 24 instalações

| Composição do menu de ensaio | Itens nativos antes | Depois |
|---|---:|---:|
| 30 itens, sem submenu | 62 | 92 |
| Com ícone, marca de seleção ou atalho, em testes separados | 62 | 92 |
| 30 itens e três em um submenu novo a cada troca | 62 | 854 |
| 30 itens e os mesmos três em um único submenu | 62 | 95 |

O aplicativo agora reutiliza apenas o submenu no Linux. Um item
pertence a um menu. Cada nova raiz recebe seu próprio item pai. O
estado inclui idioma e lista ordenada com tipo, ID e nome. A mudança
da marca de Manter na bandeja invalida a raiz. A próxima instalação
pode preservar o submenu. As referências só mudam depois de uma
instalação bem-sucedida. Uma nova bandeja parte sem referências.

#### Revisão independente e limites

- Por sugestão da revisão, usei um mapa de referências fracas para
  identificar raízes, itens pais e submenus. A prova confere os
  vínculos e aciona os comandos de projeto, etiqueta e filtro no menu
  nativo. Um projeto tem o mesmo nome do primeiro comando do menu e
  de outro projeto. O teste distingue os destinos pelo tipo e pelo ID.
- Antes do ajuste, falharam as três verificações de reaproveitamento,
  com a opção vazia, com favoritos e na reversão da preferência.
  A versão corrigida passou nos 14 cenários selecionados, inclusive
  ao mudar a língua e ao repetir uma instalação que falhou.
- Uma cópia que comparava apenas os nomes conservou o texto antigo da
  opção vazia e o destino incorreto do projeto homônimo. As duas
  provas falharam. Em outra, o ReaDo guardou o novo submenu antes de
  receber a confirmação. O teste detectou a troca indevida após falha.
  A revisão independente conferiu os três resultados.
- Em 24 mudanças de título de uma tarefa, o pacote do E165c manteve
  62 itens nativos. Em 24 mudanças de nome do próprio favorito, chegou
  a 782. Nos dois casos restaram dez objetos com ID de tarefa. A
  retenção dos itens nativos quando o submenu muda continua aberta.
  Evitei alterar o menu já instalado, para preservar os destinos se
  houver falha.

A [medição nos pacotes](performance.md#memória-do-menu-da-bandeja)
separa os três tipos de mudança. O acionamento direto pelo Electron
verifica o evento de navegação. A integração com o painel do sistema
continua na validação física.

#### Bateria do E165c

Passaram os tipos, as 22 provas dos scripts, 7.365 testes de unidade e
banco em cinco fusos, os catálogos, a auditoria offline antes e depois do
pacote e a geração do Linux. Os 1.124 cenários de interface passaram sem
repetição na execução completa em 34,3 minutos. As quatro provas de
desempenho passaram em 25,6 segundos. Com 10 mil tarefas, a abertura levou
1.241 ms e a busca, 8 ms. O Painel com 2 mil cartões levou 61 ms. Com 25
mil tarefas, a abertura levou 1.516 ms, a leitura inicial 244 ms e a troca
de busca 23 ms. A primeira tela tinha 200 linhas e 9.390 elementos no DOM.
Com 50 mil tarefas, 4 mil na Entrada, a abertura levou 1.906 ms, a leitura
inicial 479 ms, a busca 23 ms, a reordenação 839 ms e o desfazer 718 ms.

### Revisão e contraprovas do E165d

No primeiro preparo com o E165c, a bandeja continuou em português em
uma das 1.124 provas de interface. O teste passou em 30 repetições
isoladas. Ao acompanhar a gravação e as instalações do menu, reproduzi
a falha uma vez em 65 repetições. O idioma salvo, o documento e o menu
da janela já estavam em inglês. A atualização da bandeja parou antes
de construir o novo menu.

O teste chamava pelo inspetor a função que o Electron agendaria para
300 ms depois. A chamada podia interromper uma leitura síncrona do
SQLite. Ao consultar as preferências na mesma conexão, a função
recebia um erro de banco ocupado e mantinha o menu anterior.
Reproduzi a falha nas quatro séries de trocas seguidas de idioma.
Outras quatro confirmaram o caminho da chamada até a leitura.

- O teste agora agenda a atualização e os cliques com `setImmediate`.
  Confere o idioma gravado e, no passo da tradução, quatro construções
  e três instalações. Uma tentativa anterior deve falhar de propósito.
- Ao acionar a atualização, o teste verifica se houve aviso. Tolera
  somente o erro que ele próprio injeta na tentativa de instalação.
  O aviso artificial em uma atualização sem mudança fez a prova falhar.
- Os cinco cenários passaram cinco vezes cada. Quatro séries de
  500 trocas de idioma tiveram uma instalação por troca. Voltar só o
  acionamento da atualização à chamada síncrona fez as quatro séries
  falharem com a conexão ocupada. A alternativa com `Promise.resolve()`
  também passou nas 2 mil trocas. Escolhi `setImmediate` para devolver
  o controle ao ciclo de eventos do Electron.
- Com o temporizador normal do aplicativo em três perfis novos,
  as 120 trocas traduziram o menu, sem aviso de banco ocupado.
  A revisão independente conferiu os controles e o tratamento da
  falha simulada. A mudança de código ficou no teste.

#### Bateria do E165d

Passaram os tipos, as 22 provas dos scripts, 7.365 testes de unidade e
banco em cinco fusos, os catálogos, a auditoria offline antes e depois do
pacote e a geração do Linux. Os 1.124 cenários de interface passaram sem
repetição na execução completa em 33,2 minutos. As quatro provas de
desempenho passaram em 26,6 segundos. Com 10 mil tarefas, a abertura levou
1.301 ms e a busca, 14 ms. O Painel com 2 mil cartões levou 51 ms. Com 25
mil tarefas, a abertura levou 1.583 ms, a leitura inicial 246 ms e a troca
de busca 21 ms. A primeira tela tinha 200 linhas e 9.390 elementos no DOM.
Com 50 mil tarefas, 4 mil na Entrada, a abertura levou 2.134 ms, a leitura
inicial 517 ms, a busca 21 ms, a reordenação 781 ms e o desfazer 753 ms.

### Revisão e contraprovas do E165e

A segunda rodada de uso prolongado completou A2, B2 e B3. Em A3,
na v0.50.0, a prova parou ao conferir a janela no 19º minuto.
O Electron ainda podia listar a janela depois de destruir o conteúdo.
O teste percorria a lista para obter inclusive o processo dessa janela.
A leitura lançou `Object has been destroyed`. Guardei os resultados
dessa rodada à parte.

- Em uma cópia com a prova anterior, ocultei a janela extra e adiei
  o fechamento em 400 ms. Fiz a consulta do processo lançar o mesmo
  erro nesse intervalo. A prova parou no mesmo ponto da leitura.
- A revisão independente confirmou a separação em duas verificações.
  O teste espera até seis segundos pelo total original de janelas,
  contando inclusive as ocultas. Depois confere ID, conteúdo,
  visibilidade e processo de todas as janelas restantes. Continua
  exigindo o evento de fechamento e a página fechada. A amostra após
  cinco segundos confere novamente a lista.
- Com o atraso e o erro simulados, passaram seis fechamentos. Deixar
  a janela oculta, inclusive simulando o conteúdo inacessível, fez o
  teste acusar duas janelas. Alterar o identificador do processo da
  janela principal fez a comparação falhar. A mesma exceção na leitura
  da janela principal também interrompeu o teste.
- Em uma cópia sem atraso, passaram 72 aberturas e fechamentos
  seguidos em cada versão. A prova curta na v0.51.0 reiniciou com as
  três sessões de foco e seis registros de atividade. Repetir a rodada
  completa com o mesmo teste corrigido nas duas versões permite
  comparar as quatro séries sem misturar os procedimentos.

#### Bateria do E165e

Passaram os tipos, as 22 provas dos scripts, 7.365 testes de unidade e
banco em cinco fusos, os catálogos, a auditoria offline antes e depois do
pacote e a geração do Linux. Os 1.124 cenários de interface passaram sem
repetição na execução completa em 32,5 minutos. As quatro provas de
desempenho passaram em 25,7 segundos. Com 10 mil tarefas, a abertura levou
1.257 ms e a busca, 16 ms. O Painel com 2 mil cartões levou 57 ms. Com 25
mil tarefas, a abertura levou 1.518 ms, a leitura inicial 251 ms e a troca
de busca 26 ms. A primeira tela tinha 200 linhas e 9.390 elementos no DOM.
Com 50 mil tarefas, 4 mil na Entrada, a abertura levou 1.955 ms, a leitura
inicial 529 ms, a busca 21 ms, a reordenação 792 ms e o desfazer 724 ms.

### Preparo da v0.51.0

Conferi a instalação limpa com Node 22.23.4 e npm 10.9.9. Nenhuma
ocorrência nas dependências de produção. Com as ferramentas de
desenvolvimento, o npm indicou 12 moderadas e 1 de gravidade alta. O
atualizador continua com semver 7.8.6.

O AppImage e o Debian têm o mesmo `app.asar`. Conferi 10.077 entradas
internas, 60 externas, 12 saídas do compilador e o manifesto de cada
pacote. A lista de atualização tem dois destinos. Conferi 6.701 blocos do
AppImage. Três controles no mapa e 12 na lista falharam como esperado.

Abri três perfis sintéticos no Debian público da v0.50.0 e duas vezes no
preparo, alternando São Paulo, UTC e Kiritimati, português e inglês. As
nove leituras conferiram a versão, o esquema, a integridade, os vínculos e
os dados de seis tabelas da amostra. Cada perfil manteve o esquema 26 e os
dados da sessão de foco. Em tela virtual sem rede, gerei e conferi as oito
capturas de demonstração.

Após as mudanças dos testes nos E165d e E165e, conferi os caminhos, os
modos e os 145 arquivos do Debian instalado nas três compilações do
preparo. Os 144 arquivos idênticos incluem o executável, os recursos e
todos os módulos do aplicativo. Só mudou a hora que a ferramenta de
empacotamento registra no histórico comprimido do Debian. Mantive as
provas da atualização, da bandeja, da interface e das capturas com o mesmo
executável. Repeti a bateria completa no novo pacote.

No Debian de demonstração, conferi a carga do dia, os conflitos e o
relatório de foco. A tarefa de ontem manteve os 45 minutos medidos e a
previsão de uma hora na consulta dos últimos sete dias. A consulta de hoje
ficou vazia. Verifiquei as oito capturas e as 336 combinações da bateria
de exibição.

Separei o ensaio longo da bateria do CI. Comparei os pacotes Debian dos
preparos da v0.50.0 e da v0.51.0 usando o mesmo código de ensaio. Associei
o executável de cada série à versão informada pelo aplicativo e ao SHA-256
do arquivo interno. Os resultados de abertura, consulta, arrastar e
desfazer das bases maiores e as quatro séries completas estão em
[desempenho](performance.md).

Medi cinco aberturas por volume na mesma máquina, usando o Debian do
preparo. A tabela mostra as medianas e a faixa da abertura.

| Tarefas | Abertura (ms) | Mín. a máx. (ms) | PSS (KiB) | RSS (KiB) | PSS da janela (KiB) | Linhas | Elementos |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 10.000 | 1.095 | 1.082 a 1.127 | 446.762 | 743.968 | 205.180 | 200 | 9.390 |
| 25.000 | 1.386 | 1.373 a 1.394 | 547.738 | 845.308 | 240.618 | 200 | 9.390 |
| 50.000 | 1.789 | 1.764 a 1.814 | 627.042 | 925.584 | 270.616 | 200 | 9.390 |

#### Bateria do preparo da v0.51.0

Passaram os tipos, as 22 provas dos scripts, 7.365 testes de unidade e
banco em cinco fusos, os catálogos, a auditoria offline antes e depois do
pacote e a geração do Linux. Os 1.124 cenários de interface passaram sem
repetição na execução completa em 32,1 minutos. As quatro provas de
desempenho passaram em 24,1 segundos. Com 10 mil tarefas, a abertura levou
1.106 ms e a busca, 6 ms. O Painel com 2 mil cartões levou 48 ms. Com 25
mil tarefas, a abertura levou 1.414 ms, a leitura inicial 217 ms e a troca
de busca 35 ms. A primeira tela tinha 200 linhas e 9.390 elementos no DOM.
Com 50 mil tarefas, 4 mil na Entrada, a abertura levou 1.760 ms, a leitura
inicial 431 ms, a busca 26 ms, a reordenação 783 ms e o desfazer 643 ms.

### Publicação da v0.51.0

O [PR #68](https://github.com/PedroHenriquePdR/reado/pull/68) passou nas
quatro verificações do CI, na
[branch](https://github.com/PedroHenriquePdR/reado/actions/runs/50811072114)
e no
[PR](https://github.com/PedroHenriquePdR/reado/actions/runs/50811079672).
O merge `3f1c89e` e o commit `204adbc` do preparo têm a mesma árvore. A
tag anotada `v0.51.0` aponta para o merge. Os Builds da
[main](https://github.com/PedroHenriquePdR/reado/actions/runs/50819177291)
e da
[tag](https://github.com/PedroHenriquePdR/reado/actions/runs/50819201122)
passaram em Linux, Windows e macOS. As quatro execuções passaram na
primeira tentativa.

Cada sistema executou 22 provas dos scripts e 7.365 testes de unidade e
banco. No Linux passaram os 1.124 testes de interface sem repetição. Na
ordem acima, levaram 28,7 min, 38,8 min, 38,7 min e 39,0 min. Cada Build
também passou nas quatro provas de desempenho. Na tag, o Windows passou
nos 10 cenários específicos.

O instalador atualizou da v0.50.0 para a v0.51.0 no Windows descartável da
branch, do PR e da tag. As três execuções conferiram os resumos dos dois
instaladores, o Registro, os pacotes, os esquemas do banco, a integridade,
os vínculos e os dados das seis tabelas da amostra. A sessão de foco
sintética permaneceu idêntica no esquema 26. A validação em máquina física
continua no M7.

#### Distribuição da v0.51.0

O Build da tag forneceu três ZIPs, Linux `17449840714`, macOS
`17446650716`, Windows `17446342198`. Na simulação e na segunda
transferência, conferi origem, execução, commit, tamanho, SHA-256 e
conteúdo. Os 12 arquivos e as notas coincidiram. O Debian da tag passou
nos 63 cenários selecionados e nas quatro provas de desempenho antes do
envio.

No rascunho `491394592`, conferi cada anexo pelo nome, tamanho e SHA-256
durante o envio sequencial. Depois da [publicação da
v0.51.0](https://github.com/PedroHenriquePdR/reado/releases/tag/v0.51.0),
baixei os 12 arquivos. Todos coincidiram com as duas leituras do Build. A
lista dos [11 SHA-256](SHA256SUMS-v0.51.0.txt) é a mesma no GitHub e no
repositório. Também conferi os cinco downloads do README sem autenticação,
com a lista inteira e os primeiros 4.096 bytes de cada instalador.

Os três manifestos de atualização e os quatro mapas passaram com 25.796
blocos. Os controles recusaram 12 mudanças nos mapas e 30 nos manifestos,
em memória. Comparei o conteúdo dos cinco pacotes antes e depois de
publicar. Conferi o módulo SQLite e o executável de cada arquitetura, o
manifesto, o atualizador 6.8.11 com semver 7.8.6 e as saídas do
compilador. O Windows coincidiu com a compilação local em CRLF nos
arquivos CSS e HTML. Linux e macOS coincidiram com a compilação em LF.

| Pacote | Entradas internas | Externas | Saídas do compilador |
|---|---:|---:|---:|
| `ReaDo-0.51.0-x86_64.AppImage` | 10.077 | 60 | 12 |
| `ReaDo-0.51.0-amd64.deb` | 10.077 | 60 | 12 |
| `ReaDo-0.51.0-x64.exe` | 10.077 | 70 | 12 |
| `ReaDo-0.51.0-arm64.zip` | 10.077 | 60 | 12 |
| `ReaDo-0.51.0-arm64.dmg` | 10.077 | 60 | 12 |

#### Debian público da v0.51.0

Em tela virtual sem rede, atualizei três perfis sintéticos da v0.50.0. As
nove leituras por linha de comando em português e inglês, com São Paulo,
UTC e Kiritimati, confirmaram as tabelas, os vínculos e a integridade. O
esquema 26 e a sessão de foco se mantiveram nos três perfis. O Debian
publicado passou nos 63 cenários selecionados. Eles cobriram a bandeja, os
atalhos, os submenus e o foco.

Continuei com o perfil que percorreu os pacotes públicos desde a v0.47.1.
Na v0.51.0, em português e UTC, a sessão em pausa conservou o
identificador, a duração e a distribuição por dia. Reabri a cópia parcial
em outro perfil e conferi a sessão encerrada com a mesma duração e os dois
anexos disponíveis. A cópia completa da v0.47.1 restaurou os três anexos.
A comparação das 17 exportações incluiu sete tabelas da amostra, dez
referências externas e seis preferências. A posição da janela é local e
ficou fora do JSON.

Com o temporizador normal de 300 ms, o menu nativo
acompanhou as 120 trocas de idioma em três perfis na tag e outras 120
depois da publicação. Conferi o idioma gravado, o atributo da página, os
textos do menu e a ausência de avisos de atualização da bandeja. Os 14
cenários de exibição cobriram seis tamanhos e quatro escalas emuladas, num
total de 336 combinações.

O comando `npm run test:memory` mediu cinco aberturas por volume no Debian
publicado. A tabela apresenta medianas e os extremos do tempo de abertura.
O PSS distribui a memória compartilhada pelos processos. O RSS pode
contá-la várias vezes.

| Tarefas | Abertura (ms) | Mín. a máx. (ms) | PSS (KiB) | RSS (KiB) | PSS da janela (KiB) | Linhas | Elementos |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 10.000 | 1.176 | 1.102 a 1.208 | 446.915 | 746.268 | 205.721 | 200 | 9.390 |
| 25.000 | 1.462 | 1.427 a 1.479 | 542.729 | 842.308 | 239.661 | 200 | 9.390 |
| 50.000 | 1.954 | 1.888 a 2.050 | 628.797 | 927.500 | 271.724 | 200 | 9.390 |

Também comparei os dois Debians públicos pelo [protocolo do
E154](PLANO-INTERACOES.md#comparação-com-alternância-de-versões). Cada
volume usou a mesma massa nos dois aplicativos, com 4 mil tarefas na
Entrada e 200 linhas na tela. Conferi os bytes da massa, os totais e a
versão informada pelo aplicativo. Alternei a ordem em oito pares por
volume, sempre em perfis novos. As colunas de versão mostram as medianas.
Para a diferença, calculei a v0.51.0 menos a v0.50.0 dentro de cada par e
tomei a mediana.

| Tarefas | Medida | v0.50.0 | v0.51.0 | Diferença por par | Faixa das diferenças | Aumento em quantos pares |
|---:|---|---:|---:|---:|---:|---:|
| 10.000 | Abertura (ms) | 1.206,5 | 1.173 | −15,5 | −106 a +151 | 2 de 8 |
| 10.000 | PSS total (KiB) | 451.564 | 446.561,5 | −5.261 | −17.986 a +3.616 | 2 de 8 |
| 10.000 | PSS da janela (KiB) | 210.007 | 205.998,5 | −4.345,5 | −17.146 a +4.186 | 2 de 8 |
| 25.000 | Abertura (ms) | 1.469 | 1.433,5 | −23,5 | −65 a +20 | 2 de 8 |
| 25.000 | PSS total (KiB) | 546.129,5 | 545.393 | +1.198 | −7.990 a +8.836 | 5 de 8 |
| 25.000 | PSS da janela (KiB) | 240.968,5 | 240.404,5 | −1.055,5 | −2.496 a +7.576 | 3 de 8 |
| 50.000 | Abertura (ms) | 1.885 | 1.876,5 | +1 | −66 a +137 | 4 de 8 |
| 50.000 | PSS total (KiB) | 628.203 | 627.437,5 | −1.058,5 | −12.070 a +8.133 | 2 de 8 |
| 50.000 | PSS da janela (KiB) | 271.545,5 | 271.827 | +769 | −1.284 a +10.256 | 6 de 8 |

Com 50 mil tarefas, cada versão levou menos tempo para abrir em quatro
dos oito pares. A diferença mediana foi de +1 ms. Com 10 mil e 25 mil,
as medianas foram de
−15,5 e −23,5 ms. Nos três volumes houve variação nos dois sentidos. A
diferença mediana do PSS total foi de −5.261, +1.198 e −1.058,5 KiB em
ordem crescente de volume. Essas aberturas curtas não permitem prever a
memória retida durante uma hora de uso. As séries longas estão em
[desempenho](performance.md).

#### Desempenho no Debian da v0.51.0

Rodei as quatro provas de desempenho antes e depois de publicar. Conferi o
SHA-256 do arquivo `app.asar` nas duas execuções. O quadro mostra as duas
maiores bases, sempre com 4 mil tarefas na Entrada e 200 linhas montadas.
Os tempos estão em milissegundos. Após soltar é parte do tempo de
arrastar. As linhas mostram duas execuções do mesmo pacote e ajudam a ver
quanto as medidas variam.

| Série | Tarefas | Geração | Importação | Primeira linha | Leitura pela API | Busca | Arrastar | Após soltar | Desfazer | Elementos |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Tag | 25.000 | 186 | 701 | 1.447 | 226 | 18 | 699 | 105 | 454 | 9.390 |
| Tag | 50.000 | 280 | 1.051 | 1.831 | 454 | 34 | 835 | 192 | 695 | 9.390 |
| Público | 25.000 | 154 | 708 | 1.420 | 252 | 23 | 717 | 109 | 484 | 9.390 |
| Público | 50.000 | 258 | 1.104 | 1.993 | 451 | 21 | 830 | 194 | 692 | 9.390 |

#### Bandeja no Debian publicado

Repeti o [diagnóstico dos E165b e E165c](performance.md#memória-do-menu-da-bandeja)
com as duas distribuições públicas. Inverti a ordem dentro de cada par.
As contagens referem-se aos objetos de tarefas sintéticas e aos itens
nativos do processo principal depois de 24 ciclos por perfil.

| Edição | Versão | Instalações do menu | Objetos com ID no início | Objetos com ID no fim | IDs distintos no fim | Itens nativos no fim | Heap inicial (MiB) | Heap final (MiB) |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| Tarefa fora do menu | 0.50.0 | 26 | 6.733 | 181.791 | 6.733 | 842 | 16 | 31 |
| Tarefa fora do menu | 0.51.0 | 0 | 10 | 10 | 10 | 62 | 15 | 16 |
| Tarefa visível | 0.50.0 | 24 | 6.733 | 168.349 | 6.734 | 782 | 16 | 30 |
| Tarefa visível | 0.51.0 | 24 | 10 | 10 | 10 | 62 | 15 | 15 |
| Favorito | 0.50.0 | 24 | 6.733 | 168.325 | 6.733 | 782 | 16 | 30 |
| Favorito | 0.51.0 | 24 | 10 | 10 | 10 | 782 | 15 | 15 |

As três provas começaram com 62 itens nativos na v0.51.0. Depois de editar
o título de uma tarefa, visível ou fora do menu, a contagem continuou em
62. Depois de renomear o próprio favorito, chegou a 782. Essa retenção de
itens nativos no Linux permanece em aberto. Nas três provas restaram dez
objetos com ID da amostra.

## v0.52.0 — Comparação visual e de interação

**E166, medir.** Conforme o [roteiro das sondas](../scripts/sondas/README.md),
usar uma referência autorizada em ambiente isolado, sem editar dados ou
confirmar ações. U18 da fase anterior não se estende a este trabalho.
Registrar versão, escala, fonte efetiva, tema, estado, geometria, ordem
de foco e resultado de Esc e Tab. Comparar com dados sintéticos no ReaDo.
Não publicar capturas da conta, credenciais, nomes, código ou ativos do
original. Preservar adaptações offline, contraste, movimento reduzido e
as funções próprias do ReaDo. Se a referência estiver indisponível,
separar as provas locais do que ainda falta medir.

**E167, corrigir diferenças comprovadas.** Ordenar desvios por impacto no
fluxo de criar, planejar, concluir e encontrar uma tarefa. Para cada um,
nomear o componente e escrever antes o cenário “E167, [tela] e [gesto]”
com o valor observado, a tolerância justificada pelas repetições e o
resultado esperado. Uma mudança visual sem desvio medido fica de fora.
Repetir os 14 cenários de `e2e/display.spec.ts` em seis tamanhos e quatro
escalas (336 combinações), mais teclado e axe em ambos os temas e as
traduções. Conferir a geometria com a fonte realmente usada pelo Chromium.
A emulação não substitui o M7.

### Abertura, desenho e linha de base da v0.52.0

A `main` local e a remota coincidiram em `b3277f5`, após o PR dos resumos.
A versão pública era a v0.51.0, com 12 anexos. Conferi contra esse commit
todos os arquivos do produto, dos testes, das ferramentas e da
configuração usados na bateria da base. A instalação limpa não apresentou
ocorrências na auditoria de produção.

A comparação tem duas perguntas. A geometria e o percurso do teclado
ainda correspondem aos valores anônimos disponíveis nas etapas
anteriores? Quem começou a criar ou procurar uma tarefa consegue
continuar pelo teclado depois que a janela encolhe?

A revisão do desenho separou as medidas do aplicativo instalado, as
referências históricas e os ensaios com dados sintéticos do ReaDo. Para
a conta, uma tecla só pode ser emitida em estado reconhecido e na janela
esperada. Sem acesso à rede, a tela de carregamento é um resultado
possível. Para o ReaDo, os controles incluem mudar a largura nos dois
sentidos, conservar a largura e abrir outra caixa ao fechar a anterior.

Passaram os tipos, as 22 provas dos scripts, 7.365 testes de unidade e
banco em cinco fusos, os catálogos, a auditoria offline antes e depois do
pacote e a geração do Linux. Os 1.124 cenários de interface passaram sem
repetição na execução completa em 33,0 minutos. As quatro provas de
desempenho passaram em 25,6 segundos. Com 10 mil tarefas, a abertura levou
1.194 ms e a busca, 8 ms. O Painel com 2 mil cartões levou 61 ms. Com 25
mil tarefas, a abertura levou 1.435 ms, a leitura inicial 229 ms e a troca
de busca 28 ms. A primeira tela tinha 200 linhas e 9.390 elementos no DOM.
Com 50 mil tarefas, 4 mil na Entrada, a abertura levou 1.952 ms, a leitura
inicial 450 ms, a busca 34 ms, a reordenação 799 ms e o desfazer 704 ms.

### Revisão e contraprovas do E166

#### Referência e limites

A revisão do procedimento de U29 pediu uma regra explícita para recusar
as teclas diante de um estado ambíguo da janela. A sonda recusa uma
janela sem foco, um campo com conteúdo, mais de um diálogo, uma camada
desconhecida ou um controle de outro quadro. As contraprovas incluíram
teclas proibidas, sugestões, um botão de controle, conteúdo sentinela e
interrupção. A primeira tentativa de interrupção revelou que uma espera
podia continuar. Corrigi o tratamento do sinal e conferi a limpeza em
três interrupções seguidas.

A cópia privada do Todoist 9.37.0 ficou sem rede, com uma tela virtual
própria e sem acesso ao perfil original. As primeiras leituras não
encontraram a tela esperada. Mesmo ampliando a espera, a aplicação ficou
no carregamento. A sonda não enviou teclas à conta. Conferi a remoção
do espaço de trabalho privado. Não há medidas novas do conteúdo do
Todoist. A comparação abaixo usa as medidas anônimas do
[D3](PLANO-REFINAMENTO.md), a ordem de Tab do [E138](PLANO-FIDELIDADE.md)
e o título do [E154](PLANO-INTERACOES.md). Continua pendente conferir a
interface da versão atual do original.

#### Medidas locais no ReaDo v0.51.0

No primeiro Debian do preparo da v0.51.0, antes do ajuste da bandeja,
medi Hoje, a adição rápida vazia e a Busca vazia. Usei um ambiente
isolado com tema claro e escala 1. As três repetições por estado e
tamanho coincidiram nos 18 grupos de medidas, com 54 leituras. As
dimensões abaixo são em pixels de CSS. A coluna Hoje usa a primeira
tarefa de uma lista com rolagem. As outras usam o retângulo do diálogo.

| Janela | Linha em Hoje | Adição rápida | Busca clara |
|---|---:|---:|---:|
| 600 × 480 | 473 | 536 × 66 | 536 × 355,19 |
| 680 × 480 | 553 | 580 × 66 | 616 × 355,19 |
| 751 × 550 | 344 | 580 × 66 | 650 × 407 |
| 1024 × 768 | 617 | 580 × 66 | 650 × 450 |
| 1440 × 900 | 800 | 580 × 66 | 650 × 450 |
| 1920 × 1080 | 800 | 580 × 66 | 650 × 450 |

Conferi o título com uma tarefa e com 64, nos dois temas. Os 24 casos
tiveram três leituras estáveis cada um. Em 1440 × 900, o texto em y = 63
começa em x = 491 sem rolagem e x = 483,5 com ela. Os 15 px da barra
deslocam a coluna centralizada 7,5 px. O texto começa 31 px depois da
caixa do título. A medida anterior de 484 corresponde ao texto com a
barra visível, arredondado. O Chromium usou Noto Sans Bold, tamanho 26,
linha 35 e peso 700. A Busca na lateral conserva os 256 × 34 clicáveis
do ReaDo.

Na sonda isolada, o foco inicial estava no corpo da página. Esc fechou
os 36 diálogos e recuperou esse estado neutro. Nos
18 percursos da adição rápida, Tab passou por Cancelar, Adicionar,
Ações e voltou ao título. A sonda evita Tab quando a Busca apresenta
sugestões. A prova específica do ReaDo confere Tab no campo e Esc de
volta a Carga do dia. Foram 16 percursos em 1920 × 1080, depois de
percorrer os seis tamanhos em cada escala, idioma e tema.

A prova nova de Busca cobre 96 combinações nos seis tamanhos, escalas
1, 1,25, 1,5 e 2, dois idiomas e dois temas. O limite de um pixel de CSS
acomoda o arredondamento das dimensões de referência e do alinhamento
na tela. A altura máxima é de 450 no claro e 452 no escuro. Os quatro
cenários passaram na base. Em duas cópias de controle, a prova detectou
a troca de fonte para DejaVu Sans Mono Bold e um deslocamento de 13 px.
Os números não indicaram necessidade de mudar a geometria.

Com o novo pacote do preparo, após o E165b, repeti a geometria e os
percursos da janela. A fonte, as posições e as medidas dos 24 casos
coincidiram com as da primeira candidata. As alterações deliberadas da
fonte e da posição voltaram a falhar nas asserções previstas.

Repeti a conferência depois do E165c e no Debian público da v0.51.0.
Recompilar nos E165d e E165e mudou apenas o horário do histórico
do Debian. Os 24 casos de título continuaram iguais. Nos dois pacotes,
as quatro provas de Busca passaram e os dois desvios provocados foram
detectados. A confirmação vale para o ReaDo no Linux.

#### Bateria do E166

Passaram os tipos, as 22 provas dos scripts, 7.365 testes de unidade e
banco em cinco fusos, os catálogos, a auditoria offline antes e depois do
pacote e a geração do Linux. Os 1.128 cenários de interface passaram sem
repetição na execução completa em 33,1 minutos. As quatro provas de
desempenho passaram em 35,8 segundos. Com 10 mil tarefas, a abertura levou
1.238 ms e a busca, 10 ms. O Painel com 2 mil cartões levou 61 ms. Com 25
mil tarefas, a abertura levou 1.404 ms, a leitura inicial 215 ms e a troca
de busca 23 ms. A primeira tela tinha 200 linhas e 9.390 elementos no DOM.
Com 50 mil tarefas, 4 mil na Entrada, a abertura levou 2.244 ms, a leitura
inicial 459 ms, a busca 36 ms, a reordenação 1.236 ms e o desfazer 994 ms.

### Revisão e contraprovas do E167

A perda de foco interrompia a criação e a busca pelo teclado. Era o
primeiro desvio a tratar. A consulta da carga de um dia, a abertura da
tarefa em conflito e o retorno à sessão de foco já tinham cobertura dos
E161 e E163. A medição não justificou mudar larguras, cores ou fontes.

No Debian da v0.51.0, ao pressionar Enter no botão de Adicionar tarefa
ou de Buscar da barra lateral, reduzir a largura de 1440 para 600 e
fechar com Esc, o foco ficou no corpo da página nas seis tentativas.
As três repetições por ação mantendo a largura, começando na janela
compacta com a barra aberta ou ampliando a janela deram 18 retornos
corretos. Os quatro cenários automatizados de passagem de 751 para 750
falharam antes do ajuste, nos dois idiomas. O foco exige o controle
exato. O limite de 2,2 segundos permite a animação e o ciclo de
renderização.

O gatilho continua no documento mesmo quando a barra está oculta. O
`useFocusTrap` tentava devolver o foco a esse elemento indisponível.
Reutilizei `restoreFocus` do E163. A função conserva o foco de um novo
editor e devolve o teclado ao botão de abertura quando o gatilho está
na barra recolhida. Não altera a preferência. Enter reabre a barra.

A revisão independente pediu um controle de origem visível com a barra
recolhida. Em uma cópia que desviava o foco para o botão de abertura
sempre que a barra estivesse oculta, os dois casos de Carga do dia a
600 px falharam e os cinco controles passaram. Depois de restringir a
regra à origem dentro da barra, passaram os 16 cenários selecionados.
Também conferi o retorno ao campo depois de cancelar o descarte de um
rascunho e a Busca aberta logo depois de Esc.

Conferi a largura da janela antes e depois de recolher a barra.
O ensaio associado ao caminho, à versão e ao SHA-256 do `app.asar`
confirmou a origem das 20 aberturas do Debian da v0.51.0 e das 17
aberturas do pacote com a correção. Nele, as seis reduções de 1440 para
600 px levaram ao botão de abertura e os 18 controles voltaram à origem.
A revisão independente reconferiu as contagens e as falhas de
751 para 750 px.

Após corrigir o menu de bandeja no E165b, repeti as 20 aberturas da
v0.51.0 com a nova compilação. A perda de foco permaneceu nas seis
reduções de 1440 para 600 px e nos quatro testes de 751 para 750 px.
Os 18 controles voltaram ao ponto inicial.

Na versão final do preparo e no Debian público da v0.51.0, conferi
mais 20 aberturas por pacote. A perda de foco e os controles se
repetiram nos dois. Os testes de título, de Busca e os dois desvios
provocados do E166 fazem parte dessas mesmas 20 aberturas.

#### Bateria do E167

Passaram os tipos, as 22 provas dos scripts, 7.365 testes de unidade e
banco em cinco fusos, os catálogos, a auditoria offline antes e depois do
pacote e a geração do Linux. Os 1.135 cenários de interface passaram sem
repetição na execução completa em 33,1 minutos. As quatro provas de
desempenho passaram em 25,5 segundos. Com 10 mil tarefas, a abertura levou
1.326 ms e a busca, 6 ms. O Painel com 2 mil cartões levou 49 ms. Com 25
mil tarefas, a abertura levou 1.436 ms, a leitura inicial 231 ms e a troca
de busca 14 ms. A primeira tela tinha 200 linhas e 9.390 elementos no DOM.
Com 50 mil tarefas, 4 mil na Entrada, a abertura levou 1.892 ms, a leitura
inicial 476 ms, a busca 33 ms, a reordenação 771 ms e o desfazer 751 ms.

### Revisão e contraprovas do E167b

#### Incidente na conferência da v0.51.0

Depois do PR [#69](https://github.com/PedroHenriquePdR/reado/pull/69),
a [primeira execução no macOS](https://github.com/PedroHenriquePdR/reado/actions/runs/50843463127/job/156921427994)
falhou no teste do E16c em UTC. O programa devolveu quatro projetos ativos
quando deveria ter devolvido três. Os outros 7.364 testes de unidade e
banco passaram. Desde a tag, só a documentação havia mudado.
O erro estava em código que já existia na v0.47.1. O log do CI registra
a diferença de contagem e não contém as horas gravadas.

Na base `b3277f5`, congelei apenas o relógio usado para as datas. Nos
cinco fusos, voltou um subprojeto que tinha sido arquivado antes do
projeto principal. A mesma falha apareceu na interface do Debian público
da v0.51.0, com os milissegundos 001 e 999. Ao arquivar cinco grupos
distintos no mesmo instante, encontrei uma única marca no JSON e no banco.

Repeti o [Build inteiro](https://github.com/PedroHenriquePdR/reado/actions/runs/50843463127/attempts/2)
no mesmo commit. Linux e Windows tinham passado na primeira tentativa.
Os três sistemas passaram na segunda tentativa, ainda sem controle
do relógio. A prova da correção está nos casos com o relógio fixo e
na bateria do E167b. A tag e os 12 anexos da v0.51.0 permanecem
inalterados.

#### Como separar os grupos

A igualdade de `archived_at` define quais itens voltam juntos. Também
protege o item contra uma confirmação desatualizada em outra janela. O
relógio só distinguia milissegundos. Acrescentei seis casas à fração da
data ISO para identificar o grupo. A data que a pessoa vê e o valor de
`updated_at` conservam a precisão anterior. O esquema continua no 26 e o
formato do JSON, no 2.

A transação consulta as marcas das três tabelas naquele milissegundo,
sorteia o primeiro candidato e procura uma vaga entre um milhão de
possibilidades. Se não houver lugar, a operação falha. Até o encerramento,
a conexão reserva as marcas de nove casas que emitiu, encontrou nessa
consulta ou devolveu à tela **Arquivados**. Assim, outra janela não confirma
uma nova ação com uma marca anterior.

Uma ação conjunta recebe uma marca só. Cada seção nova importada do
Todoist como arquivada recebe a própria marca com suas tarefas ativas.
As seções reutilizadas conservam o estado anterior.

Uma data antiga com três casas continua válida. Não reescrevi o histórico.
Se dois arquivamentos anteriores gravaram exatamente a mesma data, os
dados existentes podem ser insuficientes para separar os grupos.

#### Provas e revisão independente

- No banco, forcei o mesmo primeiro candidato e a passagem do último
  ao primeiro número. Conferi 29 de fevereiro, recuo do relógio, grupos
  aninhados, desfazer, refazer, importação, restauração e mesclagem.
  Nas provas do E16c e do E167b, 55 de 120 casos falharam na base. Com a
  correção, passaram os 190 casos selecionados, incluindo a importação.
- Em duas cópias, retirei a reserva das marcas exibidas e depois a das
  marcas emitidas. Na primeira, a troca do banco por uma cópia ativa
  voltou a permitir a marca anterior. Na segunda, uma confirmação
  vencida pôde excluir o item ao voltar o relógio. Cada controle falhou
  nos cinco fusos. As outras 55 verificações de cada cópia passaram.
- A revisão da interface detectou que a asserção de 29 de fevereiro
  dependia do fuso da máquina. Fixei o fuso do aplicativo em São Paulo
  nos dois cenários com data. O terceiro recusa uma marca truncada e
  confirma a restauração com a marca completa. Os três passaram com o
  executor em São Paulo, UTC e Tóquio no primeiro pacote da correção.
- A revisão dos dados pediu medir o custo de consultar as seções a
  cada arquivamento. A primeira correção preparou quatro consultas para
  quatro seções e levou 2.297 e 2.245 ms para importar 4 mil seções
  arquivadas sem tarefas, em memória. A base levou 1.625 e 1.641 ms.
  Passei a consultar as marcas uma vez por lote. Repeti a medição na
  ordem base, correção, correção, base. Os tempos foram 1.667, 1.628,
  1.631 e 1.629 ms. A integridade passou nas quatro medições. As duas
  bases geraram 450 e 424 marcas distintas. A versão revista gerou 4 mil
  em cada vez. A revisão independente reconferiu o custo e o desfazer
  conjunto da importação.

#### Bateria do E167b

Passaram os tipos, as 22 provas dos scripts, 7.425 testes de unidade e
banco em cinco fusos, os catálogos, a auditoria offline antes e depois do
pacote e a geração do Linux. Os 1.138 cenários de interface passaram sem
repetição na execução completa em 43,9 minutos. As quatro provas de
desempenho passaram em 25,4 segundos. Com 10 mil tarefas, a abertura levou
1.286 ms e a busca, 8 ms. O Painel com 2 mil cartões levou 74 ms. Com 25
mil tarefas, a abertura levou 1.496 ms, a leitura inicial 225 ms e a troca
de busca 25 ms. A primeira tela tinha 200 linhas e 9.390 elementos no DOM.
Com 50 mil tarefas, 4 mil na Entrada, a abertura levou 1.960 ms, a leitura
inicial 454 ms, a busca 31 ms, a reordenação 740 ms e o desfazer 756 ms.

Na primeira execução de interface, passaram 1.137 dos 1.138 casos. O E131
perdeu o foco ao criar o segundo filtro no tema escuro. Conservei o
registro, isolei a falha do menu e repeti a bateria de interface inteira
no mesmo pacote do E167b, seguida das provas de desempenho. O E167c contém
a reprodução controlada e a correção. Os números da interface acima
correspondem à execução completa aprovada.

### Revisão e contraprovas do E167c

#### Perda intermitente do foco

O E131 falhou na bateria do E167b no tema escuro. Em 1440 × 900, o
teste abriu o menu de um filtro e cancelou a inclusão pelo teclado.
Depois, reduziu a janela para 680 × 480, simulou o clique com o botão
direito e criou um filtro acima. O foco retornou ao controle correto
nas duas vezes. Ao criar outro abaixo, o botão de
origem ficou sem o foco por todo o limite de dez segundos. O primeiro
preparo com o E167b passou no mesmo cenário. Uma passagem isolada não
bastava para explicar a diferença.

Repeti o percurso em perfis sintéticos do Debian do preparo. Com o
registro dos eventos, passaram as 14 tentativas no tema escuro.
Ao acrescentar leituras da posição do botão durante a abertura do
diálogo, duas das dez tentativas falharam, ambas no claro. Nos dois
registros, o foco voltou ao botão de origem e logo em seguida ao
comando do menu que estava desaparecendo. O diálogo recebeu o foco
com o corpo da página registrado como origem. Isso ocorreu antes de
salvar o filtro e de a lista mudar de ordem.

#### Como repetir e conferir o ajuste

O primeiro comando do menu já começa selecionado. Ir ao segundo com o
ponteiro muda o índice ativo. O efeito que acompanhava essa mudança
ainda podia executar depois de o clique devolver o teclado ao botão de
origem. Em `MenuList`, passei a aplicar o foco na mesma atualização
de layout em que o React altera o `tabIndex`. Mantive as condições de
suspensão por outro diálogo e de abertura de submenus.

O novo teste espera o primeiro comando estar em foco. Envia o movimento
do ponteiro ao segundo e usa um `MutationObserver` para clicar assim
que o índice muda de −1 para 0. Confere um clique, a passagem do foco
da origem para o campo, o retorno ao botão e os nomes após salvar ou
cancelar. A prova compara os elementos exatos. Ela não força foco nem
desfoque. Mantive o clique original do E131.

- Nos dois temas, repeti duas vezes a criação e o cancelamento por
  pacote. As oito execuções do Debian público da v0.51.0 e as oito do
  primeiro preparo com E167b registraram a passagem indevida pelo menu
  e o botão inativo após fechar.
- Após o ajuste, passaram três repetições de cada um dos quatro casos
  e mais dez percursos com as leituras de posição. A revisão
  independente conferiu as falhas e os 28 casos selecionados, incluindo
  os quatro novos, o clique original, a navegação por teclado, as
  opções desabilitadas, o submenu e a troca de idioma em outra janela.
- O preparo e a conferência da distribuição passam a incluir os quatro
  cenários novos no conjunto de filtros, menus, atalhos e exibição.

A primeira execução local da bateria do E167c terminou com sinal 15
durante os testes de unidade, antes do resultado. Descartei essa
execução da contagem e reiniciei a bateria desde a verificação de tipos.

Na segunda execução, o pacote passou nas verificações até a auditoria
offline. O processo terminou pelo mesmo sinal após 1.025 cenários de
interface, sem informar uma falha de teste. Recomecei todos os cenários
de interface e as provas de desempenho com o mesmo pacote. Conferi o
SHA-256 do `app.asar` antes e depois. A contagem abaixo inclui apenas
a execução completa de cada parte.

#### Bateria do E167c

Passaram os tipos, as 22 provas dos scripts, 7.425 testes de unidade e
banco em cinco fusos, os catálogos, a auditoria offline antes e depois do
pacote e a geração do Linux. Os 1.142 cenários de interface passaram sem
repetição na execução completa em 32,6 minutos. As quatro provas de
desempenho passaram em 24,3 segundos. Com 10 mil tarefas, a abertura levou
1.169 ms e a busca, 10 ms. O Painel com 2 mil cartões levou 47 ms. Com 25
mil tarefas, a abertura levou 1.424 ms, a leitura inicial 228 ms e a troca
de busca 26 ms. A primeira tela tinha 200 linhas e 9.390 elementos no DOM.
Com 50 mil tarefas, 4 mil na Entrada, a abertura levou 1.839 ms, a leitura
inicial 456 ms, a busca 27 ms, a reordenação 761 ms e o desfazer 668 ms.

### Preparo da v0.52.0

Conferi a instalação limpa com Node 22.23.4 e npm 10.9.9. Nenhuma
ocorrência nas dependências de produção. Com as ferramentas de
desenvolvimento, o npm indicou 12 moderadas e 1 de gravidade alta. O
atualizador continua com semver 7.8.6.

A segunda consulta deu a mesma contagem e preservou o arquivo de
dependências. A ocorrência alta está em `tar` 7.5.24, usado pelas
ferramentas de desenvolvimento. O [registro da auditoria](security-audit.md#atualizador-da-v0471)
identifica essa pendência desde a v0.47.1.

O AppImage e o Debian têm o mesmo `app.asar`. Conferi 10.077 entradas
internas, 60 externas, 12 saídas do compilador e o manifesto de cada
pacote. A lista de atualização tem dois destinos. Conferi 6.704 blocos do
AppImage. Três controles no mapa e 12 na lista falharam como esperado.

Abri três perfis sintéticos no Debian público da v0.51.0 e duas vezes no
preparo, alternando São Paulo, UTC e Kiritimati, português e inglês. As
nove leituras conferiram a versão, o esquema, a integridade, os vínculos e
os dados de seis tabelas da amostra. Cada perfil manteve o esquema 26 e
uma sessão de foco já encerrada, de 60 segundos. Em tela virtual sem rede,
gerei e conferi as oito capturas de demonstração.

No aplicativo empacotado, conferi a demonstração de Carga do dia e a
previsão de uma hora para a sessão de 45 minutos de ontem. A sessão
apareceu nos últimos sete dias e ficou de fora do relatório de hoje.

Repeti os 14 cenários de exibição em seis tamanhos e quatro escalas, com
336 combinações. Os dois temas e idiomas entraram na conferência adicional
de 192 combinações de teclado e 48 varreduras do axe. Conferi a Busca, a
criação rápida e a origem do foco antes e depois de recolher a barra. A
emulação e as medidas anônimas anteriores mantêm os limites descritos no
E166. Repeti os três casos de arquivamento com o executor em São Paulo,
UTC e Tóquio. As nove verificações passaram. Repeti os 28 cenários do menu
e do retorno do foco no Debian do preparo.

Em 21 aberturas adicionais no Debian do preparo, associei a versão e o
SHA-256 do arquivo interno a seis cenários de teclado, quatro de
geometria, sete de foco e quatro provas de referência. Nos dois idiomas,
ao passar de 751 para 750 px, Esc devolveu o teclado ao botão que abre a
barra. Também confirmei o botão nos seis casos de redução de 1440 para 600
px. Os 18 controles preservaram a origem.

Em uma prova separada, alterei a largura da janela do Electron com
`BrowserWindow.setContentSize` em tela virtual na escala 1. Conferi a
largura na janela e no conteúdo da página. Quatro testes combinaram
Adicionar tarefa e Buscar com português e inglês, em 16 percursos por
versão. Nas oito reduções de 751 para 750 ou de 1040 para 600 px, o Debian
público da v0.51.0 deixou o foco no corpo da página. O preparo da v0.52.0
devolveu o foco ao botão e Enter reabriu a barra. Nas duas versões, os
oito controles a 1040 px ou com o retorno de 750 para 751 px preservaram a
origem. A revisão independente conferiu os resultados. O aceite em monitor
físico continua pendente.

Testei a retenção de uma cópia por categoria. A segunda parcial substituiu
a primeira. O relógio gravou 14.556 e 29.571 ms. Quando a aplicação saiu
com código 27, a leitura em memória já indicava 30.824 ms. Ao reabrir, a
sessão estava em pausa com 29.571 ms. Depois de retomar e sair pelo fluxo
normal, ficaram 31.041 ms. As duas parciais registraram 4.823 e 15.442 ms.
Restaurei cada uma em um novo perfil. Ambas preservaram os dois anexos
disponíveis e trouxeram a sessão encerrada com o tempo correspondente. A
cópia completa permaneceu intacta e restaurou os três anexos. Ao restaurar
outro arquivo, uma prévia vencida pela gravação periódica foi recusada. A
nova conferência permitiu continuar.

Usei o Debian público da v0.51.0 e o do preparo da v0.52.0. Em ambos os
sentidos, restaurei e mesclei o JSON em perfis novos e vazios. Na v0.51.0,
criei cinco grupos em milissegundos distintos. Na v0.52.0, criei os cinco
no mesmo milissegundo. Em cada teste, comparei os vínculos e as marcas de
dois projetos, uma seção e cinco tarefas no banco e nas exportações. Após
as cinco restaurações individuais pela API em cada caso, conferi a
hierarquia, a integridade do banco e os arquivos originais.

Conferi a leitura de 33 mil datas ISO em cada processo, o principal e o da
janela, nos dois pacotes Debian. Combinei três instantes de referência
perto da mudança de dia, os mil valores de milissegundo e 11 sufixos por
valor. As frações de nove casas preservaram o milissegundo em todos os
casos.

#### Atualização direta no Linux com o preparo

Usei o Debian público da v0.47.1 e o Debian do preparo da v0.52.0 em
perfis sintéticos separados. Conferi o esquema, a integridade, sete
tabelas, os vínculos e os bytes de três anexos, inclusive um de tamanho
zero. O esquema passou de 25 para 26. A v0.47.1 recusou abrir o banco
atualizado e recusou importar ou mesclar o JSON do esquema 26. O banco e
as cópias existentes ficaram intactos. Restaurei a exportação do esquema
25 em outro perfil com a v0.47.1 e importei a do esquema 26 na v0.52.0.

Provoquei uma colisão de nome ao criar o índice de foco. A migração parou
e o perfil reabriu na v0.47.1, sem tabela parcial. Em outro perfil, ocupei
o destino da cópia prévia com um arquivo. A migração prosseguiu e
preservou esse arquivo. Por isso é importante guardar o JSON completo
antes de atualizar.

#### Abertura no Linux

Medi cinco aberturas por volume na mesma máquina, usando o Debian do
preparo. A tabela mostra as medianas e a faixa da abertura.

| Tarefas | Abertura (ms) | Mín. a máx. (ms) | PSS (KiB) | RSS (KiB) | PSS da janela (KiB) | Linhas | Elementos |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 10.000 | 1.157 | 1.111 a 1.234 | 447.061 | 744.140 | 204.862 | 200 | 9.390 |
| 25.000 | 1.398 | 1.362 a 1.450 | 543.002 | 840.028 | 239.399 | 200 | 9.390 |
| 50.000 | 1.827 | 1.789 a 1.993 | 627.810 | 924.520 | 269.883 | 200 | 9.390 |

#### Bateria do preparo da v0.52.0

Passaram os tipos, as 22 provas dos scripts, 7.425 testes de unidade e
banco em cinco fusos, os catálogos, a auditoria offline antes e depois do
pacote e a geração do Linux. Os 1.142 cenários de interface passaram sem
repetição na execução completa em 33,1 minutos. As quatro provas de
desempenho passaram em 26,6 segundos. Com 10 mil tarefas, a abertura levou
1.288 ms e a busca, 6 ms. O Painel com 2 mil cartões levou 53 ms. Com 25
mil tarefas, a abertura levou 1.580 ms, a leitura inicial 256 ms e a troca
de busca 13 ms. A primeira tela tinha 200 linhas e 9.390 elementos no DOM.
Com 50 mil tarefas, 4 mil na Entrada, a abertura levou 2.104 ms, a leitura
inicial 500 ms, a busca 33 ms, a reordenação 888 ms e o desfazer 715 ms.

### Publicação da v0.52.0

O [PR #70](https://github.com/PedroHenriquePdR/reado/pull/70) passou nas
quatro verificações do CI, na
[branch](https://github.com/PedroHenriquePdR/reado/actions/runs/50874010038)
e no
[PR](https://github.com/PedroHenriquePdR/reado/actions/runs/50874018371).
O merge `a3ce301` e o commit `eeae0e2` do preparo têm a mesma árvore. A
tag anotada `v0.52.0` aponta para o merge. Os Builds da
[main](https://github.com/PedroHenriquePdR/reado/actions/runs/50882327060)
e da
[tag](https://github.com/PedroHenriquePdR/reado/actions/runs/50882349259)
passaram em Linux, Windows e macOS. As quatro execuções passaram na
primeira tentativa.

Cada sistema executou 22 provas dos scripts e 7.425 testes de unidade e
banco. No Linux passaram os 1.142 testes de interface sem repetição. Na
ordem acima, levaram 33,1 min, 39,3 min, 36,7 min e 33,7 min. Cada Build
também passou nas quatro provas de desempenho. Na tag, o Windows passou
nos 10 cenários específicos.

O instalador atualizou da v0.51.0 para a v0.52.0 no Windows descartável da
branch, do PR e da tag. As três execuções conferiram os resumos dos dois
instaladores, o Registro, os pacotes, os esquemas do banco, a integridade,
os vínculos e os dados das seis tabelas da amostra. A sessão de foco
sintética permaneceu idêntica no esquema 26. A validação em máquina física
continua no M7.

#### Distribuição da v0.52.0

O Build da tag forneceu três ZIPs, Linux `17474873681`, Windows
`17474331262`, macOS `17472238801`. Na simulação e na segunda
transferência, conferi origem, execução, commit, tamanho, SHA-256 e
conteúdo. Os 12 arquivos e as notas coincidiram. O Debian da tag passou
nos 84 cenários selecionados e nas quatro provas de desempenho antes do
envio.

No rascunho `491814320`, conferi cada anexo pelo nome, tamanho e SHA-256
durante o envio sequencial. Depois da [publicação da
v0.52.0](https://github.com/PedroHenriquePdR/reado/releases/tag/v0.52.0),
baixei os 12 arquivos. Todos coincidiram com as duas leituras do Build. A
lista dos [11 SHA-256](SHA256SUMS-v0.52.0.txt) é a mesma no GitHub e no
repositório. Também conferi os cinco downloads do README sem autenticação,
com a lista inteira e os primeiros 4.096 bytes de cada instalador.

Os três manifestos de atualização e os quatro mapas passaram com 25.791
blocos. Os controles recusaram 12 mudanças nos mapas e 30 nos manifestos,
em memória. Comparei o conteúdo dos cinco pacotes antes e depois de
publicar. Conferi o módulo SQLite e o executável de cada arquitetura, o
manifesto, o atualizador 6.8.11 com semver 7.8.6 e as saídas do
compilador. O Windows coincidiu com a compilação local em CRLF nos
arquivos CSS e HTML. Linux e macOS coincidiram com a compilação em LF.

Na cópia de controle, alterei as quebras de linha dos 67 arquivos CSS e
HTML. Dos 12 arquivos gerados, nove permaneceram idênticos. As diferenças
nos outros três se limitaram às quebras de linha, às referências aos nomes
dos arquivos gerados e a 989 identificadores de estilos. Conferi a
correspondência de cada identificador entre o CSS e o JavaScript. Para
conferir os pacotes, comparei os bytes com a saída local em CRLF para o
Windows e em LF para Linux e macOS.

| Pacote | Entradas internas | Externas | Saídas do compilador |
|---|---:|---:|---:|
| `ReaDo-0.52.0-x86_64.AppImage` | 10.077 | 60 | 12 |
| `ReaDo-0.52.0-amd64.deb` | 10.077 | 60 | 12 |
| `ReaDo-0.52.0-x64.exe` | 10.077 | 70 | 12 |
| `ReaDo-0.52.0-arm64.zip` | 10.077 | 60 | 12 |
| `ReaDo-0.52.0-arm64.dmg` | 10.077 | 60 | 12 |

#### Recuperação no Debian público da v0.52.0

Em perfil sintético, combinei a agenda de backups com o relógio de foco.
Com retenção de uma cópia por categoria, a nova parcial substituiu a
anterior e preservou a completa. Confirmei a volta de todos os anexos
depois de repor os bytes no mesmo local. A saída com código 27 simula o
encerramento do app sem a pausa de saída normal.

O relógio gravou 14.625 e 29.640 ms. Quando a aplicação saiu com código
27, a leitura em memória já indicava 30.929 ms. Ao reabrir, a sessão
estava em pausa com 29.640 ms. Depois de retomar e sair pelo fluxo normal,
ficaram 31.111 ms. As duas parciais registraram 4.881 e 15.445 ms.
Restaurei cada uma em um novo perfil. Ambas preservaram os dois anexos
disponíveis e trouxeram a sessão encerrada com o tempo correspondente. A
cópia completa permaneceu intacta e restaurou os três anexos.

Repeti o percurso da tarefa em conflito até o relatório. Usei a API do
aplicativo para solicitar a cópia e a pausa e simulei a seleção do
arquivo. As demais verificações combinaram a interface e a leitura do
SQLite.

Em um segundo percurso, abri pelo teclado uma das duas tarefas em
conflito. A carga continuou com 70 minutos de previsão, 50 de tempo
ocupado e 20 em conflito. Iniciei o foco nos detalhes e gravei a cópia aos
1.365 ms. A prévia avisou sobre a gravação periódica e perdeu a validade
após o registro de 14.420 ms. O ReaDo recusou a confirmação e preservou os
dados e as cópias prévias. Após a pausa e uma nova conferência, a
restauração conservou os 15.205 ms locais na cópia de segurança. A sessão
do arquivo entrou encerrada com 1.365 ms. O relatório mostrou a tarefa, a
estimativa de 40 minutos e a duração recuperada em segundos.

No controle com o foco ainda em andamento, confirmei antes da primeira
gravação periódica. O banco tinha zero milissegundos e a leitura ao vivo
já mostrava 1.582 ms. O ReaDo aceitou a prévia, guardou 1.596 ms na
cópia de segurança e restaurou os 1.353 ms do arquivo.

#### Atualização direta no Linux com a versão publicada

Repeti o salto direto da v0.47.1 à v0.52.0 com os dois pacotes Debian
públicos. Conferi o esquema, a integridade, sete tabelas, os vínculos e os
bytes de três anexos, inclusive um de tamanho zero. O esquema passou de 25
para 26. A v0.47.1 recusou abrir o banco atualizado e recusou importar ou
mesclar o JSON do esquema 26. O banco e as cópias existentes ficaram
intactos. Restaurei a exportação do esquema 25 em outro perfil com a
v0.47.1 e importei a do esquema 26 na v0.52.0.

Provoquei uma colisão de nome ao criar o índice de foco. A migração parou
e o perfil reabriu na v0.47.1, sem tabela parcial. Em outro perfil, ocupei
o destino da cópia prévia com um arquivo. A migração prosseguiu e
preservou esse arquivo. Por isso é importante guardar o JSON completo
antes de atualizar.

#### Debian público da v0.52.0

Em tela virtual sem rede, atualizei três perfis sintéticos da v0.51.0. As
nove leituras por linha de comando em português e inglês, com São Paulo,
UTC e Kiritimati, confirmaram as tabelas, os vínculos e a integridade. Os
14 cenários de exibição cobriram seis tamanhos e quatro escalas emuladas,
num total de 336 combinações. Os três perfis preservaram o esquema 26 e
uma sessão sintética já encerrada de 60 segundos em cada perfil. Passaram
os 84 cenários selecionados, incluindo os três de arquivamento e os quatro
sobre a escolha rápida no menu de filtros. Em ambos os temas e idiomas,
conferi outras 192 combinações de teclado. As 48 varreduras com axe
cobriram larguras de 600, 751 e 1440 px na escala 1. O critério foi a
ausência de violações graves ou críticas.

Em 21 aberturas adicionais, relacionei cada leitura ao caminho, à versão e
ao SHA-256 do arquivo interno. Conferi os 24 casos do título nas seis
janelas e nas duas condições de rolagem. As seis reduções de 1440 para 600
px e os quatro casos de 751 para 750 devolveram o teclado ao botão de
abertura. Nos 18 controles, o foco voltou à origem. Os testes de Busca e a
fonte Noto Sans Bold mantiveram os resultados do preparo. Repeti os 16
percursos com a própria janela do Electron em tela virtual na escala 1. Os
oito casos de redução e os oito controles passaram.

Repeti a troca de cópias entre os dois pacotes Debian públicos da v0.51.0
e da v0.52.0. Em ambos os sentidos, restaurei e mesclei o JSON em perfis
novos e vazios. Na v0.51.0, criei cinco grupos em milissegundos distintos.
Na v0.52.0, criei os cinco no mesmo milissegundo. Em cada teste, comparei
os vínculos e as marcas de dois projetos, uma seção e cinco tarefas no
banco e nas exportações. Após as cinco restaurações individuais pela API
em cada caso, conferi a hierarquia, a integridade do banco e os arquivos
originais.

Antes e depois de publicar, conferi mais uma vez as 33 mil datas de teste
no processo principal e no da janela do Debian da v0.52.0. O milissegundo
permaneceu intacto.

No perfil que passou pelos seis pacotes Debian públicos desde a v0.47.1,
finalizei em inglês e no fuso de Kiritimati a sessão pausada na v0.50.0. O
identificador, a duração de 1.356 ms e o dia registrado se mantiveram.
Conferi as 21 exportações desse percurso e nove perfis restaurados
separadamente, seis a partir da cópia completa e três a partir das
parciais. Os dados das sete tabelas da amostra, as dez referências
externas e as seis preferências coincidiram. As recuperações preservaram
os três anexos da cópia completa e os dois da parcial. A única cópia
prévia do esquema 25 correspondia ao perfil da v0.49.0.

Para simular uma ausência, a amostra da v0.47.1 apontava para um arquivo
inexistente. O original de 22 bytes ficou na pasta de anexos. Após a
revisão, conferi o conteúdo dele, os caminhos de cada perfil e os
metadados. Em memória, o verificador recusou o caminho de outro perfil com
os mesmos bytes, um tamanho incorreto e uma divergência de conteúdo.

Com o temporizador normal de 300 ms, o menu nativo acompanhou 120 trocas de
idioma em três perfis na tag e outras 120 depois da publicação. Conferi o
idioma gravado, o atributo da página, os textos do menu e a ausência de
avisos de atualização da bandeja.

O comando `npm run test:memory` mediu cinco aberturas por volume no Debian
publicado. A tabela apresenta medianas e os extremos do tempo de abertura.
O PSS distribui a memória compartilhada pelos processos. O RSS pode
contá-la várias vezes.

| Tarefas | Abertura (ms) | Mín. a máx. (ms) | PSS (KiB) | RSS (KiB) | PSS da janela (KiB) | Linhas | Elementos |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 10.000 | 1.193 | 1.139 a 1.292 | 445.849 | 746.008 | 205.876 | 200 | 9.390 |
| 25.000 | 1.410 | 1.381 a 1.417 | 542.600 | 842.256 | 240.163 | 200 | 9.390 |
| 50.000 | 1.794 | 1.782 a 1.819 | 627.949 | 926.992 | 272.421 | 200 | 9.390 |

Também comparei os dois Debians públicos pelo [protocolo do
E154](PLANO-INTERACOES.md#comparação-com-alternância-de-versões). Cada
volume usou a mesma massa nos dois aplicativos, com 4 mil tarefas na
Entrada e 200 linhas na tela. Conferi os bytes da massa, os totais e a
versão informada pelo aplicativo. Alternei a ordem em oito pares por
volume, sempre em perfis novos. As colunas de versão mostram as medianas.
Para a diferença, calculei a v0.52.0 menos a v0.51.0 dentro de cada par e
tomei a mediana.

| Tarefas | Medida | v0.51.0 | v0.52.0 | Diferença por par | Faixa das diferenças | Aumento em quantos pares |
|---:|---|---:|---:|---:|---:|---:|
| 10.000 | Abertura (ms) | 1.153 | 1.132 | −30,5 | −215 a +24 | 1 de 8 |
| 10.000 | PSS total (KiB) | 445.105,5 | 448.541 | +3.153 | −2.682 a +16.370 | 6 de 8 |
| 10.000 | PSS da janela (KiB) | 204.697 | 208.050 | +3.051,5 | −1.556 a +17.562 | 7 de 8 |
| 25.000 | Abertura (ms) | 1.438,5 | 1.431 | +18 | −57 a +61 | 5 de 8 |
| 25.000 | PSS total (KiB) | 545.421 | 543.614,5 | −1.513 | −7.622 a +23.090 | 3 de 8 |
| 25.000 | PSS da janela (KiB) | 239.300,5 | 239.479,5 | −188,5 | −2.685 a +23.197 | 3 de 8 |
| 50.000 | Abertura (ms) | 1.865,5 | 1.863,5 | −16,5 | −208 a +18 | 3 de 8 |
| 50.000 | PSS total (KiB) | 626.133,5 | 627.501,5 | +1.738 | −1.447 a +11.971 | 6 de 8 |
| 50.000 | PSS da janela (KiB) | 271.401 | 272.105,5 | −46,5 | −1.591 a +11.599 | 4 de 8 |

As diferenças medianas de abertura por par foram de −30,5 ms com 10 mil
tarefas, +18 ms com 25 mil e −16,5 ms com 50 mil. A versão mais rápida
variou. No mesmo conjunto, o PSS total mudou +3.153, −1.513 e +1.738 KiB,
respectivamente.

Com 10 mil tarefas, a janela da v0.52.0 consumiu mais memória em sete dos
oito pares. A diferença mediana foi de +3.051,5 KiB. Fiz oito novos pares
com esse volume, agora começando pela v0.52.0 e alternando a ordem.
Conferi a versão de cada aplicativo, o caminho do executável, o SHA-256
do `app.asar`, os bytes do JSON de entrada e os totais importados de
10 mil tarefas, 4 mil delas na Entrada. Registrei a memória 1,5 s, 8 s
e 16 s depois de ver a primeira tarefa. As leituras terminaram até 67 ms
depois de cada alvo. Mantive a janela ociosa até a última leitura, com
200 linhas e 9.390 elementos.

Em cada instante da nova série, o PSS da janela da v0.52.0 foi maior
em quatro dos oito pares. As diferenças medianas foram de +668,5, +618,5
e +654 KiB. Aos 16 s, a faixa foi de −12.873 a +14.816 KiB e a diferença
mediana de PSS total ficou em +758,5 KiB. A diferença de cerca de 3 MiB da
primeira série não se repetiu. Essas medições cobrem a abertura e os
primeiros segundos. Os [ensaios de uma hora](performance.md) compararam a
v0.50.0 com a v0.51.0.

#### Desempenho no Debian da v0.52.0

Rodei as quatro provas de desempenho antes e depois de publicar. Conferi o
SHA-256 do arquivo `app.asar` nas duas execuções. O quadro mostra as duas
maiores bases, sempre com 4 mil tarefas na Entrada e 200 linhas montadas.
Os tempos estão em milissegundos. Após soltar é parte do tempo de
arrastar. As linhas mostram duas execuções do mesmo pacote e ajudam a ver
quanto as medidas variam.

| Série | Tarefas | Geração | Importação | Primeira linha | Leitura pela API | Busca | Arrastar | Após soltar | Desfazer | Elementos |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Tag | 25.000 | 164 | 682 | 1.412 | 220 | 24 | 685 | 101 | 438 | 9.390 |
| Tag | 50.000 | 266 | 1.025 | 1.791 | 437 | 33 | 784 | 170 | 692 | 9.390 |
| Público | 25.000 | 161 | 691 | 1.408 | 232 | 18 | 748 | 115 | 464 | 9.390 |
| Público | 50.000 | 299 | 1.085 | 1.824 | 473 | 28 | 839 | 185 | 677 | 9.390 |

## Critérios de fechamento

Cada versão repete a bateria, o preparo e as conferências de distribuição
quando autorizada. Separar implementação, validação automatizada, aceite
manual e publicação. A [matriz manual](manual-test-matrix.md) deve incluir
a atualização no Windows 11, alertas de backup, anexos, bandeja, atalhos,
suspensão e dois monitores. Testes físicos, certificados do M8 e revisão
da conta do M10 continuam separados da entrega de produto.

## Todolist

- [x] **D6** — Base, inventário e revisão do plano
  - [x] Comparar a main e a versão publicada. Reproduzir o falso sucesso em memória.
  - [x] Fechar a linha de base e reconferir as decisões com revisão independente.
- [x] **E156** — Escrita, cópia parcial e agenda
  - [x] Provar a falha no pacote anterior e testar rotação e recuperação.
  - [x] Rever o diff e confirmar a bateria.
  - 6.895 testes de unidade e banco, 1.050 cenários de interface e três de desempenho. [Bateria completa](PLANO.md#progresso-da-execução-atualizado-a-cada-etapa).
- [x] **E157** — Avisos de restauração e mesclagem
  - [x] Distinguir anexo ausente, duplicata, coluna ignorada e cópia prévia.
  - [x] Rever o diff e confirmar a bateria.
  - 6.965 testes de unidade e banco, 1.064 cenários de interface e três de desempenho. [Bateria completa](PLANO.md#progresso-da-execução-atualizado-a-cada-etapa).
- [x] **E157b** — Proteger as exportações manuais na rotação
  - [x] Reproduzir o risco do nome reservado na interface e na CLI.
  - [x] Reconferir os nomes equivalentes e a bateria completa.
  - 7.005 testes de unidade e banco, 1.066 cenários de interface e três de desempenho. [Bateria completa](PLANO.md#progresso-da-execução-atualizado-a-cada-etapa).
- [x] **E157c** — Foco no submenu já aberto
  - [x] Reproduzir no pacote anterior e conferir mouse e teclado na correção.
  - [x] Reconferir as provas do E149 e a bateria completa.
  - 7.005 testes de unidade e banco, 1.068 cenários de interface e três de desempenho. [Bateria completa](PLANO.md#progresso-da-execução-atualizado-a-cada-etapa).
- [x] **Preparo da v0.47.1** — Notas, links, capturas, matriz, pacote e bateria.
  - 7.005 testes de unidade e banco, 1.068 cenários de interface e três de desempenho. [Bateria completa](PLANO.md#progresso-da-execução-atualizado-a-cada-etapa).
- [x] **R47.1** — CI, publicação, conferência e registro dos resumos.
  - [x] Conferir os quatro testes do PR, o merge, a tag e os dois Builds.
  - [x] Conferir os 12 anexos da publicação e registrar os 11 SHA-256.
  - [x] Repetir as provas no Debian e comparar os dois pacotes públicos.
- [x] **v0.48.0** — E158, simulação isolada. E159, confirmação e conferência.
  - [x] Base da v0.48.0, desenho e bateria.
  - [x] E158, simulação isolada, contraprovas, revisão e bateria.
  - [x] E159, confirmação na janela de origem, contraprovas, revisão e bateria.
  - [x] Preparo da v0.48.0, empacotamento, revisão e bateria.
  - [x] R48, CI, publicação, conferência pública e registro dos resumos.
- [x] **v0.49.0** — E160, cálculo. E161, resumo e navegação.
  - [x] Base da v0.49.0, desenho e bateria.
  - [x] E160, cálculo de carga, contraprovas, revisão e bateria.
  - [x] E161, resumo e navegação, contraprovas, revisão e bateria.
  - [x] Preparo da v0.49.0, empacotamento, revisão e bateria.
  - [x] R49, CI, publicação, conferência pública e registro dos resumos.
- [x] **v0.50.0** — E162, persistência. E163, controles e relatório.
  - [x] Base da v0.50.0, desenho e bateria.
  - [x] E162, persistência das sessões, contraprovas, revisão e bateria.
  - [x] E163, controles e relatório, contraprovas, revisão e bateria.
  - [x] Preparo da v0.50.0, empacotamento, revisão e bateria.
  - [x] R50, CI, publicação, conferência pública e registro dos resumos.
- [x] **v0.51.0** — E164, carga de 50 mil. E165, ensaio de uso prolongado. E165b, memória da bandeja. E165c, Favoritos no Linux. E165d, acionamento da bandeja no teste. E165e, leitura da janela após fechar.
  - [x] Base da v0.51.0, desenho e bateria.
  - [x] E164, carga de 50 mil, contraprovas, revisão e bateria.
  - [x] E165, uso prolongado, contraprovas, revisão e bateria.
  - [x] E165b, retenção de tarefas no menu da bandeja, revisão e bateria.
  - [x] E165c, Favoritos no Linux, contraprovas, revisão e bateria.
  - [x] E165d, acionamento da bandeja no teste, contraprovas, revisão e bateria.
  - [x] E165e, leitura da janela após fechar, contraprovas, revisão e bateria.
  - [x] Preparo da v0.51.0, empacotamento, revisão e bateria.
  - [x] R51, CI, publicação, conferência pública e registro dos resumos.
- [x] **v0.52.0** — E166, referência. E167, ajustes comprovados e matriz final. E167b, independência dos arquivamentos. E167c, foco ao escolher um comando do menu.
  - [x] Base da v0.52.0, desenho e bateria.
  - [x] E166, medições anônimas, contraprovas, revisão e bateria.
  - [x] E167, ajustes comprovados e matriz final, contraprovas, revisão e bateria.
  - [x] E167b, arquivamentos no mesmo milissegundo, contraprovas, revisão e bateria.
  - [x] E167c, foco ao escolher um comando do menu, contraprovas, revisão e bateria.
  - [x] Preparo da v0.52.0, empacotamento, revisão e bateria.
  - [x] R52, CI, publicação, conferência pública e registro dos resumos.
