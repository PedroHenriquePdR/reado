# Refinamento do ReaDo da v0.33.0 à v0.37.0

## Autorização e critérios

Em 14/12/2026 o mantenedor autorizou a implementação das cinco versões,
a atualização dos PRs e a mesclagem e publicação no GitHub (U11).
O PR #38 leva à main os checksums do trabalho anterior. Os PRs de
dependências #35 e #36 precisam passar pelo CI sobre a base atualizada,
pelo Build nos três sistemas e pelas verificações locais. Conferir a
troca de versão principal do analisador de traduções separadamente.
Nenhuma regra permanente do Dependabot foi solicitada.

Esta é a lista viva da fase. Aplicam-se as decisões do [PLANO](PLANO.md),
as regras de execução e privacidade do [plano de continuação](PLANO-CONTINUACAO.md)
e os contratos locais do [plano de paridade](PLANO-PARIDADE.md).
Inspecionar o original pelo MCP REA, sempre em cópia na tela virtual.
Não confirmar operações, soltar cartões ou salvar preferências da conta.
Não guardar imagens, textos ou dados da conta no repositório. As ações
de gravação, inclusive as provas de concorrência e de desfazer, usam
perfis sintéticos do ReaDo.

Cada E gera um commit na branch da versão. Registrar no Progresso a
falha inicial ou a prova de proteção que já passava, as medições,
a revisão independente dos comportamentos, as contraprovas e a bateria.
Marcar a caixa somente depois da prova. Executar tipos, Vitest em
cinco fusos, traduções, auditoria offline, pacote Linux, E2E e desempenho
em tela virtual antes de cada commit de código ou de preparo. C8 continua
valendo para documentação isolada.

O PR da versão exige os quatro checks verdes no SHA publicado. Mesclar
com conferência do SHA, criar a tag anotada e esperar os Builds da main
e da tag nos três sistemas por consultas periódicas. O dia do merge em
São Paulo é a data da versão. Simular e publicar com os artefatos da tag,
baixar de novo, conferir os 11 arquivos, comparar a lista local e verificar
os manifestos. Manter as regras de parada do R22. Registrar cada R no
commit seguinte de checksums. Após a v0.37.0, entregar os checksums por
PR de documentação, mesclar com o CI verde e conferir a main. Não iniciar
outra versão.

### Base de ferramentas da v0.33.0

- O PR #39 levou o E123 à main em `fee0aaa` antes da atualização do
  PR #36. A execução anterior do Windows tinha carregado o instalador do
  Electron em paralelo. Com o isolamento, os dois jobs Windows do CI e
  os três jobs do Build da main passaram de primeira.
- O Dependabot atualizou o #36 depois da mesclagem do #35. O último
  teste do #36 incluiu a main com o E123. CI em dois sistemas, Build em
  três e bateria local completa aprovados. Merge `8db0800`.
- O analisador de traduções passou de 7.29.17 para 8.1.7. A contagem
  por arquivo coincidiu em 191 fontes, com dez textos fixos. Cinco
  controles com JSX, atributos, números e tradução deram os mesmos
  resultados. O lock ainda traz a versão 7.29.19 para quatro dependências
  indiretas. Não foi criada uma regra para ignorar o Babel 8.
- O pacote Linux usa o Electron 45.7.0. Playwright 1.66.0, Vite 8.4.2 e
  tipos do Node 26.6.12 passaram com o Node 22.23.4 já instalado. O
  `npm audit` das dependências de execução não registrou vulnerabilidades.

## D3 — Medições de referência de 14/12/2026

Em Linux, tela virtual de 1440 × 900 e áreas de conteúdo simuladas no
Chromium. O MCP REA observou os estados abaixo. São recortes da página
aberta, sujeitos a conteúdo dinâmico e carregamento tardio. Os códigos
são prefixos das identificações das leituras. As medidas vieram de
estilos calculados e caixas de elementos da mesma página. Todas as
dimensões deste plano estão em pixels de CSS.

| Leitura | DOM | Acessibilidade | Referência |
|---|---:|---:|---|
| Adição rápida | 1.352 | 970 | `020afe35afaa` |
| Tema | 1.601 | 1.181 | `fada11558a7d` |
| Filtros e Etiquetas | 720 | 500 | `691ff262a128` |
| Calendário do seletor de data | 2.380 | 2.156 | `ea3b881cd6db` |

