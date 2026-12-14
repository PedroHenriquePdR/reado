# Paridade local do ReaDo com o Todoist

## Mandato

Em 12/12/2026 o mantenedor autorizou a nova fase, a implementação e a
publicação da v0.25.0 até a v0.32.0. A autorização U9 substitui a parada do
D1 para essas etapas. O PR #27 passa a preparar a v0.25.0. A prioridade é
reproduzir o visual, a tipografia e as interações que funcionam localmente.

Continuam valendo as decisões do [PLANO](PLANO.md), U1 a U8, as restrições
de privacidade e o roteiro R22 do [plano de continuação](PLANO-CONTINUACAO.md).
O ReaDo mantém a identidade própria, o banco local e a operação offline.
Conta, equipe, serviços de nuvem e cópia de código ou de ativos ficam fora.
As tarefas administrativas do mantenedor e as ideias adiadas continuam
separadas da fila aprovada.

Em 13/12/2026 o mantenedor autorizou a correção do E113 e a retomada da
fase após a falha nova do CI da v0.28.0. O E113b inicia o teste com uma
preferência de idioma salva em um perfil de demonstração. A troca para
inglês continua passando pelo controle real. Repetir a prova nos dois
idiomas do sistema antes da bateria completa.

**U10 — Correção do E121 antes da publicação.** O PR #34 passou nos
quatro testes de CI e foi mesclado em 13/12/2026. No mesmo commit
`3fe5000`, o Build da main passou. Na tag, passaram Windows e macOS,
mas no Linux o teste de nova tentativa da Adição rápida falhou nas duas
execuções do Playwright. A publicação foi suspensa.

Em 14/12/2026 o mantenedor autorizou o E121c em novo PR, nova bateria
completa e novo CI. Somente depois da mesclagem, mover exclusivamente
`refs/tags/v0.32.0` local e no origin de `3fe5000` para esse novo merge.
Conferir antes que a tag continua igual nos dois lugares e que a versão
ainda não foi publicada. Aplicar a data do novo merge pelo C9. Exigir os
novos Builds verdes da main e da tag nos três sistemas antes de simular,
publicar e conferir os arquivos. A correção se limita ao teste.

## Auditoria de referência

Referência da v0.24.0 em Linux, na tela virtual de 1440 × 900 e em 680 × 480.
A cópia do perfil foi aberta em modo de inspeção. O MCP REA identificou uma
página, 1.271 nós de DOM e 1.028 de acessibilidade na leitura inicial. O
analisador viu cinco scripts após a conexão. Essa cobertura parcial não
permite inferir a ausência de um recurso. A sonda de estilos e a medição da
árvore completam a leitura. A mesma sonda mediu o pacote do ReaDo com dados
de demonstração. As grandezas abaixo são pixels de CSS. Tamanhos de texto
usam corpo/altura de linha.

