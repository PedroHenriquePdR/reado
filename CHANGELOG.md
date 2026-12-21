# Changelog

Todas as mudanças relevantes do ReaDo.

## [Não publicado]

## [0.52.0] — 2026-12-21

### Voltar ao filtro depois de usar o menu (E167c)

- Em Filtros e Etiquetas, ao escolher rapidamente Adicionar filtro abaixo, o teclado volta ao nome do filtro de origem depois de criar ou cancelar. A navegação pelos submenus continua disponível.

### Restauração de itens arquivados separadamente (E167b)

- Restaurar um projeto, uma seção ou uma tarefa mantém arquivados os itens que você arquivou separadamente, mesmo quando as novas ações ocorrem no mesmo milissegundo. As confirmações antigas perdem a validade ao arquivar o item outra vez.
- Cópias existentes continuam legíveis. Se ações anteriores já ficaram com a mesma marca, o ReaDo pode não conseguir separá-las ao restaurar.

### Retorno do teclado depois de redimensionar (E167)

- Se você abrir Adicionar tarefa ou Buscar pela barra lateral e reduzir a janela até a barra se recolher, Esc leva ao botão Abrir a barra lateral. O foco de outro campo aberto nesse intervalo permanece nele.

### Conferência da interface (E166)

- A bateria de interface confere a posição e o tamanho da Busca, a fonte efetiva no título de Hoje e a navegação pelo teclado em português e inglês.

## [0.51.0] — 2026-12-21

### Conferência de janelas no ensaio de uma hora (E165e)

- O ensaio de uma hora aguarda a saída da janela fechada da lista do Electron antes de ler os processos das janelas restantes. Ainda identifica uma janela que só ficou oculta.

### Teste da bandeja no Electron (E165d)

- O teste de troca de idioma aguarda o ciclo de eventos do Electron antes de acionar a bandeja. Também detecta se um erro impediu a atualização do menu.

### Favoritos na bandeja do Linux (E165c)

- Alterar o título de uma tarefa visível preserva o submenu de **Favoritos** no Linux. O menu acompanha mudanças de idioma, nome, ordem e destino dos favoritos.

### Memória da bandeja (E165b)

- Ao editar uma tarefa, o ReaDo mantém o menu da bandeja se os comandos continuarem iguais. O menu guarda os dados das dez tarefas que pode exibir e informa o total de Ver todas.

### Ensaio de uso prolongado (E165)

- O novo comando `npm run test:endurance` acompanha uma hora de uso após o aquecimento. A prova alterna trabalho e repouso, verifica as janelas e confere os tempos registrados depois de reiniciar o aplicativo.

### Medições com 50 mil tarefas (E164)

- O teste de desempenho agora mede também bases com 50 mil tarefas. Confere a quantidade importada, o resultado da busca, a tarefa aberta, a reordenação e o desfazer.
- O teste de memória em Linux mede cinco aberturas com 10 mil, 25 mil e 50 mil tarefas.

## [0.50.0] — 2026-12-20

### Controles e relatório de foco (E163)

- Use **Iniciar foco**, **Pausar foco**, **Retomar foco** e **Encerrar foco** nos detalhes da tarefa ou pela paleta de comandos. A barra lateral mostra a sessão atual.
- Em **Produtividade → Tempo de foco**, compare a previsão com o tempo trabalhado hoje, nos últimos sete ou 30 dias ou em todo o histórico. Cada ocorrência tem sua própria previsão. O tempo sem estimativa aparece separado.

### Persistência das sessões de foco (E162)

- O ReaDo salva o tempo de foco por tarefa e ocorrência. Ao suspender o computador, a sessão entra em pausa. Se o aplicativo terminar de forma inesperada, ele recupera a última medição salva em pausa.
- As cópias passam a guardar as sessões. Ao restaurar ou mesclar, as sessões importadas entram encerradas. Mesclar conserva a sessão que já estava aberta no perfil.

## [0.49.0] — 2026-12-20

### Carga do dia (E161)

- Em Hoje, Em breve e no Calendário, abra **Carga do dia** para conferir os minutos previstos, ocupados e em conflito. Os filtros valem antes de mostrar mais tarefas.
- A lista de conflitos permite abrir uma tarefa e voltar pelo teclado. As ocorrências futuras aparecem como itens de leitura.

### Cálculo da carga (E160)

- A previsão do dia inclui tarefas sem horário. Blocos que atravessam a meia-noite contam pelo trecho de cada dia.
- Duas tarefas no mesmo horário ocupam o intervalo uma vez. O cálculo também mostra por quanto tempo há conflito.
- O Calendário deixa de projetar uma série horária quando falta um instante inicial válido.

## [0.48.0] — 2026-12-20

### Conferir antes de recuperar (E159)

- Antes de importar ou mesclar, confira o arquivo, o impacto nos seus dados e os avisos em português ou inglês. Esc cancela sem gravar.
- A confirmação vale uma vez na janela da escolha. Se o arquivo, um anexo ou o perfil mudar, reabra a prévia. A linha de comando continua disponível sem confirmação interativa.

### Simulação da recuperação (E158)

- O ReaDo pode simular uma restauração ou mescla em memória. A simulação calcula inclusões, perdas, substituições e reaproveitamento de etiquetas, além do volume de anexos legíveis.
- As correções de tarefas importadas ficam restritas ao banco da operação. O leitor recusa bytes inválidos mesmo quando o restante do JSON está completo.

## [0.47.1] — 2026-12-20

### Atualizador e distribuição