As quatro leituras tinham um script observado após a conexão, sete
limitações e uma lacuna em cada resumo. Uma inspeção parcial não prova
ausência de comportamento. A medição usa a cópia do perfil e a emulação
da preferência de cor do navegador. Os controles de aparência da conta
ficaram como estavam. Nenhum conteúdo de tarefa foi registrado.

### Matriz de referência

A matriz contempla dois temas nas seis áreas abaixo. Entrada, Hoje, Em
breve, Filtros e Etiquetas, Adição rápida, Busca, Detalhes, Tema, novo
filtro, edição de etiqueta e Atalhos somam 132 combinações. A posição
vertical de um diálogo em transição só vale depois da estabilização.
Para a lista, distinguir conteúdo com rolagem e sem rolagem. O título em
Hoje com rolagem começa 7,5 px antes do da Entrada sem rolagem quando a
coluna está centralizada.

| Área | Linha em Hoje | Q vazio | Busca clara | Detalhes | Configurações | Colunas de paletas |
|---|---|---|---|---|---|---:|
| 600 × 480 | 473 | 536 × 66 | 536 × 355 | 536 × 352 | 536 × 352 | 2 |
| 680 × 480 | 553 | 580 × 66 | 616 × 355 | 616 × 352 | 616 × 352 | 1 |
| 751 × 550 | 344 | 580 × 66 | 650 × 407 | 687 × 422 | 687 × 422 | 2 |
| 1024 × 768 | 617 | 580 × 66 | 650 × 450 | 864 × 640 | 960 × 640 | 3 |
| 1440 × 900 | 800 | 580 × 66 | 650 × 450 | 864 × 772 | 1060 × 772 | 3 |
| 1920 × 1080 | 800 | 580 × 66 | 650 × 450 | 864 × 952 | 1060 × 940 | 3 |

- A Busca escura cresce até 452 px. Atalhos mede 480 px de largura e
  deixa 32 px nas margens superior, direita e inferior. O perfil tem
  293 px de largura e primeira linha de 45. A altura varia conforme os
  recursos da conta.
- Em 1440 × 900, oito seções comuns de Preferências têm o mesmo título
  16/23 e início em x = 426. A seção Calendários também foi aberta.
  Desktop e Atualizações têm conteúdo local. Em breve mantém sete dias
  em y = 151 e o cabeçalho do grupo em y = 208.
- Filtros e Etiquetas tem cabeçalho de grupo de 33 px e linhas de 39.
  Texto 14/24 a 30 px do início, ícone de 24. Ao passar o ponteiro,
  surgem três botões de 28 px separados por 4 px, com ícones de 24.
  O menu do filtro mede 282 × 296 e oferece inserção acima e abaixo,
  edição, favorito, duplicação, link, janela e exclusão.
- Novo filtro mede 480 × 544 e editar etiqueta mede 480 × 317. Ambos
  começam a 13% da altura. Cabeçalho de 48, rodapé de 64 e margens
  internas de 16. A altura máxima é de 74% da janela. Com 480 de
  altura, o formulário do filtro rolou por dentro. A referência tem
  opções que dependem da conta. Preservar a prévia e os avisos locais.
- Tema apresenta sete amostras de 200 × 84, raio 12, borda de 1,
  intervalo de 16, miniatura lateral de 44 e título 12/20 em peso 700.
  Os tons são os das amostras. Não foi selecionada outra cor na conta.
  Conservar o contraste dos textos e a identidade do ReaDo.
- O Painel, a semana e o editor usam ainda as medições E103, E111 e
  E118 a E122. A referência de Tabela continua funcional. As telas
  exclusivas do ReaDo exigem provas locais. Uma largura emulada não
  substitui o M7 em sistema real.

### Comparação do pacote da v0.32.0

As mesmas 132 combinações usaram tarefas, filtros e etiquetas de
demonstração no aplicativo empacotado. A primeira leitura com 205 ms
de espera ainda pegou o deslocamento da lateral em 751 px. Na segunda
leitura, com movimento reduzido, a região de tarefas começou em x = 280
e a linha mediu 344 px. Os testes permanentes devem esperar a geometria
final, sem temporizador fixo.