| Área | Referência | ReaDo antes desta fase |
|---|---|---|
| Tipografia e cabeçalho | Noto Sans no Linux, título 26/35, peso 700, topo 63 | Mesma família e título 26/35, peso 700, topo 63 |
| Navegação | 280 de largura, Buscar em y=113, linha 34, raio 6, texto 14/16, espaçamento −0,15 | 280, primeira linha em y=92, altura 33, raio 6, texto 14/19,6 |
| Linha de tarefa | Até 800 de largura, texto 14/21, controle 24, círculo 16, ações 24, intervalo 8 | Conferir com a mesma quantidade de metadados e o mesmo tipo de visão |
| Janela estreita | A 680 a navegação sai da área visível | Os 280 da barra continuam ocupados |
| Criação e edição na lista | Mesma caixa 800 × 89, borda 1, raio 12, respiro 12, título 16/23, ações a 8 abaixo | Criação 800 × 38 com título 14/19,6 e botão de 26. Edição no detalhe |
| Ações do editor | Mais 28, atalhos com 26 de área interna, controles 32, intervalo 8. O menu tem largura 282 | Só o diálogo Q trouxe a barra no E101 |
| Adição rápida | Vazia 580 × 66, título 16/23. Descarte do rascunho 448 × 140 | Diálogo vazio 580 × 66 e título 16/23 |
| Data na linha e no Q | Seletor de 252 × 525 com quatro sugestões, campo e linhas de 32, raio 12 | Largura 286 e duas perdas de informação no seletor. O E109 confere a nova caixa de 252 × 525 |
| Detalhe | 864 × 772, cabeçalho 48, propriedades 260, título 20/22 em peso 600. A 680 × 480 mede 616 × 352 | 864 × 772, cabeçalho 52. A 680 × 480 mede 616 × 442 |
| Busca | 650 × 450, topo 202, raio 10, campo 50, itens de 42 | 660 × 612, topo 198, raio 12, campo 54 |
| Preferências | 1060 × 772, lateral 220, corpo 840, título 16/23, controles 400 × 32 e interruptores 32 × 18 | Caixa e lateral com a mesma dimensão. Verificar o alinhamento interno por seção |
| Quadro, menus e atalhos | Referências de E103 a E105 registradas no [histórico](historico/PROGRESSO-v0.3.1-a-v0.24.0.md) | Conferir novamente os gestos alterados e preservar a identidade dos destinos |
| Movimento | Regras com durações de 150, 180, 200, 250 e 300 ms na lista e navegação | Conferir a propriedade de cada controle, inclusive movimento reduzido |

A inspeção passou por Hoje, Em breve, criação, edição e cancelamento,
detalhes, busca, menu do perfil, data e oito seções de Configurações.
Nenhuma ação foi confirmada. Medir na etapa correspondente os estados que
exigem outro contexto. Em especial, não soltar arrastes nem trocar
preferências da conta. Os testes que gravam dados usam apenas o ReaDo.

No E109 o MCP REA contou 2.377 nós de DOM e 2.160 de acessibilidade com
a data aberta no Q. A sonda mostrou campo 230 × 32 em corpo 14, linhas
250 × 32 em 13/24 e duas ações de 226 × 32. A prévia completa acrescentou
49 à área de texto. O Q passou de 580 × 66 a 580 × 97. O ReaDo preserva
o aviso localizado quando o texto é inválido. A conta não sofreu alterações.

No E111, em 12/12/2026 no fuso de São Paulo, o MCP REA contou 1.334 nós
de DOM e 1.100 de acessibilidade em Em breve, aberto em Lista. A leitura
em memória de 82 scripts e 38 folhas de estilo da cópia confirmou a escala
do E99, com 68 px por hora, quatro unidades de 17 px e conversão pelo
quarto de hora mais próximo. Nenhuma preferência foi alterada e nenhum
arraste foi feito no original. A cópia foi removida. Para o ReaDo ficou
definido que o último início sugerido é 23h45, a faixa de dia todo retira
a hora e arrastar na horizontal preserva até horários fora da grade.
Os testes confirmaram que a rolagem automática levava o alvo de 30/12
a 06/01. A rolagem durante o arraste passou a ser manual.

No E112 a revisão de desenho recomendou guardar somente a hora civil nova
(`tasks.due_local_time` no esquema 23). O instante original permanece no
banco e no histórico. As consultas entregam o instante correspondente ao
dia e à hora no fuso da máquina. As entradas do IPC continuam em ISO. Uma
importação nova já fornece o instante convertido e guarda o fuso da fonte
apenas como informação, conforme a decisão 17. O fuso de Geral continua
somente leitura.

Para os dados anteriores ao esquema 23 vale a hora no fuso registrado se
ele for reconhecido e der o mesmo dia. Sem essa pista vale a hora exibida
na máquina que faz a migração ou restauração. A hora original de um dado
antigo sem origem confiável pode ser irrecuperável. Se uma hora civil já
salva não existir na data de destino, o relógio avança pela duração da
lacuna. A data seguinte recupera a hora. Na criação ou importação inicial
dentro da lacuna vale a hora válida já ajustada pelo sistema. Na hora repetida vale o instante gravado se compatível. Senão vale
a primeira ocorrência. Séries por hora avançam o próprio relógio.

