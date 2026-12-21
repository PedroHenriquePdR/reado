<p align="center">
  <img src="build/icon.png" width="96" height="96" alt="ReaDo" />
</p>

<h1 align="center">ReaDo</h1>

<p align="center">
  Um clone local-first do Todoist para desktop.<br />
  <strong>Electron + React + TypeScript + SQLite</strong>, sem conta, sem nuvem e sem telemetria.
</p>

<p align="center">
  <a href="https://github.com/PedroHenriquePdR/reado/releases/tag/v0.52.0">
    <img src="https://img.shields.io/github/v/release/PedroHenriquePdR/reado?label=release&color=dc4c3e" alt="Release" />
  </a>
  <a href="https://github.com/PedroHenriquePdR/reado/actions/workflows/build.yml">
    <img src="https://github.com/PedroHenriquePdR/reado/actions/workflows/build.yml/badge.svg" alt="Build" />
  </a>
  <img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="MIT" />
  <img src="https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-lightgrey.svg" alt="Plataformas" />
</p>

<p align="center">
  <img src="docs/screenshots/01-inbox.png" width="900" alt="Caixa de entrada do ReaDo" />
</p>

## Download — v0.52.0

**Antes de atualizar da v0.49.0 ou de uma versão anterior**, exporte
um backup completo em **Configurações → Backups**. Confira os avisos de
anexos e guarde o JSON em separado. Até a v0.47.0, um anexo podia faltar
sem aviso. Se você usa uma dessas versões, confira também os arquivos.
O esquema 26 guarda as sessões de foco. A v0.49.0 recusa o banco
atualizado e os backups desse esquema.
A cópia em `pre-migration` contém referências aos anexos e pode faltar se
houver falha na gravação.