| Alvo | ReaDo antes da correção | Medida de referência | Etapa |
|---|---|---|---|
| Filtros e Etiquetas em 680 | Título em x = 30. Linha de 610 com duas etiquetas | Título em x = 55 com rolagem. Linha de 553 | E124 |
| Primeiro filtro em 1440 | y = 144,6 e um botão para abrir | y = 141 e três ações diretas ao passar o ponteiro | E124 |
| Filtro em 600 × 480 | 520 × 558 em y = −39. O envio termina em y = 498 | 480 × 355 com rolagem interna | E125 |
| Filtro em 1440 × 900 | 520 × 558 em y = 171 | 480 × 544 em y = 117 | E125 |
| Etiqueta em 1440 × 900 | 430 × 276 em y = 312 | 480 × 317 em y = 117 | E125 |
| Adição rápida em 600 × 480 | 552 × 66 em x = 24 | 536 × 66 em x = 32 | E126 |
| Configurações em 1920 × 1080 | 1060 × 952 | 1060 × 940 | E126 |
| Tema | Três modos de aparência | Três modos e sete paletas | E127 |
| Seleção | Duplicação de uma tarefa | Comando também no menu do lote | E129 |
| Menu do filtro | Edição, favorito, link, janela e exclusão | Também inserção acima e abaixo e duplicação | E131 |

O formulário de filtro ultrapassava os dois limites verticais da tela.
As dimensões de Busca, Detalhes e Atalhos coincidiram nas 36 combinações, com tolerância de 1 px. A referência usa um seletor de cor compacto. A prova deve alcançar os
campos, as mensagens e o botão final inclusive com o teclado. Manter
a marca local no lugar do avatar da conta. O comando de mover uma
etiqueta para uma equipe não tem destino no banco local.

### Estabilidade da medição de 751 px

Antecipei no E125 a espera da geometria final do E118, prevista no E126.
A prova de Hoje falhou em duas das três repetições isoladas. Em uma
amostra da animação, o caminho terminava em x=419 e o título começava
em x=427. Após 51 ms, as posições eram x=459 e x=468. Comparar 427 com
459 deu uma sobreposição que não existia no mesmo quadro. O teste agora
espera a posição final da região e lê título, caminho e ações na mesma
avaliação do DOM. As cinco repetições passaram. Um deslocamento de 22 px
só na contraprova provocou a falha esperada, com x=468 antes de x=481,41.
Não alterei a interface para resolver essa falha de medição.

### Leitura das subtarefas no E126

Ao conferir os estados intermediários do painel, a prova do E60 viu
uma linha e um editor em fechamento com o mesmo título. A espera agora
distingue a linha gravada do texto em edição. O E34a e o E110 usavam a
mesma leitura. Uma sonda no pacote confirmou a sobreposição nos quatro
títulos. Uma duplicação no DOM e outra gravada no banco de demonstração
ainda dispararam o erro de contagem. A interface de subtarefas ficou
inalterada.

### Carga local na bateria

No E125, com 12 processadores lógicos e carga média acima de 14, a
busca do E46 passou de 50 ms em duas baterias. As três repetições
isoladas após cada falha passaram. A suíte inteira passou com o Vitest
limitado a cinco processos locais simultâneos (`npm test -- --maxWorkers=5`).
Usar esse limite na máquina sob carga, mantendo os mesmos testes,
os cinco fusos e os mesmos limites de desempenho. O CI continua com
`npm test` sem opções. A medição de volume no E133 também deve conferir
o custo da busca do E46.

### Transferência dos artefatos no R33

O comando `gh run download` da simulação recebeu 684 MB do Build da
tag em 2 h 18 min, perto de 82 kB/s. A segunda transferência usou o
mesmo Build do GitHub e terminou em menos de sete minutos. A leitura
usou até cinco conexões, em blocos de 2 MiB. Antes de extrair cada ZIP
recebido em memória, conferi a origem, o SHA do merge, o tamanho e o SHA-256
do artefato informado pelo GitHub. Depois validei as 11 entradas esperadas
e comparei cada uma byte a byte com a cópia da simulação.