Lembretes relativos e automáticos acompanham a hora da tarefa. Na troca de
fuso, os absolutos e os adiamentos mantêm o instante. Reagendar continua
aplicando o deslocamento do E21. Desfazer só afeta os avisos que mudaram.

No E113, com 1440 × 900, o MCP REA contou 1.260 nós de DOM e 1.024
de acessibilidade. O depois U abriu o menu do perfil com foco no primeiro
item. A largura de 293, a primeira linha de 45, as demais de 32, o raio
de 12 e o texto de 13 já coincidiam com os do ReaDo. O depois T abriu
Tema, com busca em foco, caixa de 1060 × 772 e título 16/23 em peso 600.

O depois H não abriu menu nem diálogo na janela observada. Pelo botão,
Ajuda e recursos mediu 282 de largura, itens de 268 × 32 e raio de 6.
O ReaDo usa esse destino local para o atalho conforme a fila aprovada.
A quantidade de itens e a altura dos dois menus são menores no ReaDo
porque não há conta nem serviços online. A sonda temporária usou dados
de demonstração. A cópia de inspeção e as saídas foram descartadas.

No E114, o MCP REA contou 1.272 nós de DOM e 1.028 de acessibilidade.
Os dois menus inspecionados, em Hoje e Em breve no modo Lista, não
ofereceram adição acima ou abaixo. A leitura em memória de 48 scripts
não confirmou essas opções no calendário nem no Painel fora de projeto.
Nessas telas o ReaDo mantém a decisão do E105. A cópia foi descartada
sem arrastar ou mudar as preferências.

O Painel de Hoje e o de Em breve aplicam a ordem do dia na coluna em
modo manual, com o agrupamento padrão e sem filtro. A ordenação do
projeto continua independente. Ao mudar de coluna vale a regra do E45b.
O teclado percorre os cartões carregados pela posição em cada coluna.
O ponteiro no espaço entre cartões usa o ponto de inserção. Fora das
colunas, o arraste é cancelado.

No E115, o orçamento da Tabela é de 200 linhas por página, somadas as
seções. A seleção de todas abrange as páginas seguintes. Na Lista e na
Tabela, grupos recolhidos e descendentes ocultos ficam de fora. No Painel,
a seleção segue as colunas e os cartões já abertos, inclusive as
subtarefas à vista. Nos projetos, filtrar impede o arraste de cartões
entre irmãos ocultos. O aviso de limite aparece antes de enviar uma
seleção acima do teto já existente de 10.000 itens ao IPC.

O prazo em lote usa o seletor de dia. Cada tarefa conserva a data,
a hora e a recorrência. Só entram no histórico as tarefas cujo prazo
efetivamente mudou. A verificação dos dias válidos não depende do fuso.

No E116, o esquema 24 guarda `tasks.subtasks_collapsed` e mantém as
referências de origem anteriores para permitir desfazer uma reimportação.
O texto das notas de projeto do JSON entra como comentário no projeto
indicado ou na Entrada explícita. Anexos externos não são baixados.
Notas fora do limite de texto ou sem destino válido geram aviso. O ID
externo identifica a nota. Sem ele, contam projeto, data, texto e número
da ocorrência entre cópias iguais. Uma data de comentário sem fuso vale
como UTC. Uma mudança no texto sem ID pode identificar outra nota.

Os quatro layouts cabem na coluna de texto já existente do projeto.
A migração e a restauração gravam também a escolha antiga de Calendário
ou Tabela. CSV, ZIP e modelos transferem o layout para projetos novos.
Ao inserir tarefas em um projeto existente, a escolha local prevalece.
A mesclagem mantém o ID das tarefas inseridas e só traz o vínculo de
origem dos itens novos. A repetição do mesmo JSON pode assim reutilizá-los.
O CSV não tem identidade estável para deduplicação.

