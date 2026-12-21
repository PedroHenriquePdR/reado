# Roteiro de validação manual (M7)

Roteiro para cada release: instalar, usar e registrar a evidência de cada passo.

A automação cobre unidade e banco, o aplicativo empacotado no Linux
(incluindo axe e desempenho com 10 mil, 25 mil e 50 mil tarefas) e o uso da
linha de comando nos três sistemas. Na v0.52.0 há também um ensaio de
instalação e atualização em Windows descartável. Este roteiro verifica
as condições de uso em máquinas reais, inclusive notificações, atalhos
globais, leitor de tela, telas de alta densidade e fuso horário.

## Como usar

1. Baixe o instalador da release (ou o artefato do CI da tag) e confira o SHA-256 em `docs/SHA256SUMS-vX.Y.Z.txt`.
2. Gere a massa de dados do dia: `npm run screenshots -- --demo-backup=demo-backup.json`. As datas são relativas a hoje, então gere no dia do teste.
3. Siga as etapas na ordem. Marque cada uma com ✅, ⚠️ ou ❌ e anote a evidência: um print, um trecho do log ou um número.
4. Para investigar um problema, use Configurações → Backups → Registros do app → Abrir pasta. Compartilhe apenas o trecho necessário depois de retirar caminhos, nomes, dados pessoais e conteúdo de tarefas.
5. Abra uma issue por problema, com o modelo do fim deste documento, e atualize a tabela “Validado em”.

## Validado em