Para essa condição de rede, executar o roteiro de publicação em memória
substituindo apenas o recebimento por essa leitura por blocos. No R33,
a pasta da publicação já continha a segunda cópia. Nas próximas versões,
fazer duas leituras independentes e conferir os resumos de cada ZIP.
Manter o restante de C10, incluindo a simulação, o envio em segundo
plano e a conferência dos anexos públicos. Comparar também os dois
arquivos de notas e as listas de SHA-256 antes de iniciar o envio.
O script em disco e a configuração da máquina permanecem iguais.

Na v0.33.0, a leitura interna do instalador de Windows x64, do ZIP de
macOS arm64 e dos dois pacotes Linux x64 confirmou a versão, o módulo
SQLite nativo e a integridade de 10.075 entradas do ASAR em cada um.
A conferência de instalação em Windows e macOS reais continua no M7.

### Envio dos anexos a partir do R34

Na v0.34.0, após receber quatro anexos, o GitHub interrompeu a
transferência paralela com HTTP 408, como nas versões 0.25.0 e 0.29.0.
O primeiro rascunho não permaneceu no GitHub. O novo rascunho recebeu
os mesmos arquivos em sequência. Os 12 resumos SHA-256 informados pela
API e as notas coincidiram com as cópias locais antes da publicação.

Nas três versões seguintes, usar esse envio sequencial no roteiro
executado em memória, em segundo plano. Criar o rascunho com a tag já
conferida, consultar os anexos depois de cada envio e publicar quando
os 12 resumos e as notas coincidirem. Se uma transferência parar, retomar
no mesmo rascunho após validar o que chegou. Manter as duas leituras do
Build, a simulação e a nova transferência dos anexos públicos para a
conferência final. O script em disco fica inalterado.

### Correção do CI da v0.36.0

Em 15/12/2026 o mantenedor autorizou corrigir o E132 com a prova das
fontes, repetir a bateria e o CI e seguir até a v0.37.0 (U12). O PR #43
ficou aberto depois de o Linux apontar a mesma diferença de 10 px nos
dois temas, tanto no push quanto no PR. Medir o texto e a posição das
abas com outras fontes disponíveis no Linux. Manter as medidas da
referência com a mesma fonte e conferir o alinhamento com as demais.

### Conferência de cores da v0.37.0

Na revisão do PR #44 antes da mesclagem, a comparação com a v0.32.0
detectou 18 declarações em hexadecimal e duas em branco literal em
quatro componentes da fase. A regra de cores do plano de continuação
pede variáveis globais. O E135b centraliza os tons antes da publicação.
Conferir os estilos calculados e as capturas em perfis sintéticos antes
e depois, repetir a bateria e verificar o CI no novo commit.

## Entregas e provas

1. **v0.33.0.** Reproduzir a tentativa de instalação do Electron no
   Vitest e isolar essa dependência no ambiente de teste. Manter o
   SQLite real e usar o Electron real no pacote. Medir o pacote com o
   mesmo conjunto de larguras. Corrigir primeiro as diferenças visíveis
   em Filtros e Etiquetas. Provar os estados com ponteiro e teclado,
   o destino dos comandos, a rolagem e o foco. Cobrir o que já coincide
   com testes de proteção.
2. **v0.34.0.** Separar a paleta da escolha de claro, escuro ou sistema.
   Conferir configuração antiga, valores inválidos, reinício, backup e
   janelas secundárias. Usar miniaturas próprias e cores medidas.
   Rever dimensões, alinhamento, traço e contraste dos ícones e textos
   de uso diário. Não copiar ativos.
3. **v0.35.0.** Duplicação em lote em transação única. Aplicar a
   decisão 10 sobre dados copiados. Verificar seleção de pai e filho,
   ordem, desfazer, refazer, recusa e falha parcial. Exercitar menus,
   foco e arraste em área vazia, entre colunas e com teclado. Não
   executar uma duplicação nem soltar um cartão na referência.
4. **v0.36.0.** Conferir busca com texto e consultas, a criação em
   posições específicas e a duplicação de filtro. Rever recorrências,
   datas de limite, navegação do calendário e os números de
   produtividade. Usar o calendário local e os cinco fusos.
5. **v0.37.0.** Medir o custo real com tarefas em volume antes de
   otimizar. Conferir instalação, migração, atualização e recuperação
   em falhas com dados de demonstração. Rodar a matriz final nos dois
   temas. Registrar limitações que dependem de máquina, assinatura ou
   conta. M7, M8 e M10 permanecem com o mantenedor.