A primeira abertura da interface transfere o recolhimento salvo no perfil
antigo. Acione a interface uma vez antes de exportar por linha de comando
na atualização da v0.28.0 ou anterior. O backup automático aguarda essa
transferência. Restaurar uma cópia antiga sem o campo deixa a árvore
aberta. Ao desfazer a criação de um projeto, outra janela com comentários
abertos mantém o rascunho e bloqueia o envio até o projeto voltar.

No E117, o esquema 25 registra a remoção do anexo na mesma transação da
edição. Depois de 30 dias completos, o início da interface faz a limpeza
após a poda do histórico. Um comentário ainda recuperável, um arquivo
compartilhado ou uma operação que pode ser desfeita ou refeita prolonga a
retenção. Refazer uma remoção reinicia a contagem. Falhas de acesso ficam
para outra abertura. A migração considera apenas remoções documentadas no
histórico antigo e conta o prazo a partir da atualização. Arquivos antigos
sem vínculo ou histórico suficiente permanecem no disco.

A fila é local, sobrevive à restauração e não viaja no backup. As novas
cópias usam destinos exclusivos. A importação rejeita conteúdo Base64
inválido e aceita o nome da linha quando o arquivo antigo vem sem nome.
Uma linha sem o conteúdo correspondente fica de fora. A leitura e a
limpeza se limitam aos arquivos gerenciados na pasta privada do perfil.
Se dois IDs coincidirem na mesclagem, o anexo importado recebe outro ID
para preservar os dados locais e o histórico.

No E118, a barra ocupa 280 px em janelas acima de 750 px. Até 750 px
ela se recolhe e pode abrir por cima do conteúdo, com o foco no botão de
fechar. Um clique fora ou a escolha de uma visão a recolhe. Esc fica com
o menu ou o campo em uso. Ao cruzar o limite, só uma escolha explícita
muda a preferência. O mínimo da janela principal e da restauração passa
de 900 × 600 a 600 × 480, como na janela secundária. A 680 × 480 a
medição vale também na janela real. F6 durante o arraste abre uma barra
temporária, sem mudar a preferência. A soltura exige o mesmo destino
ainda visível, inclusive quando outra janela atualiza os projetos.

No Linux, a fonte efetivamente usada nas duas aplicações já era Noto Sans
Regular, SemiBold e Bold. Mantivemos a pilha de fontes do sistema.
Ajustamos o espaçamento, a altura das linhas, o dia no ícone de Hoje e
os tons das superfícies. Nos textos pequenos preservamos a legibilidade.
Usar as cores medidas nos contadores daria contrastes de 2,23∶1 e
3,38∶1 sobre a barra e 4,05∶1 no item ativo claro. O texto da adição
ficaria em 3,95∶1. Esses textos usam as cores locais com contraste de
pelo menos 4,5∶1. Os ícones são locais. O espaço ao lado de Adicionar
tarefa não oferece uma ação de nuvem.

No E119, o MCP REA mediu 1.272 nós de DOM e 1.028 de acessibilidade na
cópia. As sondas verificaram o tema claro e o escuro por emulação, sem
mudar as preferências da conta. As comparações de conteúdo, a digitação
na busca e a gravação de comentários usaram dados sintéticos do ReaDo.

- Detalhes e Configurações reservam 64 px acima e abaixo nas alturas
  verificadas e pelo menos 32 px em cada lado. Em 680 × 480 as duas
  caixas medem 616 × 352. Até 750 px as propriedades da tarefa aparecem
  entre a descrição e as subtarefas. Uma única instância mantém os campos
  e o foco. Na janela larga, os 260 px da coluna têm rolagem própria.
  O controle de conclusão obedece ao prefixo de tarefa não concluível
  também no detalhe. No aviso de recorrência inválida mantemos contraste
  mínimo de 4,5∶1. A cor antiga dava 4,36∶1 e 3,33∶1 nos dois temas.