| Release | Sistema | Data | Resultado | Issues |
|---|---|---|---|---|
| v0.1.0 | Linux x86_64 (WSLg, Ubuntu 24.04) | 04/12/2026 | ✅ com 1 aviso: o WSL não tem serviço de notificação | — |
| v0.3.1-rc (`c0091dd`) | Windows 11 x64 | 05/12/2026 | ⚠️ só teste rápido: instalou e abriu (relato do Pedro). Roteiro completo não executado | — |
| v0.4.0-rc (`8145c9a`) | Windows 11 x64 | 05/12/2026 | ⚠️ só teste rápido: instalou por cima da versão anterior, migrou o banco (cópia em `pre-migration`), bandeja e atalho global carregaram, log sem erros. Roteiro completo não executado | — |
| v0.5.0 | Windows 11 x64 | — | ⏳ não testado antes da publicação; testar ao instalar por cima da v0.4.0 (migração 11 → 12) | — |
| v0.6.0 | Windows 11 x64 | — | ⏳ não testado antes da publicação; testar ao instalar por cima da v0.5.0 (migração 12 → 14) e os botões da notificação (itens 5.5–5.9) | — |
| v0.7.0 | Windows 11 x64 | 06/12/2026 | ⚠️ testado pelo Pedro depois da publicação (relato: "testei no Windows"); alcance não detalhado, roteiro completo não registrado | — |
| v0.8.0 | Windows 11 x64 | — | ⏳ não testado antes da publicação; testar ao instalar por cima da v0.7.0 (migração 16 → 19), a importação do Todoist e o CSV do projeto | — |
| v0.52.0 | Windows 11 x64 | — | ⏳ Pendente. Atualize da v0.51.0. Verifique os casos 15.21 a 15.25 com duas escalas físicas, os dois temas, um leitor de tela e dois monitores. | — |
| v0.51.0 | Windows 11 x64 | — | ⏳ Pendente. Atualize da v0.50.0. Confira os casos 15.19 e 15.20 em uma máquina de uso diário com o Gerenciador de Tarefas. | — |
| v0.50.0 | Windows 11 x64 | — | ⏳ Pendente. Atualize da v0.49.0 com uma cópia separada. Confira os casos 15.15 a 15.18, incluindo suspensão real, duas janelas e o Narrador. | — |
| v0.49.0 | Windows 11 x64 | — | ⏳ Pendente. Atualize da v0.48.0. Confira os casos 15.12 a 15.14 com o Narrador, duas janelas, tela curta e os dois temas. | — |
| v0.48.0 | Windows 11 x64 | — | ⏳ Pendente. Atualize da v0.47.1 e confira os casos 9.14 a 9.16 com o Narrador, duas janelas e os temas claro e escuro. | — |
| v0.47.1 | Windows 11 x64 | — | ⏳ Validação manual pendente. Atualizar da v0.47.0 em perfil de teste e executar os casos 9.8 a 9.13, inclusive com Narrador e duas janelas. | — |
| v0.47.0 | Windows 11 x64 | — | ⏳ sem teste manual antes da publicação. Abra a Adição rápida nos dois temas e com movimento reduzido. Troque os atalhos, teste um conflito, confira a bandeja e reinicie. Reabra o app após desconectar uma tela. Com uma cópia de segurança, atualize da v0.46.0 e confira se as tarefas, etiquetas e comentários continuam no lugar. | — |
| v0.46.0 | Windows 11 x64 | — | ⏳ sem teste manual antes da publicação. Filtre Concluídas e Relatórios por projeto e intervalo de datas. Busque uma tarefa em Arquivados. Abra Comentários na Entrada, publique com um anexo local e confira a aba Atividade. Em Modelos, teste a busca e o uso de um modelo. Troque o idioma em Configurações com duas janelas abertas. Na troca da pasta de backup, confira o destino antes de usar Fazer backup agora. | — |
| v0.45.0 | Windows 11 x64 | — | ⏳ sem teste manual antes da publicação. No calendário de um projeto, alterne entre os três períodos, role entre meses e confira as prévias de repetição e as tarefas sem data. Teste um arraste com rolagem e cancele outro. Na lista Em breve, avance a semana, escolha um dia e volte a Hoje. Confira Reagendar e Desfazer com duas janelas abertas. | — |
| v0.44.0 | Windows 11 x64 | — | ⏳ sem teste manual antes da publicação. Alterne entre Lista, Painel, Tabela e Calendário em Mostrar. Use os filtros, feche e reabra. Em Adição rápida, teste nomes de projeto repetidos, a barra e o menu de ações. Confira o destino, a prioridade, as etiquetas e Desfazer depois de mover várias tarefas. | — |
| v0.43.0 | Windows 11 x64 | — | ⏳ sem teste manual antes da publicação. Na Adição rápida, use Hora e Repetir, ajuste o término e crie um lembrete. Confira a notificação, Desfazer e Refazer. Em Detalhes, teste a edição pelo teclado e o retorno do foco em janela pequena. | — |
| v0.42.0 | Windows 11 x64 | — | ⏳ sem teste manual antes da publicação. Conferir a Entrada vazia, abrir e fechar a Adição rápida pelo teclado. Em Lista, Tabela, Painel e Calendário, testar texto e botões nos dois temas com as escalas do sistema. No Windows, conferir a atualização, a abertura do perfil e as notificações na máquina real. | — |
| v0.41.0 | Windows 11 x64 | — | ⏳ sem teste manual antes da publicação. Na semana, criar tarefas em horários sobrepostos. Mudar a duração com o mouse e o teclado, cancelar e desfazer. Mover uma tarefa com hora entre dias e conferir os lembretes. No mês, testar o último dia de uma repetição e tentar avançar além dele. | — |
| v0.40.0 | Windows 11 x64 | — | ⏳ sem teste manual antes da publicação. Na Tabela, agendar uma subtarefa, mudar um prazo e desfazer. Conferir a ordenação e os dois separadores pelo teclado. No Painel, abrir a tarefa pela área livre, usar a data e o menu, mover o cartão até uma coluna distante e voltar com Esc. | — |
| v0.39.0 | Windows 11 x64 | — | ⏳ sem teste manual antes da publicação. Selecionar um trecho no Q, colar duas linhas e escolher Uma tarefa só. Desfazer e refazer. Abrir os detalhes, editar o título e a descrição, testar Salvar e Cancelar. Anexar um arquivo de ensaio a um comentário e cancelar a troca de tarefa. Confirmar que o texto e o arquivo continuam no rascunho. | — |
| v0.38.0 | Windows 11 x64 | — | ⏳ sem teste manual antes da publicação. Conferir as dicas com o teclado e o ponteiro, a troca de idioma e os menus nos dois temas. Abrir os comentários de uma tarefa, reduzir a janela de 811 para 810 px e fechar o painel. Confirmar o retorno do foco com o teclado e a adição na Entrada vazia. Ativar a redução de movimento no sistema e abrir o Q e a busca. | — |
| v0.37.0 | Windows 11 x64 | — | ⏳ não testado antes da publicação. Fazer instalação limpa e atualização sobre um perfil de teste. Conferir a recuperação, os avisos e a instalação por clique. Testar seleção em volume e sugestões nas Configurações com teclado, em tema claro e escuro. | — |
| v0.36.0 | Windows 11 x64 | — | ⏳ não testado antes da publicação. Usar o menu para posicionar ou duplicar filtros e a Busca para salvá-los. Verificar séries por hora, virada do ano, Page Up e Page Down, metas em dias de folga e Desfazer com duas janelas. | — |
| v0.35.0 | Windows 11 x64 | — | ⏳ não testado antes da publicação. Duplicar uma tarefa e uma subtarefa na mesma seleção. Desfazer, refazer e reiniciar. Mover um cartão no Painel com o teclado e o ponteiro, soltar fora da coluna e conferir o foco e a ordem. | — |
| v0.34.0 | Windows 11 x64 | — | ⏳ não testado antes da publicação. Combinar as sete paletas com as três aparências, mudar o tema do sistema, reabrir a janela global com um rascunho e conferir o dia e os ícones das tarefas com escala de 100% e 150%. | — |
| v0.33.0 | Windows 11 x64 | — | ⏳ não testado antes da publicação. Conferir o acesso por Tab e Shift+F10, a prévia e o salvamento em janelas pequenas, a disputa de edição entre duas janelas, as margens da Adição rápida e o limite de altura de Configurações em escalas de 100% e 150%. | — |
| v0.32.0 | Windows 11 x64 | — | ⏳ não testado antes da publicação. Conferir o foco, a leitura da barra de seleção e das subtarefas, a navegação em Em breve, a leitura de horários no Calendário e as cores nos dois temas em escala de 100% e 150%. | — |
| v0.31.0 | Windows 11 x64 | — | ⏳ não testado antes da publicação. Conferir edição na linha, atalhos e leitor de tela na barra de formatação, foco após falha e movimento reduzido. | — |
| v0.30.0 | Windows 11 x64 | — | ⏳ não testado antes da publicação. Conferir os dois temas, o foco e a rolagem na lista, na busca, em detalhes e nas Configurações entre 600 e 1.440 px. | — |
| v0.29.0 | Windows 11 x64 | — | ⏳ não testado antes da publicação. Conferir a migração dos esquemas 24 e 25, a reimportação das notas de projeto e os anexos ao desfazer. | — |
| v0.28.0 | Windows 11 x64 | — | ⏳ não testado antes da publicação. Conferir os atalhos dos cartões e da Tabela, a ordem das seções e dos dias, a seleção entre páginas e o prazo em lote. | — |
| v0.27.0 | Windows 11 x64 | — | ⏳ não testado antes da publicação. Mudar o fuso com a janela aberta e verificar os itens 12.1 e 12.2, incluindo avisos, repetição e restauração. | — |
| v0.26.0 | Windows 11 x64 | — | ⏳ não testado antes da publicação. Conferir clique e arrasto na semana, rolagem, duração, faixa de dia todo, Sem data e a quinta linha do mês. | — |
| v0.25.0 | Windows 11 x64 | — | ⏳ não testado antes da publicação. Testar nomes de projeto compostos, expressão de data inválida, repetição em **+ → Data**, cancelamento e personalização na lista. | — |
| v0.24.0 | Windows 11 x64 | — | ⏳ não testado antes da publicação. Testar o arrasto de cartões e colunas, os atalhos da lista e da semana, o menu da Tabela e a inserção acima e abaixo no Painel. | — |
| v0.23.0 | Windows 11 x64 | — | ⏳ não testado antes da publicação. Testar a barra do Q, a proteção do rascunho ao personalizar e o fuso somente leitura em Geral. | — |
| v0.22.0 | Windows 11 x64 | — | ⏳ não testado antes da publicação; testar o calendário em semana (O dia todo, horas, mudar a duração pela borda) e arrastar uma tarefa com hora para outro dia na semana | — |
| v0.21.0 | Windows 11 x64 | — | ⏳ não testado antes da publicação; testar o quadro, a busca, o seletor de data e os comentários | — |
| v0.20.0 | Windows 11 x64 | — | ⏳ não testado antes da publicação; testar Em breve (mês, semana), Filtros e Etiquetas e as Configurações ("Avançado" com as opções do ReaDo) | — |
| v0.19.0 | Windows 11 x64 | — | ⏳ não testado antes da publicação; testar a linha de tarefa, o "+" da adição rápida, o clique direito num projeto, a opção "Botões extras do ReaDo" e o painel da tarefa | — |
| v0.18.0 | Windows 11 x64 | — | ⏳ não testado antes da publicação; testar a barra lateral (grupo oculto e a opção em Configurações, "Ajuda e recursos"), a busca, os relatórios e o layout Tabela | — |
| v0.17.0 | Windows 11 x64 | 08/12/2026 | ✅ só teste rápido, informado pelo mantenedor ("Teste no windows realizado com sucesso"); o roteiro da linha (quadro, descrição do filtro, menu de Filtros e Etiquetas, migração 21→22) não foi conferido item a item | — |
| v0.16.0 | Windows 11 x64 | — | ⏳ não testado antes da publicação; testar editar comentário de projeto, a aba Atividade no quadro, mesclar um backup com comentários de projeto e o clique direito em Filtros e Etiquetas | — |
| v0.15.0 | Windows 11 x64 | — | ⏳ não testado antes da publicação; testar a migração para o esquema 21 com um banco da v0.14.0 que tenha comentários com anexo, os comentários de projeto, abrir em nova janela (Ctrl+Shift+N) e editar comentário tirando um anexo | — |
| v0.14.0 | Windows 11 x64 | — | ⏳ não testado antes da publicação; testar o painel (campos com "+", Repetir no seletor de data), editar comentário ("···" → Atualizar), o menu da tarefa, a busca, o Em breve rolando e o botão "ReaDo ▾" | — |
| v0.13.0 | Windows 11 x64 | — | ⏳ não testado antes da publicação; testar o Em breve (mês, ‹ Hoje ›, faixa da semana), abrir anexos de imagem, texto e PDF, e abrir subtarefas e voltar à tarefa pai | — |
| v0.12.0 | Windows 11 x64 | — | ⏳ não testado antes da publicação; testar o menu do projeto (acima/abaixo, copiar link, aplicar um template) e o "···" dos Relatórios | — |
| v0.11.0 | Windows 11 x64 | — | ⏳ não testado antes da publicação; testar a migração para o esquema 20 com um banco da v0.10.0, importar o backup `.zip` do Todoist, a descrição do projeto e o "Inspire-se", e os Relatórios | — |
| v0.10.0 | Windows 11 x64 | — | ⏳ não testado antes da publicação; testar a barra lateral nova, o painel da tarefa em modal (↑ ↓, ···), o Adicionar tarefa compacto e a janela rápida do atalho global (que no Windows o Todoist também tem: comparar) | — |
| v0.9.0 | Windows 11 x64 | — | ⏳ não testado antes da publicação (o mantenedor pediu para publicar já); testar o selo (6.1), os links (7.4–7.5), menu, zoom, impressão e topo (7b), autostart, iniciar minimizado e bandeja (8.2–8.3) e o Windows em inglês (1.2b) | — |
| — | macOS arm64 | — | 🚫 bloqueado: sem Mac e sem certificado (M8) | — |