| Plataforma | Arquivo |
|---|---|
| Windows x64 | [`ReaDo-0.52.0-x64.exe`](https://github.com/PedroHenriquePdR/reado/releases/download/v0.52.0/ReaDo-0.52.0-x64.exe) |
| macOS arm64 | [`ReaDo-0.52.0-arm64.dmg`](https://github.com/PedroHenriquePdR/reado/releases/download/v0.52.0/ReaDo-0.52.0-arm64.dmg) |
| Linux x86_64 | [`ReaDo-0.52.0-x86_64.AppImage`](https://github.com/PedroHenriquePdR/reado/releases/download/v0.52.0/ReaDo-0.52.0-x86_64.AppImage) |
| Ubuntu/Debian amd64 | [`ReaDo-0.52.0-amd64.deb`](https://github.com/PedroHenriquePdR/reado/releases/download/v0.52.0/ReaDo-0.52.0-amd64.deb) |

[Release completa](https://github.com/PedroHenriquePdR/reado/releases/tag/v0.52.0) · [Checksums](https://github.com/PedroHenriquePdR/reado/releases/download/v0.52.0/SHA256SUMS-v0.52.0.txt) · [Changelog](CHANGELOG.md)

No Ubuntu, use `sudo apt install ./ReaDo-0.52.0-amd64.deb` para instalar o ReaDo e suas dependências. Abra o ReaDo pelo menu de aplicativos.

> Os instaladores ainda não são assinados/notarizados; Windows SmartScreen e macOS Gatekeeper podem exibir avisos. Isso será tratado no M8.

## Por que ReaDo?

O ReaDo recria a experiência do Todoist desktop sem transformar seus dados em serviços de terceiros:

- **Local-first:** cada instalação tem seu próprio banco SQLite.
- **Offline por padrão:** sem login, sync, telemetria ou chamadas de rede em segundo plano.
- **Seus dados são seus.** Exporte, importe ou mescle backups JSON locais. Se faltar um anexo, o ReaDo avisa.
- **Multiplataforma:** Windows, macOS e Linux a partir do mesmo código.

## Telas

| Caixa de entrada | Hoje |
|:---:|:---:|
| ![Caixa de entrada](docs/screenshots/01-inbox.png) | ![Hoje](docs/screenshots/02-today.png) |

| Quadro por seções | Detalhe da tarefa |
|:---:|:---:|
| ![Board](docs/screenshots/03-board.png) | ![Detalhe](docs/screenshots/04-task-detail.png) |

| Produtividade | Calendário |
|:---:|:---:|
| ![Produtividade](docs/screenshots/05-productivity.png) | ![Calendário](docs/screenshots/06-calendar.png) |

| Atualizações | Quick add |
|:---:|:---:|
| ![Atualizações](docs/screenshots/07-updates.png) | ![Quick add](docs/screenshots/08-quick-add.png) |

## Funcionalidades

### Tarefas

- Caixa de entrada, Hoje, Em breve e visões por projeto ou etiqueta. Em breve carrega mais dias ao rolar. O mês e as setas da semana passam para o cabeçalho.
- Subtarefas até 5 níveis, com recuar/promover (`Ctrl+]`/`Ctrl+[`), arrastar para mudar o nível e recolher.
- Descrição, prioridades, vencimento com seletor de data, recorrência com editor e prévia, e lembretes.
- Menu da tarefa (clique direito ou `Shift+F10`): agendar, mover, duplicar, copiar link, adicionar acima/abaixo.
- “Adicionar tarefa” em linguagem natural: `Pagar boleto dia 15 p1 @casa`, `Academia toda segunda e quarta às 7h`.
- Nos Detalhes, edite título e descrição juntos. Um único **Desfazer** recupera os dois.
- Comentários com anexos locais. Ao mudar de tarefa com um comentário pendente, você pode voltar à edição.
- Conclusão, reabertura e avanço automático de tarefas recorrentes; desfazer e refazer de tudo isso.

### Organização

- Projetos, seções, favoritos e cores.
- Drag & drop de tarefas, projetos, seções e etiquetas.
- Lista, Painel, Calendário mensal ou semanal e Tabela com páginas de 200 linhas.
- Na Tabela, clique em Data ou Prazo na linha para editar. Use o cabeçalho para ordenar e arraste o separador para ajustar a largura.
- No Painel, clique no cartão para abrir os detalhes, na data para reagendar ou em **Mais ações** para abrir o menu.
- Arraste os cartões de Hoje e de Em breve para ordenar o dia sem mudar a ordem do projeto.
- Filtros com palavras em português ou inglês (`hoje & @trabalho`, `p1`, `atrasadas`, `próximos 7 dias`, `esta semana`) e avisos para consultas com erro.
- Use **Reagendar** no grupo de tarefas atrasadas para escolher uma nova data para todas.
- No Calendário semanal, arraste entre Sem data, O dia todo e a grade de horas. Quando o espaço para os dias é pequeno, Sem data aparece em cima da grade. Passe o ponteiro sobre a tarefa para ver o título e o horário completos.
- Na semana, tarefas simultâneas aparecem lado a lado. Para manter o horário ao mudar de dia, arraste na horizontal. Para ajustar a duração pelo teclado, leve o foco à borda inferior com Tab e use as setas. Enter confirma e Esc cancela.
- Selecione tarefas com `X` ou Espaço. Use `Shift+↑` ou `Shift+↓` para ampliar a seleção. A tecla de vírgula leva o foco ao botão Data. A barra também permite mover, etiquetar ou excluir as tarefas.
- Em **Mais ações** estão as prioridades, o prazo, a conclusão ou reabertura, o adiamento, o arquivamento e a opção de selecionar tudo. Use Esc para voltar à tarefa. Na janela estreita os ícones mantêm seus nomes e a contagem fica visível.
- A janela principal vai até 600 × 480. Até 750 px de largura, a barra lateral abre sobre a lista e os campos da tarefa ficam abaixo da descrição. Até 660 px, o cabeçalho de Configurações tem um botão para trocar de seção.
- Busca global e paleta de comandos com navegação por teclado e ações da tarefa em foco. Use as setas para percorrer os resultados, Enter para escolher, Limpar para outra busca e Esc para fechar.

### Voltar ao teclado depois de redimensionar a janela

Para fechar **Buscar** ou **Adicionar tarefa**, pressione Esc. Se você
abriu a caixa pela barra lateral e ela se recolheu ao reduzir a janela,
o foco vai para **Abrir a barra lateral**. Pressione Enter para reabri-la.
Se o controle de origem continuar disponível, o foco volta a ele.

### Restaurar itens em Arquivados

Restaurar um projeto também restaura as tarefas arquivadas com ele.
Se você arquivou uma delas em outra ação, ela permanece em **Arquivados**.
O mesmo vale para seções e subtarefas. Em dados anteriores à v0.52.0,
duas ações no mesmo milissegundo podem ter a mesma marca. Confira o
resultado ao restaurar esses grupos antigos.

### Como conferir a carga de um dia

Em Hoje, Em breve ou no Calendário, abra **Carga do dia** no alto da tela.
Duas tarefas de dez minutos às 9h e às 9h05 somam 20 minutos de previsão.
Elas ocupam 15 minutos e coincidem durante cinco. Abra uma tarefa na lista
de conflitos para consultar os detalhes. Esc devolve o foco ao resumo.

- A previsão inclui estimativas sem horário e considera os filtros mesmo
  antes de mostrar mais tarefas. Durações em dias aparecem separadas.
- Os blocos que atravessam a meia-noite são divididos entre os dias.
- Na Lista de Em breve, o resumo acompanha a data visível. No Painel e
  na Tabela, vale a data de hoje. No Calendário, vale o dia em foco e a
  opção de mostrar ocorrências futuras. As projeções de séries por hora
  ficam sem minutos atribuídos.

### Produtividade

- Karma, sequência, conclusões dos últimos 7 dias (cada conclusão de uma recorrente conta) e gráfico de 7 dias.
- Histórico de conclusões dos últimos 30 dias.
- Templates de projeto reutilizáveis.

### Como registrar o tempo de foco

Abra uma tarefa e escolha **Iniciar foco**. A barra lateral mostra a
sessão atual. Para voltar aos detalhes, selecione a sessão na barra.
Com o foco do teclado na linha da tarefa, use `Ctrl+Shift+P` para abrir
a paleta de comandos.

- **Pausar foco** interrompe a contagem e mantém a sessão. Para trabalhar
  em outra tarefa, escolha **Encerrar foco**. As janelas usam a mesma sessão.
- Em **Produtividade → Tempo de foco**, compare o previsto e o realizado
  hoje, nos últimos sete ou 30 dias ou em todo o histórico. Cada ocorrência
  usa a previsão da primeira sessão. O tempo conta no dia trabalhado.
- Concluir encerra a sessão da tarefa. Desfazer a conclusão mantém o
  tempo registrado. Suspender o computador pausa a sessão. Se o aplicativo
  fechar de forma inesperada, ele recupera a última medição salva em
  pausa. O trecho desde a última gravação pode se perder.

### Desktop

- Interface em português ou inglês (Preferências → Geral → Idioma, ou seguir o sistema), inclusive menus, bandeja, diálogos e datas.
- Menu da aplicação também no Linux e no Windows (Arquivo, Editar, Exibir, Janela e Ajuda), zoom com `Ctrl+=`/`Ctrl+-`/`Ctrl+0` (guardado), imprimir a visão (`Ctrl+P`), voltar e avançar entre visões (`Alt+←`/`Alt+→`) e manter a janela no topo (`Ctrl+F11`), como no Todoist.
- Bandeja como a do Todoist: abrir, adicionar tarefa, as tarefas de hoje e atrasadas (com a prioridade), navegação, favoritos, preferências, “Manter na bandeja” e sair.
- Iniciar com o sistema também no Linux (arquivo em `~/.config/autostart`) e “Iniciar minimizado” (só na bandeja), nos três sistemas.
- Tray, “ficar na bandeja”, badge (no Windows, o selo no ícone da barra de tarefas) e deep links `reado://`: visões (`today`, `inbox`, `upcoming`, `productivity`, `completed`, `archive`, `activity`), itens (`task/<id>`, `project/<id>`, `section/<id>`, `label/<id>`, `filter/<id>`), `search?query=`, `preferences` e `quick-add` (aceita `content`, `description`, `date` e `priority`, como o `openquickadd` do Todoist).
- Quick add global com `Ctrl+Space` em janela própria (ou `Ctrl+Shift+Space`, se o primeiro estiver ocupado). Em Preferências → Desktop dá para gravar outro atalho e um atalho para mostrar ou ocultar o ReaDo, como no Todoist.
- Na Lista, no Painel e na Tabela, Enter abre a tarefa em foco e `Ctrl+Enter` a conclui. Use `1` a `4` para a prioridade, `T` para a data, `D` para o prazo e `V` para mover. `M` mostra ou oculta a barra lateral. Abra a ajuda de atalhos com `?`.
- Na Lista, o lápis, o menu Editar e `Ctrl+E` abrem a tarefa na própria linha. Com `Ctrl+↑` ou `Ctrl+↓`, edite a vizinha. Enter salva. Esc pede confirmação quando há mudanças. A edição da linha é desfeita de uma só vez.
- Em títulos, descrições e comentários, selecione o texto para formatá-lo. Use `Alt+F10` para acessar a barra com o teclado. `Ctrl+B` aplica negrito, `Ctrl+I` itálico, `Ctrl+Shift+X` riscado, `Ctrl+E` código e `Ctrl+K` link. Nos textos longos, use também títulos, citação e listas. O app guarda o texto em Markdown.
- Registros do app (log) para relatar problemas.
- Tema claro, escuro ou automático.

### Dados

- SQLite local com migrações versionadas.
- O backup JSON guarda anexos em base64 e as subtarefas recolhidas. Ao atualizar da v0.28.0 ou anterior, abra a interface uma vez antes de exportar pela linha de comando.
- Anexos retirados na edição ou exclusão de comentários ficam pelo menos 30 dias no perfil. A limpeza aguarda o fim do histórico que permite recuperá-los.
- Importação, restauração e **mesclagem incremental** de backups.
- Importe arquivos ZIP, CSV ou JSON do Todoist. O relatório indica o que ficou de fora. Ao criar um projeto, o ReaDo reconhece Lista, Painel, Calendário e Tabela.
- As notas de projeto do JSON entram como comentários. Uma nova importação do mesmo JSON preserva o texto local. Anexos externos não são baixados.

### Como conferir uma cópia

Em **Configurações → Backups**, escolha a pasta e use **Fazer backup agora**.
O ReaDo só confirma depois de gravar. Se a gravação falhar, confira a pasta,
as permissões e o espaço livre. Tente de novo. O aviso fica disponível
durante a sessão. Use **Mostrar na pasta** para localizar o arquivo.

- O automático verifica as mudanças a cada 6, 12 ou 24 horas. O padrão é de
  6 horas. Se os dados forem os mesmos, ele dispensa a nova gravação.
- Se um anexo estiver ausente ou fora do local permitido, a cópia guarda
  os dados disponíveis e informa quantos anexos ficaram de fora.
  A lista indica **Parcial**. O limite padrão é de 30 completas e,
  separadamente, 30 parciais. Uma parcial não retira uma completa.
- Para guardar uma cópia manual, use **Exportar**. O nome sugerido usa
  apenas a data. Para uma parcial, escolha um arquivo novo. A interface e
  a linha de comando reservam os nomes com o carimbo completo de data e
  hora das cópias automáticas e das prévias. Evite dar esses nomes a
  arquivos por fora do app, pois eles entram na rotação da pasta.
  Guarde uma cópia separada e teste a restauração em um perfil de teste.
- Para recuperar dados, escolha **Importar** ou **Mesclar** e selecione o JSON.
  Confira a data, o que entra, o que sai e o volume dos anexos legíveis.
  A prévia simula a operação, sem comprovar a origem do arquivo. Use **Esc**
  para cancelar. Se o arquivo ou os dados locais mudarem, escolha de novo.
- Durante o foco, uma nova gravação a cada 15 segundos pode invalidar
  a prévia. Pause antes de conferir. As sessões importadas entram
  encerradas. Mesclar preserva a sessão local e só traz as sessões
  das tarefas novas. Se a tarefa já existe no destino, o histórico de
  foco dela permanece como estava.
- **Importar e substituir** limpa os históricos de atividade e de desfazer.
  As preferências da máquina, como a pasta de backup e os atalhos globais,
  ficam. **Mesclar dados** mantém as tarefas existentes e reaproveita
  etiquetas de mesmo nome. As preferências locais continuam como estavam.
- O ReaDo guarda até cinco cópias de segurança anteriores de cada tipo no
  perfil. Se faltar um anexo, ele informa que a cópia ficou parcial.
  Se a cópia falhar, a substituição para e a mescla pode seguir com aviso.
- Feche o ReaDo antes de usar `--export-backup=`, `--import-backup=` ou
  `--merge-backup=` com o caminho do JSON. A linha de comando devolve erro
  se o perfil estiver em uso. Confira também os avisos da saída de erro,
  inclusive quando a operação termina com código zero.

### Atualizações

- Verificação manual e auto-update opt-in via GitHub Releases.
- `electron-updater` com download e instalação pela interface.
- Verificação ao iniciar e download automático desligados por padrão.
- Metadados `latest*.yml`, `.zip` do macOS e blockmaps publicados nas releases.

## Instalação

1. Baixe o instalador da sua plataforma na tabela acima.
2. **Windows:** execute o `.exe`.
3. **macOS:** abra o `.dmg` e arraste o ReaDo para Applications.
4. **Linux:** dê permissão de execução ao AppImage e abra.
5. **Ubuntu/Debian:** `sudo apt install ./ReaDo-<versão>-amd64.deb`.

Um perfil novo começa vazio. A atualização preserva os dados do perfil
existente. Para levar dados de outra instalação, use **Configurações →
Backups → Importar** ou **Mesclar**.

## Atualizações

A v0.3.0 é a primeira versão com updater. Quem está na v0.2.0 precisa instalá-la manualmente uma vez; a partir dela, os próximos releases podem ser atualizados pelo app.

Em **Preferências → Atualizações**:

- **Verificar agora** consulta o release mais recente.
- **Baixar atualização** baixa em segundo plano.
- **Instalar e reiniciar** aplica a atualização.
- **Verificar ao iniciar** e **Baixar automaticamente** são opcionais e desligados por padrão.

Desde a v0.3.1, uma atualização baixada só é instalada quando você clica em **Instalar e reiniciar**; ela não é aplicada sozinha ao fechar o app, porque os instaladores ainda não são assinados (M8).

> O repositório é público e o updater acessa o GitHub Releases sem token. Só o updater acessa a rede, e apenas os hosts do GitHub Releases; a interface do app não acessa a internet. No macOS, a instalação automática exige assinatura/notarização (M8).

## Stack

| Camada | Tecnologia |
|---|---|
| Desktop | Electron 45 |
| UI | React 19 + TypeScript + Vite |
| Estado | Zustand |
| Banco | SQLite via better-sqlite3 + Drizzle ORM |
| Validação IPC | Zod |
| Datas naturais | chrono-node + RRULE |
| Testes | Vitest + Playwright + medições com até 50 mil tarefas |

## Arquitetura

- **Main process:** banco, IPC, janelas, tray, atalhos globais, notificações, updater e backup.
- **Preload:** bridge tipado com `contextIsolation`, sem `nodeIntegration`.
- **Renderer:** React, Zustand e filtros/visões locais.
- **Persistência:** SQLite em `userData/reado.db`; nenhum acesso direto do renderer ao banco.

## Desenvolvimento

O ambiente recomendado usa Node.js 24.11 ou superior, npm 11+ e ferramentas de build do `better-sqlite3`. O passo a passo para uma máquina nova, as convenções e o roteiro de publicação estão em [docs/DESENVOLVIMENTO.md](docs/DESENVOLVIMENTO.md); o plano das próximas versões, em [docs/PLANO.md](docs/PLANO.md).

```bash
npm ci
npm run dev
```

### Testes

```bash
npm run typecheck
npm test              # pacotes, depois unidade e banco em 5 fusos horários
npm run test:e2e      # E2E no app empacotado
npm run test:perf     # 10 mil, 25 mil e 50 mil tarefas e Painel com 2 mil cartões
npm run test:memory   # no Linux, cinco aberturas por volume
npm run test:endurance # no Linux, uma hora após cinco minutos de aquecimento
npm run audit:offline
```

No Linux, os testes de interface, desempenho, memória e uso prolongado usam o pacote em `release/linux-unpacked`. Para uma rodada de interface em tela virtual, use o Xvfb.

```bash
npm run package:linux
env -u WAYLAND_DISPLAY -u XDG_SESSION_TYPE xvfb-run -a -s "-screen 0 1440x900x24" npm run test:e2e
```

## Documentação

- [Plano de desenvolvimento](docs/PLANO.md)
- [Cópias confiáveis e planejamento da v0.47.1 à v0.52.0](docs/PLANO-CONFIABILIDADE.md)
- [Seletores e interações da v0.43.0 à v0.47.0](docs/PLANO-INTERACOES.md)
- [Fidelidade visual e de interação da v0.38.0 à v0.42.0](docs/PLANO-FIDELIDADE.md)
- [Refinamento da v0.33.0 à v0.37.0](docs/PLANO-REFINAMENTO.md)
- [Desenvolvimento: ambiente, convenções e publicação](docs/DESENVOLVIMENTO.md)
- [Milestones e roadmap](docs/MILESTONES.md)
- [Desempenho com até 50 mil tarefas e uso prolongado](docs/performance.md)
- [Auditoria de segurança e modo offline](docs/security-audit.md)
- [Matriz de testes manuais](docs/manual-test-matrix.md)
- [Changelog](CHANGELOG.md)
- [Notas da v0.52.0](docs/release-notes-v0.52.0.md)
- [Notas da v0.51.0](docs/release-notes-v0.51.0.md)
- [Notas da v0.50.0](docs/release-notes-v0.50.0.md)
- [Notas da v0.49.0](docs/release-notes-v0.49.0.md)
- [Notas da v0.48.0](docs/release-notes-v0.48.0.md)
- [Notas da v0.47.1](docs/release-notes-v0.47.1.md)
- [Notas da v0.47.0](docs/release-notes-v0.47.0.md)
- [Notas da v0.46.0](docs/release-notes-v0.46.0.md)
- [Notas da v0.45.0](docs/release-notes-v0.45.0.md)
- [Notas da v0.44.0](docs/release-notes-v0.44.0.md)
- [Notas da v0.43.0](docs/release-notes-v0.43.0.md)
- [Notas da v0.42.0](docs/release-notes-v0.42.0.md)
- [Notas da v0.41.0](docs/release-notes-v0.41.0.md)
- [Notas da v0.40.0](docs/release-notes-v0.40.0.md)
- [Notas da v0.39.0](docs/release-notes-v0.39.0.md)
- [Notas da v0.38.0](docs/release-notes-v0.38.0.md)
- [Notas da v0.37.0](docs/release-notes-v0.37.0.md)
- [Notas da v0.36.0](docs/release-notes-v0.36.0.md)
- [Notas da v0.35.0](docs/release-notes-v0.35.0.md)
- [Notas da v0.34.0](docs/release-notes-v0.34.0.md)
- [Notas da v0.33.0](docs/release-notes-v0.33.0.md)
- [Notas da v0.32.0](docs/release-notes-v0.32.0.md)
- [Notas da v0.31.0](docs/release-notes-v0.31.0.md)
- [Notas da v0.30.0](docs/release-notes-v0.30.0.md)
- [Notas da v0.29.0](docs/release-notes-v0.29.0.md)
- [Notas da v0.28.0](docs/release-notes-v0.28.0.md)
- [Notas da v0.27.0](docs/release-notes-v0.27.0.md)
- [Notas da v0.26.0](docs/release-notes-v0.26.0.md)
- [Notas da v0.25.0](docs/release-notes-v0.25.0.md)
- [Notas da v0.24.0](docs/release-notes-v0.24.0.md)
- [Notas da v0.23.0](docs/release-notes-v0.23.0.md)
- [Notas da v0.22.0](docs/release-notes-v0.22.0.md)
- [Notas da v0.21.0](docs/release-notes-v0.21.0.md)
- [Notas da v0.20.0](docs/release-notes-v0.20.0.md)
- [Notas da v0.19.0](docs/release-notes-v0.19.0.md)
- [Notas da v0.18.0](docs/release-notes-v0.18.0.md)
- [Notas da v0.17.0](docs/release-notes-v0.17.0.md)
- [Notas da v0.16.0](docs/release-notes-v0.16.0.md)
- [Notas da v0.15.0](docs/release-notes-v0.15.0.md)
- [Notas da v0.14.0](docs/release-notes-v0.14.0.md)
- [Notas da v0.13.0](docs/release-notes-v0.13.0.md)
- [Notas da v0.12.0](docs/release-notes-v0.12.0.md)
- [Notas da v0.11.0](docs/release-notes-v0.11.0.md)
- [Notas da v0.10.0](docs/release-notes-v0.10.0.md)
- [Notas da v0.9.0](docs/release-notes-v0.9.0.md)
- [Notas da v0.8.0](docs/release-notes-v0.8.0.md)
- [Notas da v0.7.0](docs/release-notes-v0.7.0.md)
- [Notas da v0.6.0](docs/release-notes-v0.6.0.md)
- [Notas da v0.5.0](docs/release-notes-v0.5.0.md)
- [Notas da v0.4.0](docs/release-notes-v0.4.0.md)
- [Notas da v0.3.1](docs/release-notes-v0.3.1.md)
- [Notas da v0.3.0](docs/release-notes-v0.3.0.md)

## Status

- M1–M6 e M9 concluídos.
- A validação manual do **M7** continua pendente no Windows 11 e no macOS
  para a v0.52.0. A [matriz de testes](docs/manual-test-matrix.md) registra
  o alcance dos testes rápidos anteriores e o roteiro desta versão.
- **M8:** assinatura e notarização pendentes de certificados.

## Licença

MIT. Veja [LICENSE](LICENSE).

## Nota legal

Projeto de estudo/reimplementação, sem vínculo com a Doist. “Todoist” é marca da Doist. Não distribua o app usando marca, logo ou assets proprietários do Todoist.