- Em Configurações, a largura da caixa passa por 1.060, 960 e 768 px,
  limitada pela margem. A navegação de 220 px e o conteúdo rolam
  separadamente. Até 660 px o botão do cabeçalho mostra a navegação
  sobre a seção. Esc volta primeiro à seção. A busca mantém a digitação
  mesmo se a janela cruzar o limite nos dois sentidos.
- A busca abre a 26% da altura da janela menos 32 px, com largura máxima
  de 650 px e até 74% da altura. O grupo de resultados cresce até 450 px
  de caixa no tema claro e 452 px no escuro. Limpar preserva a busca
  aberta. Esc fecha. Setas mantêm a opção visível sem tirar o foco do
  campo e Enter considera a consulta atual. A interface informa a opção
  ativa por meio dos papéis de caixa de combinação, lista e opção.

No E120, a cópia aberta na tela virtual e o MCP REA identificaram 1.260
nós de DOM e 1.024 de acessibilidade. A leitura dos estilos, a seleção e
o cancelamento de rascunhos sintéticos completaram a medição. Só houve
gravação nos perfis de demonstração do ReaDo.

- Na lista, lápis, menu, Ctrl+E e Ctrl+↑/↓ usam uma caixa no lugar da
  linha. Clique no corpo ou Enter abre os detalhes. Nos cartões, na
  tabela e nas subtarefas do detalhe, Editar mantém o foco no título
  do detalhe. A caixa larga mede 800 × 89, com título 16/23, respiro
  de 12 px e raio de 12. A descrição 14/21 acrescenta 25 px. Em 600 px
  de largura, com descrição e ações extras, chega a 473 × 146.
- A edição conserva o título literal, incluindo o prefixo de tarefa sem
  conclusão. Salvar aplica as mudanças da linha, inclusive os lembretes,
  em uma transação e um passo de histórico. O banco confere o valor
  anterior de cada campo alterado. Outra janela pode alterar campos
  independentes. Um conflito mantém o rascunho. Se a tarefa desaparecer
  da outra janela durante a edição do detalhe, o texto ainda pode ser
  copiado. Anexos seguem nos comentários. Nenhuma opção de edição exige
  conta ou rede.
- O editor usa ProseMirror local com um esquema próprio para o Markdown
  aceito pelo ReaDo. O banco continua no esquema 25. Os avisos de
  licença acompanham o pacote. Títulos têm cinco comandos em 196 × 36.
  Descrições e comentários têm dez em 336 × 36. O link abre em
  300 × 227. Com uma seleção, Alt+F10 leva o foco à barra e as setas
  percorrem os comandos. Tab no texto segue para o próximo controle.
  A colagem usa texto simples da área de transferência e conserva o
  Markdown copiado pelo editor. Só a leitura pode abrir links externos.

No E121, o MCP REA confirmou a página com 1.260 nós de DOM e 1.024
de acessibilidade. A sonda leu quadros e tempos de animação nos dois
temas. Os testes inspecionam as animações que o Chromium executa.
Uma declaração no CSS sem quadros associados não produz o efeito.

- Q e Busca entram em 100 ms e saem em 200 ms. Escala de 60% a 100%
  com mudança de opacidade e origem no centro da janela. A curva usa
  `cubic-bezier(0.165, 0.84, 0.44, 1)`. Uma saída
  simples usa a captura transitória da camada pelo Chromium. A próxima
  ação tem precedência sobre o efeito. Salvar, navegar, executar um
  comando e confirmar descarte continuam imediatos.
- Configurações aparece em 200 ms sem mudar de tamanho. A lateral se
  desloca em 300 ms. Detalhe, menus e passagem do ponteiro nas linhas
  respondem de imediato. Com movimento reduzido o ReaDo dispensa também
  as transições de cor. Mantivemos o contraste de pelo menos 4,5∶1 em
  Adicionar tarefa e a indicação de envio indisponível sem título.