## Perfis

| Perfil | Onde | Observações |
|---|---|---|
| Windows 11 x64 | máquina física (host deste WSL) | Instalador NSIS sem assinatura: o SmartScreen aparece. Instalação por usuário, sem pedir administrador. Teste com o PowerToys e um IME instalados, se possível. Dados em `%APPDATA%\ReaDo`. |
| Linux x86_64 | WSLg (Ubuntu 24.04) ou desktop Linux | AppImage. No WSL não há serviço de notificação: o lembrete só fica registrado no banco. |
| macOS arm64 | — | Bloqueado até haver Mac e certificado (M8). |

## Etapas

### 1. Instalação e atualização

| # | Passo | Esperado | Resultado | Evidência |
|---|---|---|---|---|
| 1.1 | Rodar `ReaDo-X.Y.Z-x64.exe` | SmartScreen “O Windows protegeu o computador” → Mais informações → Executar assim mesmo. Instala sem pedir administrador. | | |
| 1.2 | Abrir pela primeira vez (instalação limpa) | Onboarding “Bem-vindo ao ReaDo” e selo “Local” na barra lateral | | |
| 1.2b | Instalação limpa num Windows em inglês | A interface abre em inglês (Preferências → General → Language: Follow the system); menus, bandeja e diálogos de arquivo também (E27c2) | | |
| 1.3 | Atualizar por cima da versão anterior instalada com dados. Se partir da v0.49.0, prepare antes o perfil do caso 15.15 | Dados preservados. Quando o esquema muda, confira a cópia do banco anterior em `%APPDATA%\ReaDo\pre-migration`. Da v0.51.0 à v0.52.0 o esquema permanece em 26. | | |
| 1.4 | Desinstalar (Configurações → Aplicativos) | App removido. `%APPDATA%\ReaDo` continua, e reinstalar mostra os dados de volta | | |

### 2. Dados

| # | Passo | Esperado | Resultado | Evidência |
|---|---|---|---|---|
| 2.1 | Preferências → Backups → Importar → `demo-backup.json`. Confira a prévia e use Importar e substituir. | Projetos Trabalho, Pessoal e Lançamento do produto. Cópia de segurança em `%APPDATA%\ReaDo\backups\pre-import` | | |
| 2.2 | Em outro perfil de teste vazio, importar do Todoist → `fixtures/todoist-sync-sample.json` | O relatório mostra 1 projeto, 2 seções, 7 tarefas e 2 etiquetas. Ficam de fora 1 tarefa concluída, 2 itens excluídos e 3 arquivados. Nenhum aviso de repetição desconhecida. | | |
| 2.3 | Ctrl+Z depois de fechar o relatório e as preferências | Importação inteira desfeita num passo. Volte ao perfil do passo 2.1 para os demais testes. | | |
| 2.4 | Antes de editar a demonstração, abrir Carga do dia em Hoje. Consultar Produtividade → Tempo de foco em Hoje e em Últimos 7 dias | A carga tem 2h30 de previsão, 1h45 de tempo ocupado e 30 min em conflito entre dois blocos. Hoje ainda não tem sessão. Na semana aparece Enviar prévia do relatório, com 45 min trabalhados de 1h prevista | | |

### 3. Bandeja e janela

| # | Passo | Esperado | Resultado | Evidência |
|---|---|---|---|---|
| 3.1 | Fechar a janela (X) com “Ficar na bandeja ao fechar” ligado | App continua na bandeja | | |
| 3.2 | Menu da bandeja | Abrir ReaDo, Adicionar tarefa, Caixa de entrada, Hoje, Em breve, Produtividade, Preferências, Sair | | |
| 3.3 | Clique no ícone da bandeja | Janela volta à frente | | |

### 4. Atalho global e Adicionar tarefa

