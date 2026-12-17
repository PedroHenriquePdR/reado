# Seletores e interações do ReaDo

As cinco versões foram publicadas em 17/12/2026. Os 55 arquivos
passaram na conferência.

- [Commits e resultados por versão](#resultado-das-publicações)
- [Comparação de abertura e memória](#conferência-dos-pacotes-debian-publicados)
- [Tamanho dos pacotes](#tamanho-dos-pacotes-publicados)
- [Todolist](#todolist)

## Escopo

O trabalho da v0.43.0 à v0.47.0 seguiu o [PLANO](PLANO.md),
as [regras da continuação](PLANO-CONTINUACAO.md), os contratos da
[paridade](PLANO-PARIDADE.md), o [refinamento](PLANO-REFINAMENTO.md) e
as provas de [fidelidade](PLANO-FIDELIDADE.md). As datas deste documento
usam o horário de Brasília.

### Decisões de 16/12/2026

- **U17.** Começar pela v0.43.0 e seguir até a v0.47.0. Para as cinco
  versões e o PR dos checksums, o mantenedor confirmou “Sim, autorizo
  os envios, merges e publicações até a v0.47.0”. Exigir a bateria,
  o CI e os Builds da tag e da main, conforme a fase anterior.
- **U18.** Para medir o mês no original, foi autorizada a troca de um
  projeto em Lista para Calendário, a escolha de Mês e a restauração de
  Semana e Lista. Conferir as duas opções na mesma sessão. Se falhar a
  restauração, priorizá-la e avisar após duas tentativas. Nenhuma edição
  de tarefas, confirmação de formulários ou soltura no original.
- **U19.** Apenas nos ensaios de atualização da v0.46.0 para a v0.47.0
  no Windows descartável do GitHub, o instalador pode substituir
  `%RUNNER_TEMP%\reado-e144\app`, usar e limpar `%TEMP%\…\old-install`
  e atualizar o atalho do menu Iniciar e o cache
  `%LOCALAPPDATA%\rea-todoist-updater` desse ambiente.

### Decisões de 17/12/2026

- **U20.** O mantenedor autorizou o teste do esquema 999 a liberar
  seu próprio perfil com `closeApp` no E155. Autorizou também remover
  os 39 perfis sintéticos identificados nesta execução e, ao final,
  a pasta de registros e configurações temporárias da fase. Preservar
  os destinos dos links, os perfis anteriores e os pacotes locais.
- **U21.** Na conferência final, o mantenedor autorizou remover
  apenas as 120 pastas temporárias do teste de prévia de anexos do
  E60 identificadas nesta fase. Preservar as pastas anteriores, a
  pasta compartilhada de colagens e os pacotes locais.

### Método

1. Medir no MCP REA e nas [sondas](../scripts/sondas/README.md) com
   cópia nova e tela virtual. As capturas da referência são privadas
   e efêmeras. Registrar estrutura e números. Sem copiar código, textos
   extensos ou ativos. Conferir o ReaDo com dados sintéticos.
2. Trabalhar na branch da versão no clone principal. Um escritor,
   revisão independente só de leitura. A prova vermelha roda com os
   testes novos contra o executável empacotado anterior à etapa ou em
   cópia isolada. Nunca reverter o código em uso para provocar falhas.
   Distinguir redes de proteção e contraprovas. Reconferir os achados.
3. Cada E inclui CHANGELOG, Progresso e esta lista. Marcar após a prova.
   Exigir tipos, testes de pacote, unidade e banco nos cinco fusos,
   catálogos, auditoria offline, pacote Linux, E2E e desempenho em cada E
   e preparo. Usar a tela virtual também nas capturas. Valem as regras
   de falhas intermitentes, parada e privacidade da continuação. C8 vale
   para commits exclusivos de documentação.
4. Cada R segue R22, C9 e o envio sequencial do R34. Conferir as quatro
   verificações do commit da versão, o merge, a tag anotada, os Builds
   nos três sistemas, os pacotes, manifestos e mapas. Simular e repetir a
   transferência. Comparar os 12 anexos e as notas antes de publicar.
   Baixar os arquivos públicos e comparar a lista, os 11 SHA-256 e os
   links do README. Registrar no commit de checksums da próxima branch.
   Ao fim, PR de documentação, merge e verificação do Build da main.

## D5 — Referência e linha de base

A main local e a remota estavam em `a9e8fa4`, sem alterações nem PRs
abertos. Último Build aprovado. A tag anotada da v0.42.0 aponta para
`5bae4d9`. A diferença até a main se limita à documentação. Node
22.23.4 e npm 10.9.9. O aplicativo da referência tem o mesmo ASAR da D4
(SHA-256 iniciado em `02a9c94340f5`, inventário `55ac1b9e0333`).

O MCP REA 7.0.0 identificou uma página na porta local. A conexão
ofereceu 274 operações. A leitura do pacote web `916be84f4d7d` cobriu
um script observado após a conexão, com seis limitações e duas lacunas.
A cobertura do aplicativo é parcial. Cada inspeção abaixo tem sete
limitações e uma lacuna. São prefixos de registros de evidência. As
interações foram feitas pelas sondas. Os estilos e medições de caixas
vieram do Chromium. Na cópia, abri formulários e cancelei sem salvar.
As entradas digitadas usaram apenas horários e uma data de ensaio.

| Estado | DOM | Acessibilidade | Registro |
|---|---:|---:|---|
| Q vazio | 1.352 | 970 | `22f8f5517778` |
| Q com ação de data | 1.380 | 986 | `550954d2e029` |
| Data aberta | 2.363 | 2.140 | `549754b0cdd8` |
| Hora aberta | 2.395 | 2.179 | `0163095a8824` |
| Hora com término | 2.435 | 2.218 | `29319f9b1d94` |
| Data vazia na Entrada | 1.714 | 1.549 | `e61359902f11` |
| Data em uma linha | 2.276 | 2.119 | `f17cf0d72d8d` |
| Repetir | 2.420 | 649 | `ce35b5bb06ff` |
| Recorrência personalizada | 2.448 | 1.878 | `716bf263e171` |
| Lembrete com hora marcada | 1.452 | 1.013 | `f80900cdc093` |
| Lembrete antes da tarefa | 1.440 | 995 | `394cc6ae075d` |
| Mostrar | 1.525 | 1.236 | `27bf93723699` |

Bateria da linha de base em 16/12/2026, na v0.42.0, sem repetição. 5.960 testes de unidade e banco nos cinco fusos, 709 de 709 E2E e 2 de 2 de desempenho. Tipos, traduções, auditoria offline e pacote Linux aprovados. Com 10 mil tarefas, inicialização em 968 ms e busca em 6 ms. Quadro com 2 mil cartões em 56 ms. As oito verificações de empacotamento também passaram.

### Data, hora e duração

Em 1.440 × 900, com hoje selecionado no Q, as duas caixas de data
começaram em x = 567, y = 198 com 252 de largura. A do original mediu
555 de altura. No ReaDo v0.42.0, 525. Em 600 × 480 foram 448 e 416.
O campo inicial coincide em 230 × 32 com fonte 14. A faixa de cada
sugestão tem 32 de altura. A referência mostrou ícones de 24, texto
13/24 com peso 500 e 235 de largura útil. O ReaDo usa 20, peso 400 e
250. O título de mês tem peso 700 e os dias da semana usam 10/24.
No ReaDo eram 600 e 12/16.

Na referência, o dia tem alvo de 28 de altura, círculo de 24 e passo
de 32. A área dos meses mediu 180. Rolar 255 px moveu só o calendário.
A primeira grade observada começava em 16/12 e terminava no dia 31.
A seguinte tinha os 31 dias de janeiro. O ReaDo mostrava 42 dias de
uma grade fixa sem rolagem própria. Decisão local de manter acessíveis
as datas do passado e a navegação pelas setas e Page Up e Page Down.

Uma segunda medição no Q (`1031d9b4da22`, 2.363 e 2.140 nós) confirmou
que, com hoje selecionado na quarta, o atalho para mais tarde na semana
apontava para sexta. A Data vazia na Entrada tem quatro atalhos, largura
útil de 250, altura de 525 e botões de 226 na base. Com cinco atalhos,
Hora e Repetir mediram 211 × 32, com intervalo de 12. No original,
Hora abre uma caixa de 306 × 159, raio 12, margens internas de 12,
rótulos de peso 600 e dois campos com altura de 32, texto 14/21.
A primeira lista abriu com 96 horários de 15 em 15 minutos a partir
das 22h30, em medição feita entre 22h15 e 22h30. A segunda abriu com
50 opções, de nenhuma duração até 23h30. Cada lista mediu 170 × 250.
Em 600 × 480 uma delas começou em y = −29. O ReaDo deve manter
as opções acessíveis mesmo nessa largura.

Sem lista aberta, Tab percorreu hora, duração, Salvar e Cancelar.
Cancelar voltou a Hora. Esc na edição voltou ao botão de data.
Com 09:07 preenchido, surgiu uma linha de fuso e a altura passou
a 216. No ReaDo o fuso permanece informativo e a hora flutuante (U1 e U6).
Ao aceitar uma duração e um início, surgiram dois campos de 76,6 × 32
na primeira linha. O início 23h45 com 45 minutos indicou 00h30. A lista
de término tinha 49 opções. Digitar 00h45 e sair da lista com Tab
recalculou a duração para 1h. O mesmo horário de início e fim voltou
ao estado sem duração. Esc com a lista aberta voltou à ação de data.
O Q da v0.42.0 tinha um campo de hora nativo e nenhum de duração.
Nos Detalhes, a duração era salva separadamente no momento da escolha.

### Repetição, lembretes e Mostrar

Repetir abriu seis ações em 282 × 206, linhas de 32 e texto 14/21.
O editor personalizado abriu em 480 × 403 e em janela de 600 × 480
ficou em 480 × 355. Cabeçalho de 48, título 16/23 com peso 600,
conteúdo com recuo de 16 e botões de 32 no rodapé. Lembretes abriu
em 284 × 292, com título 13/21 de peso 700, duas abas em 258 × 58,
campo de 32 e explicação em 12/20. Antes da tarefa sem horário,
284 × 215. Só as operações locais de lembrete entram no escopo.
A opção de urgência da referência não foi acionada.

Em Hoje, Mostrar mediu 302 × 504 na configuração observada. A altura
depende da quantidade de opções. A área dos quatro modos mediu
280 × 58. Os seletores de grupo e ordem mediram 160 × 28 com linhas
de 32, texto 13/20 e raio 6. Uma lista de nove opções mediu 158 × 280,
com rolagem interna. Esc voltou ao controle. Nenhum valor foi alterado.

## Entregas e interfaces

| Versão | Etapas | Verificação principal |
|---|---|---|
| v0.43.0 | E146, E147 | Seletor de datas, hora, duração, repetição e lembretes nos fluxos de criação e edição |
| v0.44.0 | E148, E149 | Mostrar, agrupamento, ordem, filtros, destinos, etiquetas, prioridades e submenus |
| v0.45.0 | E150, E151 | Calendário mensal, passagem entre mês e semana, Em breve, dias cheios, prévias e limites de datas |
| v0.46.0 | E152, E153, E153b | Concluídas, atividade e arquivo, comentários, anexos, modelos, configurações e estados vazios |
| v0.47.0 | E154, E155 | Comparação de capturas, fontes e movimento, atalhos, bandeja, janelas, volume e atualização no Windows |

- **E146.** Manter `DueDatePicker` e `DueChange`. Isolar `MonthScroller`,
  `TimeEditor` e `SuggestionField`. Provar Tab, Esc, clique fora, rolagem,
  hora livre, duração, troca de mês, foco, validação, conflito de edição
  e Desfazer. Preservar duração em dias, limites da série, data implícita
  e recorrência. Prazo e reagendamento em lote mudam só o dia.
- **E147.** Partir de `RecurrenceEditor` e `ReminderPicker`. Conferir a
  prévia, as formas personalizadas existentes, o fim da série e
  lembretes por data ou antecedência. Preservar a entrada por texto e
  o descarte do rascunho. Catálogos nos dois idiomas e provas no banco.
- **E148 e E149.** Um `ChoiceField` com estados de foco e teclado onde a
  medição mostrar listas personalizadas. Preservar os valores e a ordem
  persistida em `ViewOptionsButton`. Conferir menus nas bordas da tela,
  teclado, projetos homônimos, seções recolhidas e ações em lote.
- **E150 e E151.** Medir o mês com U18. Provar no ReaDo cliques e gestos
  com rolagem, cancelamento, prévia e gravação. Incluir anos bissextos,
  dias com muitas tarefas, recorrência e virada de ano nos cinco fusos.
- **E152 e E153.** Medir as telas secundárias. Verificar as listas vazias
  e longas, filtros, confirmações, foco e rolagem. Conferir o fluxo
  completo de comentários, visualização local, avisos e erros sem
  chamadas externas automáticas.
- **E154 e E155.** Comparar recortes em memória, cores e formas, além
  das caixas. Verificar fontes efetivas e transições nos dois temas,
  movimento reduzido, atalhos, janela global e restauração. Repetir
  a bateria com 10 mil tarefas e medir uma base maior. Conferir
  instalação e atualização com U19. M7 em máquinas reais, M8, M10 e
  as proteções do GitHub continuam com o mantenedor.

## E146 — Datas e duração

Os primeiros 13 cenários no executável da v0.42.0 falharam. A altura era
525 em vez de 555, faltavam a ação de hora e o editor de duração e a
grade tinha 42 dias fixos. As provas de duração e colagem no Vitest
falharam nos cinco fusos. A nova bateria cobre 22 cenários de interface
a mais. A revisão independente levou a contraprovas sobre horário de verão,
mudança de duração em outra janela, prazos, foco após rolar um ano, fim
da série, troca de idioma e datas legadas. Conferi também o início da
semana no domingo e a navegação até dezembro de 9999.

Em 1.440 × 900, a caixa de cinco atalhos ficou em x = 567, y = 198,
252 × 555. Com quatro atalhos, 252 × 525. Os meses ocupam 180 e os botões
211 × 32. No ensaio de Hora, a caixa abriu em x = 532, y = 702, um pixel
à esquerda da referência. As alturas de 159 e 216 e a largura de 306
coincidiram. Cada campo do par de horários mediu 76,6 × 32.

Em 600 × 480, a caixa de data passou de 416 para 448 de altura.
Com a edição de hora ao lado, ficaram em x = 30, y = 24, 252 × 448
e x = 286, y = 256, 306 × 216. O ReaDo mantém os dias clicáveis quando
a caixa de hora se abriria sobre eles, para conservar o fluxo do E132.
O campo de data encolhe na janela compacta para o aviso de fim da
série caber. O ReaDo preserva o acesso a datas passadas, a hora
flutuante e o fuso informativo. A janela global compacta mantém a entrada
por texto e será verificada no E154.

## E147 — Repetição e lembretes

Conferi o menu de repetição, o editor, a escolha da unidade e o aviso
em uma cópia do Todoist na tela virtual. No MCP REA 7 as leituras
`1df66eb68e1a`, `c724225d8990` e `651a21b95195` contaram 2.420/649,
2.448/1.878 e 2.483/1.911 nós do DOM e de acessibilidade. Lembrete,
digitação e antecedência deram 1.450/1.013, 1.447/1.013 e 1.438/995
em `9a1ab6465630`, `bc9cdecc45da` e `3ce9482f069c`. Cada leitura
indicou sete limitações e uma lacuna. Nada foi confirmado na conta.
Apaguei os dados temporários das sondas.

No ReaDo, Repetir abria direto o editor de 330 × 387,5. Agora o menu
mede 282 × 206. O editor abre em x = 480 e y = 117, com 480 × 403
e grupos em y = 65, 160 e 237. Em 600 × 480, mede 480 × 355. O par de
campos em y = 189 tem 32 de altura e 60 e 65 de largura. A medida do
segundo na referência foi 65,3. A unidade Hora do ReaDo acrescenta
uma opção à lista, de 172 para 204 de altura. Mantive a prévia,
os limites por contagem e o aviso quando o fim exato de uma regra
importada impede a edição simples.

No Q a ação só inseria uma exclamação. A caixa passou a coincidir com
as duas medidas da linha de base para Lembretes. Em 284 × 292, as abas
começam em x = 13, y = 46, com 126,5 × 54 cada. O campo de 258 × 32
começa em y = 116 e o texto auxiliar em y = 160. A prévia local ocupa
o espaço de urgência do serviço externo. O rodapé começa em y = 246.
Os botões começam em x = 125,3, contra 123,3 na referência. Noto Sans,
Liberation Sans e DejaVu Sans conservaram as alturas. As larguras dos
rótulos variam com a fonte disponível.

Foram 60 execuções novas nos cinco fusos e 28 cenários de interface.
As falhas iniciais incluíram a ausência dos menus, perda de lembretes
na colagem e avisos que voltavam a disparar após Desfazer e Refazer.
A revisão independente também encontrou uma semana alternada no lugar
do intervalo de dois dias úteis, perda do dia 31, da regra de origem
ao salvar sem mudanças e dos limites de séries longas importadas.
As provas cobrem estes casos, a concordância dos ordinais, a segunda
hora repetida no relógio e a lacuna na mudança de horário.

Na primeira bateria interrompi a execução durante o E12 após 20 E2E
aprovados, para incluir as últimas correções. Nenhuma asserção havia
falhado nessa rodada. As contraprovas com resposta retida verificam
foco, conflito, bloqueio de envio e recarga. Uma colagem feita 30 minutos
depois de abrir o Q mostrou que um aviso escrito na nova linha usava o
relógio de abertura. Cada expressão nova usa agora o instante da colagem,
e a herdada mantém a referência do título. O revisor reconferiu o ajuste.
A bateria registrada no Progresso começou de novo desde a verificação
de tipos.

## E148 — Mostrar e aplicar filtros

Em cópia descartável, medi com o MCP REA a janela Mostrar, uma lista de
agrupamento e a busca de etiquetas. Na referência, a ajuda tem 26 × 26
e recebe o foco inicial. Os títulos usam 13/20 com peso 600 e as opções
13/20 com peso 400. A seleção ocupa uma linha com quatro modos de
54 de altura e ícones de 24. Os campos de 160 × 28 têm passo de 32.
A lista de grupos mede 158 × 280 e a busca de duas etiquetas 256 × 127.

Com ordenação ativa, o ReaDo passou de 300 × 560 em x = 1.081, y = 48
para 302 × 504 em x = 1.130, y = 44. O grupo de modos passou de
274 × 114, com a Tabela na segunda linha, para 280 × 58, em uma só.
A chave mede 32 × 18. Em 600 × 480 obtive 302 × 430 em x = 290,
y = 44, com rolagem vertical. O alinhamento dos oito campos e da ação
de redefinir coincidiu nos dois temas com a referência. A quantidade
de opções e os textos variam com a tela e o idioma.

Os primeiros 14 cenários falharam no executável da etapa anterior.
Ao acionar os controles antigos com a gravação em espera, reproduzi
duas requisições simultâneas e a perda da última escolha. Verifiquei
também o filtro ignorado no calendário, a redefinição recusada que
indicava sucesso e a sobreposição de gravações ao trocar de projeto.
A ajuda abre os atalhos locais. Nos seletores simples, o foco permanece
no controle que anuncia a opção ativa. Mantive os filtros locais e
o contraste acessível do comando de redefinição.

### Revisão e contraprovas

Na execução empacotada, os 16 primeiros testes de Mostrar passaram.
A comparação do resultado do axe falhou porque acrescentei as medições
sem listar as três novas chaves esperadas. Cada uma devolvia zero
violações graves ou críticas. Corrigi o inventário e repeti nos dois
temas. Conservei o arquivo de fontes e escalas do E145. As provas de
Mostrar ficam em `e2e/view-options.spec.ts`.

Com notificações retidas, uma janela apagou o filtro da outra e a
compensação de uma redefinição recusada desfez uma troca de modo alheia.
A revisão levou a substituir a compensação por uma transação. O IPC
recebe só uma visão e a versão lida. O banco combina campos independentes
e rejeita edições concorrentes no mesmo campo. Uma falha simulada no
SQLite manteve modo, filtros e histórico. Testei também 1.000 chaves,
a recuperação de um modo inválido e, como rede, uma coluna de projeto
diferente do modo antigo nas preferências.

As contraprovas de teclado mostraram perda de foco após Redefinir,
dois Enter na Tabela contados como um, descarte ao clicar no modo já
ativo e só 25% do campo de etiquetas visível após reduzir a janela.
Agora é possível retirar etiquetas indisponíveis mesmo com as 100
vagas ocupadas. A verificação da opção ativa após o aviso do limite
já passou antes do ajuste e ficou como rede.

Reproduzi ainda a perda de uma nova tarefa digitada durante a mudança
para Tabela, a duplicação de pedidos ao passar por Concluídas e a
inversão da chave após descartar uma edição. O editor mantém a
visualização até fechar e a primeira escolha usa o estado exibido.
Os demais gestos usam a última resposta local da fila. Após duas
tentativas rápidas de redefinir, Desfazer continuou útil. Uma alteração
posterior também sobreviveu à segunda tentativa e ao Desfazer antigo.

O caminho Lista, Redefinir sem mudanças, Tabela também perdia o último
gesto. O pedido que não precisa gravar repassa a base da fila.
A primeira bateria parou na leitura de um genérico pelo
verificador de traduções, que também interpreta JSX nos arquivos de
TypeScript. Desambiguei a sintaxe e repeti a bateria desde o início.

Das dez provas de unidade e banco novas, nove falharam inicialmente.
A outra protegeu o modo diferente do salvo nas preferências. São 29
cenários de interface a mais na bateria desta etapa.

## E149 — Escolher o destino e as ações

O MCP REA mediu a prioridade, o projeto e as etiquetas no Q
(`18da97f5e1e3`, `273dfe9d2ef7` e `f3dd6e0e654f`), o menu de tarefa
(`cb0aea1a788c`), Mover para (`0a8f108a7e9b`) e as sugestões após #
(`e411952149d9`). Foram entre 1.425 e 1.678 nós do DOM e entre 315 e
1.142 de acessibilidade. A sondagem na cópia terminou sem confirmar
qualquer ação.

Na versão anterior, Prioridade inseria !!. Os botões de projeto e
etiqueta inseriam os marcadores no título. Com 16 projetos e 2 etiquetas,
as sugestões de projeto mediram 546 × 220 e esticaram o Q a 580 × 321.
Mover para abriu no centro em 420 × 630. Após o atalho L, um só Esc
fechou a lista e o painel. Reproduzi também a troca entre homônimos
e a perda da primeira de duas etiquetas marcadas em sequência.

Na prévia nos dois temas, a prioridade abriu com 151 × 130 e linhas
de 32. O seletor de projeto mediu 302 × 351 e o de duas etiquetas
302 × 115, com campos de 284 × 32 e fonte 14/21. O projeto atual
ocupa 36 e os outros 32. Os campos ficam centrados em relação à ação
que os abre. A posição absoluta varia conforme a personalização do Q.
No cenário medido, a prioridade começou em y = 195, com diferença de 3
para o original. A lista de # abriu em x = 447, y = 186 com 546 × 160
e linhas de 531 × 33. Conferi o reposicionamento após o fim da animação
de abertura, que na primeira tentativa deixava a lista com 527 de largura.

Mover para abre sobre o menu e o Esc recupera a opção. A referência
chegou a sair da janela ao redimensionar. O ReaDo limita a posição e
a rolagem à área disponível. A análise de acessibilidade apontou uma
lista com rolagem inacessível pelo teclado. Após dar foco à lista e
tratar as teclas, os cinco estados em cada tema passaram sem violações
graves ou críticas.

O banco recusa as mudanças interativas quando o destino é arquivado,
excluído ou transferido antes da gravação. As importações conservam o
tratamento de seções inválidas do E32.2. A verificação do limite de
etiquetas considera a união sem repetições, inclusive na edição em lote.
A recusa conserva a tarefa, as subtarefas, a lista de etiquetas e o
histórico.

### Correções da revisão e contraprovas

Na primeira rodada, 21 cenários de interface falharam antes da mudança.
A primeira seleção com o ponteiro ou as setas já ficava ligada a um ID.
A revisão mostrou que o destaque inicial ainda podia mudar sozinho. Em
duas janelas, arquivar o primeiro homônimo fazia Enter escolher o segundo.
Ao excluir uma etiqueta, Enter podia recriá-la. Agora as três listas
guardam o destaque desde a abertura, inclusive se o texto não muda.
Quando o item some, a próxima escolha exige um gesto. O editor conserva o
nome das etiquetas indisponíveis. Se o usuário as retirar, pode salvar o
texto. Mudar um vínculo ainda ativo continua causando conflito.

A escolha explícita de projeto no título usa aspas até nos nomes simples,
inclusive em Criar. Assim, outro projeto de nome mais longo criado após a
escolha não absorve palavras do título. O teste de formatação do E20a
acompanha essa mudança. A digitação livre conserva o reconhecimento de
nomes compostos do E108. Trocar de destino não altera o Markdown, o
número de referência nem as etiquetas. A seleção de etiqueta por @ ou %
acompanha o ID ao renomear e respeita a retirada do marcador. Os testes
incluem nomes com números, pontuação, sublinhados, aspas, marcadores,
expressões de hora e espaços repetidos.

Os destinos novos entram na mesma transação da tarefa ou da colagem.
Rejeitar o envio duas vezes não deixa projetos órfãos. O foco retorna ao
título. Se outro pedido já tiver criado o nome, é preciso conferir o
destino. Mover uma seção confere o projeto de origem dentro da transação.
O aviso captura a sequência depois de gravar o histórico e antes de
entregar a resposta à interface. Uma leitura antes de gravar havia
deixado o aviso sem botão. O E25b detectou o erro. O E20a também mostrou
que a busca por Tra destacava Entrada antes de Trabalho.

Antecipei do E154 a atualização dos projetos da janela global porque o
problema permitia criar um homônimo na Adição rápida. A lista na janela
de 210 começava em y = 42 e cobria o título, que terminava em 65,5. A
lista agora abre depois do campo. Com mais de 20 projetos, o teclado
alcança a última opção sem cobrir o texto. A conferência incluiu o envio
com o ID escolhido. Manter Enter depois da escolha não envia outra ação.
Esc e Shift+Tab preservam a navegação do submenu sem executar um comando
por trás dele.

A primeira bateria chegou aos 6.390 testes de unidade e banco. Interrompi
os E2E após o mesmo bloqueio de clique nos dois temas do axe. Com duas
linhas de ações, o centro do envio descia para y = 194 e a lista de
projetos continuava em 186. A prova cobriu as duas larguras.
O ReaDo mantém os 186 da referência na disposição simples. Quando a barra
quebra, a lista desce. Na janela global, com três linhas de descrição,
sobravam 29 para uma opção de 33. A lista deixa o espaço dos botões à
direita nesse caso. Ao reduzir de 1.440 × 900 para 600 × 480, a lista
de 160 encolheu para 139 e só 35% da última opção ficou à vista. Agora
ela mantém pelo menos 98% visível. Os quatro casos novos falharam antes
da correção. Os 14 testes de posicionamento, foco e acessibilidade passaram,
inclusive a verificação do axe nos dois temas.

A segunda bateria revelou uma regressão no E138. Mesmo com a tarefa
vazia, a tentativa de envio devolvia o foco ao título. Reproduzi o erro
também com apenas a prioridade escolhida. O botão conserva o foco ao
receber Enter ou Espaço enquanto estiver indisponível. Quando a tarefa
está válida e a gravação encontra um conflito, o título continua a receber
o foco para a correção. Os seis cenários ligados à mudança passaram
três vezes cada um após a correção. A revisão independente conferiu
o tratamento dos dois caminhos.

A etapa acrescenta 54 casos de unidade e banco nos cinco fusos e 55
cenários no pacote. As redes incluem a retirada de um marcador de
etiqueta, a edição concorrente de vínculos ainda ativos, a preservação
de Markdown e a recusa conjunta de entradas inválidas.

Refiz 14 cenários de Mostrar e dos seletores do E149 com o Fontconfig
sem Noto Sans, primeiro com DejaVu Sans e depois com Ubuntu como
substituta. As 28 execuções passaram.

## E150 — Mês e navegação

Medi com o MCP REA em tela virtual. Na cópia autorizada em U18, conferi
Lista, Calendário com Semana e Mês no mesmo projeto. O primeiro clique
no rótulo expirou sem alterar Lista. Validei a posição no controle.
Um erro de sintaxe numa leitura complementar levou à restauração imediata
de Semana e Lista. Para concluir as medidas no tema escuro, repeti a
sequência no mesmo projeto e na mesma sessão. Nas duas passagens conferi
as duas opções restauradas. A imagem em memória do controle Mostrar voltou
a coincidir com a inicial. Sem edições de tarefas nem solturas.

Os registros de Lista, Semana e Mês foram `3ed8d2ab5119`, `772ce4a8babf`
e `0550b3c6bbf5`. O último tinha 1.557 nós no DOM e 1.329 na árvore de
acessibilidade. Em janela estreita, `44733c14d975` tinha 1.809 e 1.496.
O grupo de períodos mediu 149,8 × 36 com botões de 32 e fonte 12/22.
O original oferecia 3 dias. A medição não ativou essa opção na conta.
No ReaDo ela usa a mesma grade horária da semana, a partir do dia
selecionado. Na semana preservei os atalhos diretos do E142.

No projeto, em 1.440 × 900, a grade do mês ocupava 900 × 758 em
x = 304, y = 201. A 600 × 480, o destaque de hoje ficava em y = 509.
A grade passou a ocupar a largura útil em y = 169. O título ficou
em x = 296, y = 135, com mês 14/21 de peso 700 e ano de peso 400.
Anterior, Hoje e Próximo ocupam 105 × 32 em x = 1.191. A ação
Sem data ocupa 120 × 32 em x = 1.304. As medidas batem nos dois temas.
A ação mantém o fluxo local para remover a data e arrastar de volta.

Os cabeçalhos passaram de 10,5 para 13/20, e o dia de 11 para 14/21.
O destaque de hoje mede 22 × 21 com raio 6. O dia 1 com o nome do mês
mediu 38 de largura, contra cerca de 40 na referência. As semanas começam
em y = 198, com alturas de 117, 95 e 47 nas janelas de 1.440 × 900,
1.040 × 768 e 600 × 480. Na menor, a roda de 280 px encaixou em 282.
As semanas saem da árvore ao deixar a tela. Provei o salto de 126 semanas
com redimensionamento e o retorno a Hoje.

Ampliei a função que já montava a grade do seletor de data. Com os
parâmetros de rolagem, a versão anterior ainda começava em 1º de março
em vez de 8 de março, sempre devolvia seis linhas e perdia as ocorrências
de 30 e 31 de dezembro de 9999. Os cinco casos falharam pelas datas ou
pelo número de semanas. Uma rolagem parcial mantém a sétima linha até
o encaixe da sexta, sem mudar o comportamento do seletor de datas.

Os primeiros cenários falharam no executável anterior. A tarefa 31 sem
data ficava inacessível. As 19 prévias de repetição apareciam de uma
vez. As setas chegavam aos anos 999 e 10000. Um arraste às 02h30 mostrava
esse horário na lacuna de verão, em vez de 03h30. A busca por link
mantinha o gesto ativo atrás da janela. Na primeira implementação, rolar
oito semanas durante o arraste desmontava a origem e perdia a prévia.
A correção preserva o retrato da tarefa até o fim do gesto. Conferi
cancelamento, soltura, persistência e Desfazer. Na prévia, a análise de
acessibilidade em Mês, Sem data, Mostrar e 3 dias não encontrou violações
graves ou críticas nos dois temas.

Uma contraprova adicional combinou as prévias com a rolagem até janeiro
de 1000 e dezembro de 9999. Ao ir para o mês vizinho, a primeira
renderização usava o deslocamento do mês anterior. A semana inteira
podia cair fora dos anos válidos e a tela falhava ao ler a data
inicial. Reproduzi o erro nos dois extremos. O deslocamento agora
pertence ao dia e período de origem. Os dois casos passaram ao mudar
de mês e voltar para Hoje, incluindo a prévia de repetição.

Na primeira integração, a proteção contra atalhos sob janelas flutuantes
bloqueou também Shift e seta durante o arraste de uma tarefa. O E143 da
semana e o novo caso equivalente no mês falharam. O calendário permite
sair do período durante o próprio gesto e cancela a soltura. A seleção
de texto no menu de data continua isolada. A busca aberta por link
também cancela o gesto.

No Build verde da main da v0.44.0, o E70 passou na repetição automática
após um ENOTEMPTY na limpeza do perfil de teste. O cenário passou três
vezes no pacote local. Para isolar a causa, usei um perfil sintético
na memória e simulei uma escrita tardia bem no meio da limpeza.
Três tentativas com a chamada síncrona falharam. Repeti as três com
a opção de tentar de novo, ainda de forma síncrona. Falharam também.
A versão assíncrona percorre de novo o mesmo perfil quando necessário,
com até três novas tentativas. As três contraprovas passaram. A opção
de manter o perfil para reabri-lo continua a impedir a limpeza.
O ensaio demonstra a condição de corrida. O log do GitHub não identifica
quem gravou por último.

A revisão independente levou a mais sete cenários. Quando o backup trazia
31 de fevereiro, Shift+G procurava a célula impossível a cada renderização
até derrubar a tela. Uma recorrente com a mesma data produzia prévias em
março. Reproduzi a projeção nos cinco fusos. Agora o calendário rejeita
a data que não corresponde ao dia local convertido de volta. O backup
permanece intacto. Corrigir a tarefa em outra janela revela o cartão
sem roubar o foco.

Com o foco na última coluna dos três dias, o botão avançava do intervalo
de 31/12 a 02/01 direto para 05 a 07/01. A nova página parte do começo
da faixa. As setas preservam a coluna esperada. O botão anterior chega
a 01/01/1000 mesmo partindo do dia 2. No mês, ao rolar quatro semanas
e usar Shift e seta para voltar à data inicial durante o arraste,
a prévia continuava ativa. A navegação cancela o gesto mesmo quando
o dia usado para calcular o início da grade não muda.

Em 480 × 360, o foco em 31/12 só deixava 5% da altura do dia à vista.
Ao repetir no ano 9999, o encaixe da rolagem desfazia a primeira
correção. Em 480 × 382, o cartão de 31/12 focado por Shift+G ficava
com 0% à vista. A altura mínima por semana passou de 40 para 47.
O limite superior considera as semanas inteiras que cabem na altura
disponível. A prova confere a posição do dia e do cartão depois do
encaixe. Os 13 cenários focados passaram. A verificação com duas
prioridades e o filtro P1 ativo nasceu verde como rede adicional.
A revisão reconferiu as correções e as asserções.

## E151 — Em breve e reagendamento

Na cópia da referência, as leituras do MCP REA da lista, do calendário,
da faixa após rolar e do retorno a Hoje foram `d610c1124e80`,
`0402fb9e45fa`, `60b1c08504c7` e `c3f4fec25cb7`. A lista tinha 1.309
nós no DOM e 1.078 na árvore de acessibilidade. A faixa troca de semana
sem deslocar a lista. Ao escolher o dia, o mês do título passa a ser o
da escolha. Reproduzi a passagem de dezembro para janeiro e o caminho
para 29 de fevereiro. Nenhuma tarefa do original foi reagendada.

Em 1.440 × 900, o controle do mês passou de 142 para 134 × 28 em
x = 445, y = 109. A navegação ocupa 105 × 32 em x = 1.144, y = 107.
Hoje passou de 55 × 30 a 53 × 32. A faixa ocupa 800 × 28 mais o divisor,
em x = 453, y = 151. O destaque do número encolheu de 25 para 23 × 20.
Reagendar mede 95 × 32. O intervalo entre dias vazios subiu de 81
para 103. O calendário de 272 × 193 em x = 445, y = 141 passou a
252 × 242 em x = 385, y = 141. Reutilizei o calendário de meses do E146.

Ao rolar, o título compacto passa de x = 805, largura 95, para x = 823,
largura 74. A referência mediu 76 em x = 822. O controle do mês ocupa
100 × 16 em x = 801, y = 31 e a navegação começa em x = 956, antes
em 1.203. O calendário abre em x = 725, y = 51, antes em x = 793.
A referência mediu 243 de altura nesse estado. O contraste dos dias
da semana em tema claro era de 3,94 para 1. Corrigi a cor compartilhada
e conferi a acessibilidade das oito combinações de estado e tema.

Na primeira prova, avançar 21 semanas ampliou a lista de 29 para 152
grupos antes da escolha. Um salto de dez anos produziu 3.682 grupos.
A nova lista mantém os dias ocupados e prepara só a vizinhança da
seleção e os dias mais próximos. Com o relógio em 29/12/9999, a versão
anterior travou. Interrompi o processo isolado desse ensaio. A correção
mostra os três dias restantes e permite escolher o último. O teste com
uma segunda janela também reproduziu a inclusão indevida de uma terceira
atrasada e o fechamento do seletor antes da resposta. As contraprovas
cobrem o conjunto de tarefas, a hora e os avisos, o fim da série, a
recusa sem gravação parcial e o histórico de Desfazer e Refazer.

Na compilação integrada, o E17 de Hoje falhou e reproduzi o erro nas
três tentativas isoladas. A prévia gráfica já tinha trocado as duas
linhas. No momento de soltar, ler a identidade do elemento sob o
ponteiro devolvia a própria tarefa, anulando o gesto. Em Em breve,
a prova nova com três tarefas também falhou. O dia continua vindo da
superfície visível. Dentro do dia, a posição vem dos retângulos de
destino antes da transformação visual. A contraprova reordena nos dois
sentidos, confere a data e a ordem do projeto e desfaz os dois gestos.
As provas de Hoje e Em breve, junto com as de Configurações, passaram
com a fonte padrão e em três repetições com DejaVu Sans.

A revisão independente levou a novas contraprovas. Com uma tarefa em
Hoje, abri um editor no dia vazio de 13/05/2027. Voltar para Hoje
desmontava o editor. Agora a lista mantém os dias com editores até o
cancelamento ou envio. Alternei entre os dois dias, rolei nos dois
sentidos e confirmei uma única gravação na data original.

Em Hoje com as concluídas visíveis, Reagendar e Adiar alteravam também
a data de uma tarefa concluída e de uma subtarefa concluída de uma
atrasada. A correção separa a posição na tela da seleção de atrasadas.
Dois ensaios verificaram cada linha concluída antes e depois.

Reproduzi cinco conflitos com uma gravação retida na ponte de IPC e uma
segunda janela. Soltar sobre Hoje com o ponteiro ou F6 e Adiar alteravam
a data escolhida na outra janela. Mudar o dia ou a ordem de uma segunda
linha ainda permitia gravar a ordem antiga. Nas cinco contraprovas o
banco recusou o pedido antigo sem mudar as tarefas nem o histórico.
A proteção também confere as linhas do dia que não precisariam de
renumeração. No banco, seis casos falharam antes da correção. A edição
de título nasceu verde. Ela continua compatível com a nova ordem e
persiste após Desfazer.

Abrir a busca por um link e fechá-la antes de soltar mantinha o arraste
ativo. A reprodução com o ponteiro falhou e passou após a correção.
O caminho por teclado com F6 passou e falhou numa cópia em memória
ao desativar o cancelamento na abertura de janelas.

Na primeira semana do ano 1000, a comparação de texto com o ano 999
impedia avançar com início no domingo ou na segunda. No fim de 9999,
o último dia vazio parava em y = 452 em vez de 112. Reagendar oferecia
três datas fora do intervalo. Os novos testes cobrem as duas bordas.
Uma tarefa com 31 de fevereiro no backup aparecia com o título do dia
3 de março e oferecia a data inválida como destino para outras tarefas.
Ela continua acessível em um grupo próprio, sem inclusão nem soltura.

Ao conferir o rótulo na própria linha, o dia 31 de fevereiro ainda
aparecia como quarta-feira. Uma data com letras no mês e no dia podia
interromper a tela. Reproduzi os dois casos no Vitest nos cinco fusos.
O rótulo agora indica Data inválida e o atalho T permite escolher um
novo dia sem substituir outras tarefas. A prova confirma a correção no
banco e a saída do grupo.

A mudança de dia desmontava o rascunho de amanhã quando o grupo virava
Hoje. Também conferi o rascunho aberto no dia que acabou. O editor
agora acompanha a data civil original. Nos dois casos o teste cruzou a
meia-noite, continuou a digitar e gravou uma tarefa na data pretendida.
As quatro contraprovas no pacote e os 90 testes de formatação passaram.

Na reconferência, se Hoje estava recolhido, amanhã herdava o
recolhimento à meia-noite, perdendo o texto. No sentido inverso, uma
lista recolhida para amanhã reaparecia aberta. Reproduzi as duas falhas
no pacote. Passei a usar a data civil para o editor, o recolhimento e
a seleção. Ao retirar só a proteção da seleção em uma cópia em memória,
a primeira linha visível ficou com índice de tabulação −1 em vez de 0.
Na contraprova, Ctrl+A selecionou só as duas linhas visíveis e, depois
de expandir o grupo, as três. Os seis cenários de data e rascunho
passaram em três repetições com DejaVu Sans.

A primeira bateria passou em 904 dos 905 E2E. O E146 de dados legados
esperava o ano 2027 na data impossível de 31 de fevereiro. A falha se
repetiu nas três execuções isoladas. Corrigi a espera pela atualização
da outra janela para exigir o rótulo exato Data inválida. Mantive a
leitura de 2027-02-31 no banco após abrir e cancelar e a conferência do
ano 9999 para a data válida. A prova passou três vezes. Incluí os dois
cenários de recolhimento na nova bateria.

## E152 — Concluídas, Relatórios e Arquivados

No original, o acesso a conclusões pela lateral abriu uma atividade
filtrada. O MCP REA leu 3.992 nós no DOM e 2.810 de acessibilidade
(`8c3d9911018f`). Medi o filtro de projeto (`294bffaffa35`) e a janela
pequena em tema escuro (`84ebf7d81e99`). Em Meus projetos
(`4cd3c5430bba`), identifiquei a opção de exibir arquivados e medi
a busca e as linhas. A opção permaneceu como estava. O ReaDo conserva
a visão de conclusões por ocorrência do E44f, inclusive após a poda da
atividade. O arquivo também contém seções e tarefas. Os filtros de conta,
pessoa e equipe não se aplicam ao perfil local.

Em Relatórios com rolagem, o título saiu de x = 487, y = 64 para
x = 484, y = 62 com fonte 26/35. Exportar passou de 90 × 26 para
105 × 32 em x = 1.276, y = 12. O filtro de projeto de 168 × 30 em
x = 455, y = 112 passou a 163 × 28 em x = 453, y = 107. A busca ocupa
285 × 331. O seletor de ações passou de 300 × 380 a 299 × 376.
O de período passou de 282 × 142 a 246 × 653. As medidas finais
coincidem com a referência. O botão de data tem 143 de largura, contra
144 no original. Mantive os intervalos locais dos últimos 7 e 30 dias.

As linhas passaram de 48 para 49 de altura e de 530 × 48 a 473 × 69
na janela de 600 × 480. Nela, Exportar mede 32 × 32 em x = 509,
y = 12. As linhas de Concluídas passaram de 736 × 48 para 800 × 49
na janela maior. Em Arquivados, de 840 × 40 para 800 × 52 e a busca
mede 800 × 32 em y = 148. Verifiquei rolagem e recuperação do foco.
Na prévia, a análise de acessibilidade cobriu seis estados em cada tema
sem violações graves ou críticas.

O executável anterior mostrou 500 de 501 ocorrências empatadas, sem
acesso à última. A consulta seguinte repetia a primeira página.
Em 04/11/2018, em São Paulo, 00h25 do dia seguinte entrou no relatório.
No fim de 9999, todos os registros sumiram. Duas respostas atrasadas
apareceram no projeto vazio e o Markdown incluiu 50 dos 111 eventos.
O texto de um comentário excluído também foi exportado. Agora o rótulo
é o mesmo da tela e o corpo de eventos legados fica fora da resposta
da consulta. Os registros antigos no banco permanecem intactos.

Em duas janelas, uma confirmação antiga continuou aberta após restaurar.
A prova no banco excluiu o item restaurado. Outra prova reteve a
resposta de exclusão e Desfazer apagou a criação posterior. A primeira
tentativa desse ensaio buscou o botão pelo texto curto. A contraprova
usou o nome acessível do aviso. A implementação verifica a data do
arquivamento e usa o passo devolvido pela própria escrita. As prévias de
interface no pacote antigo exigiram isolar as mudanças de IPC e carregar
a prévia nas duas janelas. A verificação do pacote da etapa inclui o IPC
real.

Retirei Noto Sans da seleção de fontes apenas nos processos de teste.
Com DejaVu Sans, o texto de Exportar cresceu de 55 para 63,3125. O
botão passou de 105 para 109,3125 e as provas dos dois temas falharam.
Reduzi o mínimo de espaço livre de cada lado do conteúdo de 8 para 5.
O botão voltou a 105 sem mudar a posição do ícone ou do rótulo com a
fonte original. A prova inclui três fontes e uma quarta com espaçamento
ampliado para verificar que textos maiores ainda cabem, mantendo a
borda direita em x = 1.381. Os três casos de navegação e medidas
passaram com DejaVu Sans, Ubuntu e Liberation Sans como alternativas.

Para conferir os intervalos, extraí em memória o cálculo da consulta
da tela anterior com o relógio em 1º de março de 2032. Descartei apenas
o tamanho da página ao comparar os filtros. O mês anterior devolveu
um objeto vazio em vez do intervalo de 1º a 29 de fevereiro.
O relógio retrocedendo também dividiu um dos dias em dois grupos.
A prévia corrigida passou nos seis casos desse arquivo.

Também reproduzi a exclusão de uma subtarefa que já estava ativa.
Em uma janela, pedi para excluir a tarefa principal arquivada. Em outra,
restaurei só a subtarefa. Ao confirmar na primeira, a exclusão percorreu
o vínculo que sobrara com a tarefa principal e apagou as duas.
Na prévia da nova tela, com a primeira proteção de data, a tarefa
principal continuava no mesmo arquivamento e o erro se repetiu.

A restauração agora confere o destino e a tarefa principal depois de
restaurar o conjunto todo. A subtarefa volta ao nível principal quando
não há uma tarefa principal ativa no mesmo destino. A relação com as
subtarefas que foram restauradas junto é preservada. Com um vínculo
antigo que ainda alcance uma tarefa ativa, o banco rejeita a exclusão.
Duas provas de banco falharam antes da mudança e a de vínculo válido
nasceu verde. As contraprovas conferem também Desfazer e Refazer.
As seis suítes focadas passaram nos cinco fusos com 54 casos por fuso.

A prova entre janelas usa os dois menus reais. A primeira tentativa
de voltar para a Entrada com G e I encontrou a busca com foco após a
restauração. Usei então o botão da lateral. As três repetições passaram
e mostraram a subtarefa ativa na Entrada após desfazer a exclusão.

### Revisão e provas em duas janelas

No banco, quatro testes falharam nos cinco fusos. Uma tarefa excluída
ainda tinha o selo de arquivamento e avançava o histórico na tentativa
de restaurar. Uma subtarefa excluída entrava na contagem de restauração.
Também era possível arquivar e restaurar uma seção em projeto arquivado.
Agora a escrita confere a raiz e o projeto ativo, sem alterar o histórico
se o pedido já perdeu a validade.

Sete novos cenários e os dois testes de foco ampliados falharam no
pacote anterior à correção. O aviso de arquivar uma tarefa ou seção
e o de restaurar uma seção agora usam o passo da escrita. A lista
de seções no rodapé acompanha as mudanças de outra janela e a ação
confere o arquivamento selecionado. A exclusão devolve os identificadores
realmente atingidos e preserva a atualização mais recente da tela.
Shift+F10 e Esc voltam ao botão Restaurar, inclusive após cancelar a
confirmação de exclusão. Os nove cenários passaram no novo pacote.

### Ocorrências antigas

Em quatro provas com backups sintéticos, um dia ilegível derrubou a
tela e 31 de fevereiro virou março. Na posição 50, um instante ilegível
interrompeu a renderização e um identificador de 600 caracteres bloqueou
a próxima página. A data inválida agora ganha um grupo próprio na visão
sem intervalo. O filtro por período confere o dia antes de incluí-lo.
O banco mantém o texto original. Nos casos em que a chave de ordenação
não pode voltar pelo IPC, a página usa uma referência local à linha.

A primeira solução perdia as ocorrências seguintes se a linha fosse
removida ou substituída entre consultas. As duas provas falharam nos
cinco fusos. A chave agora tem uma soma SHA-256 para detectar a troca.
A página reinicia com o mesmo projeto e o mesmo período se a referência
deixar de valer. As chaves comuns continuam a permitir o avanço mesmo
se a ocorrência tiver sido removida.

A primeira prova da recarga esperava um botão visível. Refiz a espera
pelo botão habilitado e confirmei a falha. Para testar a própria consulta,
interceptei o novo pedido antes de qualquer clique. Em uma cópia isolada
sem o reinício, houve zero pedidos em vez de um. Com o reinício, as três
repetições conferiram o filtro da Entrada e a ausência do limite antigo.
Antes desse reforço, passaram 310 testes focados e 41 de interface.

Na primeira bateria local, o E116 falhou nos cinco fusos. A prova
identificava cada evento pelo texto das notas importadas. Após Desfazer
e Refazer, a conferência agora lê o texto na conversa, distingue as
notas pelo identificador e exige a sequência de criação, exclusão e
criação em cada destino, com o título do comentário vazio na atividade.
O teste reforçado falhou com a consulta anterior em memória. Com a
nova, os 90 testes de importação de projetos passaram.

## E153 — Conversas, modelos e configurações

Com o MCP REA medi Configurações e Meus modelos, a conversa da Entrada
nas duas abas e o compositor recolhido e expandido do detalhe. Só abri
as telas e cancelei. Deixei o seletor de arquivos do original fechado.
No ReaDo, usei anexos e perfis sintéticos. O teste da prévia recusada
intercepta também a abertura externa e exige zero chamadas.

Em 1.440 × 900, a conversa passou de 580 × 828 a 580 × 836 em
x = 430, y = 32. A caixa das abas passou de 205 × 34 para 209 × 36,
o editor de 546 × 56 para 514 × 50 e o conjunto com as ações de
548 × 106 para 548 × 132. Anexar mede 32 × 32 e Comentar 89 × 32.
Em 600 × 480 o diálogo passou de 536 × 442 a 536 × 416. O detalhe da
tarefa manteve 864 × 772. A entrada recolhida mede 502 × 30, com o
botão de anexo em x = 838, antes 842. Aberta, mede 540 × 132. As
caixas coincidiram com as medidas de referência.

Configurações manteve 1.060 × 772, barra de 220, campos de 400 × 32
e versão compacta de 536 × 352. O texto dos seletores passou de 13/20
a 14/21. A compilação integrada mostrou a expectativa anterior do
E119 nos dois temas. O teste agora exige as medidas de fonte da
referência e conserva a verificação das posições e dimensões.
A biblioteca local usa a mesma moldura. Há duas colunas, com intervalo
de 16 e cartões de 67 de altura. Abaixo do limite cabe uma coluna.
A busca e a importação ficam disponíveis também na janela pequena.
Conservei os acessos diretos da barra lateral e o uso de CSV. A arte
dos estados vazios usa os ícones do ReaDo.

Nas provas vermelhas, retirei o destino ou um arquivo e alterei o
texto mantendo a mesma data de edição. A versão anterior aceitava a
gravação. A atividade da Entrada não registrava a criação e podia
copiar o texto na exclusão. Reproduzi ainda uma segunda exclusão de
modelo já removido, a prévia antiga ao mudar de tarefa e a volta dessa
prévia após restaurar o comentário em outra janela.

Retive respostas de exclusão enquanto outra janela criava uma tarefa.
Tanto para o comentário quanto para o modelo, o botão Desfazer apagou
a tarefa posterior. Conferi direto no banco pela leitura inicial do
app. O IPC agora associa o passo à escrita. Em duas janelas, testei
também a edição simultânea, a publicação sem mudança no histórico de
Desfazer, a recusa de preferências e a troca de idioma depois de
navegar. As prévias verificaram oito estados em cada tema com o axe,
sem violações graves ou críticas.

Na compilação isolada, as duas provas com uma segunda janela mostraram
que o botão Atualizar podia conservar o foco depois de uma recusa
rápida do banco, embora o texto tivesse sido preservado. Registrei o
mesmo efeito com a recusa imediata de uma publicação na Entrada.
Agora o foco volta ao campo antes de bloquear o envio válido. A resposta
tardia preserva o foco se a pessoa já começou o comentário seguinte.
Essa última prova nasceu verde. As quatro passaram em três rodadas no
conjunto da etapa, incluindo a conferência dos dois textos.

Ao compactar a janela depois da busca, o E135 mostrou que o foco
permanecia no painel. A prova da seleção direta também falhou nos dois
temas. Ao esconder a barra, se o foco estava no painel recém-escolhido,
o botão de reabrir a barra ganha o foco. A seleção continua visível.
Uma edição em andamento no conteúdo conserva o foco no campo.

### Consultas e respostas atrasadas

Em uma cópia isolada, retive uma publicação até outra janela excluir o
comentário. Depois da resposta, o comentário reapareceu. Repeti com uma
exclusão seguida de Desfazer e com uma edição seguida de outra edição.
A tarefa perdeu o comentário recuperado e mostrou a primeira versão
do texto. Em todos os casos a gravação estava correta. O problema
ficava na lista já atualizada entre o pedido e a resposta. A conversa
agora confere a lista lida ao começar o envio e repete a consulta se
outra leitura mais recente já chegou. As três provas passaram em três
rodadas.

Ao salvar um projeto como modelo, a confirmação depois de outra janela
ter atualizado a lista também criou dois botões para o mesmo modelo.
No caminho inverso, o modelo recuperado por Desfazer sumiu depois da
resposta de exclusão. Após uma escrita, a janela volta a consultar
os modelos e descarta as respostas anteriores à gravação.

### CSV de modelos

O primeiro teste do estado vazio conferia o acesso ao seletor, com
cancelamento simulado no IPC. Passei a simular apenas o resultado do
seletor de arquivos no Electron. Os testes de sucesso, cancelamento e
arquivo inválido falharam. A transação do SQLite recusou a promessa do
seletor. Embora a tela apresentasse uma falha, a leitura do banco no
mesmo instante mostrou um modelo com duas tarefas e um passo gravado.
Repetir a operação poderia criar outro modelo.

Separei a escolha do arquivo e a leitura do CSV da escrita síncrona.
O TypeScript recusou a forma anterior ao aplicar a restrição de retorno
nos pontos de registro de escrita. O passo corresponde à gravação já
confirmada. Uma prova intermediária atrasou a resposta de importação
até criar outra tarefa. Desfazer pelo aviso apagou a tarefa, confirmado
pela leitura do banco. O aviso agora verifica o passo que veio com
o modelo. Os seis testes dos modelos passaram em três rodadas,
incluindo criar, excluir, importar, cancelar, recusar o arquivo inválido
e proteger a tarefa posterior à importação.

Ao salvar um projeto como modelo, renomear o projeto em outra janela
apagava o nome digitado. Dois envios no mesmo turno fizeram dois
pedidos e Esc fechou o formulário antes da resposta. Agora o formulário
mantém a referência ao projeto e o nome inicial da abertura, bloqueia
o segundo pedido e devolve o foco ao campo quando o envio é recusado.
A criação de um modelo de projeto já arquivado também passou a ser
recusada. A prova do banco falhou antes da mudança e confirma que
Desfazer o arquivamento permite criar o modelo com a tarefa original.
Os testes de nome, envio e lista passaram três vezes cada um.
Na prévia atualizada com Ubuntu como fonte alternativa, passaram
39 casos de interface.

No clone, os cinco arquivos focados do Vitest mostraram 12 falhas por
fuso antes da implementação. Dos 37 testes de interface, 36 falharam
no pacote do E152 e a proteção do foco em uma recusa tardia já passou.
Onde o executável não tinha a biblioteca de modelos, a espera parou
no acesso à biblioteca. Os ensaios intermediários isolaram os defeitos
de gravação e a associação incorreta de Desfazer.

### Revisão independente

Na primeira compilação do E153, passaram 355 testes focados e 39 de
interface. A revisão encontrou mais nove casos.

1. Recusar a primeira de duas escolhas rápidas deixava a opção recusada
   na segunda gravação. Nas provas, isso apareceu nos dias de folga,
   na barra lateral e na Adição rápida ao incluir e reordenar. A fila
   reaplica cada operação sobre as preferências confirmadas. A ordenação
   usa como referência a ação vizinha.
2. Com a confirmação da pasta pendente, Fazer backup agora enviava um
   pedido. O teste interceptou o seletor, a gravação das preferências e
   o pedido, sem executar um backup. A primeira correção não sobreviveu
   à reabertura da tela. Dos 15 novos cenários, passaram 14. A prova
   de dias de folga também falhou ao incluir o fechamento e a reabertura.
   A fila agora pertence à janela. O processo principal confere se a
   pasta salva ainda é a que a pessoa viu. Nenhum caminho enviado pelo
   botão é usado para escrever o arquivo.
3. O editor ainda recebia texto enquanto a exclusão aguardava a resposta.
   Agora a edição fica bloqueada. Em uma recusa, tanto esse texto quanto
   o próximo comentário permanecem disponíveis.
4. O botão de excluir aceitava uma atualização de outra janela que o
   editor ainda não mostrava. Reproduzi a perda na Entrada e na tarefa.
   Agora editar e excluir usam a mesma versão que abriu o editor.
5. O limite de 15 mil caracteres aplicado ao texto anterior impedia
   reduzir ou excluir uma nota importada maior. A leitura agora devolve
   o SHA-256 calculado a partir da identidade, do destino, das datas, do
   conteúdo e dos identificadores de anexos. A validação exige a versão
   no formato esperado quando fornecida e conserva o limite do novo
   texto. As cinco provas dessa mudança falharam nos cinco fusos antes
   da correção. Após a mudança, passaram os 240 testes dos dois arquivos.
6. Após recusar a leitura e publicar um comentário, Tentar novamente
   sumia. Agora a opção permanece até uma leitura completa.
7. Dois anexos de mesmo nome e tamanho viravam um. A prévia confirmou os
   dois conteúdos diferentes após a correção. Comparar apenas o token
   permitia selecionar duas vezes o mesmo arquivo na tarefa. A versão
   final troca o token pelo mais novo para a mesma seleção e usa uma
   identificação opaca que só vale até encerrar o app. Esse valor
   não permite recuperar o caminho nem autoriza a cópia.
8. Voltar pelo histórico nativo fazia o nome do modelo sumir, inclusive
   durante o envio. O formulário protege o rascunho até o fechamento.
9. Uma tarefa aberta por link enquanto um projeto era criado a partir
   de um modelo perdia a seleção quando a resposta chegava. A entrada
   no projeto também confere se a tarefa aberta continua a mesma.

Os 17 cenários adicionais passaram no executável corrigido. O teste
de um único anexo ao escolher o mesmo arquivo duas vezes ganhou outra
verificação. Ele lê duas escolhas pelo IPC e confere qual chegou
à criação do comentário, sem registrar o valor. Em uma cópia em memória
que guardava o primeiro token, a prova falhou. No código da etapa,
essa prova e a de reabrir Configurações durante uma troca de pasta
passaram em três rodadas cada uma.

### Ordem de anexos e retorno à conversa

Na primeira bateria, 989 de 991 cenários de interface passaram.
Os dois que falharam eram do E121. Em uma
cópia isolada, cada falha se repetiu três vezes. A simulação da colagem
de duas imagens omitia o identificador obrigatório de cada arquivo. Como as
imagens não têm caminho escolhido, o ReaDo as distingue pelos tokens.
Passei a tipar a resposta simulada como `PickedFile` e a fornecer
valores distintos. A prova de dois arquivos reais do mesmo nome e a
de uma escolha repetida continuam separadas.

O outro teste mostrou a perda de uma publicação ao voltar para uma
tarefa. Depois da confirmação da escrita, contei duas consultas antes
de a primeira terminar. As duas recebiam a mesma lista antiga. Agora
a tela registra que a leitura pendente ficou desatualizada e só pede
uma nova lista quando a primeira termina. A prova passou a exigir
um único pedido durante a espera e a publicação visível ao fim.
Os dois casos, a releitura do projeto e mais quatro testes de respostas
tardias e listas incompletas passaram em três rodadas isoladas.
Uma rodada adicional com Liberation Sans, incluindo E101, E121 e E153,
passou nos 95 cenários em 2,1 minutos.

## E153b — Reenvio após uma recusa na criação por modelo

O CI da v0.46.0 passou nas quatro verificações do preparo. No Linux do
envio foram 991 aprovações em 25,3 minutos de E2E. No PR #55 foram 990
de primeira e uma na repetição, em 34,4 minutos de E2E. Aos 30 minutos
do roteiro do R22 o job ainda estava em execução. Mantive as consultas
periódicas até a conclusão. O título do projeto não apareceu após o
reenvio na primeira tentativa do PR.

O caso passou nas três repetições isoladas do pacote local. Em ambiente
isolado com 90 ms de atraso, reproduzi uma falha em seis. Com 165 ms
de atraso, uma em 12. Nessa falha, o Chromium informou foco no campo já
desabilitado. O teste apertou Enter aos 47 ms. O campo voltou a aceitar
edição aos 196 ms. O diálogo continuou aberto, sem criar projeto.

Antes da resposta, o teste agora confere também o bloqueio do campo.
Após a recusa, aguarda a edição e confere foco e conteúdo antes do
reenvio. Depois lê os projetos e exige uma única criação. Em memória,
criar um segundo projeto fez a nova verificação reprovar com dois.
Com a correção, o cenário passou 15 vezes com 90 ms de atraso e 18 com
165 ms, além de três vezes no executável local. A revisão independente
confirmou a ordem de liberação do formulário e as verificações de
exclusão, fechamento e histórico. O ajuste ficou restrito ao teste.

Os 991 E2E passaram em 23 minutos sem repetição. Na bateria do E153b,
usei uma pasta temporária em memória isolada para as provas de interface
e desempenho. No fim dos E2E havia um perfil sintético nesse ambiente.
A correção da limpeza do esquema 999 fica no E155, conforme U20.

## E154 — Comparação visual e desktop

O MCP REA mediu Hoje e a Adição rápida nos dois temas, com 1.299 e
1.377 nós de DOM, 1.036 e 994 de acessibilidade (`3eb740a0c504` e
`64a01de8cf5c`). Repeti a conferência com 1.352 e 1.285 nós de DOM
(`d84d1cdc7280` e `b33c885f009e`). Usei recortes de controles apenas
em memória. As imagens da conta ficaram fora do repositório.

Na tela de 1.440 × 900, o título Hoje em x = 484, y = 63 usa 26/35,
peso 700. A fonte efetiva na máquina foi Noto Sans e, no botão de
adicionar, Noto Sans SemiBold. Buscar ocupa 230 × 34 no original e
reserva mais 26 no fim da linha. O ReaDo conserva a área clicável de
256 × 34 do E118. A comparação de texto usa a fonte efetiva do sistema.
Uma referência opaca chegava a pintar 691 pixels para 552 do campo.
Repetir a camada transparente do compositor eliminou essa diferença.

### Adição rápida

A caixa começa em x = 430, y = 117 e mede 580 × 66, com raio 12. O
fundo que chega à tela é branco ou `#282828`. A cor lida só no elemento
externo era a da barra lateral. A primeira linha do Q passou a usar a
superfície medida. O campo vazio usa 16/23, peso 400 e espaçamento
de 0,091 no escuro. O exemplo anterior continua disponível como
descrição acessível.

Contei os pixels com diferença superior a 32 em pelo menos um canal RGB
em relação ao fundo. Para as bordas, comparei com o vizinho à esquerda
e acima. Conferi também as de diferença superior a 96. Os números
abaixo são de uma rodada local, na ordem claro e escuro.

| Medida | Referência | Antes | Depois |
|---|---|---|---|
| Pixels destacados no Q vazio | 1.509 e 1.540 | 2.844 e 2.836 | 1.624 e 1.601 |
| Bordas no Q vazio | 1.172 e 1.090 | 3.033 e 2.930 | 1.174 e 1.091 |
| Pixels vermelhos sólidos no envio | 871 e 871 | 854 e 854 | 868 e 866 |
| Pixels destacados na seta | 56 e 56 | 69 e 66 | 56 e 56 |
| Bordas na seta | 73 e 72 | 86 e 82 | 73 e 72 |
| Pixels destacados no sinal de mais | 36 e 36 | 36 e 36 | 36 e 36 |

A primeira comparação de Enviar estava errada. Com o campo vazio,
o original mostrava uma ação de áudio. Ao tentar igualar o peso desse
desenho de 16 × 14, a seta cresceu para 18 × 18. O E128 reprovou nos
dois temas. Reabri uma cópia, medi apenas o controle vazio
(`13f70c00dcc6` e `474f4c8ce20a`) e confirmei o símbolo de áudio
(`0c024998dc64`). Não acionei esse recurso. O ReaDo mantém o botão de
envio desabilitado e acessível por Tab, conforme o E138.

Com um título sintético, o original mostrou a seta de envio em x = 961,
y = 165. O MCP REA leu 1.395 nós de DOM e 996 de acessibilidade
(`a3674a5cb292` e `91c40ce3a8ab`, releitura `ad4b8fd6ac1b`). Nenhuma
tarefa foi enviada. A prova da ação habilitada falhou antes da correção.
O botão de 32 × 32 contém um ícone de 24 × 24 e a área desenhada mede
12 × 14. A seta local passou de 16 × 14 para 12 × 14. Ajustei a
expectativa do E128 conforme o controle com título e conferi o botão
nos dois estados. No campo vazio, o contraste e a ação diferente ainda
afetam a comparação da caixa inteira.

Na primeira integração com a seta de 12 × 14, o E122 contou seis pixels
brancos em cada tema, abaixo do mínimo de sete. Os outros 940 cenários
passaram. Ajustei a espessura e a altura interna do ícone. O traço passou
a ter oito pixels brancos, contra dez da referência. A quantidade de
pixels destacados e as bordas coincidiram nos dois temas. O E122 conserva
a exigência anterior. Os nove casos do E122, E128 e E154 ligados à mudança
passaram com Noto Sans, Ubuntu, Liberation Sans e DejaVu Sans.

Os ícones continuam sendo os do ReaDo. Há diferenças de traço. Para
conservar o contraste do texto, mantive a dica em `#6b6b6b` e `#a0a0a0`,
com relações de 5,33 e 5,64. As cores medidas dariam 2,85 e 3,73. Sob o
ponteiro, no tema claro, a ação de adicionar usa `#c3392c` sobre
`#f2f0ee` para chegar a 4,69. A cor medida daria 3,59. No escuro,
a cor dessa ação passou de `#ff8378` a `#ff7f74`.

Os cinco casos de recorte vazio, cores e movimento falharam antes das
mudanças. A contraprova esconde a seta sem mover o botão. A abertura
do Q vai de y = 250 a 117. Na referência, observei sete posições com
movimento e uma só na redução. A prova pausa a animação real no início,
confere quatro instantes e ativa a redução durante a abertura. A
transição de 300 ms passa a zero e o foco continua no título.

Sem Noto Sans no Fontconfig, repeti as cinco provas com DejaVu Sans,
Ubuntu e Liberation Sans. O protocolo de depuração do Chromium confirmou
o provedor de glifos do título e da ação em cada ambiente. Os 15 casos
passaram, incluindo o texto sobre a superfície composta nos dois temas.

### Atalhos, bandeja e janelas

No pacote da v0.44.0, 12 dos 14 cenários de desktop falharam. Ao atribuir
à Adição rápida o atalho de Mostrar, o app desregistrou Mostrar. Se
Control+Espaço estava ocupado pelo sistema, a alternativa também podia
tomar o atalho de Mostrar. O aviso chegava a indicar a ação errada ou
exibir a alternativa apesar de uma escolha explícita. Uma leitura
antiga trocou F6 por Z após a gravação. O menu da bandeja não mudou
junto com os atalhos. A prova do menu intercepta sua aplicação à
bandeja, sem registrar combinações na sessão do mantenedor.

A conferência normaliza letras e a ordem de modificadores. Distingue a
preferência solicitada do registro efetivo. Se o sistema recusa a
combinação, as anteriores são registradas de novo. A gravação numa
segunda janela preserva a pausa da primeira. O fechamento ou a recarga
da última janela em gravação libera os atalhos.

Também apliquei as dez provas de geometria aos parâmetros que a versão
anterior passava aos construtores do Electron. Extraí em memória a
leitura da preferência e o cálculo da posição da janela global. Duas
provas já passavam, com o monitor à esquerda e a janela global em área
suficiente. As outras oito falharam, inclusive a altura infinita vinda
de uma preferência inválida. A nova geometria passou nas dez.

A posição salva em x = −3.200, y = 2.048 saiu do monitor disponível.
A restauração usa a maior área em comum e, se não houver, a tela
principal. Conserva posições negativas em telas conectadas e respeita
a área útil. A janela global de 680 × 210 acompanha o ponteiro.

No Linux, a janela global oculta impedia o encerramento sem bandeja.
A prova cobre fechar a principal, conservar uma janela secundária e
encerrar após a última. Há uma prova de perda do ícone mesmo com a
preferência de bandeja ativa. No macOS vale a convenção de manter o
app aberto sem janelas. As duas redes que nasceram verdes na v0.44.0
foram a persistência dos atalhos e a etiqueta atualizada na janela
global, cuja correção foi antecipada no E149.

Também registrei um atalho em uma janela e, pela segunda janela,
voltei à configuração inicial. O banco já mostrava o campo vazio.
Na primeira, Configurações mantinha Ctrl+Alt+F6. A ajuda aberta em
uma janela também não acompanhava a troca na outra. As duas provas
falharam. O aviso da preferência salva inclui a janela que fez a gravação.
A ajuda acompanha a combinação em vigor e ignora a resposta de uma
consulta superada. Ao retirar esta última proteção, a ajuda
voltou a exibir J no lugar de G.

O teste de atraso de Configurações também retinha a segunda consulta.
Ajustei a simulação para reter só a primeira resposta e deixar as
novas alterações passarem pelo serviço real. A contagem confirma uma única
interceptação. Os 17 cenários de desktop passaram em duas rodadas.

### Desempenho

O cenário com 25 mil tarefas nasceu verde como rede adicional. A
primeira execução no pacote da v0.44.0 mediu 1.184 ms para abrir, 192 ms
na leitura inicial e 17 ms na troca da busca. Repeti a prova com uma
base de apenas 10 mil e com o título do último item trocado. A primeira
foi recusada na contagem e a outra na conferência do ID e do título.
As duas medições anteriores continuam com os mesmos orçamentos.

A prévia integrada incluiu o processo principal, a ponte de IPC e a
interface construídos em memória e sem rede. A primeira combinação com DejaVu Sans, incluindo a correção da seta
e a da limpeza do perfil, passou nos 942 cenários em 20,7 minutos.
A conferência do menu leu as ações entregues à bandeja após a
construção do menu, incluindo a retirada de uma combinação.

Após as correções de meia-noite, arquivo e atalhos entre janelas,
a rodada integrada com DejaVu Sans passou nos 973 E2E em 21,2 minutos.
A prévia incluiu os códigos e testes até o E154, sobre a base da
v0.45.0. A compilação ocorreu em memória, sem conexão de rede.

### Bandeja e gravação em mais de uma janela

Na prévia seguinte, ao fechar para a bandeja durante uma gravação,
o atalho global continuou pausado em três tentativas. O Electron
informava a janela oculta. No mesmo instante, o documento ainda se
dizia visível e com foco. A tentativa de cancelar só com a mudança de
visibilidade do documento falhou nas três repetições.

O processo principal agora encerra a pausa ao ocultar ou minimizar
a janela. O aviso cancela a gravação na interface. Uma pausa que chega
ao processo principal com a janela já oculta tirava o atalho do
registro. A nova prova confirma a recusa desse pedido. Também usei a
ação do próprio menu para desligar a permanência na bandeja. O banco e
o menu mudaram para desligado. Configurações continuou mostrando
ativado. A janela recebeu a atualização e a prova conferiu em seguida
a mudança no sentido inverso. Os 20 cenários de desktop passaram
três vezes cada um nessa prévia.

Três provas adicionais falharam ao simular outra aplicação ocupando
o atalho. Faltava a opção de limpar uma combinação salva e recusada
pelo sistema. A segunda janela e a ajuda também podiam mostrar uma
combinação que deixou de funcionar. Agora só o resultado final do
registro é comunicado às janelas. As tentativas intermediárias de uma
alteração recusada ficam no processo principal. A preferência original
continua salva quando o sistema só aceita a alternativa. Os oito
cenários de limpeza, ajuda e retomada passaram em três rodadas.

A coleta opcional de memória também foi ampliada para 25 mil tarefas.
Cada série usa cinco perfis novos. Mantive 4 mil tarefas na Entrada e a
mesma espera de 1,5 s após a primeira linha visível. Na contraprova, o
perfil reduzido de 10 mil exibiu as 200 linhas esperadas, mas a leitura
final do banco reprovou a contagem. A rede com 25 mil passou na primeira
rodada com os dados corretos. A comparação dos pacotes públicos está
no fim deste plano.

### Janela global

A janela global de Adição rápida é uma extensão local no Linux,
conforme o E27a. Para ela, usei as medidas dos controles do Q e os
nomes das duas traduções do ReaDo. A barra configurável permanece só no
diálogo Q, conforme C4. Em cópia isolada da v0.46.0 confirmei o fundo
anterior do Q em `#fcfaf8` e `#262626`. Os dois temas mostraram
transição de zero segundo no campo. O auxiliar de cores ainda aceitava
uma lista vazia. As cinco provas reprovaram com os respectivos códigos
anteriores.

Na janela global, o cabeçalho tinha texto fixo em inglês. O botão
Fechar misturava os idiomas. O Esc funcionava no título, mas deixava
a janela aberta na descrição e nos botões. Tab pulava a ação de envio
vazio. As cinco provas falharam. Tentei capturar Esc no contêiner
e a descrição continuou aberta. A janela agora usa a mesma pilha de
camadas dos outros editores. A primeira tecla fecha uma lista aberta
e a próxima oculta a janela. Ao reabrir, a descrição conserva o texto
e o foco. Os cinco casos passaram três vezes cada um. O ensaio com troca de
idioma em um perfil pt-BR mostrou na tela em inglês os dois formatos
com o ano abreviado em português. As opções passaram para o catálogo.
A prova com a janela global oculta e um rascunho aberto passou três
vezes com o ano traduzido em ambas as opções. O título da janela foi
atualizado e o formato escolhido e o conteúdo do rascunho ficaram
intactos. Os dez textos fixos da verificação do catálogo caíram para
sete, restritos à marca, às teclas e ao prefixo da versão.

A conferência do contraste na tela virtual mostrou 2,16 e 2,61 na
barra escura sobre a transparência simulada com fundo branco. Usei a
cor de superfície do Q e aumentei de 18 para 24 o botão de fechar.
Em tema claro, a prioridade 2 e um lembrete sem horário tinham razões
de 2,47 e 4,34. A cor da prioridade permanece na bandeira. O texto
da prioridade e o do aviso chegam a 5,50 e 5,10 sobre o fundo da
prévia. Na primeira prova de lembrete, a sugestão de projeto ainda
estava aberta. Coloquei a prioridade no fim do título e medi de novo.
O axe aprovou a janela vazia e com descrição, aviso de lembrete
sem horário e prioridade nos dois temas.

Em 680 × 210 com 20 etiquetas, os controles saíam totalmente da janela.
O topo de Cancelar estava em y = 222,5. Agora os dois botões medem
32 × 32 em y = 132 nesse caso. A prévia tem rolagem própria.
Conferi a última etiqueta e a gravação das 20. A descrição, que
começava em x = 7, passou a acompanhar o título em x = 58. Vazia
ou com uma linha de prévia, a janela mantém o envio a 19 px da
base. Conferi as seis imagens em memória, vazia, com tarefa e com
muitas etiquetas nos dois temas.

### Abertura minimizada e paleta da janela oculta

Ao iniciar com o sistema, uma janela salva maximizada aparecia mesmo
com `--hidden` e bandeja disponível. O teste falhou nas três repetições
com o código da v0.46.0. Maximizar uma janela do Electron já a torna
visível. Adiei esse pedido até a primeira exibição. Se a janela for
fechada antes, a preferência continua gravada. Na tela virtual sem
gerenciador de janelas, conferi a visibilidade e o pedido nativo de
maximização. Em duas exibições seguidas houve um único pedido.

A prévia com DejaVu Sans mostrou que o E127 passou a ler `#d04348`
no botão de envio do tema escuro, em lugar de `#cf4134`. O problema
se repetiu três vezes. Ao compartilhar o controle com o Q, a janela
global havia perdido a cor de destaque da sua paleta. Atribuí as
cores de envio e de passagem do ponteiro na própria linha dos botões.
Os casos de troca para Escuro e Mirtilo com rascunho oculto, de
inicialização minimizada e de restauração da preferência de
maximização passaram três vezes cada um.

### Ensaios adicionais em memória

Com a semente 154, gerei 20 mil conjuntos de uma a cinco áreas úteis,
incluindo coordenadas negativas. Das janelas salvas, 4.166 já cabiam
por inteiro. Elas conservaram as dimensões e a posição. As outras
15.834 foram trazidas para dentro de um monitor. Em todos os casos,
uma segunda restauração produziu o mesmo resultado. Também conferi
a janela de Adição rápida em 20 mil áreas, incluindo as menores que
a janela. A matriz de hardware continua com o mantenedor.

Cruzei 13 escolhas de cada ação de atalho com os 256 conjuntos de
teclas ocupadas pelo sistema. Usei uma função independente para
comparar o registro e a ação associada. Das 43.264 combinações, a
versão anterior deu um registro incorreto em 832. A alternativa tomou
o atalho de Mostrar em 128 e deixou de entrar em 704 por diferença
de maiúsculas. Em outras 1.024 a tecla estava certa, mas o motivo
do conflito estava errado. As três contagens caíram para zero.
Essas combinações simuladas ficam fora dos totais do Vitest e do
Playwright.

Com as correções da cor de envio e da inicialização minimizada, a
prévia isolada com DejaVu Sans passou nos 1.030 cenários em 22,4
minutos. A rodada anterior teve 1.027 aprovações e uma falha no E127.
A nova prévia também incluiu o ajuste de limpeza do teste do esquema
999 em estudo no E155. Não restaram perfis sintéticos nessa rodada.
O ajuste do E153b foi aplicado depois dessa prévia.

### Fonte da dica em Tema

Ao repetir a prévia com a fonte Ubuntu, os dois casos de dimensões do
E127 falharam. Em 600 × 480 o espaço da dica era de 489 px. Com Noto
Sans o texto mede 508,72 e ocupa duas linhas. Com Ubuntu mede 479,2 e
ocupa uma. A primeira amostra começa em y = 310 ou 289 por causa dessa
linha de 21 px. Nas outras cinco larguras, a posição coincidiu.

Segui o E132b. A prova usa uma amostra de texto independente da folha de
estilos do componente e confere a fonte usada pelo Chromium. A posição
da dica continua fixa. A altura medida da amostra determina a posição
esperada dos controles, com os mesmos tamanhos e espaçamentos.
Os dois temas passaram nas seis larguras com Noto Sans, DejaVu Sans,
Liberation Sans e Ubuntu. Mudar o espaço vertical de 8 para 9 px
em memória reprovou os dois temas. Nenhum estilo de Tema mudou.

A primeira prévia completa em Ubuntu teve 1.028 de 1.030. Só os dois
casos de dimensões das amostras falharam. Após ajustar a medição,
os 1.030 E2E passaram em 22,2 minutos com a fonte Ubuntu e o E153b
incluído. Ao final, não restou perfil sintético na pasta isolada. A rodada seguinte, com
Liberation Sans, passou nos mesmos 1.030 cenários em 22,5 minutos.
Ao fim dela, também não restou perfil sintético.

### Revisão da janela global e dos atalhos

No começo da etapa, 40 das 50 execuções das provas novas ou ampliadas de
unidade falharam nos cinco fusos. No pacote da v0.46.0, 30 dos 32 cenários
selecionados de interface falharam e dois já eram redes. A primeira
versão passou nos 100 casos dos dois arquivos de unidade e nos 55
cenários selecionados de interface. Ampliei a prova após a revisão.

Quando só restava a janela global e a permanência na bandeja estava
desativada, alternar para outro aplicativo por mais de 150 ms
encerrava o ReaDo. Reproduzi a perda do rascunho e o encerramento com
uma operação de gravação pendente. Agora a troca de foco mantém
essa última janela aberta. Conferi o cancelamento sem tarefa nova
e a retomada após recusa com uma única tarefa no banco.

Nos testes de envio simples e em lote, o foco e o texto voltavam, mas
o erro de gravação ficava invisível. A janela global tem sua própria
fila de avisos. O erro agora aparece junto do rascunho e sai na próxima
tentativa ou ao dispensar a janela. Os avisos de sucesso ficam fora
dela. Com seis linhas de descrição e a lista de projetos aberta, a
opção da lista em y = 85 cobriu o aviso em y = 138,59 em duas tentativas.
Agora o envio fecha a lista sem escolher uma opção. A prova confere
o elemento visível no ponto do aviso e a reabertura da lista ao digitar.

O axe encontrou nos dois temas um aviso longo com rolagem sem acesso
pelo teclado. Tornei a mensagem focável. A primeira expectativa da
ordem de Tab pulou a data reconhecida no título. O botão da data
também precisa ficar acessível antes de Cancelar.

No gravador, o teclado do Playwright passava direto ao navegador.
Com eventos nativos do X11 na tela virtual e depois com o próprio
Electron, Ctrl+Shift+= levou o zoom de 0 para 0,5 e deixou o campo
aguardando uma combinação. Na janela que está gravando, o comando
agora chega ao campo com o zoom em 0. Ao terminar, o mesmo evento
volta a ajustar o zoom. Repeti em tela virtual com o mais e o menos
do teclado numérico e com as teclas de igual, menos e F11.

Com A em Adicionar e K em Mostrar, ambos com Ctrl+Alt, simulei o
sistema ocupando K e recusando J durante a gravação de Adicionar.
Uma janela precisava mostrar duas recusas, a outra só a perda de K.
A primeira correção cobria o evento de registro anterior à resposta.
Na ordem contrária, a volta de Ctrl+Espaço ao padrão e a tentativa de
repetir uma tecla reservada voltaram a apagar o aviso local. As duas
provas falharam. Separei essa recusa do registro compartilhado.
Uma resposta atrasada também não pode restaurar uma combinação antiga.

A conferência das ações associadas aos dois atalhos e a liberação
da pausa na ordem inversa nasceram verdes. Troquei as duas ações e,
em outro trecho da mesma cópia isolada, guardei só a última janela
em gravação. As duas provas reprovaram.

Os 14 cenários de reconferência passaram três vezes cada um com DejaVu
Sans. A segunda leitura da revisão confirmou as correções. A seleção
final de 100 testes de unidade e 64 de interface passou no pacote local.
Repeti os 64 cenários com Ubuntu, Liberation Sans e DejaVu Sans em
ambiente isolado. Com a rodada em Noto Sans foram 256 aprovações.
O aviso longo permitiu chegar ao fim por End, voltar às ações por Tab e
percorrer a data e Cancelar. As provas de acessibilidade com o aviso,
a descrição extensa e a prévia passaram nos dois temas.

A bateria do E154 passou nos 1.039 cenários de interface em 25 minutos
e nas três verificações de desempenho. Um perfil do ensaio de esquema
999 ficou no sistema de arquivos em memória até o fim da sessão. A
correção e a contraprova estão no E155, conforme U20.

No ensaio opcional do pacote de trabalho, cinco aberturas com 10 mil
tarefas deram medianas de 994 ms e 447.261 KiB de PSS. Com 25 mil,
as medianas foram 1.216 ms e 539.177 KiB. As dez aberturas mostraram
200 linhas e 9.390 elementos na mesma Entrada com 4 mil tarefas.

## E155 — Atualização no Windows

O par autorizado em U19 é v0.46.0 e v0.47.0. A prova só admite Windows
x64 hospedado pelo GitHub, na branch da versão, no PR da mesma origem
e na tag. Cada ensaio exige uma pasta nova. A conferência do SHA-256
da v0.46.0 usa a lista comparada após a publicação. A do SHA-512 da
v0.47.0 usa o manifesto gerado com o pacote atual.

Antes e depois da atualização, a CLI exporta o perfil sintético. A prova
confere a versão do pacote e o módulo nativo do SQLite. O ASAR precisa
mudar e coincidir com o empacotado na execução. A leitura independente
do banco abre o arquivo existente em modo de leitura. Confere o esquema
25, a integridade, as chaves estrangeiras e o conteúdo de projetos,
seções, tarefas, vínculos de etiquetas, etiquetas e comentários.
As seis tabelas precisam ter as contagens esperadas e permanecer
iguais após a atualização.

Na conferência anterior, duas provas já passavam. Quatro falharam porque
uma exportação antiga, a etiqueta ligada à tarefa errada, um vínculo
inválido no banco e um esquema divergente podiam passar. A nova
conferência passou nos seis casos com SQLite em memória.

Na simulação do fluxo, os três eventos previstos deram cinco chamadas
cada um. Os 18 cenários de recusa incluíram origem diferente, máquina
própria, pasta reaproveitada, manifesto incorreto, pacote antigo e
alteração de dados. Repeti os 21 casos tanto com o instalador da v0.46.0
obtido do Build como com o baixado da publicação. Usei as respectivas
listas de 11 SHA-256 com fins de linha do Windows. Nenhum instalador
foi executado na simulação.

No Linux, exercitei o mesmo leitor com as versões empacotadas
v0.44.0 e v0.46.0 da CLI e o perfil sintético. Os totais lidos foram de
um projeto, duas seções, sete tarefas, dois vínculos, duas etiquetas e
um comentário. O teste
recusou a falta de uma tarefa na exportação e a versão incorreta.

Na revisão, retirei a sétima tarefa do banco e da exportação. A
comparação aceitava os dois arquivos incompletos. A prova passou a
exigir as quantidades da amostra em cada tabela. Ao aumentar de duas
para sete as tarefas sintéticas, a chave 3 passou a existir. Usei a
chave 8 para conferir a referência inválida. Simulei também uma
violação de restrição `CHECK` com o mesmo dado nos dois lados. Essa
prova nasceu verde. Os oito testes do perfil passaram.

### Registro do Windows

O parâmetro `/D` do NSIS define o destino da nova instalação. O
desinstalador da anterior e a pasta em que atua vêm do Registro. A
raiz de teste ainda inexistente deixava esse risco fora da prova.
Conferi no cabeçalho do instalador publicado da v0.46.0 o identificador
derivado do appId pelo electron-builder, o nome do desinstalador, a
opção por usuário e os nomes das entradas lidas pelo NSIS.

Nas simulações anteriores à proteção, uma instalação prévia por usuário,
outra para a máquina, uma pasta divergente e um comando de remoção
externo permitiam, cada um, as cinco chamadas simuladas de instalação
e uso da CLI. Agora os dois primeiros casos impedem a primeira
instalação. Os outros dois impedem a atualização. O fluxo recusa
também uma pasta ou desinstalador de tipo inesperado. Simulei os
quatro casos de Registro e a ausência das verificações nas quatro
provas unitárias. Estas falharam sem a proteção e passaram com ela.

A consulta de leitura usa PowerShell x64. No Linux, validei a sintaxe
no PowerShell 7.5.3 em memória, com SHA-256 conferido e rede isolada.
Substituí só as raízes do Registro por objetos sintéticos. Os seis
resultados passaram pela conferência em JavaScript. A simulação final
de fluxo incluiu o perfil incompleto e os seis casos adicionais de
Registro e de tipo de arquivo. Os 28 resultados coincidiram com o
esperado.

A instalação em modo silencioso passou no CI da branch e do PR e no
Build da tag. Nos três ambientes, conferi as chaves do Registro antes
da instalação, antes da atualização e após a troca da versão. O uso
do atualizador do app e o ensaio manual em máquinas reais continuam
na matriz M7.

### Perfil de teste com esquema mais novo

Antes da mudança, três execuções mantiveram a pasta do teste do
esquema 999. Cada tentativa comprovou que o perfil ainda existia após
a leitura do banco. Com o fechamento das duas conexões em blocos
`finally` e a limpeza final por `closeApp`, as três repetições
passaram. A CLI devolveu 3, não criou a exportação, manteve o banco
idêntico byte a byte e conservou o esquema. Na contraprova em ambiente
isolado, provoquei um erro na conferência do código de saída. O perfil
do teste foi liberado e um segundo perfil continuou no lugar.

Dos 39 perfis autorizados em U20, 17 tinham esquema 999. Conferi os
identificadores, o intervalo de modificação, o proprietário, os tipos de
arquivo e o uso pelos processos. Removi apenas os 39 perfis, sem seguir
links. Os 106 perfis anteriores conservaram seus identificadores no
sistema de arquivos.

Repeti o teste do esquema 999 três vezes no pacote do E154. As três
passaram. Na bateria completa, os 1.039 E2E passaram em 24,1 minutos.
A contagem no fim da tela isolada caiu de um perfil sintético no E154
para zero. A bateria de desempenho também terminou sem perfis.

No ensaio opcional com cinco aberturas por base, a mediana com 10 mil
tarefas foi de 999 ms e 449.927 KiB de PSS. Com 25 mil tarefas, as medianas
foram 1.202 ms e 543.817 KiB. O ensaio usou o pacote de trabalho local.

### Amostras de anexos do E60

O [teste de prévia](../src/main/db/attachments-preview.db.test.ts)
cria uma pasta temporária com cinco arquivos e a mantém ao terminar.
Nas 120 pastas autorizadas em U21, os arquivos somaram 240 MiB e
coincidiram byte a byte com as amostras do teste. Reconferi os
identificadores das pastas, o proprietário e o intervalo de modificação
das amostras. Consultei os processos acessíveis e o uso dos arquivos
antes da remoção. O inventário dos demais perfis, arquivos de colagem
e pacotes locais permaneceu igual. O teste pode voltar a deixar
arquivos em execuções futuras. A autorização valeu só para essa limpeza.

## Resultado das publicações

Cada versão abaixo passou pelas quatro verificações do CI da branch
e do PR e pelos Builds da tag e da main em Linux, Windows e macOS.
Conferi os 11 arquivos de cada lista após baixar os anexos públicos.
Para reproduzir a comparação, use o roteiro de
[publicação](DESENVOLVIMENTO.md).

Entre a v0.42.0 e a v0.47.0, a bateria ganhou 830 execuções de unidade
e banco, 330 cenários de interface e um de desempenho. As verificações
de pacote, perfil e Registro passaram de 8 para 20.

Os três totais da bateria no Linux correspondem aos testes de unidade
e banco nos cinco fusos, aos cenários de interface e às provas de
desempenho. Os nove cenários do Windows de cada tag são adicionais.
Os números da abertura, busca e quadro por commit ficam no
[Progresso](PLANO.md).

| Lista de SHA-256 | Etapas | Preparo | PR e merge | Bateria no Linux |
|---|---|---|---|---:|
| [v0.43.0](SHA256SUMS-v0.43.0.txt) | E146 `83ce19a` e E147 `1354082` | `a9020cf` | #52 `693bfad` | 6.070 / 759 / 2 |
| [v0.44.0](SHA256SUMS-v0.44.0.txt) | E148 `49c04c5` e E149 `a66576f` | `a1873b6` | #53 `f02c4f4` | 6.390 / 843 / 2 |
| [v0.45.0](SHA256SUMS-v0.45.0.txt) | E150 `e49e8f8` e E151 `d7b4241` | `38a9494` | #54 `434c1a1` | 6.520 / 907 / 2 |
| [v0.46.0](SHA256SUMS-v0.46.0.txt) | E152 `09ff61a`, E153 `f50c448` e E153b `80efd40` | `72993df` | #55 `2a74588` | 6.705 / 991 / 2 |
| [v0.47.0](SHA256SUMS-v0.47.0.txt) | E154 `427aed8` e E155 `b976390` | `1aa87eb` | #56 `6f65723` | 6.790 / 1.039 / 3 |

### Limites da comparação com o Todoist

As medidas valem para as telas, fontes e estados descritos nas etapas.
A Adição rápida mantém o contraste do texto e os ícones do ReaDo.
Sem título, o botão de envio fica desabilitado. A referência mostrou
um controle de áudio. O fuso permanece informativo e a hora é flutuante.
No calendário, o modo de três dias usa a grade da semana. No original,
conferi apenas a presença da opção. A medição do mês terminou com
Semana e Lista restauradas e conferidas.

## Conferência dos pacotes Debian publicados

Para comparar com o início da fase, incluí uma nova medição da v0.42.0.
Cada pacote passou pela comparação do SHA-256 com a lista da versão.
Usei o executável do Debian em memória com a rede isolada, tela virtual
e perfis sintéticos novos. Em cada versão refiz a matriz do E145.
Foram 14 cenários de temas, fontes e visualizações com seis tamanhos
de janela e quatro escalas emuladas por cenário. As 336 combinações
por versão passaram. A matriz M7 continua pendente em máquinas reais.

### Abertura e memória

As duas tabelas a seguir mostram medianas por campo de cinco aberturas
na mesma máquina. A coluna de mínimo e máximo traz a faixa dos tempos
observados.
Fixei a base das datas em 17/12/2026 nos dois volumes. A primeira série
tinha 10 mil tarefas, das quais 4 mil estavam na Entrada.
Medi até ver a primeira linha dessa lista. Após 1,5 s, li a memória de
quatro processos no Linux. A soma de PSS divide as páginas compartilhadas
pelos processos que as usam. A de RSS conta essas páginas em cada
processo. A leitura do banco para confirmar o total veio depois da
coleta. O [roteiro](DESENVOLVIMENTO.md#medir-a-memória-no-linux)
descreve o ensaio local, que calcula a data a partir do dia da execução.

| Pacote Debian | Abertura (ms) | Mín. a máx. (ms) | PSS (KiB) | RSS (KiB) | PSS da janela (KiB) | Linhas | Elementos |
|---|---:|---:|---:|---:|---:|---:|---:|
| v0.42.0 | 932 | 929 a 950 | 447.336 | 745.624 | 208.027 | 200 | 9.383 |
| v0.43.0 | 924 | 910 a 926 | 451.526 | 744.932 | 207.703 | 200 | 9.383 |
| v0.44.0 | 916 | 889 a 936 | 454.099 | 746.804 | 209.100 | 200 | 9.383 |
| v0.45.0 | 943 | 938 a 952 | 455.731 | 748.252 | 209.588 | 200 | 9.383 |
| v0.46.0 | 924 | 910 a 940 | 448.054 | 746.084 | 207.165 | 200 | 9.390 |
| v0.47.0 | 959 | 934 a 979 | 445.586 | 745.704 | 205.268 | 200 | 9.390 |

Na segunda série de cinco aberturas por pacote, usei 25 mil tarefas
e mantive as 4 mil da Entrada. Conferi o total, a quantidade na
Entrada e as 200 linhas montadas nas 60 aberturas das duas séries.

| Pacote Debian | Abertura (ms) | Mín. a máx. (ms) | PSS (KiB) | RSS (KiB) | PSS da janela (KiB) | Linhas | Elementos |
|---|---:|---:|---:|---:|---:|---:|---:|
| v0.42.0 | 1.153 | 1.133 a 1.158 | 525.325 | 822.620 | 236.716 | 200 | 9.383 |
| v0.43.0 | 1.153 | 1.128 a 1.196 | 523.600 | 821.304 | 236.111 | 200 | 9.383 |
| v0.44.0 | 1.135 | 1.114 a 1.140 | 522.595 | 819.972 | 235.776 | 200 | 9.383 |
| v0.45.0 | 1.137 | 1.123 a 1.179 | 527.210 | 824.044 | 236.504 | 200 | 9.383 |
| v0.46.0 | 1.144 | 1.125 a 1.177 | 541.189 | 839.220 | 236.288 | 200 | 9.390 |
| v0.47.0 | 1.185 | 1.151 a 1.219 | 540.921 | 839.668 | 236.855 | 200 | 9.390 |

### Comparação com alternância de versões

Nas séries de cinco aberturas, a v0.47.0 levou 27 ms a mais com 10 mil
tarefas e 32 ms a mais com 25 mil. Como as séries ocorreram em momentos
distintos, fiz outra medição. Para cada volume, abri um pacote logo
depois do outro com perfis novos e os mesmos dados. Inverti a ordem a
cada par e subtraí o tempo da v0.42.0 do tempo da v0.47.0. A coluna de
diferença mostra a mediana desses oito resultados.

| Tarefas | v0.42.0 (ms) | v0.47.0 (ms) | Diferença por par (ms) | Faixa das diferenças (ms) | Pares com v0.47.0 mais lenta |
|---|---:|---:|---:|---:|---:|
| 10 mil | 933 | 946 | +15 | −34 a +45 | 6 de 8 |
| 25 mil | 1.139 | 1.152 | +15 | −14 a +29 | 7 de 8 |

Com 25 mil tarefas, a diferença mediana de PSS total no primeiro
instante foi de +16.770 KiB. O processo principal usou mais memória
na v0.47.0 nos oito pares, com diferença mediana de +19.927 KiB.

Em seis novos pares com 25 mil tarefas, mantive a janela ociosa.
A diferença mediana de PSS do processo principal foi de +17.770 KiB
aos 1,5 s, +17.739 KiB aos 8 s e +17.733 KiB aos 16 s. Nesse último
instante, a diferença de memória usada pelo JavaScript no processo
principal foi de +14.818 KiB.

Em outro ensaio com seis pares, solicitei duas coletas de lixo no
processo principal pelo inspetor local do Node. Fiz cada leitura
360 ms após a coleta. A diferença mediana de PSS nesse processo
passou de +17.279,5 KiB para +63 KiB após a primeira coleta e
+34,5 KiB após a segunda. A diferença de memória em uso no JavaScript
terminou em +141 KiB. Esse ensaio indica que quase toda a diferença
inicial era recuperável. Ele não avalia sessões longas. A coleta
forçada ficou restrita ao ensaio. As séries das tabelas e o app
publicado mantêm o comportamento normal do motor JavaScript.

## Tamanho dos pacotes publicados

Os tamanhos em MiB vêm da contagem de bytes dos anexos publicados.
Os pacotes para Linux e Windows usam x64. Os de macOS usam arm64.

| Versão | AppImage | Debian | Windows | DMG | ZIP |
|---|---:|---:|---:|---:|---:|
| v0.42.0 | 134,00 | 106,77 | 125,62 | 128,59 | 124,72 |
| v0.43.0 | 134,01 | 107,02 | 125,63 | 128,61 | 124,73 |
| v0.44.0 | 134,02 | 107,03 | 125,63 | 128,63 | 124,74 |
| v0.45.0 | 134,03 | 107,04 | 125,64 | 128,61 | 124,75 |
| v0.46.0 | 134,04 | 107,03 | 125,65 | 128,64 | 124,76 |
| v0.47.0 | 134,04 | 107,04 | 125,65 | 128,65 | 124,76 |

## Todolist

- [x] **D5** — Referência, plano e linha de base
- [x] **E146** — Data, hora e duração
- [x] **E147** — Repetição e lembretes
- [x] **Preparo da v0.43.0**
- [x] **R43** — Publicação e conferência
- [x] **E148** — Mostrar, agrupamento, ordenação e filtros
- [x] **E149** — Destinos, etiquetas, prioridades e menus
- [x] **Preparo da v0.44.0**
- [x] **R44** — Publicação e conferência
- [x] **E150** — Calendário mensal e navegação
- [x] **E151** — Planejamento e reagendamento
- [x] **Preparo da v0.45.0**
- [x] **R45** — Publicação e conferência
- [x] **E152** — Concluídas, atividade e arquivo
- [x] **E153** — Comentários, anexos, modelos e configurações
- [x] **Preparo da v0.46.0**
- [x] **E153b** — Reenvio após recusa da criação por modelo
- [x] **R46** — Publicação e conferência
- [x] **E154** — Comparação visual, desktop e desempenho
- [x] **E155** — Atualização no Windows
- [x] **Preparo da v0.47.0**
- [x] **Ensaio no Windows** — Atualização no CI e no Build da tag
- [x] **R47** — Publicação e conferência