- Durante o envio de tarefa ou comentário, Enter não repete o envio, nem
  Ctrl+Z altera o rascunho ou o histórico da lista. Em caso de falha
  no envio de um comentário após mudança de tarefa, a janela conserva
  o texto e os anexos pendentes até a volta à tarefa. Essa recuperação
  é só em memória e termina ao encerrar a janela. O botão Cancelar
  descarta as imagens ainda em preparação naquele comentário.
  Imagens coladas com o mesmo nome e tamanho mantêm identidades
  distintas. Se uma delas falhar, as demais continuam na ordem de entrada.

O E121b cobre um intervalo confirmado no E24a durante a repetição da
bateria de preparo da v0.31.0. O banco já expôs a tarefa, mas o campo
ainda mostra o título anterior. Esc e Enter devem esperar o fim dessa
atualização para que o título salvo não gere confirmação de descarte
nem uma segunda tarefa. A prova usa um projeto de demonstração.

### E122 — Conferência final do visual e da navegação

Em 13/12/2026, em duas leituras da cópia na tela virtual, o MCP REA
encontrou uma página, 1.260 nós no DOM, 1.024 na árvore de acessibilidade
e cinco scripts. A sonda conferiu o tema claro e o escuro sem salvar
preferências. Não houve confirmação de ações nem arrastes na referência.
A pasta temporária foi removida. A Tabela e a grade de horas não estavam
ativas na cópia. A prova da Tabela é funcional e a da grade reutiliza as
medidas de E99 e E111.

As medidas abaixo são em pixels de CSS, com uma tarefa selecionada na
barra e Noto Sans no Linux. O teste em 751 × 480 mantém os 280 px da
barra lateral. Em 680 × 480 a barra lateral fica recolhida.

| Controle | Antes, na v0.31.0 | Depois, no E122 |
|---|---|---|
| Barra em 1440 × 900 | 951 × 46 em (385, 832) | 650 × 56 em (535, 832) |
| Barra em 680 × 480 | 360 × 112 em (300, 346) | 350 × 56 em (165, 412) |
| Controles de seleção | Na Tabela e nas subtarefas do Painel se sobrepunham em (254, 11) | O centro de cada quadrado recebe o clique dentro da tarefa correspondente |
| Larguras dos títulos na Tabela em 751 × 480, do segundo ao quinto nível | 6, 0, 0 e 3 | 102, 96, 90 e 128, com quatro recuos distintos |
| Primeiro cartão da Entrada em 1440 × 900 | 260 de largura em (313, 218) | 260 em (321, 190), com raio 12, intervalo 10 e texto em 14/19 |
| Em breve | Faixa fixa de 83 px. Setas levavam o foco para trás da faixa ou do lote | Dias em y=151. Na rolagem, 29 px em y=56 e título de 33 px em y=85. A linha fica inteira abaixo deles |
| Adição rápida | O botão de ações escuro tinha 8% de branco. O título usava o espaçamento normal | 14% de branco e 24% ao passar o ponteiro. No tema escuro a entrada e o título da tarefa usam 0,091 px de espaçamento |

Na semana do calendário a largura de 751 px expôs uma falha permanente
e outra da medição. Com 280 px de navegação, o dia tinha cerca de 20 px
e a tarefa de dia inteiro, 8. O nome da tarefa com duração tinha largura
zero. Até 620 px de área principal, Sem data fica em uma faixa acima da
grade. Na mesma janela o dia passou para 54 px, a tarefa de dia inteiro
para 49 e o botão de adicionar de 12 para 18. A faixa aceita arrastes
nos dois sentidos. Acima de 620 px de área principal,
a coluna fica à direita. Em ambos os casos o calendário mantém a hora
com 68 px e a escolha por intervalos de 17 px. A comparação dos dias com
as colunas de horas agora espera a barra lateral se ajustar à janela.
A sonda viu a visão principal ainda com 400 px durante a mudança para
680 px. A diferença transitória de 3 px desapareceu sem aumentar a
tolerância de 1 px.