| # | Passo | Esperado | Resultado | Evidência |
|---|---|---|---|---|
| 4.1 | Ctrl+Espaço com o app em segundo plano | Janela rápida no monitor do cursor | | |
| 4.2 | Com um IME (japonês, chinês) ou o PowerToys usando Ctrl+Espaço | Preferências → Desktop mostra o atalho que está valendo (Ctrl+Shift+Espaço) ou diz que está em uso | | |
| 4.2b | Gravar um atalho em "Mostrar / ocultar o ReaDo" e usá-lo com o app na frente e atrás | Oculta quando está na frente; mostra quando está atrás ou na bandeja | | |
| 4.3 | Digitar `Pagar boleto dia 15 p1 @casa` | A prévia mostra o dia 15, P1 e a etiqueta. Enter cria a tarefa “Pagar boleto” | | |
| 4.4 | Digitar `Academia toda segunda e quarta às 7h` | Repete toda segunda e quarta, às 07:00 | | |

### 5. Notificações e lembretes

| # | Passo | Esperado | Resultado | Evidência |
|---|---|---|---|---|
| 5.1 | Lembrete para daqui a 1 minuto | Notificação com o nome da tarefa. O app aparece como “ReaDo”, não “electron” (AUMID) | | |
| 5.2 | Clicar na notificação | Abre o detalhe da tarefa | | |
| 5.3 | Dois lembretes para daqui a 2 min; suspender o computador por 20 min; acordar | Um resumo “2 lembretes”, não duas notificações | | |
| 5.4 | Desligar as notificações e deixar um lembrete vencer | Nada aparece. No detalhe, o lembrete mostra “já passou” | | |
| 5.5 | (Windows e macOS) Lembrete para daqui a 1 minuto; na notificação, **Concluir** | A tarefa fica concluída; “Desfazer” na barra volta | | |
| 5.6 | (Windows e macOS) Outro lembrete; **Adiar 30 min** | A notificação volta 30 min depois; no detalhe aparece o lembrete avulso | | |
| 5.7 | (Windows e macOS) **Adiar 3 h** e **Amanhã às 9h** (com o formato de 12 h: “9 AM”) | Lembrete avulso na hora certa; o lembrete original continua igual | | |
| 5.8 | (Windows) Clicar no corpo do aviso, fora dos botões | Abre o detalhe da tarefa | | |
| 5.9 | (Windows) Fechar o app, clicar num botão de um aviso antigo na central de notificações | O app abre e nada acontece com a tarefa (o token só vale enquanto o app está aberto) | | |

### 6. Contador

| # | Passo | Esperado | Resultado | Evidência |
|---|---|---|---|---|
| 6.1 | Tarefas para hoje com o app aberto | Windows: selo vermelho no ícone da barra de tarefas com o número (1–9, depois 9+); ao passar o mouse, "N tarefas para hoje". Sem tarefas para hoje, sem selo (E28a) | | |

### 7. Links `reado://`

| # | Passo | Esperado | Resultado | Evidência |
|---|---|---|---|---|
| 7.1 | App fechado (Sair pela bandeja): Win+R → `reado://today` | O app abre em Hoje | | |
| 7.2 | App aberto: Copiar link no menu de uma tarefa → Win+R → colar | A janela vem à frente com a tarefa aberta | | |
| 7.3 | `reado://quick-add` | Janela rápida | | |
| 7.4 | `reado://quick-add?content=Pagar%20conta&date=amanh%C3%A3&priority=1` | A janela principal abre o Adicionar tarefa com "Pagar conta amanhã" e P1 (E28b) | | |
| 7.5 | Copiar link de uma seção → Win+R → colar | Abre o projeto na seção (E28b) | | |

### 7b. Menu, zoom, impressão e janela no topo (E51)

| # | Passo | Esperado | Resultado | Evidência |
|---|---|---|---|---|
| 7b.1 | Abrir o ReaDo no Windows | Barra de menu com Arquivo, Editar, Exibir, Janela e Ajuda | | |
| 7b.2 | Ctrl+= duas vezes, fechar e abrir de novo | O zoom continua maior; Ctrl+0 volta ao tamanho original | | |
| 7b.3 | Ctrl+P na Caixa de entrada | Diálogo de impressão do sistema; a prévia mostra só a lista, sem a barra lateral | | |
| 7b.4 | Ctrl+F11 e abrir outra janela por cima | O ReaDo fica na frente; Ctrl+F11 de novo desfaz | | |

### 8. Iniciar com o sistema

| # | Passo | Esperado | Resultado | Evidência |
|---|---|---|---|---|
| 8.1 | Ligar “Iniciar com o sistema” e reiniciar o Windows | O ReaDo abre sozinho. Gerenciador de Tarefas → Aplicativos de inicialização lista o ReaDo | | |
| 8.2 | Ligar também “Iniciar minimizado” e reiniciar o Windows | O ReaDo fica só na bandeja; o ícone da bandeja abre a janela (E51f) | | |
| 8.3 | Bandeja do Windows com tarefas para hoje (uma atrasada, uma P1 com título longo) | Abrir o ReaDo, Adicionar tarefa, "Atrasadas" e "Hoje" com as tarefas e a bolinha da prioridade, título longo cortado com "…", navegação, Favoritos, Preferências, Manter na bandeja e Sair (E51g) | | |

### 9. Arquivos, acentos e OneDrive

| # | Passo | Esperado | Resultado | Evidência |
|---|---|---|---|---|
| 9.1 | Exportar backup para uma pasta com acentos (ex.: `Área de Trabalho\Cópias`) | Arquivo criado com o nome certo | | |
| 9.2 | Exportar para uma pasta sincronizada pelo OneDrive e importar de volta | Mesmos dados | | |
| 9.3 | Anexar `relatório final.pdf` num comentário e abrir pelo app | Arquivo abre no programa padrão | | |
| 9.4 | Pasta do backup automático com acento | Backup criado ao iniciar | | |
| 9.5 | Atualizar um perfil de demonstração da v0.28.0 com subtarefas recolhidas. Abrir a janela, exportar, expandir e restaurar o backup | As subtarefas voltam recolhidas e a tarefa principal abre nas duas janelas | | |
| 9.6 | Em perfil de demonstração, importar um JSON com projeto em Tabela e nota de projeto. Editar o comentário e reimportar | O projeto abre em Tabela. Há uma só cópia do comentário, com a edição local | | |
| 9.7 | Remover um de dois anexos de um comentário de teste. Fechar o app, abrir, desfazer, refazer e desfazer de novo | Os dois arquivos abrem com o conteúdo original. A ação altera apenas o anexo escolhido | | |

### 9b. Confiabilidade das cópias

Use somente um perfil e arquivos de demonstração. Antes de começar, exporte
um JSON em uma pasta separada e confira se as tarefas e os dois anexos da
amostra estão presentes.

