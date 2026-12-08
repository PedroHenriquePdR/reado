# ReaDo v0.19.0

Espelhamento com o Todoist instalado (9.37), agora medido: além de comparar
as telas, esta versão mede as duas aplicações pelo DOM (tamanhos, fontes,
cores e espaçamentos) e ajusta o ReaDo aos números do original. O detalhe
está no `CHANGELOG.md`.

## Antes de atualizar

- **Sem migração de banco** (o esquema continua em 22). A v0.19.0 lê os
  backups das versões anteriores.
- Instale por cima da versão anterior. Os dados ficam na pasta de dados do
  usuário e são preservados.
- **Mudança visível:** desfazer, refazer, selecionar e "Adicionar tarefa" no
  topo da visão, e "Adiar" nas atrasadas, ficam escondidos por padrão, como
  no Todoist. Eles voltam em Configurações → Geral → "Botões extras do
  ReaDo". Os atalhos funcionam sempre.

## Novidades

- **Linha de tarefa:**
  - mostra a descrição;
  - a data aparece com ícone;
  - as subtarefas aparecem como "feitas/total";
  - "Projeto / Seção" fica à direita;
  - a linha tem as medidas do Todoist.
- **Adição rápida:**
  - realça as partes reconhecidas;
  - o chip de data tem um ×;
  - o "+" abre as ações da tarefa (Descrição, Projeto, Data, Anexo, Prioridade, Lembretes, Etiquetas, Prazo).
- **Menus de projeto:** abrem com o clique direito na barra lateral e seguem a ordem e os nomes do Todoist.
- **Medidas do Todoist** nos menus, na barra lateral, no cabeçalho da visão, nos títulos de grupo e no painel da tarefa.

## Limitações conhecidas

- Ficam fora: o sino de notificações, a IA, os recursos de equipe e
  localização, e o que depende da nuvem.
- Instaladores sem assinatura: o Windows mostra o SmartScreen (M8).
- No macOS, a instalação automática de atualizações exige um app assinado.
- Validação manual no Windows: a v0.17.0 teve um teste rápido. Esta versão
  ainda não foi testada (ver `docs/manual-test-matrix.md`).

## Checksums SHA-256

Preenchidos com os artefatos do CI da tag `v0.19.0`.