Em DejaVu Sans, o intervalo de 10h15 a 11h em formato de 12 horas ocupa
95 px. Com prioridade alta o título sumia até em 1440 px. Agora ele
ocupa 99 px nessa janela e 39 px em 751 px. O teste mede caractere por
caractere. Quando a faixa inteira não cabe, o início continua visível
com AM ou PM. O intervalo completo permanece no nome acessível e na dica.
A disposição compacta do calendário é uma adaptação local.

O Chromium confirmou o uso de Noto Sans nos pesos 400, 600 e 700 nesta máquina.
O teste compara os glifos usados com uma amostra independente da pilha
de fontes do sistema. Com DejaVu Sans, a contagem aumentou a barra de
350 para 362 px. Os controles continuaram centrados e inteiros.

A suíte compara pequenas regiões das capturas do ReaDo em memória, com
tolerância de uma unidade por canal. Usa perfis sintéticos. Confere o
anel, a seleção, o fundo entre os ícones, a seta de envio, os cartões,
a máscara de 40% de Detalhes e Configurações e o fundo transparente da
busca. Ocultar o ícone sem mudar sua caixa, deslocar o botão em 3 px
e trocar a fonte por monoespaçada exercitam as próprias verificações.
O teste de clique consulta o elemento sob o ponteiro. Assim detecta
também um controle coberto que ainda tem foco.

Em janela de 680 × 480, após onze setas para baixo e nove para cima,
a linha atingiu y=118, no fim da faixa fixa. Após oito Shift+↓ ficou
entre y=295 e 354, acima da barra em y=412. O menu Mais ações mediu
282 × 261 nas duas larguras. Na menor, o seletor de prazo ficou de y=8
a y=420 e um novo clique em Mais ações trocou o seletor pelo menu.

**Diferenças remanescentes.** Permanecem a identidade e os ícones do
ReaDo, as fontes da plataforma, os quadrados de seleção e as operações
locais do lote. A vírgula leva o foco ao botão Data. A barra agrupa
as operações secundárias em Mais ações. A referência também oferece duplicação em
lote. O ReaDo mantém a duplicação individual. A posição horizontal dos
comandos da semana no cabeçalho depende dos botões locais disponíveis.
O vermelho de Excluir medido teve contraste de 4,22∶1 em repouso e
3,11∶1 ao passar o ponteiro. O ReaDo usa 4,71∶1 e 5,07∶1. A seta do Q
vazio conserva a cor medida e continua desabilitada até haver um título
válido. Recursos de conta e nuvem seguem fora do escopo. As medições
em Linux não substituem a validação manual no Windows e no macOS.

## Contratos e provas

1. **Adição.** Cobrir expressões em português e inglês, ordinais,
   intervalos, dias úteis e finais de mês. Proteger títulos que parecem
   datas e projetos de várias palavras. Testar a prévia, a gravação e
   o cancelamento da recorrência. O editor de lista usa a barra local
   configurada, conserva os atalhos e a ordem das tarefas.
2. **Calendário.** O ponteiro na grade de horas escolhe o instante local.
   Preservar duração e dia ao rolar. Distinguir a faixa de dia todo, a
   área sem data e os limites. Testar a grade do mês nas últimas linhas.
3. **Fuso.** U6 fixa a hora local. Exercitar dados antigos, mudança de fuso,
   horário de verão, recorrência, lembrete, histórico e backup. Rever o
   desenho antes de alterar persistência. O campo de Geral permanece bloqueado.
4. **Navegação.** Verificar foco em item, editor, diálogo e menu, movimentos
   por teclado e ponteiro e posição depois de desfazer. A ordem da visão
   diária não deve alterar a ordem no projeto. Conferir última página,
   ação em lote e estado vazio.