| Caso | Ação | Resultado esperado | Estado | Observações |
|---|---|---|---|---|
| 9.8 | Escolha uma pasta de teste sem permissão de gravação. Ative o automático e use Fazer backup agora. Escolha depois uma pasta com gravação permitida e repita. | O Narrador anuncia a falha. O aviso continua em Backups ao reabrir a tela. Após a nova tentativa, a lista mostra a cópia, o JSON abre e o aviso some. | | |
| 9.9 | Use o perfil de teste com um dos dois anexos ausente. Faça outra cópia automática. Exporte para um nome novo. Tente exportar sobre uma cópia manual de teste chamada `completa.json` e, em seguida, com o nome de uma automática. | A lista marca Parcial. O aviso informa um anexo. O outro consta do JSON com seus bytes. A íntegra anterior permanece intacta. O segundo aviso pede a troca do nome reservado. | | |
| 9.10 | Em outro perfil de teste, importe a parcial. Repita por Mesclar em um perfil vazio e faça uma segunda mescla. | O aviso distingue a omissão de origem. A segunda mescla preserva os dados e não atribui nova perda ao comentário duplicado. | | |
| 9.11 | Abra duas janelas e inicie a mescla na segunda. Troque depois a pasta dos backups em uma delas. | O resultado aparece na janela solicitante. A outra mantém o foco de edição e as duas listas acompanham a pasta salva. | | |
| 9.12 | Execute cada comando de backup com o perfil aberto. Repita a exportação depois de fechar o ReaDo, inclusive na bandeja. | Enquanto o perfil está aberto, saída 1 e destino inalterado. Com o perfil fechado, a exportação indica o resultado correto. | | |
| 9.13 | No menu do projeto, passe o ponteiro sobre Importar e exportar. Pressione End e clique no item que abriu o submenu. Pressione Home, ← e Esc. | O foco fica em Exportar para CSV após o clique. Home volta ao primeiro item. ← fecha o submenu e devolve o foco ao item pai. Esc fecha o menu. Nenhum arquivo é criado. | | |
| 9.14 | Em janela de 600 × 480, use o teclado para importar uma cópia com anexo vazio e outra com anexo ausente. Percorra os detalhes e cancele com Esc. | O foco começa em Cancelar. Há avisos de ausência, contagem dos vazios e acesso a todas as linhas. O foco volta a Importar. Nada muda no perfil. | | |
| 9.15 | Com a prévia aberta na segunda janela, mude uma tarefa na primeira. Confirme a prévia antiga. Repita após salvar outro JSON com o mesmo nome na pasta de teste. | O aviso pede uma nova seleção. A tarefa alterada continua lá. A operação recusada não cria cópia de segurança. | | |
| 9.16 | Mescle duas vezes um JSON com tarefa, etiqueta homônima, comentário e anexo. Depois, em perfil descartável, use Importar e substituir. | Na segunda mescla, nenhuma tarefa nova. A tarefa mesclada conserva um anexo e uma etiqueta. Ao substituir, o histórico é limpo e a pasta de backup não muda. A cópia de segurança anterior é legível. | | |

### 10. Telas de alta densidade e vários monitores

| # | Passo | Esperado | Resultado | Evidência |
|---|---|---|---|---|
| 10.1 | Escala de 150% e de 200% | Texto e ícones nítidos, nada cortado | | |
| 10.2 | Dois monitores com escalas diferentes; mover a janela entre eles | Janela se ajusta. A janela rápida abre no monitor do cursor | | |
| 10.3 | Reduzir a janela principal a 680 × 480, usar M e F6, abrir um projeto e ampliar | A barra sobrepõe a lista na janela estreita e recupera a preferência na larga | | |
| 10.4 | Abrir uma tarefa com várias subtarefas, começar um comentário, reduzir a 600 × 480 e ampliar | A descrição, as propriedades e as subtarefas continuam acessíveis. O comentário conserva o texto e o foco | | |
| 10.5 | Abrir Configurações, buscar Tema, cruzar os 660 px e pressionar Esc | Na largura menor Esc volta à seção. Na maior as duas colunas têm rolagem independente | | |
| 10.6 | Abrir a busca em ambos os temas e navegar até o último resultado com as setas | A opção ativa continua visível e Enter abre o item certo | | |

### 11. Narrador

| # | Passo | Esperado | Resultado | Evidência |
|---|---|---|---|---|
| 11.1 | Win+Ctrl+Enter; percorrer a lista com ↑/↓ | O Narrador lê o título, a data e a prioridade de cada tarefa | | |
| 11.2 | Shift+F10 numa tarefa | Menu anunciado; Esc fecha e devolve o foco à tarefa | | |
| 11.3 | Enter abre o detalhe; editar o título; Esc; Esc | Diálogo anunciado; o primeiro Esc descarta a edição, o segundo fecha | | |
| 11.4 | Espaço na alça de arrastar, setas, Espaço | Arrasto pelo teclado anunciado em português | | |
| 11.5 | Ctrl+E na lista, editar o título, acrescentar uma etiqueta e salvar. Em seguida, Ctrl+Z | O foco volta à linha. Um desfazer restaura o título e as etiquetas | | |
| 11.6 | Selecionar parte de uma descrição, Alt+F10, setas, Enter, Ctrl+K e Esc | O Narrador anuncia cada botão e seu estado. Esc fecha a caixa de link e mantém o trecho selecionado | | |
| 11.7 | Abrir e fechar a busca, a Adição rápida e a barra lateral com efeitos de animação ligados e desligados no Windows | Com efeitos desligados, as mudanças são imediatas. O teclado continua disponível durante a saída | | |
| 11.8 | Editar a mesma tarefa em duas janelas e salvar versões diferentes do mesmo campo | O segundo salvamento avisa sobre o conflito. O rascunho continua disponível | | |

### 12. Fuso horário

| # | Passo | Esperado | Resultado | Evidência |
|---|---|---|---|---|
| 12.1 | Criar uma tarefa para toda segunda às 9h com lembrete 30 minutos antes. Com a janela aberta, mudar o fuso do Windows para Tóquio e depois para Nova York. Voltar ao app e concluir a tarefa. | Continua segunda às 09:00, com aviso às 08:30. A próxima segunda mantém esses horários mesmo na passagem pelo horário de verão. | | |
| 12.2 | Restaurar o backup dessa tarefa em outro fuso e comparar com um aviso de data e hora fixas. | O horário da tarefa permanece local e o aviso fixo mantém o instante original. | | |

### 13. Atualizações

| # | Passo | Esperado | Resultado | Evidência |
|---|---|---|---|---|
| 13.1 | Preferências → Atualizações → Verificar agora | Mostra a versão mais nova ou “atualizado” | | |
| 13.2 | Com atualização disponível: baixar e fechar o app | Não instala ao sair; só pelo botão “Instalar e reiniciar” | | |
| 13.3 | Sem rede: verificar | Mensagem de erro; o resto do app segue normal | | |

