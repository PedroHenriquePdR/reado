# Desempenho com 10 mil, 25 mil e 50 mil tarefas

## Como ler os testes da v0.51.0

`npm run test:perf` roda no pacote Linux. O primeiro cenário conserva os
limites da base de 10 mil tarefas. O segundo mede a abertura do Painel
com 2 mil cartões. Os outros dois usam 25 mil e 50 mil tarefas, com 4 mil
na Entrada. Medimos geração do JSON, importação, abertura até a primeira
linha, leitura inicial pela API, troca da busca, reordenação e desfazer.

A contagem de elementos ocorre depois de montar 200 linhas. No primeiro
quadro, o número pode variar. Com a lista estável, procuramos a tarefa
09999 e em seguida a 24999 ou a 49999. Conferimos o desaparecimento do
resultado anterior, o identificador do único resultado novo e a identidade
e o título da tarefa aberta. Os tempos das bases grandes ajudam a
acompanhar as mudanças entre versões. Conservamos os limites anteriores
para a base de 10 mil e o Painel.

`npm run test:memory` mede cinco aberturas por volume. Para repetir os
testes de abertura e de uso prolongado, siga o [roteiro para Linux](DESENVOLVIMENTO.md#medir-a-memória-no-linux).
O [plano de confiabilidade](PLANO-CONFIABILIDADE.md) traz as baterias de
cada etapa e as medições dos pacotes distribuídos.

### Medidas das duas bases maiores no Linux

O quadro registra uma execução de cada bateria local. Os tempos estão
em milissegundos. Havia outras verificações em andamento na máquina.
As diferenças entre linhas não isolam o efeito de uma mudança de código.

| Série | Tarefas | Geração | Importação | Primeira linha | Leitura pela API | Busca | Arrastar | Após soltar | Desfazer | Elementos |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| E164 | 25.000 | 162 | 704 | 1.495 | 318 | 18 | 717 | 107 | 445 | 9.390 |
| E164 | 50.000 | 273 | 1.082 | 1.955 | 456 | 25 | 792 | 195 | 792 | 9.390 |
| E165 | 25.000 | 152 | 688 | 1.365 | 218 | 13 | 678 | 101 | 417 | 9.390 |
| E165 | 50.000 | 247 | 1.020 | 1.779 | 458 | 30 | 777 | 170 | 663 | 9.390 |
| E165b | 25.000 | 191 | 841 | 1.610 | 265 | 29 | 802 | 138 | 484 | 9.390 |
| E165b | 50.000 | 298 | 1.170 | 2.248 | 520 | 26 | 839 | 188 | 908 | 9.390 |
| E165c | 25.000 | 157 | 724 | 1.516 | 244 | 23 | 777 | 150 | 443 | 9.390 |
| E165c | 50.000 | 262 | 1.125 | 1.906 | 479 | 23 | 839 | 185 | 718 | 9.390 |
| E165d | 25.000 | 149 | 731 | 1.583 | 246 | 21 | 709 | 132 | 495 | 9.390 |
| E165d | 50.000 | 284 | 1.132 | 2.134 | 517 | 21 | 781 | 177 | 753 | 9.390 |
| E165e | 25.000 | 183 | 758 | 1.518 | 251 | 26 | 856 | 142 | 489 | 9.390 |
| E165e | 50.000 | 260 | 1.056 | 1.955 | 529 | 21 | 792 | 183 | 724 | 9.390 |
| Preparo | 25.000 | 154 | 679 | 1.414 | 217 | 35 | 731 | 102 | 451 | 9.390 |
| Preparo | 50.000 | 253 | 1.047 | 1.760 | 431 | 26 | 783 | 173 | 643 | 9.390 |

A leitura pela API é uma nova chamada a `bootstrap` depois da abertura.
A coluna Arrastar inclui o gesto simulado pelo Playwright. Após soltar
mede o trecho final desse mesmo gesto até aparecer a nova ordem.
Conferi separadamente a posição salva e a volta à ordem original.
A última coluna conta os elementos do DOM com 200 linhas na tela.

## Memória do menu da bandeja

O menu exibe no máximo dez tarefas. Nos dois primeiros ensaios de uma
hora houve crescimento do processo principal. O primeiro, A1, usou a
v0.50.0. O segundo, B1, usou uma candidata da v0.51.0 antes do ajuste.
Uma [prova separada](PLANO-CONFIABILIDADE.md#revisão-e-contraprovas-do-e165b)
isolou as edições. A lista inteira de hoje e de atrasadas permanecia
acessível a partir dos comandos de clique dos menus anteriores.
O [E165c](PLANO-CONFIABILIDADE.md#revisão-e-contraprovas-do-e165c)
investigou depois a retenção dos próprios menus no Linux.

Para confirmar a causa, usei novamente os pacotes Debian do preparo,
com a correção na v0.51.0. O teste tem três partes. Na primeira, editei
e desfiz 24 vezes a mudança em uma tarefa sem data. Na segunda, a
primeira das 24 edições colocou outra tarefa na bandeja. Nas outras
23, mudei seu título. Na terceira, renomeei um projeto favorito
24 vezes. Conferi no menu nativo cada novo título da segunda e da
terceira provas. Cada grupo usou um perfil sintético novo, com a mesma
carga de 25 mil tarefas.

Contei as chamadas de instalação do menu após a abertura. No início,
após seis e após 24 ciclos, examinei a memória do processo principal com
o V8. Cada objeto que possui um campo de ID com o padrão das tarefas da
amostra conta uma vez. Vários objetos podem conter o mesmo ID. Os itens
nativos incluem outros menus do app. O heap é a memória JavaScript em
uso, arredondada em MiB. Esse diagnóstico interfere na coleta de lixo.
Os resultados ficam separados do PSS e das medições de tempo.

| Edição | Versão | Instalações do menu | Objetos com ID no início | Objetos com ID no fim | IDs distintos no fim | Itens nativos no fim | Heap inicial (MiB) | Heap final (MiB) |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| Tarefa fora do menu | 0.50.0 | 30 | 6.733 | 208.723 | 6.733 | 962 | 15 | 34 |
| Tarefa fora do menu | 0.51.0 | 0 | 10 | 10 | 10 | 62 | 15 | 16 |
| Tarefa visível | 0.50.0 | 24 | 6.733 | 168.349 | 6.734 | 782 | 15 | 30 |
| Tarefa visível | 0.51.0 | 24 | 10 | 10 | 10 | 62 | 15 | 15 |
| Favorito | 0.50.0 | 24 | 6.733 | 168.325 | 6.733 | 782 | 15 | 30 |
| Favorito | 0.51.0 | 24 | 10 | 10 | 10 | 782 | 15 | 15 |

Sem mudança visível, a v0.51.0 manteve o menu. Quando o título exibido
mudou, houve 24 atualizações nas duas versões. O número de IDs distintos
na v0.51.0 se manteve próximo do limite dos itens exibidos. A versão
corrigida deixou de reter as listas completas neste teste. A troca do
nome de um favorito ainda aumenta a contagem de itens nativos. Esse
caso fica aberto para acompanhamento. A atualização do menu foi
testada em tela virtual no Linux.

### Como conferir as contagens

Para repetir o diagnóstico, use o gerador de `e2e/perf-fixture.ts`
com a data de 21/12/2026 e o fuso de São Paulo. Depois de abrir o
aplicativo, conte as chamadas bem-sucedidas de `Tray.setContextMenu`.
Faça a coleta inicial antes da primeira alteração em cada perfil.

1. Edite a tarefa `perf-task-00000` e desfaça, mantendo-a sem data.
   As duas escritas podem cair juntas ou separadas no intervalo de
   300 ms da bandeja.
2. A tarefa `perf-task-00001` começa sem data, com prioridade 2. Na
   primeira gravação, mude o título e defina prioridade 1 e data de
   01/01/2001. Isso explica a passagem de 6.733 para 6.734 IDs
   distintos na v0.50.0. Nas outras 23, mantenha a prioridade e a
   data. Aguarde cada novo título aparecer no menu antes de continuar.
3. Renomeie o projeto favorito `perf-project-01`. Aguarde o novo nome
   no submenu antes de cada nova gravação.

Use apenas perfis sintéticos. A captura do V8 pode conter dados do perfil.
No processo principal, use `v8.writeHeapSnapshot` e registre `heapUsed`
de `process.memoryUsage()` logo depois. Conte uma vez cada objeto com
propriedade `id` ligada a uma string no formato `perf-task-` seguido de
dígitos. A coluna de IDs distintos considera as strings únicas nesse
formato. Conte também as entradas nativas `Electron / MenuItem`. Havia
62 no início das seis medições. As contagens de tarefas elegíveis
dependem da data local. Antes da meia-noite, na primeira investigação,
eram 6.516. Na comparação de 21/12 eram 6.733 com a mesma base.

## Uma hora de uso depois de aquecer o aplicativo

Testei os pacotes Debian do preparo no mesmo Linux, em tela virtual de
1440 × 900, sem rede e com o fuso de São Paulo. A representa a v0.50.0
e B a v0.51.0. No primeiro par, testei A4 e depois B4. No segundo,
inverti a ordem e testei B5 e depois A5. Usei o mesmo código de teste
e conferi os bytes da massa pelo SHA-256. O [E165e](PLANO-CONFIABILIDADE.md#revisão-e-contraprovas-do-e165e)
registra por que repetimos os quatro ensaios após corrigir a leitura
do processo de uma janela em encerramento. Os resultados anteriores
ficaram fora desta comparação.

Cada execução usou outro perfil com 25 mil tarefas, 4 mil na Entrada
e 5 mil conclusões. Depois de cinco minutos de aquecimento, medi seis
blocos de dez minutos. Em cada um, houve oito ciclos de trabalho e dois
de repouso, com um registro por minuto. O ciclo abre e fecha outra janela,
edita e desfaz, troca a busca e inicia e encerra o foco. O tempo do ciclo
inclui esperar o relógio avançar. A leitura de memória ocorre depois de
mais cinco segundos. O encerramento aguarda o fim do último minuto.

As tabelas separam as 48 amostras de trabalho e as 12 de repouso. Os
valores com parênteses mostram a mediana e os extremos. O PSS distribui
o custo de páginas compartilhadas pelos processos que as usam. Somei
as parcelas dos processos do app e dividi os KiB por 1.024 para obter
MiB. As parcelas da janela e do processo principal excluem os demais.
Não provoquei a coleta de lixo.

| Série | Dias de coleta | Tempo da medição (ms) | Atividades ao reabrir | Histórico ao reabrir | Atraso máximo (ms) |
| --- | ---: | ---: | ---: | ---: | ---: |
| A4 | 21/12/2026 | 3.600.053 | 106 | 1 | 53 |
| B4 | 21/12/2026 | 3.600.053 | 106 | 1 | 52 |
| B5 | 21/12/2026 | 3.600.052 | 106 | 1 | 53 |
| A5 | 21/12/2026 | 3.600.052 | 106 | 1 | 53 |

| Série | PSS em atividade (MiB) | PSS em repouso (MiB) | PSS no fim (MiB) |
| --- | ---: | ---: | ---: |
| A4 | 570,01 (526,22–593,86) | 415,99 (401,52–429,83) | 430,25 |
| B4 | 556,16 (531,96–560,93) | 396,66 (392,61–398,78) | 400,51 |
| B5 | 555,32 (523,46–561,03) | 396,24 (392,55–398,86) | 400,8 |
| A5 | 574,46 (539,19–591,11) | 415,34 (399,67–427,18) | 428,24 |

| Processos e interface | A4 | B4 | B5 | A5 |
| --- | ---: | ---: | ---: | ---: |
| PSS principal em MiB | 144,5 (129,03–161,98) | 128,42 (126,15–129,22) | 128,5 (126,65–129,68) | 145,72 (129,2–161,69) |
| PSS da janela em MiB | 345,28 (309,26–349,47) | 346,44 (323,76–350,52) | 345,6 (314,52–349,38) | 345,78 (312,85–349,13) |
| Processos | 4 (4–4) | 4 (4–4) | 4 (4–4) | 4 (4–4) |
| Elementos do DOM | 9.390 (9.390–9.390) | 9.390 (9.390–9.390) | 9.390 (9.390–9.390) | 9.390 (9.390–9.390) |

| Repouso | PSS principal (MiB) | PSS da janela (MiB) | Processos | Elementos do DOM |
| --- | ---: | ---: | ---: | ---: |
| A4 | 145,36 (133,34–157,13) | 194,82 (192,15–197,39) | 4 (4–4) | 9.390 (9.390–9.390) |
| B4 | 126,53 (125,9–126,84) | 194,79 (191,44–196,83) | 4 (4–4) | 9.390 (9.390–9.390) |
| B5 | 126,24 (125,83–126,97) | 194,15 (191,05–196,96) | 4 (4–4) | 9.390 (9.390–9.390) |
| A5 | 145,48 (133,43–157,17) | 192,82 (190,25–195,66) | 4 (4–4) | 9.390 (9.390–9.390) |

As duas tabelas seguintes mostram as medianas dos oito ciclos de trabalho de cada bloco, em MiB, primeiro para o conjunto dos processos e depois para o processo principal, onde fica o menu da bandeja.

| Série | Bloco 1 | Bloco 2 | Bloco 3 | Bloco 4 | Bloco 5 | Bloco 6 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| A4 | 557,09 | 563,19 | 568,56 | 574,39 | 580,75 | 586,48 |
| B4 | 551,96 | 554,13 | 555,64 | 556,94 | 559 | 557,88 |
| B5 | 552,07 | 554,8 | 556,34 | 556,04 | 556,22 | 556,59 |
| A5 | 559,95 | 565,13 | 573,15 | 575,49 | 582,67 | 585,2 |

| Principal em MiB | Bloco 1 | Bloco 2 | Bloco 3 | Bloco 4 | Bloco 5 | Bloco 6 | Último menos primeiro |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| A4 | 132,49 | 136,98 | 142,84 | 146,62 | 152,43 | 157,88 | 25,39 |
| B4 | 127,42 | 128,37 | 128,73 | 128,56 | 128,98 | 128,82 | 1,4 |
| B5 | 127,74 | 128,5 | 128,55 | 128,53 | 128,73 | 128,83 | 1,09 |
| A5 | 135 | 139,79 | 144,95 | 147,6 | 153,69 | 157,66 | 22,66 |

| Tempo em ms | A4 | B4 | B5 | A5 |
| --- | ---: | ---: | ---: | ---: |
| Segunda janela | 883,5 (860–967) | 829 (692–860) | 833,5 (810–886) | 846,5 (808–945) |
| Fechar a janela | 15 (3–39) | 6 (4–36) | 6,5 (3–40) | 7 (3–36) |
| Editar | 231,5 (213–288) | 238 (217–273) | 234 (215–326) | 238,5 (218–268) |
| Desfazer | 420 (395–441) | 418 (397–456) | 423,5 (399–441) | 423 (398–497) |
| Trocar a busca | 104 (99–155) | 105 (98–131) | 106 (98–127) | 107 (100–159) |
| Iniciar foco | 58 (36–86) | 55 (29–84) | 52,5 (31–84) | 52 (37–100) |
| Encerrar foco | 54,5 (28–74) | 55 (31–72) | 55,5 (31–79) | 60 (33–100) |
| Ciclo de trabalho | 4.043,5 (3.893–4.202) | 3.974,5 (3.845–4.106) | 3.982 (3.852–4.087) | 4.019,5 (3.913–4.186) |

| Mediana em atividade | B4 menos A4 | B5 menos A5 |
| --- | ---: | ---: |
| PSS em MiB | -13,85 | -19,14 |
| PSS principal em MiB | -16,08 | -17,22 |
| PSS da janela em MiB | 1,16 | -0,18 |
| Segunda janela em ms | -54,5 | -13 |
| Fechar a janela em ms | -9 | -0,5 |
| Editar em ms | 6,5 | -4,5 |
| Desfazer em ms | -2 | 0,5 |
| Trocar a busca em ms | 1 | -1 |
| Iniciar foco em ms | -3 | 0,5 |
| Encerrar foco em ms | 0,5 | -4,5 |
| Ciclo de trabalho em ms | -69 | -37,5 |

### Interpretação e limites

No processo principal, a mediana do último bloco de atividade superou
a do primeiro em 25,39 MiB e 22,66 MiB na v0.50.0. Na v0.51.0, as
variações foram 1,40 MiB e 1,09 MiB. Em repouso, o PSS mediano total
da v0.51.0 ficou 19,33 MiB abaixo do da v0.50.0 no primeiro par e
19,11 MiB abaixo no segundo. A diferença persistiu ao inverter a ordem.
As diferenças usam as leituras em KiB antes do arredondamento.

O processo da janela teve medianas de atividade próximas nas duas
versões. A maior diferença apareceu no processo principal, onde a prova
do menu encontrou referências às listas completas de tarefas. O ciclo
mediano levou perto de quatro segundos nas duas versões. Ao editar,
desfazer e buscar, a direção da diferença de tempo se inverteu de um par
para o outro. Esses dados sustentam a melhoria de memória nesta carga.
Duas comparações na mesma máquina são insuficientes para estabelecer um
ganho geral de velocidade ou prever o consumo de uma sessão mais longa.

Em cada ciclo de trabalho, a janela extra saiu da lista do Electron e a janela
original conservou a identidade. Ao fim de cada ensaio, havia uma janela,
quatro processos e 9.390 elementos no documento. Ao reabrir, conferi as
25 mil tarefas, as 5 mil conclusões e as 53 sessões de foco encerradas,
cinco delas no aquecimento. Os tempos de cada sessão e a ordem dos
registros persistiram. A integridade e os vínculos do banco passaram
nas quatro conferências.

## Medições anteriores com 25 mil tarefas (E154)

No E154, a bateria de desempenho tinha três cenários. O terceiro media
o efeito de 25 mil tarefas na lista e na busca.

Cada cenário cria um perfil sintético. A prova maior importa o backup
com o executável, abre a Entrada e mede até a primeira tarefa ficar
visível. Depois confere o total do `bootstrap`, o ID e o título da última
tarefa. Mede a troca da busca de 09999 para 24999 até a primeira sair
e a última aparecer. O resultado precisa ser único e abrir o painel da
tarefa esperada. A lista inicial deve renderizar de 1 a 250 linhas.

Com 25 mil tarefas, a abertura levou 1.206 ms, a leitura inicial dos dados
193 ms e a troca de busca 16 ms. A primeira tela tinha 140 linhas e 6.762
nós no DOM. São números de uma rodada local. As medições do CI e as
rodadas seguintes estão no [Progresso](PLANO.md). A prova com 25 mil
não cria um novo limite de tempo para as máquinas do CI.

Para medir memória, consulte [o roteiro de desenvolvimento](DESENVOLVIMENTO.md).
No E154 o ensaio comparava as bases de 10 mil e 25 mil tarefas, com
cinco aberturas de cada uma. As medianas dos pacotes públicos e a matriz de
escalas emuladas ficam no [plano da fase](PLANO-INTERACOES.md).

## Ensaio de 04/12/2026 com 10 mil tarefas

Data: 04/12/2026
App: `release/linux-unpacked/rea-todoist` (build de produção)
Ambiente local: WSL2 Ubuntu 24.04, Electron 45.

## Metodologia

O teste `e2e/performance.spec.ts`:

1. gera um backup JSON válido com 10.000 tarefas na Caixa de entrada e 20 projetos vazios;
2. importa o backup no binário empacotado com `--import-backup`;
3. abre o app com perfil SQLite temporário;
4. mede:
   - tempo até a primeira linha de tarefa ficar visível;
   - tempo do IPC `bootstrap` com 10.000 tarefas;
   - busca por uma tarefa específica;
   - arrastar a primeira tarefa para depois da segunda;
   - desfazer a reordenação;
   - quantidade de linhas renderizadas e nós DOM.
5. valida que ainda é possível carregar mais 200 tarefas.

Comando:

```bash
npm run test:perf
```

Em 04/12, o CI usava uma etapa própria após a suíte E2E (`Performance test 10k tasks`).

## Resultado antes das otimizações

| Métrica | Valor |
|---|---:|
| Tempo até a lista | 6.738 ms |
| IPC `bootstrap` | 69 ms |
| Busca | 219 ms |
| Reordenar por drag | 14.737 ms |
| Undo da reordenação | 4.455 ms |
| Linhas renderizadas | 10.000 |
| Nós DOM | 245.490 |

Gargalos:

- todas as 10.000 tarefas eram montadas no React e no DOM;
- o drag enviava 10.000 itens no IPC e gravava snapshots de 10.000 tarefas no histórico;
- o undo restaurava 10.000 snapshots e re-renderizava a lista inteira.

## Resultado depois das otimizações

| Métrica | Valor |
|---|---:|
| Tempo até a lista | 599 ms |
| IPC `bootstrap` | 71 ms |
| Busca | 28 ms |
| Reordenar por drag | 697 ms |
| Undo da reordenação | 191 ms |
| Linhas renderizadas | 200 |
| Nós DOM | 5.393 |
| Linhas após “Mostrar mais” | 400 |

## Correções aplicadas

1. **Renderização progressiva**: cada grupo renderiza 200 tarefas por vez. Um botão “Mostrar mais tarefas” e um `IntersectionObserver` carregam o próximo bloco ao chegar perto do fim. O DOM inicial cai de 245 mil para cerca de 5 mil nós.
2. **Reordenação fracionária**: arrastar uma tarefa agora calcula um `childOrder` fracionário entre os vizinhos e envia **um único item** ao backend. O fallback de renumerar o grupo só ocorre quando o espaço fracionário se esgota.
3. **Histórico menor**: o undo/redo de reordenação grava apenas os snapshots das tarefas efetivamente movidas.
4. **Teste unitário** em `src/renderer/src/lib/reorder.test.ts` cobre início, fim, vizinhos e esgotamento fracionário.

## Resultado no CI

Run `47456790965`, runner Ubuntu:

| Métrica | Valor |
|---|---:|
| Importar backup | 781 ms |
| Tempo até a lista | 1.415 ms |
| IPC `bootstrap` | 119 ms |
| Busca | 52 ms |
| Reordenar por drag | 919 ms |
| Undo da reordenação | 268 ms |
| Linhas renderizadas | 200 |
| Nós DOM | 5.393 |

Os limites do teste de performance são generosos para CI: startup < 20 s, bootstrap < 3 s, busca < 2 s, reordenação < 3 s e undo < 3 s.