As medições de cada etapa especificam os ajustes. Na dúvida, preservar
as decisões de privacidade, reversibilidade e operação offline. Fora
desta fase ficam os serviços de nuvem, a assinatura comercial e novas
regras permanentes no GitHub.

## Resultado da fase

As cinco versões foram publicadas. Cada linha usa a última bateria
completa do código que entrou na tag. Unidade e banco somam as execuções
dos cinco fusos. Os PRs passaram nos quatro checks e os Builds da main e
das tags passaram em Linux, Windows e macOS. As listas de SHA-256 foram
comparadas com as dos downloads públicos. Os 55 arquivos e os manifestos
de atualização conferiram.

| Versão e notas | PR | Merge | Unidade e banco | E2E | Desempenho | SHA-256 |
|---|---:|---|---:|---:|---:|---|
| [v0.33.0](release-notes-v0.33.0.md) | #40 | `7ff83f6` | 5.195 | 408 | 2 | [11/11](SHA256SUMS-v0.33.0.txt) |
| [v0.34.0](release-notes-v0.34.0.md) | #41 | `4526263` | 5.245 | 422 | 2 | [11/11](SHA256SUMS-v0.34.0.txt) |
| [v0.35.0](release-notes-v0.35.0.md) | #42 | `888706d` | 5.315 | 450 | 2 | [11/11](SHA256SUMS-v0.35.0.txt) |
| [v0.36.0](release-notes-v0.36.0.md) | #43 | `ece963e` | 5.585 | 489 | 2 | [11/11](SHA256SUMS-v0.36.0.txt) |
| [v0.37.0](release-notes-v0.37.0.md) | #44 | `db424cc` | 5.860 | 512 | 2 | [11/11](SHA256SUMS-v0.37.0.txt) |

A matriz da v0.37.0 reproduziu as 384 medidas selecionadas nas 132
combinações da D3. A comparação abrange caixas e bordas nos estados
medidos. Os rótulos e a largura de listas de conteúdo variável dependem
dos recursos locais e da fonte instalada. O E135b preservou as cores nas
sete paletas. As medições, as provas de falha e os limites de cada etapa
ficaram no [Progresso](PLANO.md#progresso-da-execução-atualizado-a-cada-etapa).

A instalação e a atualização em máquinas reais de Windows e macOS
continuam na [matriz manual](manual-test-matrix.md) do M7. A assinatura
(M8), a revisão da conta (M10) e as proteções do GitHub permanecem com o
mantenedor. A fase termina na v0.37.0.

## Todolist

- [x] **D3** — Auditoria em seis larguras e abertura da fase
- [x] **E123** — Testes de unidade e banco sem instalação simultânea do Electron
- [x] **E124** — Ações de linha, foco e alinhamento de Filtros e Etiquetas
- [x] **E125** — Formulários de filtros e etiquetas nas janelas pequenas
- [x] **E126** — Geometria das telas, menus e diálogos em seis larguras
- [x] **R33** — v0.33.0 — Auditoria visual e controles de filtros
- [x] **E127** — Sete paletas locais com aparência clara, escura e do sistema
- [x] **E128** — Ícones, tipografia, bordas e contraste dos controles comuns
- [x] **R34** — v0.34.0 — Temas e acabamento visual
- [x] **E129** — Duplicar tarefas em lote com hierarquia e desfazer
- [x] **E130** — Menus, foco, seleção e arraste por teclado e ponteiro
- [x] **R35** — v0.35.0 — Seleção e interações
- [x] **E131** — Busca, organização e duplicação de filtros
- [x] **E132** — Recorrências, calendário e produtividade nos limites de data
- [x] **E132b** — Abas de Produtividade com a fonte disponível no sistema
- [x] **R36** — v0.36.0 — Busca e planejamento
- [x] **E133** — Desempenho da lista e das operações em volume
- [x] **E134** — Estabilidade da instalação e das atualizações
- [x] **E135** — Conferência final do pacote, da interface e dos fluxos locais
- [x] **E135b** — Cores de filtros, preferências e produtividade na folha global
- [x] **R37** — v0.37.0 — Desempenho e distribuição