5. **Dados.** Preservar origem e evitar duplicação ao importar de novo.
   Conferir JSON, CSV e cópia restaurada. Tratar anexos compartilhados,
   histórico e falhas antes de liberar arquivos. Nunca operar em dados reais
   nas provas.
6. **Visual.** Comparar os dois temas e larguras, tipografia, espaçamentos,
   ícones funcionais, bordas, foco, seleção, menus e transbordamento. Usar
   tokens locais. Verificar o acesso à navegação na janela estreita.
7. **Interações.** Edição e formatação devem conservar o texto e os dados
   ao cancelar. Conferir mouse, teclado, retorno de foco, estados desabilitados
   e transições com e sem movimento.
8. **Auditoria final.** Comparar de novo os fluxos principais e registrar
   diferenças remanescentes. Usar referências numéricas e dados sintéticos
   em testes visuais repetíveis. Não versionar imagens da conta.

## Execução e publicação

- Um commit por E, com CHANGELOG, Progresso e a caixa deste plano.
  Provar a falha relevante antes de corrigir. Registrar redes já verdes,
  revisão adversarial, contraprovas e medições no Progresso.
- Antes de cada commit de código e de preparo, executar a bateria do plano
  de continuação nos cinco fusos, empacotar e testar na tela virtual, com
  a mesma regra de intermitências. Documentação isolada segue C8.
- Por versão, atualizar notas, downloads, matriz, marcos e capturas de
  demonstração. Conferir privacidade antes do envio. Exigir CI verde no
  commit enviado, mesclar com SHA completo, criar a tag no merge e conferir
  Build da tag e da main nos três sistemas.
- Simular, publicar em segundo plano e baixar a release. Conferir os 11
  arquivos e comparar a lista SHA-256 com a local. Registrar o resultado
  e as caixas R no commit de checksums seguinte. Após a v0.32.0, deixar
  somente a documentação final em rascunho, sem aprovar outra versão.

## Todolist

- [x] **D2** — Auditoria inicial e plano da nova fase
- [x] **E108** — Datas, recorrências, projetos e filtros
- [x] **E109** — Seletor de data sem perda de recorrência nem leitura parcial
- [x] **E110** — Barra de ações nos editores de criação
- [x] **R25** — v0.25.0 — Adição de tarefas, datas e filtros
- [x] **E111** — Calendário com hora pela posição e destino do arrasto no mês
- [x] **R26** — v0.26.0 — Calendário e horários
- [x] **E112** — Hora local flutuante, lembretes e restauração
- [x] **R27** — v0.27.0 — Hora flutuante
- [x] **E113** — Teclado em cartões, tabela e menus
- [x] **E114** — Ordenação de seções e dos quadros por dia
- [x] **E115** — Paginação, seleção e prazo em lote
- [x] **E113b** — Troca de idioma independente do idioma inicial do sistema
- [x] **R28** — v0.28.0 — Navegação e organização
- [x] **E116** — Comentários de projeto, layouts e estado das subtarefas
- [x] **E117** — Ciclo de vida dos anexos de comentários
- [x] **R29** — v0.29.0 — Importação e dados
- [x] **E118** — Barra lateral e listas nas larguras medidas
- [x] **E119** — Detalhes, busca, preferências e controles comuns
- [x] **R30** — v0.30.0 — Interface e tipografia
- [x] **E120** — Editar na linha e formatar texto
- [x] **E121** — Transições, foco e estados de interação
- [x] **E121b** — Impedir descarte ou envio repetido enquanto o título é limpo
- [x] **R31** — v0.31.0 — Edição e interações
- [x] **E122** — Comparação final e regressão visual automatizada
- [x] **E121c** — Aguardar a liberação da Adição rápida antes de repetir Enter
- [x] **R32** — v0.32.0 — Verificação de paridade
