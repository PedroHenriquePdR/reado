# ReaDo v0.10.0

Telas como no Todoist instalado: a barra lateral, a visão Filtros e
Etiquetas, o painel da tarefa em modal, o Adicionar tarefa compacto, o
cabeçalho das visões e os títulos dos dias, comparados com o Todoist 9.37.
O detalhe de cada item está no `CHANGELOG.md`.

## Antes de atualizar

- **Sem migração de banco** (o esquema continua em 19). A v0.10.0 lê os
  backups das versões anteriores.
- **A barra lateral mudou:** Buscar, Entrada, Hoje, Em breve, Filtros e
  Etiquetas e Relatórios, como no Todoist. "Caixa de entrada" agora se chama
  "Entrada". Produtividade fica no menu do título de Relatórios, e os
  projetos arquivados, no botão do cabeçalho de Projetos.
- **Relatórios** é a antiga Atividade.
- **O painel da tarefa** abre no centro, em duas colunas, e não mais na
  lateral.
- **O Adicionar tarefa** é um cartão compacto no topo da lista; fechar com
  texto pede confirmação.
- Instale por cima da versão anterior. Os dados ficam na pasta de dados do
  usuário e são preservados.

## Novidades

- **Barra lateral como a do Todoist** e a visão **Filtros e Etiquetas**
  (`g v`).
- **Painel da tarefa em modal de duas colunas**, com ↑ ↓ para a tarefa
  anterior e a seguinte, "···" com Excluir e os campos na ordem do original
  (Projeto, Data, Prazo, Prioridade, Etiquetas, Lembretes).
- **Adicionar tarefa compacto:** o destino primeiro, os chips do que foi
  reconhecido, × e o botão vermelho ↑; a janela rápida do atalho global com
  o mesmo formato.
- **Cabeçalho das visões:** setas ‹ › de voltar e avançar no topo, e o
  título grande com "N tarefas" embaixo.
- **Títulos dos dias** como no Todoist: "dez 12 · Sábado" e
  "dez 6 · Hoje · Domingo"; o grupo de atrasadas se chama "Atrasada".

## Correções

- Abrir a busca ou um menu pelo teclado com o mouse parado em cima não troca
  mais o item escolhido nem abre submenus sozinho.
- Soltar uma tarefa na barra lateral pelo teclado às vezes deixava o arrasto
  aberto.

## Limitações conhecidas

- Instaladores sem assinatura: o Windows mostra o SmartScreen (M8).
- No macOS, a instalação automática de atualizações exige um app assinado.
- O projeto ainda não tem descrição, caminho "Meus projetos /" e o rodapé
  "Inspire-se" do Todoist, e os Relatórios ainda não têm os filtros em chips
  (ficam para a próxima versão).
- No Linux, o Todoist não tem a janela rápida global; o ReaDo mantém a sua.
- Validação manual no Windows desta versão e da v0.9.0 ainda não feita (ver
  `docs/manual-test-matrix.md`).

## Checksums SHA-256

Preenchidos com os artefatos do CI da tag `v0.10.0`.