- A dependência `semver` de `electron-updater` foi corrigida para 7.8.6. A regra de resolução limita a alteração à faixa afetada pelo [aviso GHSA-rfgr-cjwv-66j6](https://github.com/advisories/GHSA-rfgr-cjwv-66j6).
- O ensaio do Windows verifica a instalação da v0.47.0 e a atualização para a v0.47.1, com conferência do Registro, dos dois pacotes e dos dados de seis tabelas.

### Teclado nos submenus (E157c)

- Clicar no item que já abriu um submenu com o ponteiro mantém o foco no submenu. A navegação por Home, End e setas continua no destino correto, inclusive em **Importar e exportar**.

### Nomes das exportações (E157b)

- **Exportar** e a linha de comando pedem outro nome se o arquivo usar o padrão reservado a uma cópia automática ou prévia. Isso mantém a exportação fora da rotação da pasta.

### Recuperação de dados (E157)

- **Importar** e **Mesclar** indicam o que o arquivo já omitia, os anexos sem conteúdo registrado, as colunas ignoradas e a situação da cópia de segurança prévia. Um anexo vazio continua válido.
- A restauração para se a cópia prévia falhar. A mescla pode continuar com aviso. A rotação protege o arquivo de origem e conserva até cinco cópias prévias de cada tipo.
- O resultado permanece na janela que iniciou a recuperação. Os comandos de backup recusam um perfil já aberto e enviam os avisos à saída de erro.

### Gravação de backups (E156)

- **Fazer backup agora** só confirma depois de gravar. A falha indica se é preciso verificar o destino, as permissões ou o espaço livre. O agendamento continua depois de uma falha.
- Se um anexo faltar, a cópia conserva os dados disponíveis, informa quantos anexos ficaram de fora e aparece como **Parcial** na lista. As parciais têm rotação própria e não consomem vagas das completas.
- Uma exportação parcial requer um nome livre. Falhas de gravação preservam o arquivo anterior. A lista nas janelas abertas acompanha a pasta confirmada.

## [0.47.0] — 2026-12-17

### Atualização no Windows (E155)

- O ensaio automático instala a v0.46.0 em um ambiente descartável, cria um perfil de teste e atualiza para a v0.47.0.
- O ensaio confere o Registro para proteger o destino da atualização. A verificação inclui os dois pacotes, os resumos SHA-256 e SHA-512 dos instaladores e a comparação das exportações com seis tabelas do banco antes e depois da atualização.
- O teste de banco mais novo verifica que a CLI recusou a exportação, preservou o arquivo e não criou a cópia. O teste libera seu próprio perfil ao terminar.

### Interface e desktop (E154)

- A Adição rápida mostra “Nome da tarefa” no campo vazio. Revimos o contraste, o fundo, os ícones e as transições nos dois temas. Ativar a redução de movimento também interrompe uma abertura já iniciada.
- Configurações identifica cada atalho em conflito e conserva as combinações anteriores. Gravar um atalho de zoom mantém a ampliação da janela. É possível limpar uma preferência mesmo quando o sistema recusa a combinação.
- A bandeja, a ajuda e as janelas abertas acompanham a troca e a limpeza dos atalhos. Ao ocultar ou fechar a última janela que estava gravando, os atalhos voltam a funcionar.
- Ao reabrir o app, a janela cabe na área útil de um monitor conectado. Iniciar minimizado volta a funcionar depois de fechar a janela maximizada. A Adição rápida global acompanha a tela do ponteiro.
- Uma janela global oculta deixa de impedir o encerramento sem bandeja. Se for a única janela aberta, trocar de aplicativo conserva o rascunho e o envio em andamento.
- Na janela global, Esc também funciona na descrição e nos botões. O erro ao salvar aparece junto do rascunho, inclusive em lote. A lista de sugestões se recolhe ao enviar e a prévia de muitas etiquetas ganha rolagem. O título da janela e os formatos de data em Configurações acompanham o idioma ativo.
- Os testes de Tema conferem as posições das amostras de cor conforme a quebra de linha da fonte do sistema. A bateria de desempenho passa a incluir uma base de 25 mil tarefas e confere a troca de busca até o último item.

## [0.46.0] — 2026-12-17

### Teste de criação por modelo (E153b)

- Após uma recusa, o teste aguarda o campo voltar a aceitar edição e confere se o reenvio criou um único projeto.

### Comentários, modelos e configurações (E153)

- A conversa da Entrada e de cada projeto tem abas de Comentários e Atividade. O histórico acompanha novas publicações sem revelar o corpo do comentário.
- O compositor aceita anexos locais e permite repetir a prévia. A exclusão com anexo pede confirmação e oferece Desfazer. Um rascunho em conflito continua disponível para revisão. Arquivos de pastas diferentes ficam separados mesmo com nome e tamanho iguais.
- Abra Modelos na barra lateral para buscar modelos locais, importar um CSV ou criar um projeto. A busca aceita nomes sem acento. O aviso de importação só oferece Desfazer para o modelo que você importou.
- Em Configurações, a seção selecionada recebe o foco. Uma gravação recusada restaura a opção anterior. Fazer backup agora aguarda a confirmação da pasta. Mudar de idioma preserva o destino e o histórico das janelas.

### Concluídas, Relatórios e Arquivados (E152)

- Concluídas agora permite percorrer mais de 500 ocorrências. Filtre por semana, mês ou dia e identifique projetos de mesmo nome pelo caminho. Datas inválidas de backups antigos ficam sinalizadas e você pode continuar até a próxima página.
- Os relatórios mantêm o filtro da Entrada em outra janela. A exportação inclui todas as páginas do filtro e usa o nome do destino para os comentários.
- Busque pelo nome em Arquivados. Uma confirmação antiga não pode mais excluir uma tarefa restaurada em outra janela. Desfazer respeita a mudança que gerou o aviso, mesmo com duas janelas abertas.
- Se restaurar uma subtarefa sozinha, ela volta ao nível principal enquanto a tarefa de origem continua arquivada. As subtarefas recuperadas junto com ela continuam vinculadas.

## [0.45.0] — 2026-12-17

### Em breve e reagendamento (E151)

- Percorra as semanas e escolha um dia para ir até ele. O título do mês acompanha a seleção e o calendário compacto permite rolar entre meses.
- Reagendar mantém a seleção de atrasadas feita ao abrir o seletor. Quando houver conflito ou o dia ultrapassar o fim da repetição, o seletor fica aberto para corrigir a escolha.
- Rascunhos em dias vazios continuam disponíveis ao voltar para Hoje ou rolar para outra semana, inclusive após a meia-noite. Reagendar e Adiar preservam as tarefas e subtarefas concluídas.
- Ao ordenar as tarefas do dia ou soltar uma tarefa na barra lateral, o ReaDo verifica alterações em outras janelas antes de gravar.
- Datas ilegíveis de backups antigos agora permitem correção pelo teclado.
- Corrigidos o destino ao soltar na lista, a virada de ano, o contraste dos dias da semana e o travamento no fim do ano 9999.

### Calendário mensal e navegação (E150)

- O mês mostra seis semanas, com rolagem contínua. Em Mostrar, alterne entre Mês, Semana e 3 dias sem perder o dia escolhido.
- Sem data ganhou paginação. As prévias de repetição agora entram na contagem de itens ocultos do dia. Shift+G abre o período e revela a tarefa.
- Corrigidos o escopo da Entrada, o foco nas viradas de mês e a previsão da hora ao arrastar durante a mudança de horário de verão.
- Corrigidos os saltos de três dias e a perda de foco em janelas baixas. Uma data inexistente em um backup antigo já não trava o calendário.

## [0.44.0] — 2026-12-17

### Destinos, etiquetas e prioridades (E149)

- A Adição rápida permite escolher a prioridade, o projeto e as etiquetas sem sair da tarefa. O texto com # e / também distingue projetos e seções com o mesmo nome.
- No menu da tarefa, Mover para abre junto à opção. Esc volta ao menu. No painel, a primeira pressão de Esc fecha só o seletor.
- Escolhas rápidas de etiquetas preservam as anteriores. A criação e a mudança em lote recusam seções que já trocaram de projeto e etiquetas que deixaram de existir.
- Se outra janela retirar um projeto ou uma etiqueta, Enter aguarda outra escolha. É possível excluir uma etiqueta indisponível do rascunho e concluir a edição.

### Mostrar e personalizar as visualizações (E148)

- Os quatro modos cabem na mesma linha. Use as setas para mudar de modo e abra as listas para agrupar, ordenar e filtrar.
- Agora é possível procurar etiquetas, combinar prioridades e recolher as seções do menu. Desfazer recupera as opções anteriores à redefinição.
- Corrigidas perdas de escolhas rápidas ao trocar de projeto ou usar duas janelas. Uma gravação tardia preserva o rascunho que já está aberto. O calendário aplica os filtros também às tarefas sem data.

## [0.43.0] — 2026-12-17

### Repetição e lembretes (E147)

- Use Repetir para escolher um intervalo comum ou personalizar a série. A prévia considera o fim da série e a repetição a partir da conclusão.
- Na Adição rápida, escolha a data e a hora do lembrete ou indique quanto tempo antes da tarefa quer receber o aviso. Também é possível escrever a expressão com `!` no título.
- Ao colar várias linhas, cada tarefa herda os lembretes do rascunho ou usa os que você escreveu na linha. Se houver uma antecedência sem horário, o lote inteiro fica disponível para corrigir.
- Desfazer e Refazer incluem os avisos criados com a tarefa. Um lembrete que já apareceu continua registrado como entregue.

### Data, hora e duração (E146)

- O seletor de data permite rolar entre os meses e voltar às datas anteriores com o teclado. Use a ação Hora para escolher ou digitar o início, a duração e o término, inclusive depois da meia-noite.
- A Adição rápida aceita a duração antes mesmo do título. Ao colar várias linhas, cada tarefa herda a duração ou usa a própria.
- Salvar reúne as mudanças em um passo de Desfazer. Se outra janela tiver alterado os valores em edição, o ReaDo mantém o rascunho e avisa do conflito.

## [0.42.0] — 2026-12-16

### Exibição e desempenho (E145)

- As verificações da Entrada, Adição rápida, Lista, Painel, Tabela e Calendário cobrem seis tamanhos de janela e quatro escalas nos temas claro e escuro.
- Um ensaio opcional no Linux mede o tempo até a primeira tarefa da Entrada e a memória usada pelo aplicativo com 10 mil tarefas na base.

### Pacotes e instalação (E144)

- Cada pacote inclui apenas o módulo SQLite do seu sistema e arquitetura. Os dados continuam no esquema 25.
- O empacotamento confere o conteúdo e a integridade do módulo. O teste de atualização no Windows compara tarefas, subtarefas, projetos, seções, comentários e etiquetas antes e depois da instalação.

## [0.41.0] — 2026-12-16

### Reagendamento e repetição (E143)

- Arraste para outro dia na mesma altura para manter a hora completa da tarefa. A prévia usa o horário do dia de destino e o leitor de tela anuncia a data e a hora.
- A semana e o mês respeitam o último dia da repetição. Se uma tarefa do lote ultrapassar o limite, as datas e os lembretes do lote inteiro continuam como estavam.
- Ao soltar rapidamente, vale a última posição do ponteiro. Mudar de projeto ou de semana durante o gesto cancela a movimentação. Uma alteração concorrente da data ou da série fica protegida.
- Na importação, se a repetição interpretada a partir do texto acabar antes da data exata do arquivo, o ReaDo avisa e conserva a data e a hora. As outras tarefas continuam entrando normalmente.

### Semana no Calendário (E142)

- Tarefas com horários sobrepostos ficam lado a lado. A faixa de dia inteiro tem rolagem própria para deixar os horários à vista.
- Arraste a borda inferior para mudar a duração. Com o teclado, use Tab para chegar à borda, as setas para ajustar e Enter para salvar. Esc cancela a prévia.
- Ao arrastar uma tarefa, o cartão acompanha o ponteiro e o novo horário aparece à frente dele, inclusive nas semanas com muitos compromissos.

## [0.40.0] — 2026-12-16

### Verificação da lista e do Painel (E141b)

- O teste da colagem em uma única tarefa distingue a linha salva do rascunho. No Painel, o teste do menu pelo teclado aguarda o fim do redimensionamento da janela. A prova de subtarefas separa o clique nos detalhes do gesto de arrastar.

### Cartões do Painel (E141)

- Clique na área livre do cartão para abrir os detalhes. A data abre o seletor e **Mais ações** dá acesso ao menu. Os controles ficam disponíveis também pelo teclado.
- Em projetos e grupos, a indicação do arraste acompanha a coluna e a linha escolhidas. Esc volta à origem. Ao confirmar pelo teclado, o foco acompanha a tarefa.
- Na visão **Em breve**, a soltura rápida considera o último dia sob o ponteiro. Soltar fora das colunas ou sobre a barra de rolagem cancela a mudança.

### Tabela (E140)

- Altere a data ou o prazo pela própria célula. Tab e Shift+Tab mantêm o controle visível, inclusive quando a tarefa muda de grupo ou página.
- Clique no cabeçalho para alternar entre ordem crescente, decrescente e manual. Ajuste as colunas com o ponteiro ou as setas. Enter e clique duplo recuperam a largura inicial.
- As setas dos Detalhes seguem a ordem visível também na Tabela. Tarefas com hora perto da meia-noite respeitam o dia local na ordenação por Data.

## [0.39.0] — 2026-12-16

### Continuidade da edição nos detalhes (E139b)

- Depois de **Salvar**, o foco volta ao título. Se você já estiver escrevendo em outro campo, o ReaDo mantém o cursor nele.
- Pode continuar escrevendo durante a gravação. O novo texto fica em edição até você salvá-lo ou sair do campo. Voltar a escrever também cancela uma troca de tarefa que estava aguardando a resposta.

### Detalhes, subtarefas e comentários (E139)

- Use Tab para passar pelo título, pela descrição, por **Cancelar** e por **Salvar**. Um único Desfazer reverte a alteração dos dois campos.
- O primeiro Esc recolhe o campo de comentário vazio. O segundo fecha o painel e volta à tarefa. Se houver texto ou arquivos pendentes, você pode cancelar a saída e continuar escrevendo.
- Se outra janela excluir a tarefa ou o comentário em edição, você pode copiar o rascunho. Desfazer a exclusão também recupera a subtarefa em preparo com seus anexos.

### Criação e edição de tarefas (E138)

- Com **Uma tarefa só**, a colagem substitui a seleção ou começa no cursor. **Uma por linha** avisa quando a descrição escrita vai acompanhar todas as tarefas.
- O título longo rola em uma área de até 200 px. O contador ocupa outra linha. Ao passar do limite, a colagem respeita caracteres compostos e trechos formatados. Dá para desfazer em cada campo.
- O Tab chega a **Adicionar** mesmo com o título vazio. O envio depende de preencher o título. Ao cancelar a inclusão na lista, o teclado volta ao botão que a abriu.
- Mudar o idioma em outra janela preserva a edição e as opções de colagem.

## [0.38.0] — 2026-12-15

### Movimento reduzido (E137c)

- Com a opção de reduzir movimento do sistema ativa, a Adição rápida, a busca e as outras caixas aparecem com o tamanho final desde o primeiro quadro.

### Testes de comentários (E137b)

- A prova de reenvio de comentários em tarefas e projetos agora aguarda o desbloqueio do campo e do botão depois de um erro. O comportamento do aplicativo permanece o mesmo.

### Lista e navegação (E137)

- Em janelas de até 810 px, a linha mostra **Editar** e **Mais ações**. Com a tarefa em foco, T abre a data e C abre os comentários. As quatro ações aparecem a partir de 811 px.
- Ao sair dos comentários, o teclado volta à tarefa de origem mesmo depois de redimensionar a janela ou abrir uma subtarefa.
- A Entrada vazia ganhou uma ilustração própria. O painel lateral e os menus receberam ajustes nos ícones, nas cores e no realce da opção em foco.

### Dicas de comandos e atalhos (E136)

- Passe o ponteiro sobre as ações da barra lateral, do histórico, de uma tarefa ou da Adição rápida. As dicas mostram o comando e as teclas disponíveis. Elas também aparecem na navegação por teclado.
- A dica acompanha a troca de idioma. Ao usar um atalho, abrir um menu ou arrastar uma tarefa, ela sai do caminho.

## [0.37.0] — 2026-12-15

### Cores da interface (E135b)

- Filtros e Etiquetas, Configurações e Produtividade usam as cores da folha de estilos global. Os tons foram preservados nas sete paletas.

### Busca nas Configurações (E135)

- Digite o nome de uma seção ou opção, com ou sem acento. As sugestões mostram onde a opção fica e mantêm a lista de seções disponível.
- Use as setas e Enter ou clique para ver a opção sem ativá-la. Esc limpa o texto. Em uma janela estreita, a seção escolhida permanece visível ao redimensionar.

### Instalação, backups e atualizações (E134)

- Ao abrir dados de uma versão mais nova, o ReaDo preserva o arquivo. Se não conseguir abrir o banco, mostra como localizar a pasta para recuperação.
- Restaurar exige um backup completo e uma cópia de segurança dos dados atuais. Se faltar uma tabela necessária ou a cópia falhar, os dados são mantidos. A opção **Mesclar** continua aceitando arquivos parciais.
- Todas as janelas acompanham a atualização. O ReaDo evita consultas, downloads e pedidos de instalação repetidos. Você pode tentar de novo após uma falha. A instalação só começa com **Instalar e reiniciar**.

### Listas grandes e ações em lote (E133)

- A busca e a seleção de intervalos ficaram mais rápidas. Reordenar um dia já organizado grava só as posições que mudaram. Mover uma tarefa dentro da seção preserva as subtarefas.
- O botão **Desfazer** dos avisos fica vinculado à ação que você acabou de fazer, mesmo com outra janela aberta. Repetir a mesma posição ao mover mantém a opção de refazer.
- Se um lote ultrapassar o espaço do histórico, o ReaDo avisa e mantém os dados intactos. Divida a seleção em grupos menores.

## [0.36.0] — 2026-12-15

### Testes de interface (E132b)

- A verificação de Produtividade considera a fonte disponível no sistema e confere o alinhamento das abas nos dois temas.

### Recorrências, calendário e produtividade (E132)

- Séries por hora respeitam o fim da repetição e os horários que passaram. Adiar leva a tarefa e os lembretes ao próximo horário sem registrar uma conclusão.
- Use o novo botão do seletor para voltar ao mês atual. No calendário, Page Up e Page Down atualizam o título junto com o foco. A semana abre com o primeiro horário inteiro.
- Acompanhe suas metas em barras semanais por projeto. As sequências respeitam folgas e férias. As estatísticas só contam os dias até hoje.
- Em duas janelas, o botão **Desfazer** do aviso de conclusão fica vinculado à tarefa que você concluiu.

### Busca e filtros (E131)

- Abra o menu de um filtro para adicionar outro acima ou abaixo, ou duplicá-lo. A cópia mantém a consulta, a descrição e a cor. Desfaça cada ação em um passo.
- Use `buscar:`, `search:` ou `q:` na Busca para procurar texto nas tarefas. Se a consulta tiver um erro, corrija no próprio campo. Para salvá-la, escolha **Salvar como filtro**. A consulta pode ter até 1.024 caracteres.

## [0.35.0] — 2026-12-14

### Arraste no Painel (E130)

- No Painel de um projeto, mova um cartão pelo teclado e continue com o foco nele. Cada seta lateral percorre uma coluna, inclusive quando ela está recolhida.
- Solte um cartão no espaço livre da coluna para colocá-lo no fim. Sair do projeto ou soltar fora de uma coluna cancela o movimento. O leitor de tela anuncia o destino da soltura.

### Duplicação em lote (E129)

- Em Mais ações, duplique várias tarefas de uma vez. As cópias mantêm as etiquetas, as datas e as subtarefas ativas. Desfaça ou refaça o lote inteiro em um passo.
- Arquivar pela barra de seleção atualiza a lista. Os avisos de Arquivar e Duplicar só desfazem a própria ação. Se a operação não couber no histórico, o ReaDo preserva os dados e pede uma seleção menor.

## [0.34.0] — 2026-12-14

### Ícones e contraste (E128)

- Os ícones da barra lateral, dos títulos, da Busca e da Adição rápida ficaram mais alinhados. O número de Hoje permanece legível na visão ativa.
- Os controles de mover, editar, agendar e comentar uma tarefa ganharam desenhos maiores, mantendo as áreas de clique.

### Paletas de cores (E127)

- Em Configurações, abra Tema e escolha uma das sete paletas. É possível manter a mesma cor ao alternar entre Claro, Escuro e Sistema.
- A cor fica salva no dispositivo e acompanha as outras janelas, inclusive a de adição global. As cores de prioridade, de datas e dos avisos de exclusão continuam independentes da paleta.

## [0.33.0] — 2026-12-14

### Tamanho dos diálogos (E126)

- Em janelas pequenas, a Adição rápida deixa uma margem de 32 px de cada lado. As sete ações cabem em duas linhas quando necessário.
- Em telas altas, Configurações mantém 64 px acima do diálogo e limita a altura a 940 px.

### Formulários de filtros e etiquetas (E125)

- Os comandos para salvar e cancelar ficam visíveis também em janelas pequenas. Escolha a cor e o favorito no próprio formulário. A prévia local do filtro inclui avisos e exemplos.
- Se outra janela mudar o item, o editor mantém o rascunho e impede que uma gravação desatualizada sobrescreva os dados. A edição também sobrevive à troca de idioma.

### Filtros e etiquetas (E124)

- Passe o ponteiro pela linha ou use Tab para favoritar, editar e abrir as ações de um filtro ou etiqueta. Shift+F10 também abre o menu. Esc devolve o foco ao controle usado.
- Os grupos e as linhas acompanham a largura da janela. Ações permanecem acessíveis por teclado após exclusão e mudanças em outra janela.
- Base atualizada para Electron 45.7.0, com as novas versões das ferramentas de desenvolvimento.

### Testes de banco (E123)

- Os testes com SQLite passam a rodar sem disparar instalações simultâneas do Electron. As provas de interface continuam usando o aplicativo empacotado.

## [0.32.0] — 2026-12-14

### Teste da Adição rápida (E121c)

- Depois de simular uma falha ao salvar, o teste espera o formulário voltar a aceitar entrada e confere o foco e o texto antes de repetir Enter. O funcionamento do aplicativo permanece igual.

### Seleção, teclado e aparência (E122)

- A barra de seleção acompanha o espaço disponível. A tecla de vírgula leva o foco ao botão Data. O menu Mais ações reúne prioridade, prazo, conclusão, adiamento, arquivamento e seleção de tudo.
- Corrigidos os seletores sobrepostos da Tabela e do Painel e os títulos de subtarefas que ficavam sem espaço na Tabela.
- Se a exclusão ou a mudança de prioridade em lote falhar, o foco volta ao botão para outra tentativa. A resposta de uma seleção anterior já não fecha uma seleção nova.
- Na visão Em breve, o mês e os controles da semana acompanham a rolagem. A faixa dos dias e a barra de seleção deixam a linha em foco visível.
- No Calendário, quando sobra pouco espaço, Sem data fica acima dos dias. O título e o horário de início continuam visíveis. Passe o ponteiro sobre a tarefa para ler o intervalo inteiro.
- Ajustados os cartões, o realce da seleção, o contorno de foco e a Adição rápida nos dois temas. Os testes do pacote conferem a fonte efetiva, as cores e os cliques com dados de demonstração.

## [0.31.0] — 2026-12-13

### Confirmação da tarefa na lista (E121b)

- Ao adicionar uma tarefa na lista, Esc e Enter já não repetem a ação sobre o título que acabou de ser salvo. A confirmação de descarte continua disponível para um rascunho novo.

### Movimento, teclado e envio (E121)

- A Adição rápida e a busca abrem e fecham com transição. A primeira tecla ou o primeiro clique já funciona durante a saída. Configurações e a barra lateral também respeitam a preferência do sistema por movimento reduzido.
- Adicionar várias vezes com Enter durante o mesmo envio não duplica tarefas ou comentários. Uma falha preserva o texto e devolve o foco ao editor se ele ainda estiver em uso.
- Ao voltar à tarefa na mesma janela, recupere um comentário cujo envio falhou enquanto outra tarefa estava aberta. É possível colar imagens em sequência e cancelar a preparação sem misturar anexos de comentários diferentes.

### Edição na lista e formatação (E120)

- Use o lápis, Editar no menu ou Ctrl+E para editar na própria lista. Ctrl+↑ e Ctrl+↓ editam a tarefa vizinha. Salve o texto, a data, o projeto, a prioridade, as etiquetas e os lembretes de uma vez. Um único desfazer restaura a tarefa.
- Selecione texto para aplicar negrito, itálico, riscado, código ou link. Descrições e comentários também têm títulos, citação e listas. Alt+F10 leva o foco à barra. Ctrl+K abre o link.
- Quando outra janela muda o mesmo campo durante a edição, o rascunho fica disponível para conferência. Ao colar um título longo, o excedente passa para a descrição sem partir um emoji.

## [0.30.0] — 2026-12-13

### Detalhes, busca e Configurações (E119)

- Em uma janela estreita, os campos da tarefa ficam abaixo da descrição. O título cresce ao digitar e o comentário continua à mão mesmo com muitas subtarefas. O botão de comentar uma subtarefa já abre o editor dela.
- Na busca, as setas mantêm o resultado escolhido à vista. Enter usa a consulta atual e Limpar permite começar outra sem fechar a caixa.
- Em Configurações, as seções e as opções têm rolagem independente. Em até 660 px de largura, use o botão da barra lateral para trocar de seção e Esc para voltar.

### Barra lateral e listas (E118)

- A janela principal pode ser reduzida até 600 × 480. Com largura de até 750 px, abra a barra sobre o conteúdo pelo botão ou pela tecla M. Troque de área com F6 ou clique fora para voltar à lista.
- A lista e a barra ganharam espaçamentos, ícones e cores ajustados nos dois temas. O calendário de Hoje indica o dia do mês. Nomes longos deixam espaço para as ações, inclusive ao rolar.
- No arraste pelo teclado, F6 revela os projetos e as setas acompanham a rolagem. Se outra janela mudar a ordem, a tarefa segue para o projeto marcado. Se ele sair da lista, a soltura é cancelada.

## [0.29.0] — 2026-12-13

### Anexos de comentários e restauração do backup (E117)

- Ao retirar um anexo ou excluir um comentário, o ReaDo guarda o arquivo no perfil por pelo menos 30 dias. O prazo aumenta enquanto houver outro comentário usando o arquivo ou uma ação de desfazer ou refazer que precise dele. A recuperação no app depende do histórico disponível.
- Restaurar ou mesclar uma cópia usa arquivos novos. Uma falha preserva os anexos anteriores, mesmo que os identificadores coincidam. Conteúdo Base64 inválido interrompe a operação. Referências fora da pasta privada ficam fora da prévia e da exportação.

### Comentários, layouts e subtarefas no backup (E116)

- Importe as notas de projeto do JSON do Todoist como comentários. Ao reimportar o mesmo arquivo, o ReaDo mantém as edições locais. O relatório informa os anexos externos e as notas sem destino ou texto válido.
- Calendário e Tabela acompanham os novos projetos importados e a exportação CSV. Inserir tarefas num projeto existente preserva a visualização local.
- O backup guarda as subtarefas recolhidas. Depois da atualização, abra o app uma vez antes de exportar pela linha de comando para transferir o estado antigo. A migração para o esquema 24 inclui as preferências dos projetos arquivados.

## [0.28.0] — 2026-12-13

### Teste da troca de idioma (E113b)

- O teste do menu abre um perfil em português e muda para inglês, inclusive quando o sistema já está em inglês.

### Tabela, seleção e prazos em lote (E115)

- A Tabela passa a mostrar 200 linhas por página. Navegue entre elas com as setas e vá até a última com `Ctrl+End`.
- Selecione com `X`, Espaço, `Ctrl+clique` ou `Shift+clique` também no Painel e na Tabela. Itens ocultos por filtro ou recolhimento saem da seleção.
- Use **Prazo** na barra de ações para definir um dia ou retirar o prazo de várias tarefas. As datas e os horários de execução são preservados. O histórico só registra mudanças efetivas.

### Ordenação na Lista e no Painel (E114)

- Arraste uma seção até a última posição. Pelo teclado, use `Shift+Espaço` na alça, mova com as setas e solte com Espaço ou Enter. Esc cancela.
- Em Hoje e Em breve, reordene os cartões do mesmo dia sem mudar a sequência no projeto. A ordem manual vale com o agrupamento padrão e sem filtros. Uma ação de desfazer recupera a sequência anterior.

### Atalhos no Painel e na Tabela (E113)

- Com uma tarefa em foco, use as teclas da lista também nos cartões e na Tabela. Por exemplo, `C` abre o comentário, `D` escolhe o prazo e `1` a `4` mudam a prioridade. Na Tabela, use as setas ou `J` e `K` para percorrer as linhas.
- Use `O` e depois `T` para abrir Tema, `O H` para Ajuda e recursos e `O U` para o menu superior.
- O Painel informa o progresso das subtarefas concluídas mesmo quando só as abertas estão à vista.

## [0.27.0] — 2026-12-13

### Hora local ao viajar e restaurar backups (E112)

- Uma tarefa das 9h continua às 9h no novo fuso. O atraso e os lembretes
  relativos acompanham a hora local, inclusive ao avançar uma repetição.
- Desfazer a retirada da hora recupera o lembrete automático original e
  preserva os avisos que já dispararam.
- O esquema 23 registra a hora civil. As notas da versão explicam como
  conferir dados antigos quando não há informação confiável sobre a origem.

## [0.26.0] — 2026-12-12

### Horários na semana e destino no mês (E111)

- Clique na grade de horas para criar uma tarefa com o dia, o horário e o projeto escolhidos. O horário pode ser alterado na Adição rápida.
- Arraste o bloco para mudar o início em passos de 15 minutos. A prévia acompanha a rolagem. Mover na horizontal mantém a hora exata e a duração. Soltar em **O dia todo** tira o horário.
- No mês, soltar perto do rodapé não troca mais a semana de destino. O calendário ignora alvos encobertos pelo cabeçalho.

## [0.25.0] — 2026-12-12

### Ações na criação de tarefas (E110)

- A barra da Adição rápida também aparece ao criar uma tarefa na lista, no Painel ou dentro de outra tarefa. Use **+ → Personalizar** para escolher os atalhos.
- Ao trocar de projeto, coluna ou tarefa, você pode cancelar o descarte e manter o rascunho com os anexos. Um arquivo aberto pelo sistema chega ao diálogo Q em uso.
- As subtarefas mantêm o projeto de origem. A colagem de várias linhas preserva a posição escolhida com o teclado e permite desfazer a criação em lote.

### Data e repetição na Adição rápida (E109)

- Escolha **Data** no **+** ou na barra e use **Repetir** para configurar a série. O dia, a hora e a repetição ficam na prévia sem acrescentar números ao título. O × remove uma escolha manual.
- O seletor mantém o texto aberto para correção se não entender a expressão inteira ou se as datas forem incompatíveis. Uma hora sem dia usa a data de origem do calendário.
- A caixa de data segue as medidas do Todoist, com 252 px de largura e sugestões de 32 px.

### Datas, recorrências e filtros com nomes compostos (E108)

- A Adição rápida e a importação entendem expressões como `cada 2 dias`, `toda 3ª sexta`, `todo 25 de dezembro`, `every 15th` e `every 2 weeks`. Os intervalos em dias úteis respeitam o início e o fim da série.
- Use `#` ou `№` para selecionar um projeto. Os filtros aceitam nomes conhecidos com espaços. Se um nome for o início de outro, use aspas para indicar qual procurar.

## [0.24.0] — 2026-12-12

### Código sem uso removido (E107)

- Removidos quatro arquivos sem uso, o teste do módulo antigo de configurações, 53 classes de estilo e 26 chaves de tradução.

### Teste de etiqueta mais estável (E106)

- O teste espera a troca de posição na barra lateral antes de desfazer e confere o retorno das duas etiquetas à ordem anterior.

### Menus de contexto das tarefas como no Todoist (E105)

- Na Tabela, abra o menu da tarefa com clique direito, `Shift+F10` ou a tecla Menu. Esc devolve o foco à linha.
- No Painel de um projeto, **Adicionar tarefa acima** e **Adicionar tarefa abaixo** abrem a Adição rápida na posição escolhida. A colagem de várias linhas também respeita a ordem da coluna.
- A fileira de datas mostra **Adiar** para recorrentes e **Sem data** para tarefas comuns com data. Para encerrar a repetição, use **Concluir tarefa recorrente**.
- Em **Botões extras do ReaDo**, você pode exibir **Adiar** em tarefas comuns com data e as opções de inserir acima ou abaixo em Hoje na visualização Lista.

### Atalhos que faltavam, como no Todoist (E104)

- Sem tarefa em foco, `C` abre os comentários do projeto ou da Entrada e `Ctrl+Shift+C` copia o link da visão. Em Relatórios (`G` depois `A`), o link acompanha o filtro de projeto.
- No Em breve em lista, `Shift+←` e `Shift+→` mudam a semana. `T` e `Alt+Shift+Y` voltam a Hoje.
- `Ctrl+Home` e `Ctrl+End` chegam às pontas da lista. **Ir para projeto** leva o foco à tarefa, mesmo depois das primeiras 200 linhas ou sob uma tarefa recolhida.
- O menu do perfil mostra as teclas de Configurações e Relatórios. A ajuda (`?`) inclui impressão, zoom e **Manter no topo**.

### Arrastar no quadro como no Todoist (E103)

- O cartão acompanha o ponteiro fora da coluna e o destino fica realçado. As setas movem a coluna pela alça e Enter solta o cartão sem abrir os detalhes.
- Em Hoje e nos outros painéis fora de projeto, **Mostrar mais** exibe os cartões de 50 em 50, inclusive além do centésimo.

## [0.23.0] — 2026-12-12

### Fuso horário nas Configurações (E102)

- Em **Geral → Data & Hora**, confira o fuso e o deslocamento do sistema. A linha é somente leitura. As datas e os lembretes continuam seguindo o relógio do sistema.

### Personalizar a Adição rápida, como no Todoist (E101)

- Digite um título no diálogo aberto com Q para ver a barra de ações. A data reconhecida e o botão para desfazer ficam juntos.
- Em **+ → Personalizar**, escolha quais ações aparecem na barra e mude a ordem por arrasto ou teclado. Projeto permanece na barra. O menu mantém todas as ações.
- A escolha acompanha o backup. A interface usa a mesma ordem de fontes do original, com Noto Sans no Linux quando disponível.

## [0.22.0] — 2026-12-11

### Calendário em semana com horas, como no Todoist (E99)

- **Abre na semana com as horas:**
  - "O dia todo" no alto, para as tarefas sem hora;
  - as tarefas com hora aparecem no horário e com a duração, e a borda de baixo muda a duração;
  - uma linha marca a hora atual, e o calendário abre perto dela.
- **Mês:** continua disponível em "Mês".

### Arrastar tarefa com hora na semana (E100b)

- Soltar uma tarefa com hora na coluna de outro dia muda o dia e mantém a hora.

### Testes de interface independentes da data (E100)

- Os testes usam a data e a hora do app. Antes, alguns falhavam em fins de
  semana, em certas datas e no CI, que roda em outro fuso.

### Testes da cadeia de migrações com limite explícito (E98)

- Os dois testes que rodam todas as migrações ganham um limite de 30 s. No runner de Windows do CI eles passavam de 5 s.

## [0.21.0] — 2026-12-08

### Comentários com as regras do Todoist (E97)

- **Comentários:** o autor, o horário e o texto têm as fontes do Todoist, com uma linha entre um comentário e outro.

### Seletor de data com as regras do Todoist (E96)

- **Calendário do seletor de data:** os dias aparecem em círculos de 24 px, como no Todoist.

### Busca com as regras do Todoist (E95)

- **Busca:** as linhas de resultado têm a altura, o recuo e as fontes do Todoist.

### Quadro com as regras do Todoist (E94)

- **Quadro:** colunas, cartões, cabeçalhos e "Adicionar seção" têm as medidas, as bordas e as sombras do Todoist.
- **Título da visão:** não fica mais cortado no quadro, no calendário e na tabela.

## [0.20.0] — 2026-12-08

### Configurações com as medidas do Todoist (E93)

- **Configurações:** têm o tamanho, a sombra, os títulos, os rótulos e os seletores medidos no Todoist.
- **Textos:** seguem os do Todoist, como "Data & Hora" e "Começo da semana".
- **Opções próprias do ReaDo:** ficam no fim, em "Avançado".

### Filtros e Etiquetas com as medidas do Todoist (E92)

- **Filtros e Etiquetas:** o título, as seções e as linhas têm as posições, os ícones e as cores medidos no Todoist.

### Em breve com as medidas do Todoist (E91)

- **Em breve:** o mês, os botões "‹ Hoje ›" e a barra da semana têm as posições, os tamanhos e as cores medidos no Todoist.

## [0.19.0] — 2026-12-08

### Painel da tarefa com as medidas do Todoist (E90)

- **Medidas:** o painel da tarefa tem as medidas do Todoist (sombra, caminho, título, descrição, subtarefas e a coluna da direita).
- **Prazo atrasado:** fica vermelho só no ícone.

### Botões extras do ReaDo como opção (E89)

- **Escondidos por padrão:** desfazer, refazer, selecionar e "Adicionar tarefa" no topo da visão, e "Adiar" nas atrasadas, como no Todoist.
- **Para mostrá-los:** Configurações → Geral → "Botões extras do ReaDo".
- **Atalhos:** funcionam sempre.

### Cabeçalho e títulos de grupo com as medidas do Todoist (E88)

- **Topo da visão:** as setas, o "Mostrar", o título e a contagem têm as medidas do Todoist.
- **Títulos de grupo:** a seta de recolher fica do lado de fora e a contagem sai; "Reagendar" tem o tamanho do Todoist.

### Barra lateral com as medidas do Todoist (E87)

- **Medidas:** a barra lateral tem a fonte, as cores e os alinhamentos medidos no Todoist.
- **"Adicionar tarefa":** vira texto vermelho com um "+" redondo, em vez de botão cheio.
- **"Ajuda e recursos":** é a linha do rodapé.
- **Projetos:** os nomes se alinham com os itens da navegação.

### Linha de tarefa com as medidas do Todoist (E86)

- **Medidas:** a linha de tarefa tem as medidas do Todoist.
- **Alça e seta:** a alça de arrasto e a seta de recolher ficam do lado de fora, à esquerda.
- **Texto:** o texto se alinha logo depois da caixa de seleção.
- **Projeto e ações:** o projeto vai até a borda direita, e as ações aparecem sobre a linha do título.

### O "+" da adição rápida como no Todoist (E85)

- O "+" da adição rápida abre as ações da tarefa: Descrição, Projeto, Data, Anexo, Prioridade, Lembretes, Etiquetas e Prazo.
- Escolher uma ação escreve o gatilho no texto (#, !!, !, @, {}), abre o seletor de data ou escolhe os arquivos a anexar.

### Menus com as medidas do Todoist (E84)

- **Medidas:** os menus têm o tamanho, o espaçamento, a fonte, os ícones e a sombra medidos no Todoist.
- **Atalhos:** aparecem como "Ctrl ⇧ N".

### Menus de projeto como no Todoist (E83)

- **Clique direito num projeto da barra lateral:** abre o menu do projeto.
- **Menu "···" do topo:**
  - segue a ordem do Todoist, sem "Adicionar projeto acima/abaixo", que fica só no menu da barra lateral;
  - os nomes ficam mais curtos ("Editar", "Arquivar", "Excluir", "Salvar como modelo").

### Adição rápida e painel como no Todoist (E82)

- **Adição rápida:**
  - as partes reconhecidas (data, prioridade, etiquetas…) ficam realçadas no texto;
  - o chip da data tem um × que desfaz a data.
- **Painel da tarefa:** uma descrição curta ocupa só as linhas dela.

### Linha de tarefa como no Todoist (E81)

- **Sob o título:** aparece a primeira linha da descrição.
- **Data:** tem o ícone de calendário.
- **Subtarefas:** aparecem como "feitas/total", contando também as concluídas.
- **Projeto:** fica à direita, junto com a seção, como "Projeto / Seção #".

## [0.18.0] — 2026-12-08

### Layout Tabela (E80)

- **Layout Tabela** em "Mostrar", como no Todoist:
  - colunas Tarefa, Data e Prazo;
  - subtarefas recolhíveis sob a tarefa;
  - "Adicionar tarefa" no fim.
- **Contagem do "Mostrar":** um layout diferente da lista conta em "Mostrar: N".

### Busca como no Todoist (E80)

- **Projeto da tarefa:** aparece à direita, como "/ Projeto #" com a cor dele.
- **Descrição:** quando é ela que bate com a busca, aparece com o trecho em negrito.
- **Fechar:** um × fecha a busca.
- **Fundo:** não escurece mais atrás da busca.
- **Relatórios:** o "#" do projeto tem a cor dele, e a tarefa concluída tem um check na pílula.

### Barra lateral e contagem como no Todoist (E79)

- **Barra lateral:**
  - o grupo de projetos se chama "Meus projetos";
  - o grupo "Filtros e etiquetas" fica oculto por padrão, como no Todoist. Ele volta em Configurações → Barra lateral;
  - o rodapé tem "Ajuda e recursos", com os atalhos do teclado, as notas da versão e a verificação de atualizações.
- **Projeto, filtro e etiqueta:** sem a linha "N tarefas" sob o título.

## [0.17.0] — 2026-12-08

### Adicionar etiqueta acima ou abaixo (E78)

- O clique direito numa etiqueta, em Filtros e Etiquetas, permite adicionar uma etiqueta nova logo acima ou logo abaixo dela.

### Descrição do filtro (E77)

- O filtro aberto tem "Adicionar uma descrição" sob o título, como no Todoist e como nos projetos.
- O banco passa para o esquema 22.

### Quadro como no Todoist (E76)

- **Coluna sem seção:** se chama "(Nenhuma seção)" e não tem caixa.
- **Cartão:** mostra a primeira linha da descrição.
- **Subtarefas:** aparecem como "0/2" e ficam listadas dentro do cartão; dá para recolher.
- **Seções:** a última coluna é "Adicionar seção".

### Editar no menu das linhas de Filtros e Etiquetas (E75)

- O clique direito numa etiqueta ou num filtro, em Filtros e Etiquetas, agora tem "Editar", como no Todoist.

## [0.16.0] — 2026-12-08

### Rodada de comparação 3 (E74)

- **Etiqueta aberta:** o título vem sem "@", como no Todoist.
- **Caminho no topo:** "Filtros e Etiquetas /" nas etiquetas, e "Filtros e Etiquetas / Meus filtros /" nos filtros.
- **Clique direito numa etiqueta ou num filtro, em Filtros e Etiquetas,** abre o menu: favoritos, copiar link, abrir em nova janela, excluir.

### Correção: mesclar backup traz os comentários de projeto (E73)

- Ao mesclar um backup, os comentários de projeto (e da Entrada) agora entram junto, como os de tarefa.

### Comentário de projeto editável e a atividade no quadro (E72)

- O comentário de projeto pode ser editado, como o da tarefa ("···" → Editar comentário).
- A aba "Atividade" dos comentários de projeto mostra os eventos do projeto dentro do quadro, como no Todoist.

## [0.15.0] — 2026-12-07

### Comentários de projeto (E71)

- **O balão no topo do projeto (e da Entrada) abre os comentários do projeto,** como no Todoist, com anexos. "Comentários" também está no menu do projeto.
- **Migração do banco para o esquema 20 → 21.** Os comentários de tarefa e os anexos são preservados.

### Abrir em nova janela (E70)

- **"Abrir em nova janela" (Ctrl+Shift+N)** nos menus da tarefa, do projeto, dos Relatórios e de Filtros e Etiquetas, como no Todoist.
- O que muda numa janela aparece nas outras.

### Rodada de comparação 2 (E69)

- **Preferências agora se chama "Configurações",** como no Todoist.
- **A Produtividade abre num quadro sobre a tela atual,** como no Todoist, e fecha com × ou Esc.

### Remover anexo ao editar comentário (E68)

- Ao editar um comentário, cada anexo tem uma lixeira, como no Todoist. "Atualizar" grava, e Ctrl+Z devolve o anexo.

### Título pequeno na barra do topo ao rolar (E67)

- Ao rolar uma lista, o nome da visão aparece pequeno no centro da barra do topo, como no Todoist. No Em breve, com o mês embaixo.

## [0.14.0] — 2026-12-07

### Topo da barra lateral como no Todoist (E66)

- **No topo da barra lateral fica um botão com um nome e ▾,** como o do perfil no Todoist. O nome se escolhe em Preferências → Geral; o padrão é "ReaDo".
- **O menu desse botão traz:**
  - o progresso do dia;
  - Configurações, o tema, a paleta de comandos;
  - Relatórios, Imprimir, Novidades;
  - a versão.
- Os ícones do topo saíram. A busca continua em "Buscar", e o recolher continua ao lado do botão.

### Em breve contínuo como no Todoist (E65)

- **O Em breve não para mais em 14 dias:** os dias continuam à medida que se rola, com o ano quando é outro.
- **A barra com o mês, "‹ Hoje ›" e a faixa da semana fica fixa no topo,** e a faixa marca o dia que está no alto da lista.
- Dias vazios não mostram mais "0".

### Rodada de comparação com o Todoist (E64)

- **Menu da tarefa na ordem do Todoist:** Editar e Ir para projeto no topo; a **data** e a **prioridade** como filas de ícones; Prazo, Lembretes, Mover para…, Duplicar e **Conteúdo ›** (copiar link ou texto).
- **Buscar:** "Procurar ou digitar um comando…", com o que foi visto recentemente e a navegação primeiro, e atalhos como "G depois I".
- **Lista vazia:** um só botão vermelho "Adicionar tarefa".
- **Painel:** ao rolar, o topo mostra a tarefa e onde ela está.

### Comentar, editar comentários e ações nas linhas como no Todoist (E63)

- **Editar um comentário ficou como no Todoist:** "···" no comentário → Editar abre uma caixa com o texto, "Cancelar" e **"Atualizar"**. Antes, não havia botões, e só dava para salvar com Ctrl+Enter.
- O "···" do comentário também tem "Copiar texto" e "Excluir comentário".
- **"Comentar"** é uma pílula que abre a caixa com "Cancelar" e "Comentar"; sem comentários, a seção não aparece.
- **Nas linhas,** a prioridade é a cor do círculo de concluir, como no Todoist. Ao passar o mouse aparecem "Editar tarefa", "Agendar" e "Comentários da tarefa".

### Datas nas linhas como no Todoist (E62)

- As tarefas mostram a data como no Todoist:
  - "Hoje", "Amanhã", "Ontem";
  - o dia da semana nos próximos 7 dias;
  - depois "dez 20", com o ano quando é outro ("fev 23 2024").

### Coluna direita do painel como no Todoist (E61)

- Cada campo mostra **o valor**, ou **o nome com "+"** quando está vazio, como no Todoist. As caixas de seleção e os botões saíram.
- **Projeto** abre uma busca com os projetos e as seções.
- **Prioridade** abre um menu com as quatro bandeiras.
- **Etiquetas** abre uma lista para marcar, com busca.
- **Lembretes** abre o formulário num quadro, com "Adicionar lembrete".
- **Repetir** fica no rodapé do seletor de data, como no Todoist, e a repetição aparece no campo Data com o ícone ⟳.

## [0.13.0] — 2026-12-07

### Anexos e subtarefas abrem como no Todoist (E60)

- **Anexos abrem dentro do app**, num visualizador como o do Todoist:
  - imagens inteiras e textos lidos;
  - os outros arquivos com "Abrir no aplicativo padrão";
  - no "···": baixar uma cópia ou abrir no aplicativo padrão.
- As imagens aparecem como **miniatura no comentário**.
- **Subtarefas como no Todoist:**
  - "Subtarefas", com anel de progresso, feitas/total e "Ocultar concluídos";
  - as concluídas depois de "Adicionar subtarefa";
  - ao abrir uma subtarefa, um chip com a tarefa pai leva de volta a ela.
- O topo do painel mostra também a **seção** da tarefa.

### Em breve como no Todoist (E59)

- **Acima da lista do Em breve**, como no Todoist:
  - o mês ("Dezembro 2026 ▾"), que abre um calendário para ir a um dia;
  - "‹ Hoje ›", para andar de semana em semana;
  - a faixa com os 7 dias, com o dia de hoje marcado. Clicar num dia leva a lista até ele.
- O Em breve não mostra mais a linha "N tarefas", como no Todoist.
- **Filtros e Etiquetas:** "···" com "Copiar link".

## [0.12.0] — 2026-12-07

### Menus do projeto e dos Relatórios como no Todoist (E58)

- **Menu do projeto na ordem do Todoist**, com as entradas novas:
  - "Adicionar projeto acima" e "Adicionar projeto abaixo";
  - "Copiar link para o projeto";
  - "Aplicar um template", que põe as seções e tarefas de um template no projeto aberto.
- **Relatórios:** "···" ao lado de "Exportar", com "Copiar link"; a hora de cada evento aparece como no Todoist ("dez 7 2026 10:30").

## [0.11.0] — 2026-12-07

### Relatórios como no Todoist (E56)

- Setas e **Exportar** na barra do topo, e o título grande abaixo, como no Todoist.
- Projeto e data viraram **chips com menu**, como o de ações; o chip de ações mostra o ícone da ação escolhida e um ponto quando filtra.
- Os dias aparecem como no Todoist: "dez 7 · Segunda-feira".

### Projeto como no Todoist (E55)

- **"Meus projetos /"** ao lado das setas, com os projetos pais, como no Todoist.
- **Descrição do projeto** sob o título: "Adicionar uma descrição", editada no lugar e desfeita com Ctrl+Z. Vem também na importação do JSON do Todoist.
- **"Inspire-se"** no pé do projeto vazio: "Comece com um modelo", que aplica um dos seus templates ao projeto aberto, e "Importar tarefas de um CSV".
- **Migração do banco para o esquema 20** (descrição do projeto). Backups de versões anteriores continuam sendo lidos.

### Importar o backup .zip do Todoist (E57)

- **Preferências → Backups → Importar do Todoist** aceita o `.zip` do backup do Todoist: todos os projetos entram de uma vez, numa importação só, que se desfaz num passo.
- O nome do projeto vem sem o " [id]" que o Todoist põe no nome do arquivo, também ao importar um CSV tirado do backup.
- As tarefas do arquivo da Entrada vão para a Entrada do ReaDo.

### Correção

- No calendário semanal, o leitor de tela passa a ouvir também as tarefas de cada dia, e não só a data e a contagem. O defeito só aparecia no teste de acessibilidade quando o dia de amanhã caía na semana mostrada (num domingo, não cai).

## [0.10.0] — 2026-12-07

### Painel da tarefa como o do Todoist (E54)

- **Modal no centro, em duas colunas.** À esquerda: concluir, título, descrição, subtarefas, comentários e histórico. À direita, em blocos: Projeto, Data, Repetir, Prazo, Prioridade, Etiquetas e Lembretes, e quando a tarefa foi criada.
- **No topo:** o projeto da tarefa, ↑ ↓ para ir à tarefa anterior ou seguinte da lista, "···" com Excluir e ×.
- "Vencimento" passou a se chamar "Data", como no original.

### Barra lateral como a do Todoist (E52)

- **Visões fixas como as do Todoist:** Buscar, Entrada, Hoje, Em breve, Filtros e Etiquetas e Relatórios. "Caixa de entrada" passou a se chamar "Entrada", como no original; nos filtros, `#entrada` também funciona, e os filtros salvos com "caixa de entrada" continuam valendo.
- **Relatórios** é a antiga Atividade, com o título "Relatórios: …".
- **Produtividade** fica no menu do título de Relatórios. **Projetos arquivados** ficam no botão do cabeçalho de Projetos. As duas telas saíram da lista fixa.
- Preferências → Barra lateral mostra as novas visões; quem tinha escondido Produtividade ou Arquivados não precisa fazer nada.

### Visão Filtros e Etiquetas (E53)

- Como no Todoist: "Meus filtros" e "Etiquetas" em grupos recolhíveis, com "+" para criar e a contagem de tarefas abertas de cada um. Abre com `g v`.

### Títulos dos dias como no Todoist

- Os grupos de dia agora aparecem como no Todoist instalado: "dez 12 · Sábado", e "dez 6 · Hoje · Domingo" para hoje (também Amanhã e Ontem). O grupo de atrasadas se chama "Atrasada", e o grupo de hoje na visão Hoje leva a data.

### Destino no Adicionar tarefa, janela rápida e menus

- **Adicionar tarefa:** o destino vem primeiro nos chips, com a Caixa de entrada quando nenhum projeto foi escolhido, como no Todoist.
- **Janela rápida do atalho global:** o mesmo formato compacto, com × e o botão vermelho redondo (↑), sem exemplos nem rodapé.
- **Menus:** abrir um menu pelo teclado com o mouse parado em cima dele não troca mais o item escolhido nem abre um submenu.

### Adicionar tarefa compacto, como no Todoist

- **Cartão no topo da lista**, sem escurecer o fundo, com o "+" e o campo. O botão vermelho redondo (↑) adiciona, o × fecha e os chips reconhecidos aparecem embaixo enquanto se digita. Os exemplos e o rodapé saíram.
- **Fechar com texto pede confirmação** ("Descartar a tarefa?"), como no original.
- **Correção:** soltar uma tarefa na barra lateral pelo teclado às vezes deixava o arrasto aberto.

### Título das visões como no Todoist

- A barra do topo ficou só com as setas e as ações, sem a linha de baixo. O título grande, com o ícone, foi para o começo da lista, com "N tarefas" logo abaixo, como no Todoist (antes, o número ficava ao lado do título). Vale também para o quadro e o calendário.
- **Busca:** abrir a busca com o mouse parado sobre a área dos resultados não troca mais o item que o Enter escolhe.

### Setas de voltar e avançar no topo das visões (E51d, ajuste)

- As setas ‹ › do Todoist no topo de cada visão (Caixa de entrada, Hoje, Em breve, projetos, Produtividade, Arquivados, Concluídas e Atividade), como `Alt+←` e `Alt+→`; ficam apagadas quando não há para onde ir.

## [0.9.0] — 2026-12-06

### Preferências mais próximas do Todoist (E50, ajuste)

- **Interruptores como no original:** o título em cima, o interruptor à esquerda com "Ativado"/"Desativado" e a explicação embaixo.
- **Barra lateral:** caixas de seleção com o ícone de cada visão, e "Mostrar contador de tarefas" com um exemplo.
- **Tema:** "Aparência" com Claro, Escuro e Sistema lado a lado.
- **Produtividade:** os objetivos diário e semanal com o rótulo em cima do campo; "Dias de folga" como título.
- **Lembretes:** "Enviar lembrete de teste" com a explicação e o botão "Testar notificação".

### Passe de desempenho e de acessibilidade (v0.9.0)

- **Concluir uma tarefa ficou mais leve:** o som de conclusão passou a tocar depois que a lista responde. Antes, a primeira conclusão criava o áudio no mesmo passo e travava a interface por uns 60 ms.
- **Acessibilidade:** o campo de gravar atalho agora tem um nome que inclui o que ele mostra ("Gravar atalho" ou as teclas), como pede a WCAG 2.5.3, e funciona com controle por voz.

### Preparo da assinatura de código (E3)

- O build está pronto para assinar no macOS (com notarização) e no Windows assim que houver certificados: basta cadastrar os secrets no GitHub. Sem eles, os instaladores continuam saindo sem assinatura, como antes.
- O CI confere a assinatura quando ela existe, e o guia [docs/ASSINATURA.md](docs/ASSINATURA.md) explica os secrets, a renovação e a expiração.

### Documentação e screenshots (E10)

- Screenshots refeitas com o diálogo de Preferências novo (o script abre a Caixa de entrada, porque o app agora começa em Hoje).
- README, matriz de testes manuais e auditoria apontam para as seções novas das Preferências (Backups, Atualizações).
- Guia de desenvolvimento: as regras de i18n da v0.9.0, os helpers novos de E2E e três armadilhas (aceleradores de menu, atalho global que captura a tecla, Esc dentro de diálogo).

### Diálogos do sistema e atualizações no idioma da interface (E27c2, parte 3)

- **Diálogos de arquivo:** anexar, exportar, importar e mesclar backup, exportar atividade e escolher a pasta do backup, no idioma escolhido. O nome sugerido para o Markdown da Atividade também segue o idioma.
- **Atualizações:** as mensagens (versão disponível, baixando, pronta para instalar, erros) também.
- **Banco de uma versão mais nova:** o aviso que aparece antes de abrir os dados segue o idioma do sistema, porque a preferência ainda não pode ser lida.

### Interface em inglês (E27c2, parte 2)

- **Tudo em inglês:** painel da tarefa, listas, títulos das visões, estados vazios, Preferências, ações em massa, Adicionar tarefa (com exemplos em inglês), templates, Arquivados, etiquetas e mensagens.
- **Plurais certos** onde antes havia "(s)": "2 selecionadas", "Excluir 3 tarefas?", "1 tarefa restaurada".
- **Exemplos no idioma:** os exemplos de consulta do diálogo de filtro seguem o idioma da interface; as palavras-chave dos dois idiomas continuam valendo.
- A dica do primeiro uso agora aponta para Preferências → Backups (antes, "Dados", que não existe mais).

### Seletor de idioma e datas no idioma da interface (E27c2, parte 1)

- **Idioma** em Preferências → Geral, o primeiro campo, como no Todoist: Seguir o sistema, Português (Brasil) ou English. A troca vale na hora, inclusive para o menu da aplicação e a bandeja.
- **Instalações novas** seguem o idioma do sistema; as que já existiam continuam em português até a pessoa trocar.
- **Datas** ("Today", "Dec 7", horas e meses) seguem o idioma da interface.
- O catálogo em inglês está completo. Alguns textos da interface ainda aparecem em português no inglês; eles vão para o catálogo na próxima parte.

### Bandeja como a do Todoist e iniciar com o sistema no Linux (E51, parte 2)

- **Bandeja:**
  - Abrir o ReaDo e Adicionar tarefa (com os atalhos globais ao lado);
  - as tarefas atrasadas e de hoje, com uma bolinha da cor da prioridade (até 10, depois "Ver todas"), com o título longo cortado em 50 caracteres;
  - a navegação (só as visões que a barra lateral mostra) e Concluídas;
  - Favoritos, Preferências, "Manter na bandeja" e Sair.
  - Os textos acompanham o idioma, e o menu se atualiza quando as tarefas mudam e à meia-noite.
- **Iniciar com o sistema no Linux:** o ReaDo grava um arquivo em `~/.config/autostart` (antes a opção não fazia nada no Linux).
- **Iniciar minimizado:** com "Iniciar com o sistema" ligado, o ReaDo pode abrir só na bandeja, nos três sistemas. Sem bandeja, a janela abre mesmo assim.

### Menu da aplicação, zoom, impressão e janela no topo (E51, parte 1)

- **Menu também no Linux e no Windows**, como o do Todoist:
  - Arquivo: Preferências, Imprimir, Fechar janela e Sair;
  - Editar: recortar, copiar, colar, colar sem formatação e selecionar tudo;
  - Exibir: voltar, avançar, recarregar, zoom e tela cheia;
  - Janela: minimizar e manter no topo;
  - Ajuda: atalhos de teclado, registros do app e "Sobre".
  - A barra de menu agora fica visível, como no original.
- **Zoom:** `Ctrl+=` (também `Ctrl+Shift+=` e o + do teclado numérico), `Ctrl+-` e `Ctrl+0`, guardado para a próxima vez.
- **Voltar e avançar** entre visões com `Alt+←` e `Alt+→` (no macOS, `Cmd+[` e `Cmd+]`); estão também na paleta de comandos.
- **Manter no topo** com `Ctrl+F11`, guardado.
- **Imprimir** a visão atual com `Ctrl+P`, sem a barra lateral; o quadro não é impresso, como no original, e mostra uma nota.
- **Correção:** no calendário do mês, em janelas mais baixas, o "+N mais" de um dia ficava cortado. Agora as semanas têm altura para três tarefas e o "+N mais", e o mês rola quando não cabe.

### Contador no Windows e deep links completos (E28)

- **Windows:** o ícone na barra de tarefas mostra um selo com o número de tarefas para hoje (1 a 9, depois 9+) e a dica "N tarefas para hoje", como o Todoist. Antes, o Windows não mostrava contador.
- **Deep links:**
  - `reado://section/<id>` (o "Copiar link" da seção) abre o projeto na seção;
  - novos: `filter/<id>`, `search?query=`, `productivity`, `completed`, `archive` e `activity`;
  - `reado://quick-add` aceita `content`, `description`, `date` e `priority`, como o `openquickadd` do Todoist, e abre o Adicionar tarefa já preenchido.
- **Avisos:** um link para algo que não existe mais, ou que o ReaDo não reconhece, mostra um aviso, em vez de não fazer nada.

### Atalhos globais e backup automático configuráveis (E27a/b)

- **Atalhos globais:** em Preferências → Desktop, grave o atalho de "Mostrar / ocultar o ReaDo" (como no Todoist; sem padrão) e o de "Adicionar tarefa de qualquer lugar" (padrão Ctrl+Espaço). Clique no campo e pressione as teclas; Esc cancela e o X limpa. Um atalho em uso por outro aplicativo, ou repetido entre os dois, é recusado com o motivo, e o anterior continua valendo.
- **Backup automático:**
  - frequência de 6 horas, 12 horas ou uma vez por dia;
  - quantidade de cópias guardadas;
  - "Fazer backup agora";
  - a lista dos backups automáticos com "Mostrar na pasta".
- **Só quando algo mudou:** o backup automático é pulado quando os dados são os mesmos da cópia mais recente, como no original. Preferências desta máquina não contam como mudança.
- A seção Backups segue o original: o texto, o backup automático e a lista em cima, e o backup manual embaixo.
- O código do diálogo de Preferências voltou ao estilo do projeto (aspas simples, sem ponto e vírgula), que a parte 2 do E50 tinha trocado.

### Preferências como no Todoist (E50, parte 2)

- **Dois painéis:** as seções ficam à esquerda (Geral, Desktop, Tema, Barra lateral, Produtividade, Lembretes, Notificações, Backups e Atualizações), com busca, e a seção escolhida à direita, como nas Configurações do Todoist.
- **Aplica na hora:** cada mudança vale assim que é feita. Os botões Salvar, Cancelar e "Restaurar padrões" saíram, como no original.
- **Geral:** página inicial, formato da hora e da data, início da semana, próxima semana, fim de semana, datas inteligentes, efeitos sonoros e, em Avançado, reabrir subtarefas.
- **Barra lateral:** mostrar ou esconder cada visão fixa e as contagens.
- O link de metas na Produtividade abre direto na seção Produtividade.

### Preferências gerais do Todoist: as regras (E50, parte 1)

- **Página inicial:** o ReaDo passa a abrir em Hoje, como o Todoist, e `g h` vai para a página inicial. Dá para escolher outra visão, projeto, etiqueta ou filtro.
- **Próxima semana e fim de semana:** "próxima semana" agora é a segunda-feira da semana seguinte, como no original (antes, +7 dias). O dia da próxima semana e o do fim de semana podem ser trocados, e valem no Adicionar tarefa e nos menus de agendar.
- **Formato da data:** "3/2" é 3 de fevereiro (dia antes do mês) ou 2 de março (mês antes do dia), conforme a preferência. Antes "3/2" não era reconhecido. Uma fração no meio do texto ("Comer 1/2 pizza") continua sendo só texto.
- **Barra lateral:** as visões fixas podem ser escondidas, e os números, desligados.
- **Som ao concluir:** um som curto, próprio do ReaDo, ao concluir uma tarefa (ligado por padrão, como no original).
- As opções aparecem nas Preferências, com o novo diálogo, na próxima parte.

## [0.8.0] — 2026-12-06

### Conferido com um export real do Todoist

- **Correção — "todo dia 15":** como o Todoist escreve no CSV, agora é todo mês no dia 15, e não todo dia. Vale também "todo dia 6º".
- **Datas do CSV do Todoist:** "Dez 31", "Abr 2" e "Fev 9 2027" passaram a ser reconhecidas.
- **CSV exportado pelo ReaDo:** agora é igual ao do original: coluna `IS_COLLAPSED`, linha `meta` sempre, linhas em branco entre os blocos, fuso em cada tarefa, BOM e sem quebra de linha no fim.
- **Diálogos de seção:** "Arquivar seção?" tem uma frase só, como no original, e a busca do "Mover para…" diz "Digite o nome de um projeto".

### De N em N dias úteis

- **"a cada 3 dias úteis" / "every 3 workdays":** como no Todoist, repete de 3 em 3 dias úteis, sem contar sábado e domingo.

### Relatórios da Atividade e ordem do dia na importação

- **Relatórios prontos:** o título da Atividade virou um menu, como no Todoist: Todas as atividades, Minhas tarefas concluídas, Tarefas adicionadas recentemente e Tarefas concluídas recentemente.
- **Importação do Todoist:** traz a ordem das tarefas no Hoje e guarda o fuso original da data como informação.

### Passe de desempenho e de acessibilidade (v0.8.0)

- **Menu do projeto na barra lateral:** cada projeto ganhou o "…" ao passar o mouse, como no Todoist. Ele abre o menu do projeto ao lado da linha, e o número de tarefas dá lugar a ele enquanto o mouse está ali.
- **Acessibilidade:** a verificação automática (temas claro e escuro) cobre também a Produtividade nova (com a aba Karma), o menu do projeto aberto pela barra lateral e o diálogo de exportar CSV.
- **Correção:** o item "Excluir" dos menus, em vermelho, não tinha contraste suficiente no tema claro. Agora usa o vermelho próprio para texto.
- **Desempenho:** com 10 mil tarefas, as visões abrem em 19–31 ms, concluir leva 64 ms e a busca 11 ms. O quadro de 2 mil cartões abre em 22 ms. Nenhuma tarefa longa.

### CSV do projeto e modelos (E49)

- **"Importar e exportar" no menu do projeto**, como no Todoist:
  - **"Exportar para CSV"** gera o arquivo no formato do original: seções, subtarefas pelo recuo, comentários, prazo, duração, a recorrência pelo texto e o layout de quadro. Com "Usar datas relativas", marcado por padrão como no original, "amanhã" vira "+1 dia".
  - **"Importar de CSV"** traz um CSV para o projeto aberto, depois de mostrar quantas tarefas vêm. Um só Desfazer tira tudo.
- **Volta igual:** o CSV que o ReaDo gera entra de novo pela importação sem perder nada.
- **"Importar CSV como modelo"** (comandos): o arquivo vira um modelo com o nome dele, ao lado de "Salvar como template".
- **Correção — prioridade do CSV:** no CSV do Todoist, 1 é p1, como diz a ajuda do original. A importação lia ao contrário (como na API) e invertia as prioridades. As notas do CSV também passaram a ser comentários.
- **Datas "+N dias":** o Adicionar tarefa entende "+1 dia" e "-2 dias".

### Importação do Todoist: filtros e reimportar sem duplicar (E35, parte b3)

- **Filtros salvos:** entram com o nome, a consulta (o ReaDo lê a sintaxe do Todoist), a cor, a ordem e o favorito. O que é de equipe ("assigned to", "shared"…) gera um aviso, porque essa parte não encontra nada no ReaDo.
- **Reimportar o mesmo export:** não duplica nada. O que já veio de uma importação anterior e ainda existe é reaproveitado (as subtarefas novas entram debaixo da tarefa que já estava), e o resumo diz quantos itens já tinham sido importados. O que foi apagado aqui volta.
- **Banco no esquema 19:** a tabela `external_refs`, que vai no backup.

### Importação do Todoist: concluídas, comentários e lembretes (E35, parte b2)

- **Comentários:** as notas das tarefas viram comentários, em vez de irem para a descrição. Comentários de projeto não entram (o ReaDo não tem), com aviso.
- **Concluídas:** as tarefas concluídas entram no histórico de conclusões, com a data e a prioridade, e aparecem em Concluídas e na Produtividade. Não viram tarefas.
- **Lembretes:** os relativos ("30 min antes") e os de data e hora entram. Os por local não, com aviso, e um lembrete relativo numa tarefa sem hora também não, com aviso.
- **Desfazer:** a importação inteira, com as concluídas, continua saindo num só Desfazer.

### Importação do Todoist: projetos, seções e etiquetas completos (E35, parte b1)

- **Caixa de entrada:** as tarefas da Caixa de entrada do Todoist vão para a Caixa de entrada do ReaDo, em vez de virarem um projeto "Inbox". Seções da Caixa de entrada não entram (a do ReaDo não tem seções), com aviso.
- **Subprojetos:** chegam com o projeto pai. Um subprojeto mais fundo que o permitido sobe de nível, com aviso.
- **Projetos:** vêm com o favorito e o layout de quadro. Calendário e tabela entram como lista, com aviso, e o ícone do projeto não é importado, também com aviso.
- **Seções arquivadas:** entram arquivadas, com as tarefas delas, em vez de serem puladas.
- **Etiquetas:** vêm com cor, ordem e favorito.
- **Correção — Esc logo depois de abrir um diálogo:** às vezes não fechava o diálogo, que ficava aberto e engolia as teclas seguintes. Agora fecha sempre.
- **Correção — subprojetos até 3 níveis abaixo do projeto, como no Todoist:** o ReaDo parava em 2 (a regra antiga). Agora cabe um nível a mais, na barra lateral, no arrasto e na importação.

### Recorrências que faltavam (E48, partes 2 e 3)

- **Novas recorrências no Adicionar tarefa**, em português e em inglês, como no Todoist:
  - "a cada 3 horas" / "every 3 hours", a partir de agora;
  - "todo trimestre" / "every quarter";
  - "dia sim, dia não" / "every other day", "semana sim, semana não" e "every other monday";
  - "todo último dia do mês" / "every last day of the month";
  - "todo 3º dia útil" / "every 3rd workday" (o 3º dia útil de cada mês) e "every last workday";
  - "every mon, fri at 20:00", com os dias abreviados.
- **Recorrência por hora:** o motor avança de N em N horas, sempre para o futuro. O editor de recorrência ganhou "Por hora".
- **O que o Todoist não aceita**, a prévia do Adicionar tarefa avisa: "todo dia exceto…", horários diferentes por dia numa regra só e dois padrões juntos.

### Datas que faltavam no Adicionar tarefa (E48, parte 1)

- **Novas formas de data**, em português e em inglês, como no Todoist:
  - "fim do mês" / "end of month";
  - "meados de janeiro" / "mid January" (dia 15);
  - "último dia de maio" / "last day of may";
  - "3ª segunda de maio" / "3rd monday in may", e "última sexta de dezembro";
  - "algum dia" / "someday": dois meses depois, como no original;
  - "ainda esta semana" / "later this week": dois dias depois, sem passar de domingo.
- **Partes do dia:** "amanhã de manhã" (9h), "hoje à tarde" (12h), "hoje à noite" (19h) e "tomorrow night" (22h). Só valem junto de uma data, então "Jantar à noite" continua sendo só o nome.
- **Hora que já passou:** uma hora sozinha que já passou hoje vai para amanhã ("às 8h", às 10h da manhã). Com "hoje", fica hoje.
- **Correções:** "3rd monday in may" e "3ª segunda de maio" caíam em dias errados.

### Limites de texto (E47)

- **Etiquetas por tarefa:** até 100, como no Todoist (antes, 50).
- **Contador perto do limite:** no nome e na descrição da tarefa (Adicionar tarefa, editor da lista e painel) e nos nomes de projeto, seção, etiqueta e filtro. Aparece a partir de 90% do limite ("1800/2000") e fica vermelho se passar.
- **Texto colado longo:** o que passa do limite do nome da tarefa vai para a descrição, com um aviso, como no original.
- **Correção:** "Copiar como texto" recusava tarefas com o nome e a descrição longos (o limite era 2.000). Agora cabe tudo.
- **Limites mantidos:** onde o ReaDo já aceitava mais que o Todoist (nome 2.000, descrição 20.000, nomes 200), continua igual, para nada salvo ficar inválido.

### Produtividade como no Todoist (E26, parte 2)

- **Nova tela de Produtividade:** traz o conteúdo do diálogo do Todoist. No topo, "N tarefas concluídas desde…" e o link para todas as concluídas. Depois, as abas Diário, Semanal e Karma.
- **Diário e Semanal:**
  - o anel com o progresso do objetivo e "Editar objetivo";
  - a sequência atual e a mais longa, com as datas;
  - as concluídas dos últimos 7 dias ou das últimas 4 semanas, em barras com a cor de cada projeto e a linha do objetivo.
- **Karma:** o nível ("Você é Mestre! (18493)"), os pontos que faltam para o próximo, a lista dos níveis e a tendência dos 7 dias.
- **Preferências → Produtividade:** karma, tarefas diárias e semanais, comemorações, dias de folga e modo férias. Com o karma desligado, a aba e os pontos somem.
- **Comemoração:** ao bater o objetivo do dia ou da semana, o aviso de tarefa concluída diz "Objetivo diário alcançado!" e continua com o Desfazer.
- **Mudança:** os cartões e o histórico de 30 dias saíram da tela, como no original. As concluídas ficam no link "Ver todas as tarefas concluídas".

### Metas, sequências e níveis de karma: as regras (E26, parte 1)

- **Metas:** diária e semanal, com os padrões do Todoist (5 por dia e 25 por semana). Meta 0 desliga.
- **Sequências:** a diária conta os dias seguidos em que a meta foi batida; a semanal, as semanas. Cada uma guarda a atual e a mais longa, com as datas.
- **Dias de folga e modo férias:** dia de folga (sábado e domingo, por padrão) e dia de férias não contam e não quebram a sequência. Ligar e desligar as férias guarda o período, para o cálculo do passado.
- **Níveis de karma do original:** Iniciante, Novato, Intermediário, Profissional, Especialista, Mestre, Grão-mestre e Iluminado, com os pontos para o próximo nível.
- **Preferências novas:** karma ligado e comemorações ligadas, como no original. A tela e as preferências chegam na próxima parte.

### Visão Atividade (E25, parte 6)

- **Atividade:** abre por "Visualizar atividade" no menu do projeto, como no Todoist, ou por "Ir para Atividade" nos comandos. Mostra os eventos por dia, do mais novo para o mais velho: "Você concluiu", "Você adicionou", "Você moveu"… com a tarefa num selo (riscada quando concluída), o projeto e a hora.
- **Filtros como os do original:**
  - por projeto (inclusive a Caixa de entrada);
  - por ação, numa lista com busca, agrupada em Tarefas, Comentários, Projetos e Seções, com o ícone de cada tipo e "Limpar tudo";
  - por data (qualquer data, hoje, últimos 7 ou 30 dias).
- **Páginas:** "Carregar mais" traz os eventos mais antigos.
- **Exportar:** salva a visão filtrada em Markdown, um título por dia.
- **No painel da tarefa:** a seção "Atividade", fechada por padrão, mostra o histórico da tarefa e dos comentários dela.

### Registro de atividade (E25, parte 5)

- **O ReaDo passa a registrar a atividade**, como o Todoist: tarefa adicionada, atualizada, concluída, reaberta, movida, arquivada, desarquivada e excluída; o mesmo para projetos e seções; comentário adicionado e excluído.
- **Desfazer também conta:** desfazer uma conclusão registra a tarefa como reaberta.
- **Só a ordem não é evento:** reordenar não aparece na atividade. Arrastar para outra seção conta como "movida".
- **Até 100 mil eventos:** os mais antigos saem sozinhos. A atividade fica neste computador e não vai no backup (veja o plano).
- **Banco no esquema 18:** a tabela `activity_log`. A visão "Atividade" e o histórico no painel da tarefa vêm na próxima parte.

### Duplicar seção e copiar o link da seção (E25, parte 4)

- **O menu da seção ficou igual ao do Todoist:** Renomear, Mover para…, Duplicar, Copiar link para a seção, depois Arquivar e Excluir.
- **Duplicar:** cria "Cópia de <nome>" logo abaixo da seção, com as tarefas ativas e as subtarefas. As concluídas ficam de fora. Um Desfazer remove a cópia.
- **Copiar link para a seção:** põe `reado://section/<id>` na área de transferência. Abrir esse link no sistema chega com o E28b.

### Duplicar projeto (E25, parte 3)

- **"Ações do projeto" → "Duplicar":** no menu do projeto, como no Todoist. A cópia se chama "Cópia de <nome>" e fica logo abaixo do original.
- **O que vai junto:** cor, layout, opções de visão, seções e as tarefas ativas, com datas, recorrência, prazo, duração, prioridade, etiquetas e subtarefas.
- **O que fica:** comentários, lembretes, tarefas concluídas, seções arquivadas, a marca de favorito e os subprojetos.
- **Desfazer:** um passo só remove a cópia inteira.

### Mover seção para outro projeto (E25, parte 2)

- **"Mover para…" no menu da seção:** como no Todoist, fica logo depois de editar. Escolha o projeto na lista (com busca) e confirme. A seção vai para o fim do projeto de destino, com as tarefas e as subtarefas.
- **Desfazer:** um passo só devolve a seção e as tarefas ao projeto de origem.
- **Limites:** a Caixa de entrada não aparece como destino, porque no ReaDo ela não tem seções. Um projeto arquivado também não aceita a seção.

### Arquivar seção (E25, parte 1)

- **Arquivar seção:** o menu da seção ganhou "Arquivar", antes de "Excluir", como no Todoist. A confirmação diz quantas tarefas vão junto.
- **Tarefas junto:** as tarefas da seção são arquivadas com ela. Desarquivar a seção traz de volta só as que foram junto; uma tarefa arquivada antes, sozinha, continua arquivada.
- **Onde aparece:** em Arquivados, no bloco "Seções", com o projeto e o número de tarefas. No fim do projeto, com "Mostrar → Tarefas concluídas" ligado, "+1 seção arquivada" mostra a seção acinzentada com "Desarquivar".
- **Desfazer:** arquivar e desarquivar entram no Desfazer, num passo só.
- **Correção:** restaurar sozinha uma tarefa de uma seção arquivada agora a traz para o projeto, fora da seção; antes ela voltava para a seção escondida e não aparecia.
- **Banco no esquema 17:** a coluna `sections.archived_at`. Antes de migrar, o app guarda uma cópia do banco, como sempre.

## [0.7.0] — 2026-12-06

### Passe de desempenho e de acessibilidade (v0.7.0)

- **Acessibilidade:** a verificação automática (axe, temas claro e escuro) passou a cobrir também as telas novas: a ajuda de atalhos, o Quick Find, o "Mostrar", o seletor de projeto, o calendário semanal e as Concluídas.
- **Correção:** os campos Prioridade e Etiqueta do "Mostrar" agora incluem o valor visível no nome lido pelo leitor de tela ("Prioridade Todos"). Isso vale para quem usa reconhecimento de voz.
- **Desempenho:** com 10 mil tarefas, os orçamentos seguem folgados: as visões abrem em 19–30 ms, concluir uma tarefa leva 58 ms e a busca 9 ms. Um quadro de 2 mil cartões abre em 24 ms.

### Layouts em todas as visões (E45)

- **Layout no "Mostrar":** Lista, Painel e Calendário passaram para o popover "Mostrar", como no Todoist, e valem por visão: Caixa de entrada, Hoje, Em breve, projetos, etiquetas e filtros. Os botões separados do cabeçalho saíram. Nos projetos, lista e painel continuam guardados no projeto.
- **`Shift+V`:** abre o "Mostrar" na escolha de layout, como no original.
- **Painel fora de projeto:** as colunas são os grupos da visão (os dias, ou o agrupamento escolhido: prioridade, projeto, etiqueta). Soltar um cartão numa coluna aplica a data, a prioridade, o projeto ou a etiqueta dela.
- **Calendário:** agora também em projetos, etiquetas e filtros, só com as tarefas da visão.
- **Correção:** soltar uma tarefa na barra lateral com o mouse agora usa a posição final do ponteiro.

### Quadro pelo teclado (E34b)

- **Teclado:** `↑`/`↓` andam pelos cartões da coluna e `←`/`→` levam o foco à coluna vizinha, como no Todoist. `Enter` abre o cartão, e `Shift+Espaço` pega o cartão para movê-lo, inclusive para outra coluna (`Espaço` solta e `Esc` devolve).
- **Colunas:** podem ser reordenadas pela alça do cabeçalho, com o mouse ou com `Shift+Espaço`. Também podem ser recolhidas, e o estado fica guardado por projeto.
- **"Sem seção":** é sempre a primeira coluna, como no original.
- **Desempenho:** cada coluna mostra 50 cartões e depois "Mostrar mais". Um quadro com 2 mil cartões abre em poucas dezenas de milissegundos.

### Quick Find: busca e comandos num menu só (E46)

- **`Ctrl+K`:** abre o Quick Find do Todoist: "Buscar ou digitar um comando…".
  - Vazio, mostra as buscas recentes e os comandos (os da tarefa em foco primeiro).
  - Com texto, mostra os resultados por tipo (Projetos, Seções, Etiquetas, Filtros, Tarefas, Comandos), com o trecho que casa em negrito.
- **`Ctrl+Shift+P`:** abre o mesmo menu só com os comandos. A paleta separada deixou de existir.
- **Sintaxe de filtros na busca:** `#Projeto & p1`, `@etiqueta`, `hoje | amanhã`. A busca usa o mesmo motor dos filtros salvos, e "Salvar como filtro" guarda a consulta.
- **Buscar nas concluídas:** procura pelo nome e pela descrição só nas tarefas concluídas.
- **Recentes:** as 5 últimas buscas ficam guardadas.

### Duração no Adicionar tarefa, na semana e na importação (E43, parte 2)

- **No Adicionar tarefa:**
  - `for 1h`, `for 1h 30m`, `por 30min`, `por 2 horas` e `[45m]` definem a duração;
  - `sem duração` e `no duration` saem do título;
  - um intervalo (`9:30-10:00`, `das 21:00 às 22:30`) define a hora de início e a duração;
  - `!30m` continua sendo lembrete, e "por 3 meses" continua sendo o fim de uma repetição.
- **Na semana do calendário:** uma tarefa com hora vira um bloco com o intervalo e a altura da duração. Arrastar a borda de baixo muda a duração, em passos de 15 minutos.
- **Importação do Todoist:** traz a duração (JSON e as colunas `DURATION`/`DURATION_UNIT` do CSV).

### Duração (E43, parte 1)

- **Duração da tarefa:** como no Todoist, vai de 15 minutos a 23 h 59 e vale com ou sem data e hora. Remover a data não remove a duração.
- **Onde escolher:** no seletor de data, ao lado da hora. A lista é a do original: Sem duração, 15m, 30m, 45m, 1h, 1h30m, 2h e assim por diante.
- **Na lista:** uma tarefa com hora e duração mostra o intervalo ("Hoje 15:00–16:30"). Sem hora, aparece um selo com o relógio e a duração ("45m").
- **Dados:** a duração entra no Desfazer, no backup e ao duplicar a tarefa.
- **Banco no esquema 16:** as colunas `tasks.duration_amount` e `tasks.duration_unit`.

### Concluídas (E44, parte 2)

- **Visão "Concluídas" (`g c` ou a paleta):** mostra as conclusões por dia, das mais recentes para as mais antigas, como o relatório de tarefas concluídas do Todoist. Cada linha diz "Você concluiu", com a tarefa riscada, o projeto e a data e hora.
- **Filtros:** por projeto (inclusive a Caixa de entrada) e por data (qualquer data, hoje, últimos 7 dias, últimos 30 dias).
- **Recorrentes:** uma recorrente aparece uma vez por conclusão.
- **Sem reabrir:** a conclusão é histórico e não se reabre ali, igual ao original.

### "Mostrar": as opções de visão do Todoist (E44, parte 1)

- **Botão "Mostrar":** o antigo "Opções de visão" virou o "Mostrar" do Todoist. Ele conta o que difere do padrão ("Mostrar: 2"), e um ponto laranja marca uma ordenação.
- **Tarefas concluídas:** ficam escondidas por padrão, como no original. Ligadas, aparecem no fim da própria seção ou sob a tarefa-mãe, e é ali que se reabre. A antiga seção "Concluídas" do fim da lista saiu; ela continua só para as recorrentes concluídas hoje no Hoje, que não têm outra linha onde aparecer.
- **Classificar:** agrupar também por data de criação (a mais recente primeiro) e ordenar também por projeto (a Caixa de entrada primeiro, depois a ordem da barra lateral). "Direção" só aparece com uma ordenação.
- **Filtro:**
  - Data (fora do Hoje e do Em breve): Hoje, Esta semana, Próximos 7 dias, Este mês, Próximos 30 dias, Sem vencimento;
  - Prazo: as mesmas opções, com Sem prazo;
  - Criado: Hoje, Últimos 7 dias, Últimos 30 dias;
  - Prioridade e Etiqueta: escolha várias.
  - As datas incluem as atrasadas.
  - Com um filtro ativo, arrastar fica desligado.
- **Redefinir tudo:** volta ao padrão, e o toast traz o Desfazer.

### Desfazer de filtros, lembretes e templates (E24, parte 2)

- **Filtros:** criar, editar, favoritar, reordenar e excluir agora entram no Desfazer. Antes, favoritar e reordenar ficavam só no registro.
- **Lembretes:** criar e excluir entram no Desfazer. A exclusão passou a ser lógica, então um Desfazer devolve o lembrete, e o painel da tarefa recarrega os lembretes quando o histórico muda.
- **Templates:** salvar e excluir entram no Desfazer.
- **Toast "Desfazer":** aparece ao excluir um filtro, um lembrete ou um template, como já aparecia nas outras exclusões.

### Desfazer de seções (E24, parte 1)

- **Desfazer em seções:** criar, renomear, reordenar e excluir seções agora entram no Desfazer (`z`, `Ctrl+Z` e o toast).
- **Mudança, como no Todoist:** excluir uma seção também exclui as tarefas dela. A confirmação diz quantas tarefas vão junto, e um único Desfazer devolve a seção e as tarefas. O Todoist não desfaz essa exclusão.
- **Seção criada e depois desfeita:** se uma tarefa entrou nela por fora do histórico, ela fica no projeto, sem seção.

### Ordenar e agrupar por prazo (E42, parte 3)

- **Opções de visão:** ganharam "Ordenar por: Prazo", com as tarefas sem prazo no fim, e "Agrupar por: Prazo", com os grupos prazo vencido, um por dia e sem prazo. O agrupamento vale na Caixa de entrada, no Hoje, nos projetos, nas etiquetas e nos filtros.
- **Templates:** não guardam o prazo, assim como não guardam as datas.
- **Correção:** a validação das preferências recusava uma ordenação nova e a escolha se perdia. Agora ela usa as mesmas listas das opções de visão.

### Prazo no Adicionar tarefa e nos filtros (E42, parte 2)

- **No Adicionar tarefa:** `{sexta}`, `{20 dez}` ou `{next friday}` define o prazo, e a prévia mostra o prazo com o alvo. `{sem prazo}` e `{no deadline}` somem do título. Chaves em volta de outra coisa ficam no título, e uma repetição não vale como prazo.
- **Nos filtros:**
  - `deadline: X`, `prazo: X` ou `{X}`;
  - `deadline before: X` e `prazo antes de: X`;
  - `deadline after: X` e `prazo depois de: X`;
  - `no deadline`, `sem prazo` e `sem deadline`.
  - O prazo é comparado só pelo dia. O exemplo "prazo antes de: sexta" entrou no diálogo de filtro.
- **Ajuda:** o grupo "Adicionar tarefa" ganhou o `{`.

### Prazo (E42, parte 1)

- **Prazo da tarefa:** é um dia, sem hora, independente do vencimento, como no Todoist. Uma tarefa pode ter vencimento e prazo ao mesmo tempo.
- **No painel:** o campo "Prazo" fica logo depois da repetição. O seletor mostra só o dia (Hoje, Amanhã, fim de semana, próxima semana, Sem prazo ou o calendário), e o X remove o prazo.
- **Na lista:** o prazo aparece como um selo com um alvo e o dia, em vermelho quando o dia já passou.
- **Menu e teclado:** o menu da tarefa ganhou "Prazo", `d` escolhe o prazo e `Shift+D` remove. Tudo entra no Desfazer.
- **Dados:** o prazo vai junto no backup e ao duplicar a tarefa. A importação do Todoist traz o prazo (JSON e a coluna `DEADLINE` do CSV).
- **Banco no esquema 15:** a coluna `tasks.deadline`. Antes de migrar, o app guarda uma cópia do banco, como sempre.

### Soltar tarefas na barra lateral (E41, parte 5)

- **Com o mouse:** arraste uma tarefa até a Caixa de entrada ou até um projeto da barra lateral e ela vai para lá; solte em Hoje e ela ganha a data de hoje, como no Todoist. O item embaixo do ponteiro fica destacado.
- **Pelo teclado:** durante o arrasto (`Shift+Espaço`), `F6` leva a tarefa para a barra lateral. As setas escolhem o item, `Espaço` ou `Enter` soltam e `F6` volta para a lista. O leitor de tela anuncia o item escolhido.

### Mover tarefas pelo teclado (E41, parte 4)

- **`Shift+Espaço`:** pega a tarefa em foco, como no Todoist. As setas levam a tarefa para outro lugar, `Espaço` solta e `Esc` devolve ao lugar onde estava. Os anúncios do leitor de tela dizem onde ela está.
- **`Espaço` sozinho:** continua selecionando a tarefa.
- **Ajuda:** ganhou o grupo "Mover pelo teclado".

### Teclas de projeto e do calendário (E41, parte 3)

As teclas abaixo valem quando nenhuma tarefa está em foco, como no Todoist. Com uma tarefa em foco, as teclas da tarefa têm prioridade (`t` é a data dela).

- **No projeto:**
  - `s` adiciona uma seção;
  - `Shift+V` troca entre lista e quadro;
  - `d`, `p` e `n` ordenam por data, prioridade e nome;
  - `w` abre as ações do projeto.
- **No Em breve:** `Shift+V` troca entre lista e calendário.
- **No calendário:** `Shift+→` e `Shift+←` avançam e voltam uma semana ou um mês, e `t` volta para hoje, de qualquer ponto da visão.
- **Ajuda:** ganhou o grupo "Calendário e Em breve".

### Seleção do Todoist (E41, parte 2)

- **`Shift+↓` e `Shift+↑`:** selecionam também a tarefa de baixo ou a de cima, e o foco vai junto.
- **`Ctrl+A`:** seleciona todas as tarefas da lista.
- **`Ctrl+clique` e `Shift+clique`:** o `Ctrl+clique` marca ou desmarca uma tarefa, e o `Shift+clique` seleciona o intervalo a partir da última marcada.
- **`,`:** leva o foco à barra de ações em lote.

### Teclado do Todoist (E41, parte 1)

- **Teclas da tarefa em foco, como no Todoist:**
  - `e` conclui e `Ctrl+E` edita;
  - `t` escolhe a data e `Shift+T` remove;
  - `y` escolhe a prioridade, `l` muda as etiquetas, `c` comenta e `Shift+!` abre os lembretes;
  - `v` move e `Shift+G` abre a tarefa no projeto dela;
  - `Shift+E` expande ou recolhe as subtarefas, `.` abre o menu e `Shift+Delete` exclui;
  - `Ctrl+↑` e `Ctrl+↓` editam a tarefa de cima e a de baixo;
  - `x` seleciona.
- **Teclas antigas que continuam valendo:** `Enter`, `Ctrl+Enter`, `Delete`, `Espaço`, `Shift+F10` e a tecla Menu.
- **Mudança:** `D` não escolhe mais a data (agora é `t`), `M` não move mais (agora é `v`) e `E` não edita mais (agora conclui).
- **Navegação por sequência:**
  - `g i`, `g t`, `g u` e `g h` (ou só `h`) abrem as visões;
  - `g p`, `g l` e `g /` abrem um seletor de projeto, etiqueta ou seção;
  - `o p` abre a Produtividade e `o s` as Preferências.
  - `I`, `T` e `U` sozinhos não navegam mais.
- **Teclas globais:**
  - `m` mostra ou oculta a barra lateral, que também ganhou um botão para isso;
  - `F6` leva o foco entre a barra lateral e a visão;
  - `a` e `Shift+A` criam uma tarefa no fim ou no topo da lista;
  - `f` e `/` buscam e `z` desfaz;
  - `Alt+P` adiciona um projeto;
  - `Ctrl+Alt+0` recolhe ou expande tudo.
- **No editor de tarefa da lista:** `Shift+Enter` salva e cria outra abaixo, e `Ctrl+Enter` salva e cria outra acima.
- **Ajuda de atalhos (`?`):** agora abre num painel à direita, como no Todoist. Os grupos são Desktop, Geral, Adicionar tarefa, Navegar, Editar tarefa, Adicionar na lista, Subtarefas e Projetos. As sequências aparecem como "G depois I".

## [0.6.0] — 2026-12-05

### Arrastar e colar anexos (E19, parte 4)

- **No comentário:** arraste arquivos para o campo, ou cole com `Ctrl+V`, e eles entram como anexos. Uma imagem copiada de outro programa vira `imagem-colada-AAAA-MM-DD-HHMM.png`.
- **Na Caixa de entrada ou num projeto:** colar um arquivo cria uma tarefa com o nome dele e o arquivo anexado num comentário. O Desfazer desfaz tudo de uma vez.
- **Abrir um arquivo com o ReaDo:** o quick add abre com o arquivo anexado à nova tarefa. Isso vale para "Abrir com…", `reado arquivo.pdf` e, no macOS, para um arquivo solto no ícone do Dock.
- **Segurança:** a interface continua sem ver caminhos. O arquivo vira um token de uso único, e só arquivos reais, de até 50 MB e no máximo 5 por vez, são aceitos.

### Markdown e links (E19, parte 3)

- **No título da tarefa:** negrito, itálico, tachado e código, como no Todoist.
- **Na descrição e nos comentários:** também títulos, citações, listas, blocos de código e links (`[texto](endereço)`, ou o endereço solto).
- **Abrir um link:** o link abre no navegador do sistema. Só `http`, `https` e `mailto` viram link; qualquer outra coisa continua texto, e nenhum HTML é interpretado.
- **Editar a descrição:** a descrição aparece formatada no painel. Clicar nela, ou em "Editar descrição", volta ao campo de edição.

### Busca em comentários (E19, parte 2)

- **Busca global:** a busca (`Ctrl+K`) passa a achar a tarefa pelo texto dos comentários, sem diferença de acentos, e mostra o trecho encontrado. As tarefas que batem no título, no projeto, nas etiquetas ou na descrição continuam aparecendo antes.
- **Filtros salvos:** `search:` continua procurando só no título e na descrição, como no Todoist.
- **Banco no esquema 14:** os comentários ganharam um texto de busca, preenchido também ao importar backups antigos.

### Comentários: editar e excluir com Desfazer (E19, parte 1, e E24c)

- **Editar:** o lápis abre a edição do comentário no próprio painel. `Ctrl+Enter` salva, como no Todoist, e `Esc` descarta só a edição. O comentário editado passa a mostrar "(editado)", e "Desfazer" volta o texto anterior.
- **Excluir:** passou a ter "Desfazer" no aviso. O arquivo de um anexo fica guardado por 30 dias, para o Desfazer trazê-lo de volta, e é apagado na primeira abertura do app depois disso. Só comentário com anexo pede confirmação antes de excluir.
- **Tamanho:** um comentário aceita até 15.000 caracteres (antes, 10.000), como no original.

### Calendário acessível, "Sem data" e ocorrências futuras (E23, parte 2b)

- **Pelo teclado:** o calendário virou uma grade que se usa pelo teclado. Um só Tab entra nos dias; as setas andam por dia e por semana, PageUp e PageDown por mês, e Enter num dia abre o Adicionar tarefa com aquela data. O leitor de tela anuncia o dia e quantas tarefas ele tem, e o dia de hoje vem marcado.
- **Barra "Sem data":** fica ao lado do calendário e mostra as tarefas sem data, que podem ser arrastadas para um dia. Soltar uma tarefa nela tira a data, com um aviso.
- **"Ocorrências futuras":** uma opção que mostra as próximas datas das tarefas recorrentes, como marcas sem ação. A escolha fica salva.

### Calendário: semana, "+N mais" e adicionar num dia (E23, parte 2a)

- **Semana ou mês:** o calendário do Em breve ganhou o modo Semana, ao lado do Mês, e a escolha fica salva. Na semana, cada dia mostra primeiro as tarefas de dia inteiro e depois as com hora, em ordem.
- **Navegação:** `Shift+→` e `Shift+←` passam para o mês ou a semana seguinte e anterior, como no Todoist; o botão "Hoje" volta para hoje.
- **"+N mais":** abre o dia inteiro na própria célula, em vez de abrir a quarta tarefa.
- **"+" em cada dia:** abre o Adicionar tarefa já com aquela data.
- **Textos do calendário:** passaram para o catálogo de idiomas.

### Em breve: Atrasadas e Hoje no topo, títulos com a data (E23, parte 1)

- **No topo do Em breve:** as Atrasadas (com "Reagendar" e "Adiar") e o Hoje aparecem antes dos próximos dias, como no Todoist. O Hoje aparece mesmo vazio, para dar para adicionar uma tarefa para hoje.
- **Títulos dos dias:** passam a ser "Hoje · 4 dez", "Amanhã · 5 dez" e "Segunda-feira · 7 dez", e mostram o ano quando ele é outro ("Sexta-feira · 15 jan 2027"). Antes, o ano não aparecia. Vale também para o agrupar por data e para o histórico da Produtividade.

### Ações da tarefa do original, parte 2 (E40)

- **Copiar como texto:** no menu da tarefa, copia o título e, abaixo, a descrição, como no Todoist.
- **`Shift+Ctrl+C`:** copia o link da tarefa em foco.
- **Colar várias linhas:** no campo de título do Adicionar tarefa, colar várias linhas pergunta "Adicionar N tarefas?".
  - **Uma por linha:** cria uma tarefa para cada linha, e um único "Desfazer" volta todas.
  - **Uma tarefa só:** junta as linhas no título.
  - **O que já estava escrito no campo** (data, prioridade, etiquetas, projeto) vale para todas as linhas.
  - **Marcadores de lista:** "- " e "• " no começo das linhas saem.

### Ações da tarefa do original, parte 1 (E40)

- **Adiar:** no menu da tarefa, nas ações em lote e no bloco de Atrasadas. Uma recorrente vai para a próxima ocorrência; as outras vão para amanhã (ou um dia depois, se já são futuras), mantendo a hora. Um só "Desfazer" volta todas.
- **Concluir para sempre:** no menu de uma recorrente. Conclui sem avançar e conta uma vez na produtividade. "Desfazer" devolve a recorrente.
- **Tarefa não concluível:** um título que começa com "* " aparece sem a caixa de concluir e sem o asterisco. Ela não é concluída pela linha, pelo teclado, pelo lote nem pela notificação. O filtro `não completável` (ou `uncompletable`) as encontra.
- **Duplicar:** leva só as subtarefas abertas, como no Todoist.
- **Nas Preferências:** "Reabrir subtarefas ao concluir uma recorrente" vem ligada, como sempre foi no ReaDo.

### Adicionar tarefa: sugestões de projeto, seção e etiqueta (E20, parte 3)

- **Sugestões ao digitar:** `#`, `/`, `@` ou `%` no começo de uma palavra abre uma lista de projetos, seções ou etiquetas, filtrada pelo que você digita (sem diferença de acentos).
- **Teclas:** as setas escolhem, e Enter ou Tab confirma. Esc fecha só a lista, e o "Adicionar tarefa" continua aberto.
- **Criar:** quando nada tem aquele nome, a lista oferece "Criar …".
- **Nomes com espaço:** entram entre aspas sozinhos (`#"Viagem de férias"`).
- **`/Seção`:** procura a seção no projeto digitado antes ou, sem ele, no projeto da lista onde você está. Uma seção nova é criada junto com a tarefa, e a prévia mostra "(nova)". Na Caixa de entrada, que não tem seções, o texto fica no título.
- **Vale nos três lugares:** no diálogo, na janela rápida e no "Adicionar tarefa" das listas.

### Adicionar tarefa: descrição e reconhecimento de datas (E20, parte 2)

- **Descrição:** a seta para baixo no fim do título abre o campo de descrição, como no Todoist. Enter salva a tarefa, Shift+Enter quebra a linha e a seta para cima, no começo da descrição, volta ao título. Vale no diálogo, na janela rápida e no "Adicionar tarefa" das listas.
- **Data só nesta tarefa:** clicar na data na prévia mantém aquele trecho no título. Exemplo: "Reunião de sexta" fica com esse nome e sem data.
- **Nas Preferências:** "Reconhecer datas ao digitar" vem ligado. Desligado, a data fica no título e só o seletor define a data; etiquetas, prioridade e lembretes continuam.

### Adicionar tarefa com a escrita do original, parte 1 (E20)

- **Lembrete com `!`:**
  - antes da tarefa: `!30ma`, `!1ha`, `!1da`, `!1sa` (ou `!30mb`, `!1hb`, `!1db`, `!1wb` em inglês), só em tarefa com hora; sem hora, a prévia avisa;
  - daqui a um tempo: `!15m`, `!2h`, `!em 30 min`;
  - num horário: `!15:00`, `!3pm`, `!às 15h`;
  - atalhos: `!depois`, `!amanhã` (9h) e `!próxima semana` (segunda, 9h).
  - A prévia mostra cada lembrete.
- **Prioridade:** `!!1` a `!!4` também valem, como no original. `p1`–`p4` e `!1`–`!4` continuam funcionando.
- **Etiquetas:** `%mercado` vale como `@mercado`. "50%" continua no título.
- **Repetir a partir da conclusão:** `a cada! 3 dias`, `every! week`, `depois de 3 dias` e `after 2 weeks`.
- **Começo e fim da repetição:**
  - `até 31 dez`/`until dec 31`/`terminando em …` marcam o fim;
  - `a partir de 4 jan`/`starting jan 6` marcam o começo;
  - `por 5 vezes` limita o número de vezes, e `por 3 meses` limita o tempo.
  - Sem repetição, "até" continua sendo a data da tarefa ("Pagar até o dia 20").

### Lembrete de teste (E21d)

- **Onde fica:** "Enviar lembrete de teste" nas Preferências, como no Todoist.
- **O que faz:** mostra na hora uma notificação de exemplo, para conferir se o sistema exibe os lembretes do ReaDo. Funciona mesmo com as notificações de lembretes desligadas.
- **Sem suporte:** se o sistema não tem notificações, uma mensagem avisa.

### Concluir e adiar pela notificação (E21c)

- **Botões:** no Windows e no macOS, a notificação de um lembrete ganhou **Concluir**, **Adiar 30 min**, **Adiar 3 h** e **Amanhã às 9h**, como no Todoist. "Amanhã às 9h" segue o formato de hora escolhido.
- **Concluir:** conclui a tarefa, com "Desfazer" como sempre.
- **Adiar:** cria um lembrete avulso para mais tarde e deixa o lembrete original como estava.
- **Linux:** continua só com o clique, que abre a tarefa, igual ao original.
- **Segurança:** no Windows, cada botão abre um link `reado://` com um código de uso único, válido por 24 horas enquanto o app está aberto. O link não leva o id da tarefa.
- **Validação manual pendente:** os botões precisam ser conferidos à mão no Windows e no macOS (roteiro M7, itens 5.5 a 5.9).

### Lembrete automático (E21b)

- **Onde fica:** "Lembrete automático" nas Preferências, com as mesmas antecedências do lembrete antes da tarefa. Vem desligado.
- **Ligado:** toda tarefa que ganha hora recebe um lembrete antes dela, e a tarefa que perde a hora perde esse lembrete. Os lembretes criados à mão não mudam.
- **Desligar:** não apaga os automáticos que já existem. A mudança vale para as tarefas gravadas daí em diante.
- **Backup:** a escolha vai junto no backup.

### Lembrete antes da tarefa (E21a)

- **Abas no painel:** o campo Lembretes ganhou "Data e hora" e "Antes da tarefa".
- **Antecedências:** as mesmas do Todoist (na hora, 10, 30 e 45 min, 1, 2 e 3 horas, 1, 2 e 3 dias, 1 semana).
- **Só em tarefa com hora:** o lembrete antes da tarefa existe só quando a tarefa tem hora, como no original.
- **Acompanha a tarefa:** quando a hora muda, ou quando a recorrência avança, ele é recalculado.
- **Sem hora:** se a tarefa perde a hora, o lembrete fica suspenso, sem disparar, e volta quando a hora volta.
- **Banco no esquema 13:** os lembretes ganharam a antecedência, a origem (manual ou automática, para o E21b) e a exclusão lógica (para o desfazer do E24).

### Sintaxe de filtros do original (E22)

- **Datas:**
  - `vencimento antes de: segunda`, `date after: 3 may`, `com vencimento em: amanhã`, `criada antes de: -365 dias`, `added: hoje` e as demais formas do Todoist, com qualquer data que o Adicionar tarefa entende;
  - uma data escrita sozinha também vale (`segunda`, `20 dez`);
  - com hora no valor (`hoje às 14h`), a comparação usa a hora.
- **Projetos, seções e etiquetas:**
  - `##Projeto` e `p: Projeto` incluem os subprojetos (`#Projeto` e `projeto:` não);
  - `/Seção` procura a seção em qualquer projeto, `/*` pega as tarefas com seção e `!/*` as sem seção;
  - `%etiqueta`, `label:` e `etiqueta:` valem como `@etiqueta`;
  - `*` é curinga nos nomes (`#Trab*`, `@urg*`).
- **Palavras novas:**
  - `sem etiqueta`, `sem hora` (com data, sem hora), `sem prioridade` (= p4) e `sem data de vencimento`;
  - `od`, `over due`, `ver todas`, `priority: 1`/`prioridade 1`, `q:`/`pesquisar:`/`buscar:`;
  - os períodos `este mês`, `mês que vem`, `mês passado`, `semana passada`, `este trimestre`, `ano que vem` e as formas em inglês;
  - `próximos N dias`, `dentro de N dias`, `em N dias` e `N dias` (N negativo conta para trás).
- **Vírgula:** separa a consulta em listas. A visão do filtro mostra uma lista por parte, com o texto da parte como título, e cada tarefa aparece só na primeira lista em que casa.
- **Escape:** a barra invertida (`\`) escapa `& | ! ( ) ,` dentro de um nome (`#Casa\&Jardim`).
- **Consulta maior:** a consulta aceita até 1.024 caracteres, como no original.
- **Aviso único:** na primeira abertura depois da atualização, um aviso lista os filtros salvos que usam vírgula, `/`, `*`, `##` ou `\` e agora são lidos de outro jeito.

### Base de testes e CI (E37)

- **CI nas branches de release:** o CI passa a rodar também nos pushes para `release/**`, e não só em pull requests, porque uma release pode chegar à `main` sem PR. O typecheck virou um passo próprio.
- **E2E no Windows:** o build das tags de release roda no Windows um subconjunto do E2E, com os 9 testes marcados `@windows`. Ele também pode ser disparado à mão no workflow Build, com a opção `e2e_windows`.
- **Builder de backup:** o `BackupBuilder` (`src/shared/testing/backup-builder.ts`) monta backups de teste no formato 2 ou no formato antigo. As fixtures de mescla, de backups antigos e de desempenho passaram a usá-lo e geram os mesmos dados de antes. A de desempenho também passou a declarar o esquema certo (12).
- **Testes novos:**
  - o builder escreve exatamente as colunas do esquema atual e do esquema 7;
  - um banco v7, com linhas em todas as tabelas, migra até a última versão sem perder nada e fica com as mesmas tabelas, colunas e índices de um banco novo.
- **Helpers de E2E:** `openPanel`, `openTaskMenu`, `schedule`, `expectToast` e a opção de idioma no `launchApp`, com um teste do app em inglês.

### Pacote .deb para Ubuntu e Debian

- Além do AppImage, o Linux ganhou um pacote `.deb` (amd64): instala com `sudo apt install ./ReaDo-<versão>-amd64.deb`, traz as dependências, o atalho no menu, o ícone em 8 tamanhos, o perfil do AppArmor para o Ubuntu 24.04 e o link `reado://`. O pacote da v0.5.0 foi anexado à release depois da publicação, gerado pelo CI a partir do mesmo código da tag.

## [0.5.0] — 2026-12-05

### Subprojetos (E16)

- Projetos podem ficar dentro de outros, até 3 níveis. Na barra lateral eles aparecem em árvore, e cada projeto com subprojetos pode ser recolhido; o que fica recolhido continua assim na próxima vez.
- Para criar um subprojeto, use “Adicionar subprojeto” no menu do projeto. Para mudar de lugar, escolha o “Projeto pai” em Editar projeto, ou arraste na barra lateral: para a direita o projeto entra no de cima, para a esquerda sobe um nível.
- Mover para dentro de um subprojeto do próprio projeto, ou passar de 3 níveis, é recusado com uma mensagem clara.
- Excluir ou arquivar um projeto leva os subprojetos junto, num passo só de desfazer. Restaurar traz de volta só o que foi arquivado junto; um subprojeto restaurado com o pai ainda arquivado volta como projeto principal.
- Os favoritos continuam também na lista de Projetos, e reordenar usa a lista inteira: a ordem não se embaralha mais.
- “Mover para…”, o painel da tarefa e as ações em lote mostram os projetos em árvore. O cabeçalho de um subprojeto mostra o caminho até ele, com links.
- A barra lateral passou a usar o catálogo de textos (i18n).

### Opções de visão (E17)

- Cada lista ganhou “Opções de visão”: agrupar (por data, prioridade, projeto, etiqueta ou o agrupamento da própria visão) e ordenar (manual, data, prioridade, nome ou data de criação, em ordem crescente ou decrescente). A escolha fica guardada por visão e vai junto no backup; “Restaurar padrão” volta ao original.
- A alça de arrastar só aparece com a ordem manual e o agrupamento da própria visão, quando o arraste tem como ficar.
- Hoje e cada dia do Em breve têm a sua própria ordem: arrastar ali não muda mais a ordem da tarefa no projeto. Quando a data muda, a tarefa perde o lugar que tinha no dia antigo (banco migrado para o esquema 12).
- As visões de etiqueta e de filtro não permitem mais arrastar, porque isso embaralhava a ordem dos projetos.
- Alternar entre lista e quadro não entra mais no Desfazer, e desfazer outra edição do projeto não troca a visualização.

### Etiquetas e filtros (E18)

- Etiquetas e filtros podem ser favoritados pelo menu “…” da própria visão. A seção Favoritos da barra lateral mostra projetos, filtros e etiquetas juntos, cada um com o seu ícone e contador.
- Os filtros podem ser reordenados arrastando na barra lateral, e a ordem fica depois de reiniciar o app. Reordenar filtros ainda não entra no Desfazer (chega com o Desfazer de filtros, na v0.6.0) e não apaga o Refazer.

### Esquema de cores do original (E39)

- A paleta passou a ser a atual do Todoist, com as 20 cores, nomes e valores lidos do app Todoist 9.37.0 instalado: vermelho-framboesa, verde-limão e azul-claro chegaram ao seletor, que agora mostra as 20 cores, cada uma com o nome ao passar o mouse.
- As cores dos projetos, etiquetas e filtros e as de prioridade acompanham o tema: no escuro usam a variante clara que o original usa.
- A data da tarefa ganhou as cores do original: amanhã em laranja e os próximos 7 dias em roxo, além de atrasada (vermelho) e hoje (verde).
- Os ícones de Caixa de entrada, Hoje e Em breve no título usam a cor de destaque, como no tema padrão do original.
- Fundo da barra lateral, realce ao passar o mouse e item selecionado com os tons do original, nos dois temas.
- A importação do Todoist não perde mais cor: as 20 cores oficiais e os números de cor de exports antigos (30 a 49) chegam como estavam.
- Projetos e etiquetas com nomes de cor antigos continuam como estão (cada nome antigo vale como a cor oficial mais próxima), sem mudança no banco nem nos backups.

## [0.4.0] — 2026-12-05

### Backup e dados (E1)

- Formato de backup 2, com a versão do esquema do banco: backups de versões antigas (formato 1) continuam sendo lidos; backup de uma versão mais nova do app é recusado sem tocar nos dados.
- Importar e mesclar usam só colunas que existem no banco (nomes vindos do arquivo nunca entram no SQL), aceitam linhas com colunas diferentes e booleanos, e recusam valores inválidos e subtarefas/projetos em ciclo.
- Importar mantém as preferências desta máquina (pasta e liga/desliga do backup automático, abrir no login, atualizações).
- Antes de importar ou mesclar, o app guarda uma cópia do banco atual em `backups/pre-import` (últimas 5).
- Mesclar não altera registros existentes: vínculos, comentários, anexos e lembretes só entram com tarefas novas; etiquetas são reaproveitadas pelo nome sem acento e caixa.
- O app se recusa a abrir um banco criado por uma versão mais nova (aviso e saída com código 3) e copia o banco para `pre-migration/` antes de migrar.
- Gravação de backup atômica (arquivo temporário + renomear).

### Desfazer e refazer (E9)

- O histórico ganhou ordem própria e índices: consultar se há algo para desfazer não varre mais o histórico inteiro a cada ação.
- Ações em lote (concluir, mover, prioridade, etiquetas, excluir) e “criar projeto a partir de template” viram um único passo: um Ctrl+Z desfaz a ação inteira.
- Desfazer e refazer acontecem numa transação só; uma entrada corrompida é descartada com aviso em vez de travar o desfazer.
- O histórico é podado (500 passos ou 64 MB), sem nunca apagar o que ainda pode ser refeito.
- O botão Refazer fica correto depois de qualquer ação (seções, filtros, comentários e lembretes incluídos); ações que não entram no desfazer não apagam mais a pilha de refazer.

### Transações e validação (E30)

- Toda escrita feita pela interface roda numa transação só: uma falha no meio não deixa dados pela metade nem entrada solta no histórico.
- Validação mais estrita do que chega ao banco: data/hora em ISO, regra de recorrência que o app sabe avançar, cor da paleta, limites de tamanho (título 2.000, descrição 20.000, nomes 200 caracteres) e números finitos nas ordens.
- Anexos só entram por arquivos escolhidos no diálogo do próprio app (token de uso único, válido por 1 hora); a interface não consegue mais pedir a cópia de um caminho qualquer.
- Erros com código estável (ex.: `task.notFound`, `validation.invalid`, `attachment.expired`); mensagens de dados inválidos legíveis em vez do JSON do validador.
- Etiquetas criadas automaticamente com a cor `pink` deixam de aparecer cinza.

### Recorrência (E8)

- Concluir uma tarefa recorrente não muda mais o dia por causa do fuso horário (em São Paulo, “segunda 22h” ia para domingo; em Tóquio, segunda ia para terça).
- Tarefa recorrente atrasada vai para a próxima data no futuro, em vez de outra data passada; concluída adiantada avança um passo.
- Modo “a partir da conclusão” (como o `every!` do Todoist), guardado por tarefa.
- Séries com fim: `COUNT` diminui a cada conclusão e termina; `UNTIL` encerra a série.
- “Todo mês dia 29/30/31” cai no último dia dos meses mais curtos em vez de pular o mês.
- Ao avançar, as subtarefas concluídas reabrem e os lembretes acompanham a nova data.
- Recorrência criada sem data começa na primeira ocorrência a partir de hoje.

### Registros e validação manual (E2)

- O processo principal grava um registro em arquivo (`logs/main.log` na pasta de dados), com rotação de 1 MB e no máximo 3 arquivos. Ficam lá o que ele escreve no console e os erros não tratados.
- Preferências → Dados → Registros do app → Abrir pasta, para enviar junto quando relatar um problema.
- `docs/manual-test-matrix.md` virou um roteiro de validação por release: perfis por sistema, 15 grupos de etapas com o resultado esperado, a tabela “Validado em” e um modelo de issue. A massa de dados sai de `npm run screenshots -- --demo-backup=demo-backup.json`.

### Desempenho com 10 mil tarefas (E36)

Medido no app empacotado, com um banco de teste variado: 10 mil tarefas em 20 projetos, com seções, subtarefas, etiquetas e datas, mais 20 filtros, 2 mil comentários, 5 mil conclusões e 500 lembretes.

- “Em breve” abria em 2,4 s e um projeto grande em cerca de 1 s. Agora cada visão aparece em cerca de 40 ms: as primeiras linhas entram na hora e o resto vem em seguida, aos poucos, sem travar a tela.
- Mover, reordenar e as ações em lote respondem só com as tarefas que mudaram, em vez de recarregar as 10 mil. Do soltar à lista atualizada leva cerca de 110 ms; o Desfazer, que ainda recarrega tudo, leva cerca de 260 ms.
- Concluir uma tarefa redesenha só a linha dela (cerca de 70 ms do clique à lista atualizada). A seleção em lote não faz mais buscas lineares a cada mudança.
- As contagens da barra lateral saem de uma passada só pelas tarefas. A busca responde ao teclado na hora, e os resultados vêm logo depois.
- O teste de desempenho mede dentro da página e cobra os orçamentos do plano: concluir < 150 ms, trocar de visão < 300 ms, estatísticas < 200 ms, lote de 500 < 1,5 s. No CI a margem é de 3×.

### Textos (E10)

- O onboarding não usa mais a marca Todoist: “Suas tarefas ficam no seu computador: sem conta e sem nuvem.”
- O selo da barra lateral diz “Local”, e a dica explica que a internet só é usada para buscar atualizações, quando você pede. Antes dizia “100% offline”.
- As Preferências mostram o atalho global que está valendo (Ctrl+Espaço, Ctrl+Shift+Espaço ou nenhum), em vez de “Ctrl + Espaço” fixo. O texto das atualizações não cita mais um marco interno.
- O card “Esta semana” da Produtividade virou “Últimos 7 dias”, que é o que ele conta.
- As cores de projetos e etiquetas têm nome para leitores de tela (“Cor grafite”, não “Cor charcoal”).
- Os comentários não mostram mais a inicial “P” fixa.
- A dica da busca diz o que ela encontra.
- README e MILESTONES atualizados.

### Lembretes mais confiáveis (E21)

- Tarefas arquivadas, ou de projetos arquivados, não disparam mais lembretes.
- Ao abrir o app ou acordar o computador, os lembretes atrasados há mais de 15 minutos chegam num resumo único, em vez de um por um. Com mais de três na mesma hora, três aparecem sozinhos e o resto vai para o resumo.
- Com as notificações desligadas, os lembretes que vencem contam como passados. Antes eles se acumulavam e disparavam todos quando as notificações voltavam.
- O app confere os lembretes ao voltar da suspensão ou do bloqueio de tela, e um lembrete criado para agora dispara na hora (antes, até 30 s depois).
- O clique na notificação não se perde mais: o app guarda a notificação até ela ser clicada ou fechada.
- Mudar a data da tarefa (no painel, no menu ou em lote) leva os lembretes junto. Um lembrete levado para o passado conta como passado.
- Desfazer a conclusão de uma tarefa recorrente devolve os lembretes à hora e ao estado de antes. Antes eles ficavam na próxima ocorrência e podiam disparar de novo.
- O painel aberto mostra na hora quando um lembrete passa ou muda de hora. O selo agora diz “já passou” (antes dizia “notificado”, mesmo quando nada tinha aparecido).

### Importação do Todoist (E35a)

- A importação é feita de uma vez: se algo falhar no meio, nada fica pela metade, e um único Desfazer tira tudo.
- No JSON, a data com hora (“2026-12-10T15:00:00”) vira dia e hora. Antes o texto inteiro ia para o campo de data.
- O DATE do CSV passa pelo mesmo leitor do “Adicionar tarefa”: “Dec 10” é o próximo 10 de dezembro (antes virava 2001), e repetições como “every monday” entram como repetição.
- No JSON, a repetição (“every day”) é importada quando o leitor a reconhece. As outras entram sem repetir, com aviso.
- Tarefas concluídas, itens excluídos e projetos e seções arquivados (com o que havia dentro) ficam de fora e são contados.
- Um relatório mostra o que ficou de fora e os avisos (datas ou repetições não reconhecidas). A linha de comando mostra o mesmo.
- Aceita também a lista de tarefas da API REST do Todoist.
- Arquivos grandes e malformados: as buscas lineares viraram mapas. Uma cadeia de subtarefas cíclica ou muito longa não trava mais a importação, e subtarefas além de 5 níveis vão para o 5º nível, com aviso.

### Quadro (E34a)

- Um cartão solto em outra coluna vai para o fim dela. Antes ele podia parar no topo.
- O número de subtarefas do cartão conta só as abertas, como na lista. Ele é calculado uma vez a cada mudança, em vez de cada cartão percorrer todas as tarefas.
- As colunas são regiões com nome para leitores de tela, e a bandeira de prioridade tem rótulo. O quadro entrou na verificação automática de acessibilidade.

### Adicionar tarefa mais preciso (E33)

- Datas e horas com acento funcionam em qualquer ponto do texto: “toda terça”, “depois de amanhã”, “às 15h”.
- Novas formas:
  - “todas as segundas”, “toda segunda e quarta”, “every monday and thursday”;
  - “de 3 em 3 dias”, “a cada mês”;
  - “próximo sábado”, “no sábado”, “neste domingo”;
  - “dia 15”, “até o dia 20”, “dia 10 de março”;
  - “às 3 da tarde”, “ao meio-dia”.
- O “até”, “para” ou “pra” antes da data sai do título: “Pagar até sexta” vira “Pagar”, com vencimento na sexta.
- Deixaram de virar data, hora ou recorrência: “Viagem de 2 semanas”, “Lavar as 2 toalhas”, “2h de leitura”, “café da manhã”, “à noite”, “Ter paciência”, “1/2”, “Buy sun cream”. Sem acento, “as 15” só vale como hora no fim do texto (“Reunião amanhã as 15”).
- “#42” fica no título. Nomes com espaço vão entre aspas: `#"Meu Projeto"`, `@"café da manhã"`.
- `@cafe` usa a etiqueta “Café” que já existe. Criar ou renomear para um nome que só difere em maiúsculas ou acentos é recusado.

### Consistência (E32)

- Uma etiqueta criada pelo “Adicionar tarefa” (`@nova`) ou pelo painel aparece na barra lateral na hora.
- Com `#Outro projeto`, a tarefa não leva mais a seção do projeto aberto. Antes, ela ficava numa seção que não era dela e sumia das listas.
- Criar uma tarefa dentro de um filtro aplica o que a consulta pede (projeto, etiquetas, hoje/amanhã, prioridade). Se mesmo assim ela não aparecer no filtro, um aviso diz isso e oferece “Abrir”.
- “Concluídas” mostra 50 tarefas por vez, com “Mostrar mais (50 de N)”, e aceita seleção em lote.
- A busca não acha mais todas as tarefas da Caixa de entrada só porque o termo bate com “Caixa de entrada”.
- O horário dos comentários segue a preferência de 12 ou 24 horas.
- Esc sai do modo de seleção.
- Desfazer marca a tarefa como alterada agora, em vez de voltar a data de alteração.

### Teclado (E15)

- Na lista, ↑/↓ (ou J/K), Home e End andam entre as tarefas. A lista é uma única parada de Tab, e ao fechar o painel o foco volta para a tarefa.
- Na tarefa focada: Enter abre, E edita o título, Ctrl+Enter conclui, 1–4 mudam a prioridade, D escolhe a data, M move, Delete exclui (com confirmação), Espaço seleciona, Ctrl+] e Ctrl+[ recuam e promovem, Shift+F10 abre o menu.
- A paleta de comandos (Ctrl+Shift+P) leva a qualquer lugar (visões, projetos, etiquetas, filtros) e, se havia uma tarefa focada, oferece as ações dela.
- A ajuda de atalhos (?) e a paleta saem do mesmo registro de comandos dos atalhos, então não ficam mais desatualizadas.

### Editor de recorrência (E13)

- O painel da tarefa tem o campo “Repetir”, no lugar do selo que mostrava a regra técnica. Ele abre um editor com frequência, intervalo (“a cada 2 semanas”), dias da semana, dia do mês (um dia fixo, o último dia ou “a segunda terça-feira”), término (nunca, depois de N vezes ou numa data) e “Repetir a partir da conclusão”, com a prévia das próximas datas.
- A repetição aparece descrita em português (“Toda semana: seg, qua”, “Todo mês, no último sábado”). Uma regra que não é válida aparece como “Recorrência inválida”, em vez de sumir.

### Reagendar (E12) e Em breve contínuo (E23b)

- O grupo “Atrasadas” do Hoje tem o botão “Reagendar”: escolha o dia, e todas as atrasadas vão para ele num único passo desfazível, cada uma com a sua hora.
- A barra de seleção em lote ganhou “Data”, para reagendar as tarefas escolhidas do mesmo jeito.
- O Em breve mostra os próximos 14 dias seguidos, mesmo os vazios, cada um com “Adicionar tarefa” já na data do dia. Arrastar uma tarefa para outro dia a reagenda, e no Hoje uma atrasada pode ser arrastada para “Hoje”.
- No calendário, arrastar a tarefa para outro dia a reagenda. Pelo teclado, o menu da tarefa tem “Agendar”.

### Menu da tarefa (E11)

- Novo menu da tarefa: Agendar (Hoje, Amanhã, Fim de semana, Próxima semana, Sem data, Escolher data…), Prioridade, Mover para… (com busca por projeto ou seção), Recuar e Promover, Duplicar, Copiar link, Adicionar tarefa acima ou abaixo, Arquivar e Excluir.
- O menu abre pelo botão “Mais ações”, pelo clique direito e por Shift+F10 ou pela tecla Menu, e funciona inteiro pelo teclado.
- O mesmo menu vale no quadro e no calendário. Em Arquivados, o clique direito oferece Restaurar e Excluir.
- Duplicar copia a tarefa com as subtarefas e etiquetas, logo abaixo da original, num único passo desfazível. Comentários, anexos e lembretes ficam só na original.
- Copiar link põe `reado://task/…` na área de transferência; o link abre a tarefa.
- Agendar pelo menu mantém a hora que a tarefa já tinha.

### Subtarefas (E14)

- Ctrl+] põe a tarefa sob a de cima; Ctrl+[ a sobe um nível, logo depois da antiga tarefa-mãe. Em projetos e na Caixa de entrada, arrastar para a direita ou para a esquerda faz o mesmo, e as subtarefas também podem ser arrastadas.
- Tarefas com subtarefas podem ser recolhidas e expandidas. O app lembra o que ficou recolhido, e “Selecionar tudo” pula o que está escondido.
- O painel da tarefa mostra a árvore inteira de subtarefas, não só o primeiro nível.
- As subtarefas acompanham a tarefa-mãe quando ela muda de projeto ou seção, inclusive no “Mover” em lote; antes ficavam para trás. Uma subtarefa nova fica no projeto da tarefa-mãe.
- Limites: até 5 níveis, sem ciclos, e uma tarefa arquivada ou excluída não recebe subtarefas.

### Painel, diálogos e foco (E31)

- Todos os diálogos seguram o foco enquanto abertos e o devolvem ao fechar. O resto do app fica inativo por trás, e Esc fecha só o de cima.
- Com um diálogo aberto, atalhos de uma tecla e Ctrl+Z não disparam: apertar “i” nas Preferências não perde mais o que estava sendo ajustado.
- O painel da tarefa é um diálogo lateral. Esc no título ou na descrição descarta a edição e mantém o painel aberto; antes, salvava e fechava. Fechar por Esc, pelo X ou clicando fora salva o que foi digitado; clicar fora perdia a edição. Ao fechar, o foco volta para a tarefa na lista.
- Concluir, excluir, arquivar e as ações em lote mostram um aviso com “Desfazer”. O botão desfaz exatamente aquela ação; se outra alteração veio depois, ele avisa em vez de desfazer outra coisa.
- Arrastar pelo teclado é anunciado em português aos leitores de tela.
- Rótulos ligados aos campos, botões de recolher com estado, nomes acessíveis nas cores.
- Verificação automática de acessibilidade (axe) nas telas principais, nos temas claro e escuro.

### Interface: base comum (infraestrutura de UI)

- Esc fecha só o que está por cima: a confirmação sobre as Preferências, o seletor de data sobre o painel da tarefa, o submenu sobre o menu. Atalhos de uma tecla não disparam com um diálogo ou menu aberto.
- Os menus de projeto, etiqueta, filtro e seção funcionam pelo teclado (setas, Home/End, a letra inicial, Enter) e devolvem o foco ao botão quando fecham.
- Novo seletor de data no painel da tarefa: digite “amanhã 15h”, “toda segunda” ou “sem data”, use os atalhos (Hoje, Amanhã, Fim de semana, Próxima semana) ou o calendário, navegável pelas setas. Trocar o dia mantém a hora.
- Mudar só a data de uma tarefa com hora leva a hora junto; antes a hora ficava no dia antigo. O texto antigo da data (“sexta 15h”) é descartado quando a data muda.
- Avisos aparecem em fila (até três), e os de erro são anunciados aos leitores de tela.
- O app usa um relógio só, alinhado ao minuto, que se atualiza ao voltar da suspensão.
- A prévia do que o “Adicionar tarefa” entendeu é a mesma no diálogo, na janela rápida e no composer.

### Filtros (E6)

- “próximos 7 dias”/“next 7 days” (de hoje até hoje+6), “esta semana”/“this week” (semana do calendário, conforme o início da semana nas Preferências) e “próxima semana”/“next week”/“semana que vem” funcionam. Antes eram aceitas e não traziam nada.
- As palavras-chave em português valem sempre, junto com as em inglês: hoje, amanhã, ontem, atrasadas/vencidas, sem data, concluídas, recorrentes e subtarefas.
- `due:week` cobre 7 dias (eram 8).
- “atrasadas”/`overdue` consideram a hora: uma tarefa para hoje às 9h fica atrasada às 10h, e a data dela aparece em vermelho. O agrupamento por dia do Hoje não muda.
- Texto entre aspas é sempre busca de texto. Nomes com espaço vão entre aspas: `#"Meu Projeto"`, `@"café da manhã"`, `search:"proposta comercial"`.
- O diálogo e o topo da visão do filtro avisam quando a consulta cita etiqueta ou projeto que não existe, usa um prefixo desconhecido ou uma data inválida.
- Cada consulta é compilada uma vez, e as contagens da barra lateral só são recalculadas quando os dados mudam.
- Os textos do diálogo de filtro foram para o catálogo de idiomas.

### Produtividade (E7)

- As estatísticas vêm de um registro de conclusões. Cada conclusão de uma tarefa recorrente conta; antes, nenhuma contava, porque a tarefa avançava sem ficar concluída.
- Arquivar ou excluir uma tarefa concluída não tira mais os pontos nem o histórico.
- O karma usa a prioridade que a tarefa tinha ao ser concluída.
- A seção “Concluídas” do Hoje mostra as recorrentes concluídas hoje, com a marca “recorrente”.
- Reabrir uma recorrente que já avançou não cria mais um passo vazio no desfazer.
- Na atualização, as conclusões antigas são recuperadas das tarefas concluídas e do histórico de desfazer; desfazer uma ação de antes da atualização também ajusta o registro.
- O backup passa a levar as conclusões. Importar ou mesclar um backup antigo gera as conclusões das tarefas concluídas dele, sem duplicar as que já existem.
- Os textos da tela de Produtividade foram para o catálogo de idiomas.

### Integridade de dados (E29.4 e assistente de P1)

- Desfazer “Criar projeto” exclui só o projeto e o que foi criado junto com ele. Uma tarefa que chegou ao projeto por outro caminho vai para a Caixa de entrada em vez de ser excluída; seções criadas depois ficam com o projeto e voltam com ele no refazer.
- Assistente opcional em Preferências › Dados › “Prioridades P1 antigas”. Até a 0.3.0, tarefa criada sem prioridade nascia P1. O assistente lista as tarefas P1 abertas de antes da correção cuja prioridade ninguém trocou para P1 depois. Você desmarca as que são P1 de propósito, e as demais passam para P4 num único passo desfazível. Nada muda sem confirmação, e o assistente sugere exportar um backup antes.
- Esc num diálogo aberto sobre as Preferências fecha só esse diálogo.

### Idiomas (E27c1, infraestrutura)

- Catálogo de textos em `src/shared/i18n` (pt-BR é a fonte; inglês parcial com recurso ao pt-BR), usado pela interface e pelo processo principal.
- Preferência `language` (padrão pt-BR; o seletor aparece quando a tradução estiver completa, na v0.6.0) e `READO_LANGUAGE` para forçar o idioma.
- Mensagens de desfazer/refazer e de erros com código já saem do catálogo; `<html lang>` acompanha o idioma.
- O CI impede novos textos fixos na interface (`npm run check:i18n`).

### Segurança

- Content Security Policy no renderer empacotado: só scripts, estilos, fontes e imagens do próprio app; nada remoto, sem eval, plugins ou frames (E4c).

### Qualidade

- O CI dos pull requests também roda os testes de unidade e de banco no Windows. Um teste que comparava o caminho de um anexo com `/` falhava lá (o caminho usa `\` no Windows) e só apareceu no build dos instaladores.

- Testes unitários rodam em cinco fusos (São Paulo, Tóquio, Kiritimati, UTC e Nova York) com fábricas e relógio de teste compartilhados (E37a/b).
- Testes da camada de dados com SQLite real em memória (E37e).
- Testes de formatação de datas (E37c).
- Auditoria offline ignora comentários e arquivos de teste, audita os bundles main/preload e só permite `electron-updater` em `src/main/updates.ts` (E37h).

## [0.3.1] — 2026-12-05

Hotfix de integridade de dados e de rede. Sem migração de banco nem mudança no formato de backup.

### Corrigido

- Desfazer/refazer a edição, o favorito ou a reordenação de uma etiqueta não remove mais a etiqueta de todas as tarefas (inclusive no histórico gravado por versões antigas).
- Ciclos de subtarefas: `updateTask` recusa tornar uma tarefa subtarefa de uma descendente; as consultas recursivas usam `UNION` e não travam mais o processo principal; a árvore do renderer mostra tarefas presas em ciclo.
- Tarefas novas sem prioridade explícita nascem P4 (antes P1).
- A allowlist do GitHub passa para a sessão `electron-updater`; a sessão da interface volta a bloquear toda a rede.
- `autoInstallOnAppQuit=false`: atualização só é instalada pelo botão “Instalar e reiniciar”.
- A rotação do backup automático apaga só backups automáticos (apagava também os manuais na mesma pasta).
- “Restaurar padrões” preserva a pasta e o liga/desliga do backup automático; salvar Preferências envia só as chaves alteradas.
- Restaurar projeto traz só as tarefas arquivadas junto com ele; restaurar tarefa traz só as subtarefas arquivadas junto.
- Tarefa restaurada de projeto arquivado/excluído vai para a Caixa de entrada; desfazer edição de tarefa cuja seção foi excluída tira a tarefa da seção (antes ficavam invisíveis).

### Qualidade

- CI em pull requests (`.github/workflows/ci.yml`): testes, auditorias, typecheck e E2E no app empacotado.
- 85 testes unitários (+26, incluindo os primeiros testes com SQLite real em memória) e 21 E2E (+5, um E2E de etiqueta estabilizado).
- Arquivar uma tarefa não regrava a data de arquivamento de subtarefas já arquivadas antes (necessário para restaurar só o que foi arquivado junto).

## [0.3.0] — 2026-12-05

### Adicionado

- Importação incremental de backup (`Mesclar` e `--merge-backup`), preservando os dados atuais.
- Reutilização de etiquetas existentes por nome e remapeamento dos vínculos com tarefas.
- Restauração de anexos de comentários durante a mesclagem.
- E2E de merge, idempotência e etiquetas compartilhadas.
- Verificação manual de releases e auto-update opt-in com `electron-updater`.
- Metadados `latest*.yml`, zip macOS e blockmaps preparados no empacotamento.
- Botões “Verificar agora”, “Abrir releases”, “Baixar atualização” e “Instalar e reiniciar”.
- Configurações “Verificar ao iniciar” e “Baixar automaticamente”, desligadas por padrão.
- Bloqueio de rede com allowlist restrita aos hosts do GitHub usados pelo updater.

### Qualidade

- 59 testes unitários e 16 E2E.
- Metadados de atualização (`latest*.yml`) e `.zip` do macOS gerados no CI.
- Auditoria offline atualizada para o updater opt-in.

### Limitações conhecidas

- A v0.3.0 é a primeira versão com updater; instalações da v0.2.0 precisam instalá-la manualmente uma vez.
- macOS ainda depende de assinatura/notarização (M8) para auto-update completo.

## [0.2.0] — 2026-12-04

Atualização de paridade e qualidade sobre a v0.1.0. O formato de backup continua o mesmo (versão 1); não há migração manual necessária.

### Adicionado

- Undo/redo de tarefas com snapshots completos (`change_log`), cobrindo criar, editar, concluir, reabrir, excluir e arquivar.
- Reordenação de tarefas com `childOrder` fracionário e undo/redo.
- Undo/redo de projetos: criar, editar, excluir, arquivar, restaurar e reordenar.
- Undo/redo de etiquetas: criar, editar, excluir (restaurando vínculos com tarefas) e reordenar.
- Seleção múltipla e ações em lote (concluir, prioridade, etiquetas, mover, excluir, arquivar).
- Visão “Arquivados” para tarefas e projetos, com restauração.
- Importação do Todoist em CSV e JSON, com mapeamento de projetos, seções, etiquetas, prioridades, datas e subtarefas.
- Ajuda de atalhos (`?`) com foco preso em modais e grupos de atalhos.
- Onboarding de primeiro uso com dicas e ações rápidas.
- E2E Playwright no app empacotado, incluindo importação, arquivamento, undo/redo, offline e restore inválido.
- Benchmark automatizado com 10.000 tarefas.

### Alterado

- Listas grandes renderizam 200 tarefas por vez, com “Mostrar mais” e auto-load.
- Contraste de textos, botões e ícones ajustado para WCAG AA.
- Estados vazios e textos de Arquivados/Produtividade revisados.
- Backup passa a registrar a versão real do app (`app.getVersion()`).
- CLI retorna código de saída não zero em falhas de backup/importação.

### Segurança

- App empacotado bloqueia `http(s)`/`ws(s)` em runtime.
- `npm run audit:offline` verifica APIs de rede no código.
- Dependabot para npm e GitHub Actions.
- Restore de backup corrompido ou de versão incompatível é rejeitado sem alterar o banco.
- Auditoria e política de retenção em `docs/security-audit.md`.

### Qualidade

- 59 testes unitários, 14 E2E e 1 benchmark de 10 mil tarefas no CI.
- Typecheck, build e empacotamento Linux/Windows/macOS.
- Startup com 10 mil tarefas: ~0,6 s local; reordenação: ~0,7 s.

### Limitações conhecidas

- Instaladores ainda não assinados/notarizados (M8).
- Validação manual de UI pendente em Windows/macOS (M7).
- Sem sincronização, multiusuário, menções ou colaboração (produto 100% offline).

## [0.1.0] — 2026-12-04

Primeira versão offline completa. Banco SQLite local por instalação, sem nuvem, telemetria ou chamadas de rede em segundo plano.

### Adicionado

- Aplicativo desktop em Electron + React + TypeScript + Vite.
- Banco SQLite local com migrações versionadas e Drizzle ORM.
- API IPC tipada com validação Zod e `contextIsolation`/`sandbox`.
- Caixa de entrada, Hoje, Em breve, projetos, seções e etiquetas.
- Quick add em português:
  - datas relativas (`hoje`, `amanhã`, `sexta`, `em 3 dias`, `semana que vem`);
  - horas (`às 18h`, `em 2 horas`, `meia hora`);
  - prioridades (`p1`–`p4`), etiquetas (`@casa`) e projetos (`#Trabalho`);
  - recorrência (`todo dia`, `toda sexta`, `a cada 2 semanas`, dias úteis).
- Tarefas com subtarefas, descrição, prioridade, vencimento, recorrência e etiquetas.
- Conclusão, reabertura e recorrência com avanço automático via RRULE.
- Comentários com anexos locais, abertura no app padrão e exclusão.
- Projetos com cor, favoritos, seções, edição e exclusão.
- Drag & drop para tarefas, projetos e seções.
- Busca global em tarefas, projetos, seções e etiquetas.
- Paleta de comandos com ações rápidas.
- Filtros com sintaxe Todoist (`today & @trabalho`, `p1`, `overdue`, `due:week`, etc.).
- Visão board por seções e visão calendário mensal.
- Produtividade: karma, sequência, gráfico de 7 dias e histórico de 30 dias.
- Templates de projeto reutilizáveis.
- Tema claro/escuro/sistema e preferências de hora/semana.
- Lembretes com notificações nativas.
- Tray, “ficar na bandeja”, quick add global (`Ctrl+Space`), badge e deep links `reado://`.
- Backup JSON com anexos, importação transacional, CLI offline e backup automático local.

### Qualidade

- 29 testes unitários de parser, seletores, busca, filtros e produtividade.
- Typecheck, build e empacotamento Linux/Windows/macOS.
- CI GitHub Actions com smoke test do app empacotado nas três plataformas.

### Limitações conhecidas

- Instaladores ainda não assinados/notarizados.
- Sem sincronização, multiusuário, menções ou colaboração (produto 100% offline).
- Backup/importação substitui o banco atual; não há merge incremental.
