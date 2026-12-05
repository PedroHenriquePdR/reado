# ReaDo v0.5.0

Subprojetos, opções de visão, favoritos de etiquetas e filtros, e o esquema de
cores do Todoist atual. O detalhe de cada item está no `CHANGELOG.md`.

## Antes de atualizar

- **O banco é migrado** (esquema 11 → 12: ordem das tarefas no dia). Antes de
  migrar, o app guarda uma cópia do banco em `pre-migration/`, na pasta de
  dados. Não volte para a v0.4.0 depois de abrir a v0.5.0: se precisar voltar,
  use essa cópia.
- **Backups:** a v0.5.0 lê os backups das versões anteriores. A v0.4.0 recusa,
  com aviso, um backup feito pela v0.5.0.
- Instale por cima da versão anterior. Os dados ficam na pasta de dados do
  usuário e são preservados.

## Novidades

- **Pacote .deb para Ubuntu e Debian** (anexado depois da publicação):
  `sudo apt install ./ReaDo-0.5.0-amd64.deb`. Instala o atalho no menu e as
  dependências. O AppImage continua disponível.

- **Subprojetos:** projetos dentro de projetos, até 3 níveis. A barra lateral
  mostra a árvore, com recolher e expandir; “Adicionar subprojeto” no menu do
  projeto, “Projeto pai” em Editar projeto, ou arrastar para os lados na barra
  lateral. Excluir ou arquivar leva os subprojetos junto, num passo só de
  desfazer. O cabeçalho de um subprojeto mostra o caminho até ele.
- **Opções de visão:** em cada lista, agrupar (data, prioridade, projeto,
  etiqueta ou o agrupamento da visão) e ordenar (manual, data, prioridade, nome
  ou criação). A escolha fica guardada por visão e vai junto no backup.
- **Ordem do dia:** Hoje e cada dia do Em breve têm a sua própria ordem;
  arrastar ali não mexe mais na ordem do projeto.
- **Favoritos para etiquetas e filtros**, pelo menu “…” da própria visão. A
  seção Favoritos mostra projetos, filtros e etiquetas juntos. Filtros podem ser
  reordenados arrastando.
- **Esquema de cores do original:** a paleta passou a ser a atual do Todoist,
  com as 20 cores (valores conferidos no app Todoist 9.37.0). As cores seguem o
  tema: no escuro usam a variante clara, como o original. A data da tarefa
  ganhou amanhã em laranja e os próximos 7 dias em roxo. A importação do
  Todoist não perde mais nenhuma cor.

## Correções

- Reordenar projetos não embaralha mais a lista quando há favoritos.
- As visões de etiqueta e de filtro não permitem mais arrastar, porque isso
  mudava a ordem dos projetos.
- Alternar entre lista e quadro não entra mais no Desfazer.

## Limitações conhecidas

- Instaladores sem assinatura: o Windows mostra o SmartScreen (M8).
- No macOS, a instalação automática de atualizações exige um app assinado.
- Ficaram para a próxima versão: sintaxe de filtros completa, lembretes
  relativos e automáticos com ações na notificação, melhorias do “Adicionar
  tarefa”, comentários, quadro com arrastar entre colunas e importação do
  Todoist pela API.
- Reordenar filtros ainda não entra no Desfazer.
- Seções ainda não entram no Desfazer; inglês parcial e seletor de idioma
  escondido (v0.6.0).
- Validação manual no Windows desta versão ainda não feita (ver
  `docs/manual-test-matrix.md`).

## Checksums SHA-256

Preenchidos com os artefatos do CI da tag `v0.5.0`.