### 14. Registros

| # | Passo | Esperado | Resultado | Evidência |
|---|---|---|---|---|
| 14.1 | Preferências → Backups → Registros do app → Abrir pasta | Pasta `logs` com `main.log` e a linha de início de hoje | | |

### 15. Uso do dia a dia

| # | Passo | Esperado | Resultado | Evidência |
|---|---|---|---|---|
| 15.1 | Arrastar tarefas na lista, no Em breve (para outro dia) e no quadro | Fica onde soltou; Ctrl+Z volta | | |
| 15.2 | Menu da tarefa (clique direito): Agendar → Amanhã, Mover, Duplicar | Cada ação aparece na hora e desfaz num passo | | |
| 15.3 | Selecionar várias com Espaço. Usar Mais ações → Concluir e Ctrl+Z | Todas voltam | | |
| 15.4 | Na Tabela e no Painel, usar T, D e V e sair de cada ação com Esc | Data, prazo e destino abrem em sequência. O foco volta à mesma tarefa | | |
| 15.5 | Na Lista, levar a primeira seção até o fim com Shift+Espaço, setas e Enter. Em Hoje, reordenar cartões e abrir o projeto | A seção chega ao fim. A ordem do dia independe da posição das tarefas no projeto | | |
| 15.6 | Na Tabela, selecionar da linha 200 até a 201 com Shift+↓. Usar Mais ações → Prazo, aplicar e desfazer | O prazo muda nas duas linhas. Cada tarefa conserva a data e a hora. Uma ação restaura os prazos | | |
| 15.7 | Com 751 × 480 e depois 680 × 480, usar X na Tabela e no Painel. Marcar outra tarefa e uma subtarefa pelos quadrados | A contagem chega a três. Os nomes e as datas continuam legíveis. A vírgula leva ao botão Data e Esc devolve o foco | | |
| 15.8 | Na visão Em breve, com doze tarefas no mesmo dia, descer e subir com as setas, depois selecionar com Shift+↓. Abrir o mês pelo cabeçalho e cancelar | A linha em foco fica inteira entre o dia e a barra. O mês e a semana continuam acessíveis | | |
| 15.9 | Nos temas claro e escuro, testar a leitura da barra compacta pelo Narrador. Abrir Mais ações → Prazo e voltar pelo mesmo botão | O leitor identifica cada ação. Só uma janela fica aberta. Esc retorna ao botão e depois à tarefa | | |
| 15.10 | Em um perfil de demonstração com duas tarefas, selecionar a primeira e excluir pela barra. Repetir com a última | O foco passa à segunda tarefa e depois à área principal vazia | | |
| 15.11 | Em 751 × 480, no Calendário semanal, arrastar uma tarefa de Sem data para 10h15 e de volta. Conferir também uma tarefa P1 de 45 min no relógio de 12 horas | A prévia e o início exibem AM ou PM sem corte. O título e o intervalo completo são lidos pelo Narrador. O retorno a Sem data remove a hora | | |
| 15.12 | Começar com a carga de Hoje zerada. Criar duas tarefas de dez minutos, às 9h e às 9h05. Abrir Carga do dia pelo teclado, consultar a segunda tarefa e voltar por Esc | O Narrador lê 20 min previstos, 15 ocupados e cinco em conflito. A lista mostra os dois horários. Ao sair dos detalhes, o foco volta ao resumo | | |
| 15.13 | No Calendário, escolher duas datas consecutivas sem tarefas. Agendar 20 min às 23h50 da primeira e consultar os dois dias. Acrescentar à primeira data 15 min sem horário e uma tarefa estimada em dias | Cada data recebe dez minutos do bloco. Com os 15 min sem horário, a previsão da primeira chega a 25 min. O tempo ocupado fica em dez. A estimativa em dias aparece separada | | |
| 15.14 | Voltar a Hoje com as duas tarefas do caso 15.12. Abrir os conflitos na primeira janela a 600 × 480. Na outra, reagendar uma das tarefas e desfazer. Conferir também Em breve a 751 × 480 | A lista e as contagens acompanham as mudanças. O foco continua no diálogo e o título permanece legível. A ordem não muda ao consultar | | |
| 15.15 | Antes de atualizar, preparar na v0.49.0 um perfil de teste com uma recorrente diária na Entrada para hoje, com horário e estimativa de 15 min, outra tarefa aberta, uma conclusão, comentário e anexo. Exportar o JSON completo em separado. Após atualizar, conferir a cópia em `pre-migration` e a nova exportação | Com espaço e permissão para gravar, a cópia do banco tem esquema 25 e a nova exportação tem esquema 26. As tarefas, o comentário, o anexo e a conclusão permanecem disponíveis. O JSON anterior inclui o arquivo do anexo | | |
| 15.16 | Iniciar foco na outra tarefa aberta. Anotar o relógio, suspender o computador por alguns minutos e retomar o sistema. Abrir a tarefa em outra janela e retomar o foco. Sair pelo menu da bandeja, reabrir, conferir o relógio e encerrar a sessão | A suspensão e o tempo fora do app ficam de fora. A sessão reabre em pausa. Encerrar libera a vaga do perfil | | |
| 15.17 | Com o Narrador e sem sessão aberta, colocar o foco do teclado na linha da recorrente na Entrada. Usar Ctrl+Shift+P para iniciar o foco, pausar pela outra janela e tentar iniciar em outra tarefa. Alterar a previsão da recorrente para 30 min, retomar e concluir. Iniciar e encerrar o foco na ocorrência de amanhã. Conferir Produtividade → Tempo de foco. Fechar o relatório, desfazer a conclusão com Ctrl+Z e conferir de novo | A pausa impede uma segunda sessão. O relatório separa a primeira ocorrência com 15 min previstos da próxima com 30 min. Desfazer retira o vínculo com a conclusão, preserva os dois tempos e mantém o relógio encerrado | | |
| 15.18 | No perfil de origem, pausar o foco em uma tarefa exclusiva e exportar o JSON. Em outro perfil, pausar uma sessão local diferente e abrir a prévia de Mesclar. Retomar a sessão local na segunda janela e tentar confirmar na primeira. Pausar de novo. Selecionar o arquivo e mesclar duas vezes, conferindo a prévia e o relatório a cada vez. Exportar o resultado e comparar `tables.focus_sessions` pelos IDs | A primeira confirmação avisa que a prévia perdeu a validade. A primeira mescla válida traz a tarefa e a sessão importada encerrada. A segunda não duplica a tarefa nem o tempo. Há uma linha por ID. A sessão da origem está em `finished` e a local em `paused` | | |
| 15.19 | No perfil de ensaio com uma lista grande, buscar duas tarefas de nomes bem diferentes, abrir a segunda, fechar os detalhes, reordenar e desfazer | Depois da troca, a busca mostra apenas o novo resultado. Os detalhes pertencem à segunda tarefa e desfazer recupera a ordem | | |
| 15.20 | Com o Gerenciador de Tarefas aberto, usar uma segunda janela, editar e desfazer, registrar foco e fechar a janela extra a cada poucos minutos por uma hora. Alternar trabalho e repouso. Incluir 11 tarefas para hoje. Conferir o total de Ver todas na bandeja. Editar o título de uma das dez tarefas exibidas e abri-la pelo menu. Sair pela bandeja e reabrir | O menu mostra dez tarefas e informa o total. O título atualizado abre a tarefa correta. A segunda janela fecha a cada ciclo. A contagem de janelas volta ao valor inicial. O tempo de foco permanece no relatório. Anotar processos, memória e lentidão nos períodos ativos e de repouso | | |
| 15.21 | Na janela com mais de 750 px, abrir Adicionar tarefa pelo teclado na barra lateral. Reduzir até a barra se recolher, pressionar Esc e Enter. Repetir com Buscar | O Narrador anuncia Abrir a barra lateral depois de Esc. Enter mostra a barra. Se a janela voltar a ser larga antes de Esc, o foco volta ao controle inicial | | |
| 15.22 | Com a janela estreita, colocar o foco em Carga do dia, abrir Buscar com F, usar Tab e Esc. Abrir Adicionar tarefa com Q, digitar um rascunho, usar Esc e cancelar o descarte | Buscar devolve o foco a Carga do dia. Depois de cancelar o descarte, o texto e o foco permanecem no campo do rascunho. A barra não abre sozinha | | |
| 15.23 | Alternar entre monitores com escalas diferentes. Em Adicionar tarefa e Buscar, navegar com Tab e Shift+Tab, depois Esc. Repetir em inglês, com tema escuro e movimento reduzido | O foco continua visível dentro da caixa, sem texto cortado. O retorno por Esc preserva a posição da janela e permite continuar a navegação pelo teclado | | |
| 15.24 | Em um perfil de teste, arquivar um subprojeto. Arquivar o projeto principal e restaurá-lo. Repetir com uma tarefa dentro de uma seção e depois com uma subtarefa. Exportar e restaurar a cópia em outro perfil de teste | Os itens arquivados separadamente ficam em **Arquivados**, inclusive após restaurar a cópia. Os demais voltam com o respectivo grupo | | |
| 15.25 | Em Filtros e Etiquetas, clicar com o botão direito no nome de um filtro. Escolher rapidamente Adicionar filtro abaixo. Cancelar com Esc e repetir criando um filtro. Repetir pelo teclado com Shift+F10, seta para baixo e Enter | Ao abrir, o teclado vai ao nome. Depois de cancelar ou criar, o foco volta ao nome do filtro original. A nova linha aparece logo abaixo apenas quando se confirma a criação | | |

