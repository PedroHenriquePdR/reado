# Desenvolvimento do ReaDo

Como preparar uma máquina, as convenções do projeto, as armadilhas já
conhecidas e o roteiro de publicação. O plano das próximas versões está em
[PLANO.md](PLANO.md); o acompanhamento por marco, em [MILESTONES.md](MILESTONES.md).

## Preparar uma máquina nova

Tudo o que o projeto precisa está no GitHub: código, testes, fixtures, scripts,
ícones, CI e documentação. Nada do repositório depende de arquivo local.

1. **Ferramentas:** Git, Node.js 24.11 ou posterior da série 24 com npm 11+ e o
   [GitHub CLI](https://cli.github.com/) (`gh`), que só é necessário para PRs e releases.
   O CI usa a série 24. O analisador de traduções do `@babel/parser` 8.1.7
   exige `^22.18.0 || >=24.11.0`. O Node.js 22.23.4 também passou pela
   bateria local de desenvolvimento.
2. **Clonar:**
   ```bash
   git clone git@github.com:PedroHenriquePdR/reado.git   # SSH (chave cadastrada no GitHub)
   # ou: git clone https://github.com/PedroHenriquePdR/reado.git
   cd reado
   npm ci        # instala exatamente o package-lock; o postinstall recompila o better-sqlite3 para o Electron
   ```
3. **Login no GitHub** (para PRs e releases): `gh auth login --web`. Não use token
   colado em arquivo ou em chat.
4. **Linux ou WSL, para o E2E e o app empacotado:**
   ```bash
   sudo apt install libasound2t64 libgbm1 libnss3   # sem elas o Electron não abre
   # sem tela (servidor/CI): sudo apt install xvfb e rode com xvfb-run -a
   ```
5. **Conferir:** `npm run typecheck && npm test` deve passar inteiro (≈ 2.085 testes
   em 5 fusos horários).

No Windows nativo, `npm ci`, `npm test` e `npm run package:win` funcionam (o CI
roda os testes de unidade e de banco no Windows). O E2E roda no Linux, sobre o
app empacotado em `release/linux-unpacked`. No Windows, o CI roda o subconjunto
marcado com `@windows` nas tags de release; para rodá-lo à mão, dispare o
workflow Build com a opção `e2e_windows`, ou, numa máquina Windows, aponte
`REA_E2E_EXECUTABLE` para `release\win-unpacked\ReaDo.exe` e rode
`npx playwright test --grep @windows`.

**Seus dados do ReaDo** (tarefas, projetos) não estão no Git: ficam na pasta de
dados do app em cada computador. Para levar, use **Preferências → Backups →
Exportar** numa máquina e **Importar** (ou **Mesclar**) na outra.

## Comandos

| Comando | O que faz |
|---|---|
| `npm run dev` | app em modo de desenvolvimento |
| `npm run typecheck` | TypeScript do main, do renderer e do E2E |
| `npm test` | Vitest: unidade e banco (SQLite real em memória), em 5 fusos |
| `npm run check:i18n` | catraca de textos fixos fora do catálogo |
| `npm run audit:offline` | confere que só o updater acessa a rede |
| `npm run package:linux` | AppImage, `.deb` e `release/linux-unpacked` |
| `npm run test:e2e` | Playwright no app empacotado (inclui axe nos dois temas) |
| `npm run test:perf` | limites com 10 mil tarefas e Painel de 2 mil cartões, busca, reordenação e desfazer com 25 mil e 50 mil tarefas |
| `npm run test:memory` | Linux, cinco aberturas por base de 10 mil, 25 mil e 50 mil tarefas e memória dos processos |
| `npm run test:endurance` | Linux, cinco minutos de aquecimento e uma hora de uso com 25 mil tarefas |
| `npm run screenshots` | regera `docs/screenshots` a partir do app empacotado |

**Bateria antes de cada commit de etapa:** `typecheck`, `test`, `check:i18n`,
`audit:offline`, `package:linux` e `test:e2e`, tudo verde.

## Convenções

- **Uma etapa do plano = um commit** na branch da release (`release/vX.Y.Z`),
  com uma entrada no `CHANGELOG.md` na seção “Não publicado”. Mensagem no
  estilo `feat: opções de visão … (E17)`.
- **Mesclar, criar tag e publicar só com o OK do mantenedor.**
- **Migrações** (`src/main/db/database.ts`) só aditivas e só no fim da lista;
  `LATEST_SCHEMA_VERSION = migrations.length`. Toda coluna, tabela ou setting
  nova segue o checklist de propagação do [PLANO.md](PLANO.md#regras-de-execução)
  (schema, mapper, upsert do desfazer, normalizers de payload antigo, tipos e
  zod, fixtures, factories e teste de migração). A migração 23 acrescentou a hora civil
  da tarefa. O IPC recebe e devolve o instante ISO correspondente no fuso
  local. O histórico e o backup conservam também o instante bruto.
  A migração 24 guarda as subtarefas recolhidas e mantém os vínculos de
  origem. A 25 registra localmente os anexos retirados de comentários.
  A tabela `attachment_retention` contém caminhos privados e fica fora do
  backup. Ela sobrevive à restauração. A limpeza só roda depois do commit
  da poda do histórico. A migração 26 acrescenta `focus_sessions`
  e os índices de tarefa, conclusão e sessão aberta. O histórico preserva
  o tempo ao desfazer e refazer uma conclusão. Só o processo principal
  altera o relógio, inclusive durante a suspensão e na saída. Importar
  encerra as sessões do arquivo. Mesclar preserva a sessão local em curso.
  A próxima versão livre é a 27.
- **Lógica nova em funções puras** (`src/shared/`, `src/renderer/src/lib/`): o
  Vitest roda sem DOM. A interface é provada pelo E2E.
- **Textos de interface** nascem nos dois catálogos, `src/shared/i18n/pt-BR.ts`
  e `en.ts`, desde a v0.9.0 (E27c2). Um teste falha se o `en` não tiver uma
  chave do pt-BR ou se os `{parâmetros}` forem diferentes.
  - No React, use `useT()`. Fora dele (formatadores, seletores), use `uiT()` e
    `intlLocale()` de `src/renderer/src/lib/locale.ts`. Nunca escreva
    `'pt-BR'` fixo num `Intl`.
  - No main, use `mainT()`. Antes de o banco abrir, use `bootT()`.
  - Plural: `{ one, other }` com `{count}`, nunca "(s)".
  - A catraca `node scripts/check-i18n.mjs` não deixa o número de textos fixos
    subir; ao migrar, rode com `--update` para baixá-la.
- **Desfazer:** toda escrita passa por `logChange`/`mutation()`; ação nova entra
  em `src/shared/history-actions.ts` e nos normalizers de
  `src/main/history-payload.ts` (que aceitam payloads antigos).
- **Cores:** fonte única em `src/shared/palette.ts`. Componentes usam
  `colorVar()`, `PRIORITY_COLORS` e os tokens `--color-*`, `--priority-*`,
  `--date-*` de `global.css`; nunca hex fixo.
- **Testes de banco com hora:** use `localIso()` de `src/shared/testing/clock`
  (UTC quebra nos fusos de Tóquio e Kiritimati). Fábricas em
  `src/shared/testing/factories.ts`.
- **Backups de teste:** monte com o `BackupBuilder` de
  `src/shared/testing/backup-builder.ts` (formato 2 por padrão; `{ format: 1 }`
  para um backup de antes da v0.4.0). Migração nova que mude colunas exige
  atualizar o builder: o teste `backup-builder.db.test.ts` compara as colunas
  com o esquema real.
- **E2E:** use os helpers de `e2e/helpers.ts` (`openPanel`, `openTaskMenu`,
  `schedule`, `expectToast`, `openPreferences(page, 'Seção')`,
  `launchApp(perfil, { language: 'en' })`). Teste que deve rodar também no
  Windows leva `{ tag: '@windows' }`.
  - Calcule datas e horas com `todayInAppZone()` e `dayInAppZone()` ou leia-as
    na página. Nunca use `new Date()` do processo do Playwright para isso.
  - O app abre em Hoje (a página inicial), e o `launchApp` clica na Caixa de
    entrada. Use `keepStartPage: true` para ficar em Hoje.
  - `env` passa variáveis ao app, por exemplo `XDG_CONFIG_HOME` no perfil.
    Nunca deixe um teste gravar no `~/.config` real.

## Armadilhas conhecidas

- **`node_modules` precisa ser uma pasta de verdade** para empacotar: com
  symlink, o app empacotado abre sem janela.
- **dnd-kit ignora cliques por 50 ms depois de um arraste:** no E2E, espere
  150 ms antes de clicar.
- **No WSLg** o deslocamento horizontal de um arraste não bate com os pixels do
  Playwright: teste o nível pelo limite (pai recolhido), não por px exatos.
- **`gh pr edit` falha** (Projects classic desativado no GitHub): troque base ou
  corpo com `gh api -X PATCH repos/PedroHenriquePdR/reado/pulls/N -f base=main -F body=@arquivo.md`.
- **`gh pr merge --match-head-commit`** exige o SHA completo.
- **O primeiro `.deb`** baixa o `fpm` (precisa de rede).
- **Aceleradores de menu × teclas no renderer:** no Linux e no Windows, o
  acelerador do menu consome a tecla antes da página, e as teclas do Playwright
  nunca disparam aceleradores nativos. Tecla que precisa de teste fica no
  renderer, e o menu mostra o atalho com `registerAccelerator: false` (E51d).
- **Atalho global registrado captura a tecla no sistema inteiro**, inclusive
  na própria janela. Para gravar um atalho, pause os globais
  (`desktop:pause-shortcuts`, E27a).
- **Esc dentro de um diálogo:** registre uma camada (`useLayer`) para o
  elemento que precisa do Esc; senão, a camada de baixo fecha o diálogo
  inteiro (E27a).
- No **macOS**, o build do CI às vezes falha por binding opcional não baixado;
  rodar o job de novo resolve.

## Medir a memória no Linux

Depois de empacotar, use a mesma tela virtual dos testes de interface.

```bash
env -u WAYLAND_DISPLAY -u XDG_SESSION_TYPE TZ=America/Sao_Paulo xvfb-run -a -s "-screen 0 1440x900x24" npm run test:memory
```

O ensaio opcional cria cinco perfis sintéticos para cada volume.
São 10 mil, 25 mil e 50 mil tarefas, sempre com 4 mil na Entrada.
A base das datas é o dia seguinte. A mediana é calculada por campo
em cada série. `open` mede em ms desde o início da execução até
aparecer a primeira tarefa, incluindo o clique de Hoje para a
Entrada. `pss` e `rss` somam os processos do app em KiB. `renderer`
é a parcela de PSS do processo da janela. A leitura usa `/proc` depois
de 1,5 s com a primeira tarefa visível. O teste confere 200 linhas
montadas, o pacote e a versão. Confere o total pela API após a coleta.
Repita comparações na mesma máquina, sob carga semelhante.

## Acompanhar uma hora de uso no Linux

Use o pacote Linux com `/proc` acessível, na mesma máquina e sem outras
baterias locais concorrentes. Reserve mais de 65 minutos. O limite de 80
minutos inclui preparar o perfil, reiniciar e conferir a persistência.

```bash
env -u WAYLAND_DISPLAY -u XDG_SESSION_TYPE TZ=America/Sao_Paulo xvfb-run -a -s "-screen 0 1440x900x24" npm run test:endurance
```

Cada execução cria um perfil temporário exclusivo. A massa é sintética.
O teste confere a versão do pacote, gera um registro JSON por amostra com
o prefixo `[endurance]` e usa um processo de teste, sem repetir falhas.
A bateria normal de interface e o CI ficam fora desse ensaio longo.

Para comparar duas versões, use o mesmo código de teste nas quatro
execuções e alterne a ordem A, B, B, A. Defina `REA_E2E_EXECUTABLE` com
o caminho absoluto do executável de cada pacote e `READO_BENCH_VERSION`
com a versão correspondente sem o prefixo v. Fixe `READO_BENCH_DAY`
no mesmo dia civil em formato AAAA-MM-DD para gerar a massa e confira o
mesmo SHA-256 em todas as saídas. A data real de cada coleta permanece no
registro. Compare as medianas e a dispersão dentro de cada fase, separando
aquecimento, atividade e repouso. O [relatório](performance.md) explica
as medidas e os limites da comparação.

### Favoritos no painel do Linux

Com uma bandeja disponível e um perfil de teste, marque dois projetos
como favoritos. Abra cada um pelo menu da bandeja. Edite o título de
uma tarefa de hoje e repita os cliques. Verifique a ordem depois de
reorganizar os projetos e o destino depois de substituir um deles por
outro com o mesmo nome. Desmarque ambos, confira a opção desabilitada e
mude o idioma da interface. Registre o ambiente gráfico, a integração
com a bandeja e o resultado. Os testes em tela virtual acionam os itens
pelo Electron e deixam essa integração para a conferência manual.

## Conferir os pacotes e a atualização no Windows

O `npm test` começa com 22 verificações. O leitor de binários do SQLite
tem oito, o perfil de ensaio tem dez e a conferência do Registro tem
quatro. Em seguida, o Vitest roda nos cinco fusos. O primeiro grupo lê
os cabeçalhos de ELF, PE e Mach-O em x64 e arm64 na instalação de
desenvolvimento. Essa instalação conserva as variantes da dependência.

No empacotamento, as regras em `electron-builder.yml` escolhem o
sistema de destino e a arquitetura. O executável Linux usa glibc.
Em cada plataforma, mantenha as inclusões na mesma lista da exclusão.
Uma lista só com a exclusão pode incluir todo o projeto. O gancho
`afterPack` em `scripts/check-sqlite.mjs` confere a versão, as raízes
`out`, `node_modules` e `package.json` e as entradas do programa. Também
exige um único módulo nativo, confere o arquivo em `app.asar.unpacked`,
sua arquitetura, tamanho e SHA-256. Para repetir a conferência depois
de empacotar, use `node scripts/check-sqlite.mjs` no sistema de destino.
Os testes do pacote executam o programa e abrem o banco.

### Ensaio descartável da v0.51.0 para a v0.52.0

Este ensaio usa o par acima, autorizado em [U28](PLANO-CONFIABILIDADE.md)
apenas nos ambientes Windows descartáveis hospedados pelo GitHub. As provas
anteriores constam do [E144](PLANO-FIDELIDADE.md) e do [E155](PLANO-INTERACOES.md).
O CI da branch e do PR e o Build da tag usam o instalador completo
gerado na própria execução. A etapa verifica o SHA-256 da versão
anterior com a lista publicada e o SHA-512 da atual com `latest.yml`.
Em uma pasta nova sob
`%RUNNER_TEMP%\reado-e144`, instala a primeira versão em `app`,
importa o JSON sintético em `perfil`, exporta a base e instala a
atualização sobre a mesma pasta. Confere a versão em cada exportação,
compara o ASAR com a saída do empacotamento e verifica se projetos,
seções, tarefas, vínculos com etiquetas, etiquetas e comentários se
mantêm na segunda exportação.
A primeira precisa conter uma tarefa com seção, projeto, subtarefa,
comentário e etiqueta vinculada.

O parâmetro `/D` do NSIS fixa o destino da nova instalação. Para remover
a anterior, o instalador consulta o Registro. A prova usa o PowerShell
x64 para ler as chaves do aplicativo e da desinstalação. Na primeira
etapa, ambas precisam estar ausentes para o usuário e a máquina. Antes
de atualizar e ao final, a pasta, o comando de desinstalação, o atalho
e a versão precisam ser os do ensaio por usuário. Uma instalação para
todos os usuários interrompe o teste. As quatro provas de
`scripts/check-windows-registration.test.mjs` usam dados sintéticos
em memória e rodam nos três sistemas.

Os dois instaladores passam pela verificação do pacote e do módulo nativo
do SQLite. Depois de cada exportação, a prova abre o banco daquele perfil
em modo de leitura e compara a saída da CLI com os dados de seis
tabelas comuns às versões. A base de ensaio precisa ter um projeto, duas seções, sete
tarefas, dois vínculos de etiquetas, duas etiquetas e um comentário.
A prova confere o esquema de cada versão, a integridade e as chaves
estrangeiras. A v0.49.0 usa o esquema 25. A partir da v0.50.0, o esquema
26 acrescenta a tabela de sessões de foco e o índice parcial que reserva
uma vaga por perfil. Na atualização de 25 para 26, a prova abre a cópia em
`pre-migration` e confere os dados da versão anterior. Se os dois lados
usam o esquema 26, compara também uma sessão encerrada de um minuto.
Os dez testes de `scripts/check-windows-profile.test.mjs`
rodam no início de `npm test` em todos os sistemas. Usam uma base em
memória, inclusive nos cenários de exportação incorreta ou vínculo ausente.

O ensaio usa o modo silencioso do instalador. Os controles visuais,
as notificações e o fluxo do atualizador em uma máquina de uso
cotidiano continuam na matriz manual M7. As regras de publicação
e de assinatura permanecem as mesmas.

## Publicar uma versão

1. **Na branch da release:**
   - `npm version X.Y.Z --no-git-tag-version`;
   - no `CHANGELOG.md`, troque “Não publicado” por `## [X.Y.Z] — AAAA-MM-DD`;
   - escreva `docs/release-notes-vX.Y.Z.md`, terminando com a seção
     `## Checksums SHA-256` e a linha “Preenchidos com os artefatos do CI da tag `vX.Y.Z`.”;
   - atualize os downloads do `README.md`, o `docs/MILESTONES.md` e a
     `docs/manual-test-matrix.md`;
   - se a interface mudou, rode `npm run screenshots`.
2. **Bateria completa verde**, PR com o CI verde e, com o OK, mesclar na `main`.
3. **Tag** no commit da `main`:
   ```bash
   git tag -a vX.Y.Z -m "ReaDo vX.Y.Z" && git push origin vX.Y.Z
   ```
   O workflow **Build** roda nos 3 sistemas.
4. **Publicar:** `scripts/publish-release.sh X.Y.Z` (acha o Build da tag, confere
   o sucesso, baixa os artefatos, gera o `SHA256SUMS`, preenche as notas e cria
   a release). Use `--dry-run` para conferir antes.
5. **Conferir** o que ficou no GitHub e registrar os checksums:
   ```bash
   gh release download vX.Y.Z -D /tmp/reado-vX.Y.Z && (cd /tmp/reado-vX.Y.Z && sha256sum -c SHA256SUMS-vX.Y.Z.txt)
   git add docs/SHA256SUMS-vX.Y.Z.txt && git commit -m "docs: publish vX.Y.Z checksums"
   ```
6. **M7:** instalar no Windows por cima da versão anterior e registrar o
   resultado em `docs/manual-test-matrix.md`.

## Onde está o quê

| Pasta | Conteúdo |
|---|---|
| `src/main/` | processo principal: banco (`db/`), IPC (`ipc/`), desfazer (`history*.ts`), lembretes, updater, rede, logger; puros e testados: menu (`app-menu.ts`), bandeja (`tray-menu.ts`), atalhos globais (`shortcuts.ts`), autostart (`autostart.ts`) |
| `src/preload/` | ponte tipada entre renderer e main |
| `src/renderer/src/` | React: `components/`, `lib/` (lógica pura da UI), `store/` (Zustand), `styles/` |
| `src/shared/` | lógica pura comum: datas, parser, recorrência, filtros, paleta, árvore de projetos, i18n, tipos da API |
| `e2e/` | Playwright no app empacotado, helpers e fixtures (desempenho, mescla, backups antigos) |
| `scripts/` | auditoria offline, catraca de i18n, capturas, publicação e sondas de medição do Todoist (`scripts/sondas/`) |
| `fixtures/` | amostras de importação do Todoist |
| `build/` | ícones do app |
| `docs/` | plano, marcos, notas de release, checksums, auditoria, desempenho, testes manuais |
