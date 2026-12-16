# Fidelidade visual e de interação do ReaDo

As cinco versões foram publicadas. Veja o [resultado da fase](#resultado-da-fase)
e a [Todolist](#todolist).

## Escopo e critérios

Em 15/12/2026 o mantenedor autorizou a implementação, as atualizações no
GitHub, a mesclagem e a publicação da v0.38.0 até a v0.42.0 (U13).
Esta é a lista viva da fase. Mantêm-se as decisões do [PLANO](PLANO.md),
as regras da [continuação](PLANO-CONTINUACAO.md), os contratos da
[paridade](PLANO-PARIDADE.md) e as provas do [refinamento](PLANO-REFINAMENTO.md).
A fase se encerra com a conferência da v0.42.0 e o PR dos checksums.

- Medir primeiro com o MCP REA e as sondas na cópia do perfil, em tela
  virtual. Registrar apenas medidas e estrutura. Sem conteúdo da conta,
  código ou ativos da referência. Só abrir e cancelar. Nunca soltar um
  cartão, enviar um formulário ou confirmar uma alteração no original.
  Só trocar uma visualização com autorização específica e restauração
  na mesma sessão. Provas de escrita só com perfis sintéticos no ReaDo.
- Preservar a operação offline, o histórico de desfazer, os atalhos e
  os nomes acessíveis. Usar os dois catálogos e as variáveis globais de
  cor. Verificar a fonte que efetivamente desenha o texto. Medidas de
  largura que dependem do conteúdo acompanham a fonte do sistema.
- Um commit por E, com CHANGELOG, Progresso e esta lista após a prova.
  Mostrar o erro na versão anterior ou registrar que o caso é uma rede
  de proteção. Pedir revisão independente de comportamento, reproduzir
  os achados e reconferir as correções. Para cada E e preparo, exigir
  tipos, Vitest nos cinco fusos, traduções, auditoria offline, pacote
  Linux, E2E e desempenho. Usar a tela virtual também nas capturas.
  Repetir a bateria após falha conforme as regras da continuação.
  Documentação isolada segue C8.
- Cada R segue R22 e C9, com a conferência de privacidade antes de cada
  envio, os quatro checks do SHA do PR, merge verificado, tag anotada,
  Builds da main e da tag nos três sistemas, simulação, envio e nova
  transferência dos anexos públicos. Aplicar a validação dos artefatos
  e o envio sequencial já testados no R34. Comparar os 11 SHA-256, a
  lista local, os manifestos de atualização e os links de download.
  Registrar o resultado no commit de checksums da próxima branch. Na
  última versão, abrir PR de documentação e verificar também a main.
  As regras de parada continuam valendo para medições, CI e Builds.

## D4 — Referência de 15/12/2026

Base local e remota em `f8b9023`, pacote Linux da v0.37.0. Tipos,
5.860 testes de unidade e banco, traduções e auditoria offline passaram.
A bateria da versão tinha 512 E2E e dois testes de desempenho.
O servidor MCP REA 7.0.0 identificou uma página da referência. Prefixos
dos registros de inspeção abaixo. Inventário do ASAR em `55ac1b9e0333`.
A leitura do pacote web `28c35a6e0aad` analisou os cinco scripts
observados após a conexão. A cobertura de cada tela é parcial, com sete
limitações e uma lacuna. A sonda de estilos completou a leitura do DOM.
As ações foram executadas pelas sondas em tela virtual.

| Estado | DOM | Acessibilidade | Leitura |
|---|---:|---:|---|
| Hoje | 1.272 | 1.028 | `51b74ced2bf2` |
| Adição rápida | 1.376 | 994 | `f47588e1053f` |
| Mostrar | 1.319 | 1.058 | `07b079ddd234` |
| Painel | 1.675 | 1.304 | `5c251856198d` |
| Edição na linha | 1.279 | 1.021 | `ffb9beb9de54` |

Em Linux, tela virtual de 1440 × 900, seis tamanhos de conteúdo e temas
claro e escuro por emulação. A comparação usou dados de demonstração
no ReaDo e a sonda de árvore em memória. A cópia foi encerrada, a
imagem inicial e os dados temporários da conta foram apagados. Nenhuma
visualização foi alterada.

| Alvo | Referência | ReaDo v0.37.0 |
|---|---|---|
| Dicas | Abertura em 756 a 764 ms pelo ponteiro, troca em até 95 ms entre ações e saída em 103 ms. Também aparecem pelo teclado | Nenhum elemento de dica na lateral após 1.100 ms. Parte dos botões usa o título nativo |
| Texto e teclas | Texto 13 com altura natural de 18 na fonte observada. Teclas 12/16, largura mínima 16. Recuo de 8 e intervalo de 4 nas sequências | Sem teclas destacadas nas dicas |
| Caixa da dica | Raio 10, margens internas 4 × 8, largura máxima 300. Fundo 40/40/40 ou 64/64/64, teclas 102/102/102 e texto branco | Aparência depende do sistema |
| Linha | Até 810 px, Editar e Mais ações. A partir de 811 px, também Data e Comentários. Alvos de 24, passo de 32 | Quatro ações de 600 até 1920 px, inclusive em 810 |
| Ponteiro na linha | Fundo 238/238/238 ou 77/77/77 ao editar ou abrir o menu | No escuro, 61/61/61 ao editar e 50/47/42 no menu |
| Botão da lateral | Ícone 102/102/102 ou 209/209/209. Sob o ponteiro, 26/26/26 ou branco, com fundo translúcido | No escuro, 176/176/176 nos dois estados |
| Adição e edição | Q vazio 580 × 66, duas sombras, título 16/23. Em edição, cursor no fim e título de 774 × 23 na coluna de 800 | Caixa e cursor coincidem. Conferir o comportamento com múltiplas linhas e rascunhos |
| Painel | Início em y = 133. Colunas de 286, passo 294. Primeiro cartão em y = 190, largura 260, raio 12, transição de 300 ms | Posição e largura coincidem nos seis tamanhos e dois temas. A transição falta no cartão |
| Tabela e Calendário | Oferecidos em Mostrar. Nenhuma das visões examinadas estava nesses modos | Revisar as provas funcionais e separar as medições que dependem da troca do modo |

### Complemento da D4 em 15/12/2026

O mantenedor autorizou medir Tabela e Calendário em um projeto em Lista
e exigiu a volta para Lista na mesma sessão (U14). Antes da troca,
conferi a opção selecionada e o botão Mostrar sem contagem. No mesmo
projeto, usei Lista → Tabela → Lista e depois Lista → Calendário → Lista.
Nas duas voltas, a opção Lista estava marcada e a imagem do botão
coincidiu byte a byte com a inicial já na primeira conferência. Conferi
novamente a Lista antes de encerrar a cópia. Sem edição, confirmação
de tarefa, arraste ou troca de outras preferências. Imagens do botão
comparadas em memória. A imagem inicial e a cópia foram removidas.

| Leitura do MCP REA | DOM | Acessibilidade | Registro |
|---|---:|---:|---|
| Menu da tarefa | 1.491 | 315 | `60462467096f` |
| Entrada vazia | 633 | 459 | `ad57beb54f33` |
| Tabela de um projeto | 839 | 588 | `28f74e9db01c` |
| Calendário de um projeto | 1.809 | 1.660 | `a1c8c99cde50` |

O menu da tarefa mede 286 px e o do perfil, 293. A primeira ação
de edição mede 272 × 32, com ícone de 24 e desenho de 16. Nos dois
menus, o fundo claro é branco e o escuro tem canais 40/40/40. Sob o
ponteiro, 238/238/238 e 54/54/54. A borda tem canais 238/238/238
ou 61/61/61. O menu da tarefa do ReaDo já media 286, com ação de 272
por 32. O fundo escuro era 47/47/47 e o realce era 50/47/42.

Na Entrada vazia, a área de ilustração mede 220 × 200 em y = 158,
o título em 16/23 e peso 600 começa em y = 366 e o texto em 14/21
começa em y = 397, com 280 de largura máxima. O botão de 32 tem
texto em 13 e peso 600, com 16 de margem superior. Conservar o
conteúdo do ReaDo e usar ilustração própria. O primeiro acesso ao
aplicativo tem instruções locais.

A Tabela usa margens de 40, cabeçalho em y = 150 de altura 37, linhas
de 44 e controles de conclusão de 24. O nome começa 32 px após a
margem. Na amostra havia subtarefas com mais 24 de recuo. A coluna
de tarefa mede no mínimo 360. Data e Prazo medem 140 por coluna.
Cada célula das datas apresentou um controle e o cursor de ponteiro.
Não foi acionado nenhum deles. Os cabeçalhos apresentaram controles
e dois separadores. Células em 13/20, cabeçalhos com peso 600.

O Calendário abriu na semana. A barra de navegação inicia em y = 133,
a grade em y = 169 e a faixa de horas em y = 222. Cada hora mede 68
e a grade de 24 horas soma 1.632. Os rótulos usam 12/20. O tamanho
inicial da faixa de dia inteiro depende do conteúdo. A visualização
mensal não foi selecionada no original.

| Largura da janela | Início da Tabela | Largura da Tabela | Coluna de tarefa | Faixa de horas |
|---|---:|---:|---:|---:|
| 600 | 40 | 640 | 360 | 67 |
| 680 | 40 | 640 | 360 | 70 |
| 751 | 320 | 640 | 360 | 71 |
| 1.024 | 320 | 664 | 384 | 71 |
| 1.440 | 320 | 1.080 | 800 | 67 |
| 1.920 | 320 | 1.560 | 1.280 | 71 |

As medidas da tabela acima coincidiram nos dois temas. O deslocamento
vertical da semana varia com o horário e a altura da janela. Os dados
de um projeto não permitem concluir como se comporta uma grade cheia.

## Entregas e provas previstas

1. **v0.38.0.** Dicas de comandos com teclas ligadas ao registro real.
   Conferir ponteiro, teclado, saída, troca, telas pequenas e troca de
   idioma. Refinar as ações nas linhas e na lateral, ícones, tipografia,
   contraste, menus, movimento e listas vazias e longas. Preservar o
   acesso a cada ação em largura compacta.
2. **v0.39.0.** Conferir criação no Q e na lista, edição direta e
   Detalhes. Provar seleção, colagem e formatação, posição do cursor,
   Enter, Esc e Tab, foco após cancelar ou salvar, subtarefas, comentários,
   anexos e proteção dos rascunhos nas trocas de tarefa e janela.
3. **v0.40.0.** Tabela, Painel e organização por projeto. Medir cabeçalhos,
   células, grupos e menus. Investigar a edição de datas e prazos nas
   células. Conferir seleção, teclado, abertura do cartão, destino,
   indicação do arraste e rolagem horizontal em colunas distantes.
4. **v0.41.0.** Semana, mês, sobreposição, duração, redimensionamento e
   reposicionamento na grade. Verificar datas, horas, recorrências,
   lembretes e reagendamento, com leitura no fuso do app. Provar também
   cancelamento e reversibilidade nos limites do calendário.
5. **v0.42.0.** Repetir as seis larguras nos dois temas e verificar
   fontes e escalas de exibição. Comparar abertura, memória e tamanho
   dos pacotes. Validar o módulo SQLite por arquitetura. Exercitar
   instalação limpa e atualização no Windows em ambiente descartável,
   com dados sintéticos. A matriz manual em máquinas reais (M7), a
   assinatura (M8), a revisão da conta (M10) e as proteções do GitHub
   permanecem com o mantenedor.

### Reenvio de comentário na preparação da v0.38.0

A bateria local do preparo descobriu no comentário da tarefa o mesmo
risco que o E121c já cobria na Adição rápida. Enter podia chegar a um
formulário ainda bloqueado. O E137b entra antes do preparo para tornar
a prova de reenvio reproduzível. A regra de parada do CI continua
inalterada. A falha ocorreu antes do primeiro envio desta branch.

### Primeiro quadro da abertura com movimento reduzido

No segundo preparo local da v0.38.0, o teste E122 leu o ícone de
adição com 17 × 17 e depois com 28 × 28, na mesma janela. A análise
confirmou que a animação de 0,01 ms ainda aplicava escala de 60% e
opacidade zero na primeira leitura. O E137c cobre o Q e a busca
antes de repetir o preparo. Manter a contraprova do ícone do E122.

### Criação e edição medidas em 15/12/2026

O MCP REA e a sonda de estilos mediram uma cópia nova. A digitação
ficou restrita ao Q vazio com texto sintético. Nas tarefas existentes,
só houve abertura, seleção de texto, mudança de foco e cancelamento.
A cópia foi encerrada sem confirmar ações. Imagem e dados temporários
removidos.

| Estado | DOM | Acessibilidade | Prefixo do registro |
|---|---:|---:|---|
| Nova tarefa na lista | 1.364 | 1.083 | `3bddb671affc` |
| Seleção do título em edição | 1.352 | 1.044 | `9c4ac60ee2e1` |
| Detalhes | 1.529 | 1.113 | `35b98663a604` |
| Comentário aberto | 1.536 | 1.053 | `a328be6ca449` |
| Edição nos detalhes | 1.345 | 1.043 | `7e1a7e76c430` |
| Texto de ensaio no Q | 1.451 | 1.043 | `4b17a1887a47` |

O editor vazio da lista mede 89 px de altura, com recuo de 12,
borda de 1 e raio de 12. Em 600, 680, 751, 1.024, 1.440 e 1.920 px,
uma lista com barra de rolagem produziu larguras de 473, 553, 344,
617, 800 e 800. Fundo branco ou 40/40/40. O título usa 16/23. Ao
editar uma tarefa existente, o cursor começou no fim. A seleção abriu
cinco ferramentas em 196 × 36, com intervalo de 3 px para o texto,
fundo 40/40/40 ou 64/64/64, letras brancas e raio interno de 6.
Esc voltou ao botão que abre o editor de inclusão ou à tarefa na edição.

No Q vazio, Tab percorreu Cancelar, Adicionar, Ações e o título.
Com 200 caracteres de ensaio, a caixa mediu 536 × 166 em 600 px e
580 × 143 nas demais larguras. A altura depende da quebra na fonte
efetiva. Com 1.808 caracteres, o texto rolou em uma área de 200 de
altura e a caixa mediu 298. O contador ocupou uma linha de 24.
O limite da caixa em relação à janela foi de 74% da altura. O ReaDo
já coincidia com o ensaio de 200 caracteres. Com 1.808, o campo media
125 ou 234 de altura. O contador usava parte da largura do título.

Os detalhes mediram 864 × 772 em 1.440 × 900. Ao editar, Tab percorreu
título em 20/22, descrição em 14/23, Cancelar e Salvar. Esc no campo
de título voltou ao controle de leitura. Com o comentário vazio,
Esc voltou ao botão Comentar e manteve o painel aberto. O botão de
comentário mediu 502 × 30 e o texto usou 14/30 na janela larga.

| Largura da janela | Recuo da caixa de comentário | Largura da caixa | Largura do campo |
|---|---:|---:|---:|
| 600 | 16 | 504 | 470 |
| 680 | 16 | 584 | 550 |
| 751 | 48 | 363 | 329 |
| 1.024, 1.440 e 1.920 | 48 | 540 | 506 |

A caixa aberta mediu 132 de altura, com borda de 1 em 184/184/184
ou 112/112/112, raio de 10, fundo branco ou 31/31/31 e recuo de 16.
O campo usou 14/21 e 50 de altura. Os controles do rodapé mediram
32 de altura. Os seis tamanhos repetiram as medidas nos dois temas.

Uma segunda cópia confirmou a saída do comentário vazio aberto com
C na linha. O MCP REA observou 1.485 nós do DOM e 1.071 da árvore de
acessibilidade em `03cf0f71fb63`. O primeiro Esc recolheu o campo e
deu foco a Comentar. O segundo voltou à linha. Pelo ícone da linha,
a primeira tecla fez o mesmo. A segunda deixou o foco na página no
original. No ReaDo, preservar a tarefa de origem também nesse caso.
A cópia e a imagem inicial foram removidas. Não houve digitação nos
comentários do original nem acionamento de anexos, áudio ou integrações.

Ao repetir a inclusão em janela de 751 px com rolagem, o MCP REA
registrou 1.364 nós do DOM e 1.083 de acessibilidade em `c743b8f583ca`.
A barra continha dois atalhos, além do sinal de mais. O campo mediu
318 × 23 e os botões de sair e enviar, 32 × 32. Ao sair com Esc, o
botão da lista recebeu o foco. Cópia encerrada e removida. Com a mesma
quantidade de atalhos, o ReaDo já atingia 89 de altura nas seis larguras
e coincidia nos recuos. Com os quatro atalhos padrão do ReaDo, o rodapé
usa uma segunda linha quando não cabe na primeira. Manter as ações
escolhidas pelo usuário e a quebra, sem forçar rótulos a uma largura
fixa. No escuro o fundo era 47/47/47 e a borda em foco, 160/160/160.

Na v0.38.0 local, o Tab do Q vazio pulava o botão Adicionar.
A amostra de 1.808 caracteres em 1.440 × 900 deixou 484 × 234 para
o texto e a caixa inteira mediu 580 × 308. Ao reduzir para 600 × 480,
o texto passou a 440 × 125 e ficaram 178 px de rolagem abaixo da
posição visível, com o cursor no fim do título.

No pacote do E138, o mesmo texto ocupou 502 ou 546 px de largura
por 200 de altura nas seis janelas e nos dois temas. A caixa mediu
536 ou 580 por 298. O cursor ficou visível e o contador de 24 teve
linha própria. Tab chegou a Cancelar, Adicionar, Ações e ao título.
Na lista, o fundo escuro passou a 40/40/40 e a borda a 112/112/112.

Na criação em lote do ReaDo, uma descrição já escrita acompanha cada
tarefa, como o projeto e a data. A confirmação explica essa escolha.
Com anexos, continua disponível apenas a inclusão em uma tarefa.
Nenhuma dessas operações foi confirmada no Todoist. Para a colagem
que ultrapassa o limite, cada campo mantém o próprio histórico. Na
decisão 23, continuam válidos 2.000 para o título e 20.000 para a
descrição.

### Detalhes antes da v0.39.0

Em 15/12/2026, na v0.38.0 local em uma base sintética, Tab a partir
do título passou por Descrição, Projeto e Data. No comentário vazio,
Esc fechou os detalhes. A tentativa de trocar de tarefa com um comentário
em edição e voltar apagou o texto sem avisar. A prova de recuperação
e a navegação com texto ou arquivos pendentes são locais do ReaDo.
Nada foi salvo na referência.

O controle recolhido media 502 × 30 e começava em x = 54, com texto
em 13/18,2. Na D4, ficava em x = 86 com texto em 14/30. Aberta, a
caixa do ReaDo tinha 106 de altura, com campo de 56. Em 600 e 680
a largura da caixa já era 504 e 584. Em 751 a caixa tinha 395
e em 1.024 ou mais, 572, sempre com recuo de 16.

O E139 mudou a apresentação dos detalhes e a unidade de edição.
O título e a descrição compartilham Salvar e Cancelar. Sair dos campos
e botões ainda grava o conjunto e respeita a verificação de conflito
com outra janela. Um título vazio impede a gravação. Ctrl+Enter continua
atualizando um comentário em edição. Esc nesse campo desfaz a edição
do comentário, como no E19a. No campo de um novo comentário, Esc
recolhe o editor e foca Comentar. Esc de novo volta à linha. Depois
de enviar, o ReaDo devolve o foco ao campo de um novo comentário.

Nos dois temas, as seis caixas de comentário e seus campos atingiram
as medidas da D4. O controle recolhido ficou em x = 86 com texto em
14/30, na amostra de 1.440 px. A caixa passou de 106 para 132 de
altura e o campo, de 56 para 50. O título usa 20/22 e a descrição
vazia, 14/21 em repouso e 14/23 em edição.

Decisões locais de continuidade, sem enviar ou excluir comentários
na referência. A saída por navegação pede confirmação quando há texto
ou anexos pendentes. O cancelamento explícito do campo continua direto.
O reenvio de uma tentativa feita no E121 continua com a tarefa de origem.
Se outra janela remover a tarefa ou o comentário, a cópia do texto
continua disponível. Cada bloco de cópia respeita 25.000 unidades
UTF-16. Os anexos pendentes aparecem pelo nome e continuam no rascunho
se for possível desfazer a exclusão. A recuperação dura enquanto a janela
estiver aberta.

### Ensaio de atualização no Windows

Em 15/12/2026 o mantenedor autorizou instalar a v0.41.0 e atualizar
para a v0.42.0 no Windows descartável do GitHub (U15). Somente nesse
ensaio, com dados sintéticos, o instalador pode substituir a pasta
`%RUNNER_TEMP%\reado-e144\app`, usar e limpar `%TEMP%\…\old-install`,
atualizar o atalho do menu Iniciar e o cache
`%LOCALAPPDATA%\rea-todoist-updater` do ambiente de teste.

### Correção do CI do PR #47 em 16/12/2026

Com as falhas no Linux, o mantenedor autorizou prosseguir com as duas
correções propostas, repetir a bateria e o CI e retomar as publicações.
A primeira é testar o caractere e o cursor com fontes diferentes. A
segunda é devolver o foco ao título após Salvar quando a resposta demora,
respeitando uma nova edição (U16).

Na execução do E138 após Ctrl+Home e inserção no começo do título,
o primeiro caractere e o cursor ficaram inteiros em y = 0 relativo
ao campo nas três fontes. A altura variou de 17 a 22 dentro da linha
de 23. O navegador rolou até 3 px de espaço acima do texto. A prova
confere a seleção, as caixas e a fonte efetiva nos dois temas.

No E139 e no E120, atrasar a gravação no perfil de teste confirmou
que desabilitar o botão em foco podia iniciar outra gravação. Com
a resposta pendente, o botão mantém o foco e recusa um segundo envio.
Um pedido de navegação inclui mudanças feitas até o pedido. Digitar
depois dele mantém a tarefa aberta. Erro de gravação e validação não
interrompem a digitação em outro campo.

### Tabela e tarefas em 16/12/2026

Em 15/12/2026, com o código do E137 e um projeto sintético com duas
seções visíveis e uma subtarefa, a Tabela do ReaDo começou em y = 151.
O cabeçalho mediu 33 com letras em 12/16,8. As linhas mediram 37 com
títulos em 14/19,6, recuo de 24 e controle de conclusão de 18. Com
600, 680 e 751 px, as larguras eram 520, 600 e 391. O título dispunha
de 281, 324 e 211. As colunas de Data e Prazo encolhiam até 90 e só
continham texto. A partir de 1.024 px, as três larguras de coluna já
coincidiam com a referência.

Na v0.39.0 os dez cenários iniciais do E140 falharam. O seletor
da célula, os botões de ordenação e os separadores não existiam.
A próxima tarefa nos Detalhes não estava disponível na Tabela.
A nova geometria coincide com a D4 nas seis larguras e nos dois temas,
com os dois pesos conferidos pela fonte que desenha o texto. Em
600 px, Shift+Tab ainda deixava só 31% do título de ensaio à vista.
O controle focado agora entra por inteiro na área visível.

O original foi medido sem acionar os cabeçalhos ou as datas. No
ReaDo, cada cabeçalho alterna a ordenação salva entre crescente,
decrescente e manual. As larguras ajustadas duram até sair da Tabela.
Esc cancela o ajuste por ponteiro. Enter e clique duplo voltam ao
valor calculado. As células usam os seletores existentes. Desfazer
recupera separadamente o prazo e a data com hora de uma subtarefa.

Na revisão, cinco E2E adicionais falharam na primeira implementação.
A célula de data ou prazo perdia o foco quando a tarefa mudava de
grupo. Ao sair do filtro, faltava um destino para Tab. Os Detalhes
ainda navegavam até uma subtarefa recolhida em outra janela. O botão
de reabrir não identificava a tarefa. Os cinco passaram com a
restauração pelo identificador e pela coluna, a leitura da ordem após
a atualização da tela e o nome acessível da tarefa. Duas redes já
verdes passaram três vezes cada. Uma edição leva a tarefa da primeira
linha até a 202ª e Desfazer a traz de volta. Na outra, a resposta
retida até o foco mudar de campo deixa o novo controle operável.

O teste nos cinco fusos mostrou que uma tarefa das 23h em São Paulo
podia ficar depois de outra sem hora marcada para o dia seguinte.
A ordenação compara o dia exibido antes do instante. A prova também
cobre a virada inversa em Kiritimati e as duas direções de ordenação.
Os 75 testes de opções de visão passaram após corrigir a chave.

No Build da main da v0.39.0, o E11 passou na repetição interna.
O Build da tag e três repetições locais passaram de primeira.
Com a criação retida por 130 ms, o seletor por texto já via um
resultado, embora houvesse zero linhas e zero registros no banco.
Observei a coexistência temporária de linha e rascunho. A prova agora
aguarda o editor limpar o texto e mede a linha salva. Nenhuma mudança
no fluxo de criação. A revisão independente reconferiu as correções
e as redes.

### Interação no Painel em 15/12/2026

O primeiro projeto examinado na nova cópia já estava em Painel.
Abri a tarefa pela área livre, fechei, abri e fechei a data, depois
o menu. Não houve troca de modo, confirmação, seleção de data ou
arraste na referência. Cópia e imagem inicial removidas.

| Leitura do MCP REA | DOM | Acessibilidade | Registro |
|---|---:|---:|---|
| Cartão sob o ponteiro | 1.816 | 1.463 | `6e0de5476123` |
| Seletor de data | 2.817 | 2.333 | `684bcb0b4e9b` |
| Menu do cartão | 2.016 | 288 | `6cafdb2bab51` |

O cartão de ensaio mediu 260 × 82 em (321, 190). A área de abertura
ocupou o espaço entre as bordas de 1. Conclusão e Mais ações mediram
24 × 24, com início relativo em (11, 11) e (225, 11). Fora do cartão,
a opacidade do menu voltou a zero. O botão de data começou 35 px após
a borda esquerda, com altura 20, letras de 12 e linha de 18 no valor.
O seletor de 252 surgiu 4 px abaixo e recebeu o foco no campo de texto.
Esc focou a data. O menu de 286 abriu abaixo do ícone. Nesse caso, Esc
deixou o foco na página da referência. Conservar um alvo utilizável no
ReaDo.

A transição do cartão leva 300 ms para borda, sombra e fundo. Sob o
ponteiro, o botão de menu usa canais 238/238/238 ou 77/77/77, o de data
usa preto a 4% ou branco a 10%. No escuro, o cartão tem canais 38/38/38,
com borda de 61/61/61 que passa a 102/102/102. No claro, fundo branco
e borda preta que passa de 12% para 20% de opacidade.

No pacote local do preparo da v0.38.0, com um projeto de ensaio,
o primeiro cartão media 260 × 102 em (321, 190). A transição calculada
era de 0 s, não havia botão de menu no cartão e a data ocupava um
elemento de texto. Na mesma medição de 15/12/2026, um clique a 4 px
da borda direita e a 6 px da inferior e outro no texto da data não
abriram nada. O botão do título continuava disponível.

Em 15/12/2026, no pacote local da v0.39.0, repeti a prova com
títulos sintéticos de tamanhos diferentes. Com data e título de
uma linha, o cartão tinha 66 de altura. Com descrição, 84,8. Com
título de duas linhas e data, 82. A altura isolada da amostra não
justifica fixar a altura do conteúdo. O início da data ficava
39 px depois da borda e o texto usava 12/16.

Com a janela em 751 × 550, usei Shift+Espaço, sete vezes → e Esc.
O quadro começa em x = 280 e mede 471 de largura. A rolagem chegou
a 2.058. Enquanto movia, cada destino começava em x = 321, inclusive
a indicação do cartão. Ao cancelar, o foco estava no cartão de origem
em x = −1.737 e a rolagem não voltou. Em 1.440 × 550 a rolagem de
1.512 deixou a origem em x = −1.191 após o mesmo cancelamento.

No pacote do E139b, em 16/12/2026, medi também o Painel de Em breve
com 28 colunas. Na janela de 751 × 550, as sete teclas →, separadas
por 90 ms, levaram o destaque à oitava coluna, mas o painel ainda
só tinha rolado 335 px. O cartão de destino estava em x = 2.044 e
a indicação em x = 321. Após Esc a rolagem continuou até 1.970 px,
deixando a origem em x = −1.649. Na repetição com confirmação, o
banco registrou corretamente a data sete dias depois, preservou a
ordem do projeto e limpou a ordem do dia. O foco foi para o corpo
da página. Desfazer restaurou a data e ambas as ordens.

No E141, o início da data passou de 39 para 35 px e o botão de
20 usa texto em 12/18. Os controles de conclusão e menu medem 24.
A transição de 300 ms respeita a redução de movimento. Em 600, 751 e
1.440 px, o destaque e a indicação acompanham sete mudanças de coluna.
Esc traz o cartão original de volta. Em Em breve, a edição de data
também preserva o foco de quem usa T ou o menu. O fechamento do menu
devolve o foco ao botão no ReaDo, por continuidade do teclado.

Na janela de 751 × 550, ao passar lateralmente da 12ª linha para uma
coluna ainda no início, o destino estava em y = 1.026 no projeto e
996 em Em breve. Após revelar a linha, a indicação terminou em y = 421
e 456, respectivamente, alinhada ao destino em x = 321. O teste aguarda
o fim do movimento e ainda desce à 13ª linha antes de voltar.

As provas de soltura e gravação são do ReaDo, em perfis sintéticos.
No Painel de dias, soltar sobre o terceiro dia no mesmo quadro do
último movimento gravava o segundo. Soltar fora também podia mudar
a data e apagar a ordem do dia. Agora a soltura define o destino e
o anúncio. A barra de rolagem não aceita a soltura. A regra de C6
sobre o que gravar ao mudar de grupo foi preservada.

Ao reagendar uma subtarefa para o mesmo dia da principal, a primeira
passa de cartão a botão e conserva o foco. Em outro dia, volta a ser um
cartão independente. Com o teclado, a rolagem vertical acompanha a
lista de destino, mesmo na seta seguinte à troca de coluna. A mudança
do tamanho da janela durante o arraste continua cancelando o gesto.
Em ambos os modos, a seta para baixo rolava a lista errada em 76 px.
Na repetição, a rolagem da origem se manteve em 721 e 688 px e a lista
de destino rolou os 76 px.

### Repetições no preparo da v0.40.0

Em 16/12/2026, o PR #48 passou nos quatro jobs de CI em `51741ef`.
O Linux do PR passou em 657 na primeira execução. No envio da branch,
o Linux passou em 655 de primeira e o Playwright repetiu com sucesso
um cenário do E138 e um do E141. As duas baterias locais anteriores
passaram sem repetição.

No E138, o seletor antigo encontrou dois elementos com o mesmo texto.
Retive por 145 ms a resposta da gravação na lista. O seletor encontrou
um texto antes de haver tarefa no banco, dois quando a linha apareceu
e um após a limpeza do editor. O seletor da linha retornou zero, um
e um. O banco terminou com uma tarefa nova. O E141b mantém a prova
do campo, da contagem de tarefas e da linha efetivamente criada.

No E141, a última mudança para 751 × 480 pôde entregar o evento
de tamanho depois de Espaço. Registrei a sequência de abertura,
redimensionamento e fechamento do menu. Foram 31 falhas em 32.
Aguardando a nova janela antes de pressionar Espaço, 32 de 32
passaram. A aplicação continua fechando o menu ao redimensionar.
O E141b só toca nos testes e na documentação.

No primeiro ciclo local do E141b, falhou também o caso intermitente
de subtarefas previsto na continuação. O trace registrou a filha e a
neta nas profundidades certas. O clique que deveria abrir a tarefa
principal terminou 49 ms depois de soltar a alça. A biblioteca do
arraste bloqueia cliques do documento por 50 ms após a soltura.
Mantive os dois atalhos e medi a propagação de cliques no mesmo alvo.
Todos os cinco entre 37,9 e 49,5 ms foram interceptados. Com 80 ms
entre pressionar e soltar, os cinco chegaram à linha entre 131 e
147,6 ms e mostraram a árvore. A prova usa o tempo de clique do E111.

### Semana e duração no E142

Com o código do E137 e um projeto de ensaio vazio no ReaDo em
15/12/2026, o primeiro controle da semana começou em y = 161, a grade
em 251, 201, 278, 201, 201 e 201 conforme as seis larguras da D4. A
faixa de horas iniciou em 320, 270, 347, 270, 274 e 274. Cada dia tinha
1.632 px e o recuo era de 65. As duas janelas mais baixas mostraram
rolagem vertical da página além da rolagem das horas.

Na v0.38.0 local, em 15/12/2026, usei cinco tarefas sintéticas em um
projeto. Uma atividade das 9h às 10h30 ficou inteiramente atrás de duas
outras, entre 9h e 9h30 e entre 9h30 e 10h30. Os três blocos ocuparam
os mesmos 111 px em x = 490, com 102, 34 e 68 de altura. Em outro
bloco, às 12h, arrastei a borda por 34 px e pressionei Esc antes de
soltar. A duração salva passou de 60 para 90 minutos. No último, só
clicar na borda gravou 30 minutos numa tarefa sem duração. A alça
tinha índice de tabulação −1 e não informava o valor. A leitura do
estado veio do banco do ReaDo e o Desfazer restaurou a duração nula.

Na prévia em memória com o pacote da v0.40.0, em 16/12/2026, um
projeto com uma tarefa de dia inteiro na janela de 600 × 480 mostrou
59,8% da área rolável das horas nos dois temas. Com 24 tarefas de dia
inteiro em 1.440 × 680, um horário de 9h, após rolar a grade até as 8h,
ficou todo fora da janela. Em outro perfil, um bloco às 23h15 com
1.439 minutos de duração estendeu a altura rolável de 1.632 para
3.212 px.

Os dez casos de interface falharam no pacote anterior e os quatro
casos de distribuição de faixas falharam nos cinco fusos. Na grade
vazia do ReaDo, os controles, a grade e as horas agora iniciam em
133, 169 e 222 nas seis larguras e nos dois temas. Recuo de 68 px
mais a borda, horas com 68 px e rótulos 12/20 na mesma fonte da
lateral. A grade mantém os 1.632 px. Para inícios perto da meia-noite,
o bloco reserva pelo menos 30 minutos de altura, mesmo se passar da
última linha. A faixa com 24 tarefas de dia inteiro tem rolagem própria.

As provas com dados sintéticos orientaram as decisões locais para dias
cheios. Intervalos simultâneos dividem o espaço em faixas. O término
libera uma faixa no mesmo minuto. Uma semana densa pode rolar na
horizontal, mantendo nomes e horas alinhados. Com 30 tarefas às 9h
em 751 px, as alças passaram de 0 a 24 px de largura. Há uma prova de
distribuição com 2 mil tarefas. Durações em dias indicam a unidade e
não oferecem a alça de minutos.

Na primeira rodada sobrava o clique após Esc. A soltura abria a Adição
rápida. Na revisão, nove casos adicionais falharam antes dos ajustes.
Rolar 68 px com a borda pressionada agora mostra os mesmos 150 minutos
que seriam gravados, em vez de 90. A borda continua acima da tarefa
vizinha. Ao sair da faixa de dia inteiro, a cópia do cartão passou de
0 a 100% de interseção com a janela no ensaio. O novo horário aparece
à frente. Uma coluna fora da parte visível não atrai o que foi solto em
Sem data. A prévia fica na área visível até com 40 tarefas simultâneas
e o relógio de 12 horas ocupa uma linha em vez de duas na fonte DejaVu
Sans. A conferência do E145 com uma tarefa de dia inteiro na semana
passou nas 48 combinações das seis larguras, dois temas e quatro escalas.

### Reagendamento e limite de série no E143

Em 15/12/2026 a versão local do preparo da v0.38.0 exibiu dois
problemas em uma série sintética diária no Calendário do ReaDo. O
último dia era 15/12, com hora civil de 09:07:45,123. Ao arrastar
exatamente na horizontal para 16/12, o marcador mostrou 09:07 e o
banco gravou 16/12 às 09:07:00,000, depois do fim da série. Em um
segundo perfil, ao recuar para 14/12 a hora também perdeu segundos
e milissegundos. Desfazer restaurou o valor original completo.
Nenhum desses gestos foi realizado no aplicativo de referência.

Repeti a prévia com o pacote da v0.40.0, em 16/12/2026. A perda de
45 segundos e 123 milissegundos ocorreu em America/Sao_Paulo e em
Pacific/Kiritimati. Uma série até quinta aceitou a sexta na semana.
Ao mudar o ponteiro de quinta para terça e soltar antes do próximo
quadro, o banco registrou quinta às 9h07 em vez de terça às 9h30.
Também houve gravação ao soltar fora da grade. Segurar a requisição e
mudar o dia em outra janela confirmou que a resposta tardia ainda
podia substituir a edição mais nova.

Reproduzi os problemas com 25 verificações de unidade e banco em
cinco fusos e nove testes de interface antes do primeiro ajuste.
Depois de Desfazer, a comparação da tentativa inválida usa o estado
recém-restaurado, pois o próprio Desfazer atualiza a hora de edição.
Outros 15 casos de banco mostraram que era possível criar depois do
fim e ligar uma regra já encerrada a uma tarefa sem data. A primeira
ocorrência também respeita o limite agora. A recusa acontece antes da
criação de etiquetas. Na operação em lote, o erro reverte o lote inteiro.

Na grade, o arraste horizontal e o mês passam só o novo dia ao banco.
A hora salva mantém a precisão de milissegundos. Em 09/03/2036, no fuso
America/New_York, o relógio salta das 2h para as 3h. Uma tarefa para
2h30 aparece às 3h30. Ao sair desse domingo, o primeiro ajuste já gravava
02h30 na segunda-feira, mas o marcador mostrava 03h30. Agora a caixa e a
posição do horário anunciado coincidem com a gravação nos dois sentidos.
Confirmei o prazo, a duração, a ordem, a série, os lembretes absoluto e
relativo, Desfazer e Refazer. Soltar fora da grade não altera o histórico.

A leitura acessível da prévia estava em inglês e usava identificadores.
Dois testes novos conferem as instruções, a hora, o movimento dentro do
dia e o destino final em português e inglês. Medi que Enter 27 ms após
soltar gerou um clique de teclado interceptado pela biblioteca de arraste.
Aos 165 ms, chegou à tarefa. O atalho abre a tarefa diretamente.

Na revisão, sete casos extras detectaram riscos ao trocar de projeto e
semana durante o gesto ou ao receber outra alteração durante a gravação.
Um link para outro projeto, com o mouse pressionado, fez a tarefa anterior
passar de 9h para 10h15. Mudar de contexto passou a cancelar o gesto.
A validação protege projeto, conclusão, expressão, data, horário, regra
e modo de repetição. O conflito chega à janela de origem e a alteração
mais nova pode ser desfeita normalmente.

A nova guarda expôs um problema na importação de uma data exata
posterior ao fim interpretado a partir de texto relativo. Nos cinco
fusos o lote inteiro era recusado. Com o ajuste entram as quatro
tarefas do ensaio. As duas incompatíveis mantêm dia e hora, com o
aviso de regra não reconhecida. A regra compatível permanece e um
Desfazer reverte as quatro. A criação compara o dia informado com a
mesma hora local usada na leitura, inclusive em cinco casos adicionais
de divergência entre dia e instante.

A mudança do início da semana por outra janela também cancelou o
gesto, depois de uma prova em que a grade trocou sob o ponteiro e o
banco aceitou a soltura. Repeti os 88 testes focados do Painel porque
as duas visões consultam o mesmo código na soltura.

Na primeira bateria local, as verificações do axe nos dois temas
esperaram pelo atributo de papel em inglês que o botão já não usa.
A árvore de acessibilidade mostrava o botão com o nome correto.
Interrompi essa rodada, conferi o nome e a instrução de teclado
nos dois temas e também repeti o teste de importação que estava em
andamento. Os três passaram antes da repetição da bateria inteira.

### Distribuição e ensaio de instalação no E144

Conferi os cinco pacotes públicos da v0.41.0. Cada ASAR referenciava
os mesmos oito binários do SQLite e cada diretório de recursos trazia
esses oito arquivos, com 17.263.272 bytes ao todo. No Linux x64 com
glibc, o aplicativo usa um deles, com 2.275.768 bytes. O novo verificador
recusou o pacote anterior por conter os oito.

Sete testes nasceram verdes como rede de proteção. Eles cobrem os
diretórios de saída e os cabeçalhos reais de ELF, PE e Mach-O para x64
e arm64. Não executam código de outra arquitetura. O oitavo falhou ao
trocar um bit do último byte do módulo em memória. Preservar o tamanho
e o cabeçalho bastava para passar. Depois de comparar com o SHA-256 do
ASAR, as oito provas passaram. A versão da biblioteca de leitura já
estava no arquivo de dependências fixadas.

O primeiro empacotamento experimental deixou apenas um módulo, mas
acrescentou 585 arquivos ao ASAR. O empacotador tratou separadamente
a lista de inclusões geral e a exclusão por plataforma. Para a segunda
lista incluiu tudo antes de aplicar a exclusão. A verificação de raízes
reprovou o pacote por conter, entre outros, código-fonte, documentação
e relatórios de teste. Esse pacote ficou restrito ao ensaio local.

Agrupei as inclusões e a exclusão na mesma lista para cada destino.
Nas seis combinações de sistema e arquitetura, apliquei os filtros da
biblioteca a quatro entradas do programa, seis arquivos do projeto
que não devem ir no pacote e os oito módulos. Antes passavam os seis
arquivos extras. Depois passaram as quatro entradas e só o SQLite do
destino. O gancho exige as três raízes previstas e os pontos de entrada
do programa. O AppImage e o Debian voltaram de 10.660 para 10.075
entradas internas cada. A redução nos módulos do Linux foi de
14.987.504 bytes antes da compressão.

Na revisão do ensaio de atualização, o CSV sintético deixou vazias as
duas tabelas de etiquetas e vínculos. A exigência de conteúdo reprovou
essa amostra. O JSON sintético importado pelo executável produziu um
projeto, duas seções, sete tarefas, duas etiquetas, dois vínculos e um
comentário. A prova confere as relações e a versão em execução antes
de comparar os seis conjuntos de registros exportados.

Na simulação da sequência de cinco chamadas no Windows, 11 variações
com erro foram recusadas. Elas cobrem plataforma, hospedagem, pasta
existente, dois resumos incorretos, erro do instalador, pacote antigo,
alteração na tarefa, tabelas vazias, vínculo alterado e versão antiga
em execução. O [resultado da fase](#resultado-da-fase) registra os três
ensaios reais da U15, incluindo o do instalador da tag.

### Tamanhos de janela, escalas e fontes no E145

Em 600 × 480, o botão da Entrada vazia começava em y = 455.
De seus 32 px de altura, 25 ficavam visíveis à primeira vista. Com
foco, o navegador rolou a lista em 7 px, mostrou o botão inteiro e
Enter abriu o Q. Mantive a posição do botão e testei a rolagem com três
famílias e nas quatro escalas emuladas.

Em 15/12/2026 a janela real da v0.38.0 local com escala de
125% abriu em 1.152 × 692. A chamada de Playwright para fixar a área
em 751 × 480 reduziu o divisor de pixels de 1,25 para 1. A imagem de
uma linha com 310,2 × 26 saiu com 311 × 26. Usando o protocolo de
depuração para fixar as dimensões com a escala pedida, a mesma amostra
saiu com 389 × 33. O Chromium confirmou a fonte Noto Sans Regular nos
dois ensaios. A prova confere a escala declarada e as dimensões
do PNG em pixels. O recorte é obtido em memória. A nitidez em um
monitor físico continua na verificação manual.

Em 16/12/2026, o pacote da v0.40.0 foi a primeira referência da
matriz completa. Em memória, o botão da Entrada vazia recebeu o foco
e apareceu inteiro. Enter abriu o Q e Esc devolveu o foco nas 144
combinações de tema, tamanho, escala e fonte. O Chromium usou as
fontes solicitadas. Nas 48 combinações por projeto com a fonte
do sistema, Lista, Tabela e Painel passaram. A prova do Calendário
parou no primeiro tamanho nos dois temas pela altura da semana,
já registrada no E142.

Na v0.41.0 empacotada em 16/12/2026, as 336 combinações passaram
na sondagem em memória. Usei a mesma matriz que falhou na grade
anterior. A Entrada e a Adição rápida somaram 144. Os quatro projetos
somaram 192. O Chromium registrou Noto Sans, Liberation Sans e DejaVu
Sans para as amostras de texto da Entrada, nos dois temas. Na
segunda passagem, a fonte do texto inserido na Adição rápida também
coincidiu com a amostra da Entrada em 1.440 nas quatro escalas.
A data do projeto ficou fixa no relógio local da janela para não
depender de uma virada de semana durante a importação. Repeti as 48
combinações do Calendário com o relógio da janela em dezembro de 2037
no fuso Pacific/Kiritimati. Todas passaram.

### Revisão da matriz do E145

A prova da Entrada e do Q confere seis tamanhos em dois temas com
três famílias. A dos projetos usa a fonte do sistema. A escala é de
100%, 125%, 150% ou 200%, emulada no Chromium. A janela declara a
largura e a escala esperadas. Na Entrada em cada combinação, um recorte
de 128 × 32 em CSS resultou respectivamente em 128 × 32, 160 × 40,
192 × 48 e 256 × 64 pixels. Em 1.440 px, conferi a fonte que desenha o
parágrafo e o título preenchido. O relatório registra a fonte usada
pelo Chromium mesmo se faltar a família solicitada.

A revisão encontrou duas aprovações indevidas. Fixei o tema claro no
perfil de teste com o escuro solicitado. Os quatro projetos passavam
pela geometria. Com a verificação do tema aplicado, os quatro
reprovaram. Retirei o tema forçado e os 14 cenários passaram.
O ensaio de memória aprovava um perfil com 200 tarefas porque as 200
linhas montadas eram as esperadas. A nova verificação da base reprovou
o perfil curto. Só depois da leitura de memória, a API confirma 10 mil
tarefas na base e 4 mil na Entrada. Repeti a comparação dos pacotes
públicos com as duas verificações. O comando de memória é opcional e
separado dos dois testes de desempenho do CI.

### Contraprova nas versões publicadas

A primeira tentativa de comparar os binários locais por nome de arquivo
mostrou uma diferença de origem. O pacote identificado como v0.37.0 na
pasta de saída já continha as alterações da Entrada do E137. Os testes
de uma etapa empacotam com o número da versão anterior até o preparo.
Descartei as medidas dessa rodada. Em cada preparo, as medidas locais de
`linux-unpacked` foram tomadas enquanto a versão a publicar estava lá.

Para a segunda rodada, obtive os pacotes Debian das releases. Exigi
tamanho e SHA-256 conforme a API do GitHub, o mesmo SHA-256 nos arquivos
de `docs/` e a versão do pacote em execução. Rodei a matriz do E145 com
um novo perfil sintético equivalente em cada combinação de projeto e tema.
Cada cenário termina na primeira divergência. A contagem é de cenários
completos entre 14. As combinações não executadas ficaram de fora.

Na v0.37.0 os 14 falharam em 600 × 480 a 100%. Na Entrada clara, a
altura da linha era 19,5 em vez de 21. No tema escuro, a cor do texto
tinha 176 em cada canal, em vez de 204. A Lista ainda mostrava Agendar.
No Painel, a ação de menu não apareceu com o foco no cartão. A Tabela
não atingiu o mínimo de 640 e, no Calendário, a fração visível da área
de horas ficou em 59,8%.

A v0.38.0 e a v0.39.0 completaram os seis cenários da Entrada e do Q
e os dois de Lista. Na v0.40.0 passaram também Painel e Tabela. Os dois
do Calendário ainda pararam pela área de horas. A matriz mede esses
controles e regiões específicos. A seleção e a proteção dos rascunhos
da v0.39.0 têm provas separadas nos E138, E139 e E139b. A v0.41.0
completou os 14 cenários, inclusive as 48 combinações da semana. Em
600 × 480 a área de horas ficou inteira na janela, nos dois temas.

| Versão | Início do SHA-256 do Debian | Cenários completos |
|---|---|---:|
| v0.37.0 | `cb8f14c6b8a7` | 0/14 |
| v0.38.0 | `18ec29ec3f08` | 8/14 |
| v0.39.0 | `90feed7bd2fc` | 8/14 |
| v0.40.0 | `4f973a7e804f` | 12/14 |
| v0.41.0 | `ed4cdf279aa3` | 14/14 |
| v0.42.0 | `283f1039d7d4` | 14/14 |

### Abertura, memória e pacotes da fase

Medi cinco aberturas por versão em `linux-unpacked` na mesma tela
virtual, com um perfil novo a cada vez. O arquivo sintético tem 10 mil
tarefas, 4 mil na Entrada, e usa 17/12/2026 como base. O cronômetro
inclui o clique de Hoje para a Entrada e termina na primeira tarefa
visível. A leitura de memória vem 1,5 s depois, em `smaps_rollup` dos
processos informados pelo Electron. PSS reparte as páginas compartilhadas entre
os processos. RSS inclui a página em cada processo. Medianas em ms e
MiB. As variações incluem o efeito de cache e da carga da máquina.

| Versão | Abertura (ms) | PSS total | RSS total | PSS da janela | Processos | Linhas no DOM |
|---|---:|---:|---:|---:|---:|---:|
| v0.38.0 | 937 | 441,1 | 739,6 | 203,9 | 4 | 200 |
| v0.39.0 | 945 | 440,4 | 735,4 | 200,4 | 4 | 200 |
| v0.40.0 | 971 | 436,4 | 734,4 | 200,0 | 4 | 200 |
| v0.41.0 | 944 | 441,8 | 734,4 | 199,5 | 4 | 200 |
| v0.42.0 | 995 | 436,3 | 736,5 | 199,6 | 4 | 200 |

Para comparar também a versão inicial, repeti as cinco aberturas de
cada pacote Debian publicado. Conferi o SHA-256 antes de executar
o conteúdo em ambiente isolado, sem rede. O sistema
de arquivos da máquina ficou em modo de leitura, com um volume em
memória para a aplicação e os perfis sintéticos. Usei o mesmo conteúdo,
a mesma tela virtual e o mesmo intervalo de 1,5 s. Em todas as amostras,
quatro processos e 200 linhas no DOM. Medianas por coluna.

| Debian público | Abertura (ms) | PSS total (MiB) | RSS total (MiB) | PSS da janela (MiB) |
|---|---:|---:|---:|---:|
| v0.37.0 | 928 | 439,9 | 728,3 | 202,6 |
| v0.38.0 | 927 | 440,2 | 727,9 | 202,4 |
| v0.39.0 | 929 | 439,0 | 727,5 | 201,1 |
| v0.40.0 | 929 | 441,7 | 730,0 | 205,0 |
| v0.41.0 | 952 | 441,7 | 729,7 | 203,8 |
| v0.42.0 | 933 | 436,2 | 724,8 | 200,7 |

Pacotes públicos em MiB. Os números correspondem aos anexos das
releases, inclusive na linha anterior ao início desta fase.

| Versão | AppImage | Debian | Windows | macOS DMG | macOS ZIP |
|---|---:|---:|---:|---:|---:|
| v0.37.0 | 141,30 | 112,64 | 131,22 | 135,95 | 131,84 |
| v0.38.0 | 141,30 | 112,61 | 131,22 | 135,96 | 131,84 |
| v0.39.0 | 141,30 | 112,62 | 131,23 | 135,98 | 131,84 |
| v0.40.0 | 141,31 | 112,62 | 131,23 | 135,98 | 131,85 |
| v0.41.0 | 141,32 | 112,63 | 131,24 | 135,99 | 131,85 |
| v0.42.0 | 134,00 | 106,77 | 125,62 | 128,59 | 124,72 |

Da v0.41.0 para a v0.42.0, os cinco arquivos ficaram entre 5,62 e 7,40 MiB
menores. Em conjunto, a diferença foi de 33,32 MiB.

## Resultado da fase

A tabela usa a última bateria do código de cada tag. Os testes de
unidade e banco somam os cinco fusos. Na v0.42.0 também passaram os
oito testes de empacotamento. Os cinco PRs de versão passaram nas
quatro verificações do CI. Os Builds da main e das tags passaram em
Linux, Windows e macOS. Após cada publicação, baixei e conferi os
11 arquivos contra a lista de SHA-256, a própria lista e os manifestos
de atualização.

| Versão e notas | PR | Merge | Unidade e banco | E2E | Desempenho | SHA-256 |
|---|---:|---|---:|---:|---:|---|
| [v0.38.0](release-notes-v0.38.0.md) | #46 | `916940c` | 5.860 | 534 | 2 | [11/11](SHA256SUMS-v0.38.0.txt) |
| [v0.39.0](release-notes-v0.39.0.md) | #47 | `408aa05` | 5.885 | 608 | 2 | [11/11](SHA256SUMS-v0.39.0.txt) |
| [v0.40.0](release-notes-v0.40.0.md) | #48 | `ffddbc4` | 5.890 | 657 | 2 | [11/11](SHA256SUMS-v0.40.0.txt) |
| [v0.41.0](release-notes-v0.41.0.md) | #49 | `e73ee9a` | 5.960 | 695 | 2 | [11/11](SHA256SUMS-v0.41.0.txt) |
| [v0.42.0](release-notes-v0.42.0.md) | #50 | `5bae4d9` | 5.960 | 709 | 2 | [11/11](SHA256SUMS-v0.42.0.txt) |

O Debian público passou de 0 dos 14 cenários completos na v0.37.0
para 14 nas duas últimas versões. Na v0.42.0 foram 144 combinações
de Entrada e Adição rápida e 192 de Lista, Painel, Tabela e Calendário.
Com 10 mil tarefas, a mediana de abertura foi de 928 ms na v0.37.0
e 933 ms na v0.42.0. O PSS total passou de 439,9 para 436,2 MiB.
Essas diferenças pequenas em cinco amostras por versão não permitem
concluir que a abertura ficou mais rápida ou mais lenta.

Na v0.42.0, cada pacote traz um único módulo SQLite. O módulo ocupa
2.275.768 bytes no Linux x64, 2.021.888 no Windows x64 e 2.002.976
no macOS arm64. Conferi as raízes, a versão e a arquitetura nos cinco
pacotes.

A atualização silenciosa da U15 passou no CI da branch, no CI do
PR e no Build da tag. Nas três instalações, a atualização da v0.41.0
para a v0.42.0 substituiu o ASAR. A nova versão exportou os mesmos
registros de projetos, seções, tarefas, etiquetas, vínculos e comentários.
A [matriz manual em sistemas reais](manual-test-matrix.md) (M7),
a assinatura e a notarização (M8),
a revisão da conta (M10) e as proteções do GitHub continuam com o
mantenedor. As medidas da D4 se limitam aos estados observados.

## Todolist

- [x] **D4** — Referência e linha de base
- [x] **E136** — Dicas de comandos e atalhos
- [x] **E137** — Ações da lista, menus e acabamento da navegação
- [x] **E137b** — Espera do desbloqueio no reenvio de comentário
- [x] **E137c** — Sem animação no primeiro quadro com movimento reduzido
- [x] **Preparo da v0.38.0**
- [x] **R38** — Publicação e conferência
- [x] **E138** — Criação, edição e formatação
- [x] **E139** — Detalhes e continuidade da edição
- [x] **Preparo da v0.39.0**
- [x] **E139b** — Visibilidade do cursor e foco após salvar no painel
- [x] **R39** — Publicação e conferência
- [x] **E140** — Tabela e propriedades das tarefas
- [x] **E141** — Cartões, grupos e rolagem no Painel
- [x] **Preparo da v0.40.0**
- [x] **E141b** — Conferir a linha salva e abrir o menu com a janela estável
- [x] **R40** — Publicação e conferência
- [x] **E142** — Grade, horários e duração
- [x] **E143** — Datas, recorrência, lembretes e reagendamento
- [x] **Preparo da v0.41.0**
- [x] **R41** — Publicação e conferência
- [x] **E144** — Distribuição e instalação
- [x] **E145** — Conferência visual e desempenho
- [x] **Preparo da v0.42.0**
- [x] **Ensaio no Windows** — Instalação da v0.41.0 e atualização para a v0.42.0 no CI e na tag
- [x] **R42** — Publicação e conferência