## Modelo de issue

```markdown
**Versão:** vX.Y.Z (instalador da release ou artefato do CI)
**Sistema:** Windows 11 23H2 x64, escala 150%, 2 monitores
**Etapa do roteiro:** 5.3
**Passos:**
1. …
**Esperado:** …
**Aconteceu:** …
**Evidência:** print ou vídeo; pasta de registros (Preferências → Backups → Registros do app)
**Frequência:** sempre / às vezes / uma vez
```

## Histórico — registro da v0.1.0

Data: 04/12/2026
Tag: `v0.1.0`
Commit validado: `a56edf3`

A CI valida o binário empacotado (inicialização, SQLite nativo e backup/restore via CLI) nas três plataformas. Esta matriz cobre a validação manual de interface e instalação.

> A v0.2.0 reutiliza a matriz manual da v0.1.0 e adiciona validação automatizada de E2E, offline e restore inválido no CI. A validação manual de UI em Windows/macOS continua pendente (M7).

### Linux x86_64

Ambiente: WSL2 + WSLg, Ubuntu 24.04.

| Verificação | Resultado | Evidência |
|---|---|---|
| Abrir o app empacotado | ✅ | janela principal abriu no WSLg |
| Tray criado | ✅ | log `[main] tray ready` |
| Quick add global registrado | ✅ | log `global quick add shortcut ready: Control+Space` |
| Quick add em janela própria | ✅ | janela `index.html?window=quick-add` abriu via `reado://quick-add` |
| Criar tarefa pelo quick add | ✅ | tarefa apareceu na janela principal após evento `tasks-changed` |
| Deep links para tarefa/view | ✅ | `reado://task/<id>` abriu o detalhe; `reado://today` abriu Hoje |
| Fechar para tray e reabrir | ✅ | processo permaneceu vivo; deep link recriou a janela |
| Preferências | ✅ | diálogo abriu e salvou `timeFormat` no SQLite |
| Backup automático | ✅ | arquivo criado em pasta local; retenção 36 → 30 |
| Backup/restore com anexo | ✅ | arquivo restaurado com conteúdo `Anexo do backup M5.` |
| Lembrete | ✅ | `fired_at` gravado pelo scheduler |
| Notificação nativa visível | ⚠️ | WSL não possui serviço de notificação (`org.freedesktop.Notifications`); disparo registrado no banco |
| AppImage | ✅ | artefato `ReaDo-0.1.0-x86_64.AppImage` (147.299.721 bytes) |

#### Acessibilidade e atalhos — Linux

| Verificação | Resultado | Evidência |
|---|---|---|
| `?` abre a ajuda de atalhos | ✅ | diálogo `Atalhos de teclado` com foco no botão “Fechar ajuda” |
| Foco preso no modal | ✅ | 12 `Tab`s consecutivos mantiveram o foco dentro do diálogo |
| `Esc` fecha e restaura o foco | ✅ | foco voltou ao botão “Abrir ajuda de atalhos” da sidebar |
| Auditoria axe-core (claro) | ✅ | 0 violações em caixa de entrada, Preferências, paleta, busca, quick add, detalhe e ajuda de atalhos |
| Auditoria axe-core (escuro) | ✅ | 0 violações nos mesmos fluxos |
| Contraste WCAG AA | ✅ | testes de `contrastRatio` com botões, textos e tokens de tema |
| Navegação por teclado | ✅ | `Ctrl+K`, `Ctrl+,`, `Ctrl+Z`, `Ctrl+Shift+P`, `Q`, `I`, `T`, `U` e `?` validados |
| Movimento reduzido | ✅ | regra `prefers-reduced-motion` aplicada globalmente |

#### E2E Playwright — Linux

Execução local contra `release/linux-unpacked/rea-todoist` (app empacotado):

```text
Running 4 tests using 1 worker
✓ cria, conclui e desfaz uma tarefa
✓ importa uma exportação CSV do Todoist pelo app empacotado
✓ arquiva e restaura uma tarefa
✓ abre a ajuda de atalhos com ? e fecha com Esc
✓ reordena tarefas por arrastar e desfaz/refaz
✓ cria projeto, arquiva com tarefas e desfaz/refaz
✓ exclui projeto com tarefas e desfaz
✓ edita projeto e desfaz/refaz
✓ reordena projetos e desfaz
✓ primeiro uso mostra onboarding e atalhos
✓ bloqueia rede e não carrega recursos externos
✓ restore inválido não altera os dados existentes
15 passed (20.1s)
```

Cada teste usa um `--user-data-dir` temporário, então o banco SQLite nasce vazio e é descartado ao final. O CI Linux roda a mesma suíte com `xvfb-run -a npx playwright test` após o empacotamento. Run `47441469687`: etapa E2E verde, 9 testes em 15,2 s.

#### Undo/redo de reordenação e projetos — Linux

| Verificação | Resultado | Evidência |
|---|---|---|
| Arrastar tarefas e desfazer | ✅ | ordem Alpha/Beta inverteu, undo restaurou e redo inverteu novamente |
| Reordenar projetos e desfazer | ✅ | arrastar na sidebar gerou histórico e restaurou a ordem |
| Criar projeto e desfazer | ✅ | projeto sumiu ao desfazer e voltou ao refazer |
| Editar projeto e desfazer | ✅ | nome renomeado foi restaurado pelo undo |
| Excluir projeto com tarefas | ✅ | undo restaurou projeto e tarefa |
| Arquivar projeto com tarefas | ✅ | undo restaurou projeto e tarefas arquivadas |
| Payload de projeto | ✅ | testes de `parseProjectHistoryPayload` e `planHistory` |

#### Performance — 10 mil tarefas

Teste automatizado `e2e/performance.spec.ts` contra o binário empacotado:

| Verificação | Resultado | Evidência |
|---|---|---|
| Importar backup com 10 mil tarefas | ✅ | 306 ms |
| Abrir a lista | ✅ | 599 ms até a primeira tarefa visível |
| IPC `bootstrap` | ✅ | 71 ms para 10.000 tarefas |
| Busca por tarefa específica | ✅ | 28 ms |
| Arrastar e reordenar | ✅ | 697 ms |
| Undo da reordenação | ✅ | 191 ms |
| Renderização inicial | ✅ | 200 linhas / 5.393 nós DOM |
| “Mostrar mais” | ✅ | 400 linhas |

#### Onboarding e segurança — Linux

| Verificação | Resultado | Evidência |
|---|---|---|
| Onboarding de primeiro uso | ✅ | “Bem-vindo ao ReaDo”, dicas e ações |
| Atalhos pelo onboarding | ✅ | “Ver atalhos” abre o diálogo |
| Bloqueio de rede no app empacotado | ✅ | `fetch` externo falha; nenhum recurso `http(s)` no DOM |
| Restore corrompido | ✅ | exit code não zero e tarefa original preservada |
| Backup de versão incompatível | ✅ | exit code não zero e banco intacto |
| Mesclar backup | ✅ | dados atuais preservados, projeto/tarefa adicionados e etiqueta existente reutilizada |
| Mesclar duas vezes | ✅ | sem duplicação de projeto, tarefa ou etiqueta |
| Abrir página de releases | ✅ | `shell.openExternal` recebeu a URL do release mais recente |

#### Undo/redo de etiquetas — Linux

| Verificação | Resultado | Evidência |
|---|---|---|
| Criar etiqueta e desfazer/refazer | ✅ | etiqueta some no undo e volta no redo |
| Editar etiqueta e desfazer/refazer | ✅ | nome restaurado pelo undo |
| Reordenar etiquetas e desfazer | ✅ | arrastar na sidebar restaura a ordem |
| Excluir etiqueta vinculada | ✅ | undo restaura etiqueta, tarefa e chip `@etiqueta` |
| Payload de etiqueta | ✅ | `parseLabelHistoryPayload` e `planHistory` |

No CI (`47456790965`): startup 1.415 ms, bootstrap 119 ms, busca 52 ms, drag 919 ms e undo 268 ms. O CI também gera `latest*.yml`, `.zip` do macOS e blockmaps para o updater.

### Release v0.2.0

Run de CI da tag **47453277603** (commit `c35d835`), três jobs verdes:

| Artefato | Tamanho | SHA-256 |
|---|---:|---|
| `ReaDo-0.2.0-x86_64.AppImage` | 147.324.246 | `0477901f...95a651` |
| `ReaDo-0.2.0-x64.exe` | 135.965.593 | `bf297e78...26413e` |
| `ReaDo-0.2.0-arm64.dmg` | 141.488.137 | `9bc64836...0ad15` |

Release: https://github.com/PedroHenriquePdR/reado/releases/tag/v0.2.0

### Windows x64

| Verificação | Resultado | Evidência |
|---|---|---|
| Empacotamento NSIS | ✅ | CI Ubuntu/Windows runner |
| Smoke test do binário empacotado | ✅ | `--export-backup` e `--import-backup` com exit 0 |
| Instalação pelo `.exe` | ⏳ pendente | precisa de máquina/VM Windows com sessão gráfica |
| Tray, quick add, notificações, UI | ⏳ pendente | precisa de máquina/VM Windows |
| Uninstall | ⏳ pendente | precisa de máquina/VM Windows |
| Instalador | ✅ | `ReaDo-0.1.0-x64.exe` (135.949.612 bytes) |

### macOS arm64

| Verificação | Resultado | Evidência |
|---|---|---|
| Empacotamento DMG | ✅ | CI macOS runner arm64 |
| Smoke test do app empacotado | ✅ | `--export-backup` e `--import-backup` com exit 0 |
| Montar DMG e arrastar para Applications | ⏳ pendente | precisa de Mac com sessão gráfica |
| Gatekeeper, tray/menu bar, quick add | ⏳ pendente | precisa de Mac |
| Notificações e backup | ⏳ pendente | precisa de Mac |
| DMG | ✅ | `ReaDo-0.1.0-arm64.dmg` (141.470.813 bytes) |

### Pendências para concluir o M7

1. Instalar e validar a UI no Windows (tray, quick add, notificações, uninstall).
2. Instalar e validar a UI no macOS (DMG, Gatekeeper, tray/menu bar, notificações).
3. Registrar falhas encontradas e abrir issues.

O M8 (assinatura/notarização) também depende de certificados e de uma máquina Windows/macOS para validar a instalação sem avisos.
