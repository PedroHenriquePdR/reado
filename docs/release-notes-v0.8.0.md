# ReaDo v0.8.0

Organização, histórico e dados: seções arquiváveis e móveis, duplicar
projeto e seção, a Atividade, a Produtividade do Todoist com metas e karma,
as formas de data e de recorrência que faltavam, a importação completa do
Todoist e o CSV do projeto. O detalhe de cada item está no `CHANGELOG.md`.

## Antes de atualizar

- **O banco é migrado** (esquema 16 → 19: seções arquivadas, Atividade e a
  origem das importações). Antes de migrar, o app guarda uma cópia do banco
  em `pre-migration/`, na pasta de dados. Não volte para a v0.7.0 depois de
  abrir a v0.8.0: se precisar voltar, use essa cópia.
- **Backups:** a v0.8.0 lê os backups das versões anteriores. A v0.7.0
  recusa, com aviso, um backup feito pela v0.8.0.
- **Subprojetos:** agora vão até 3 níveis abaixo do projeto, como no
  Todoist (antes, 2).
- **Produtividade:** a tela passou a ser a do Todoist (Diário, Semanal e
  Karma). Os cartões e o histórico de 30 dias saíram; as concluídas ficam em
  "Ver todas as tarefas concluídas".
- **Importação do Todoist:** as tarefas da Caixa de entrada vão para a Caixa
  de entrada do ReaDo, e as notas viram comentários. A prioridade de um CSV
  do Todoist estava invertida e agora está certa; "todo dia 15", como o
  Todoist escreve no CSV, agora é todo mês no dia 15.
- Instale por cima da versão anterior. Os dados ficam na pasta de dados do
  usuário e são preservados.

## Novidades

- **Seções:** arquivar (com as tarefas, que voltam ao desarquivar), mover
  para outro projeto, duplicar e copiar o link, no menu da seção como no
  Todoist.
- **Projetos:** duplicar ("Ações do projeto" → "Duplicar") e o "…" de cada
  projeto na barra lateral.
- **Atividade:** tudo o que muda fica registrado (adicionada, concluída,
  movida, arquivada…). A visão tem relatórios prontos, filtros por projeto,
  ação e data, e exportar em Markdown. O painel da tarefa mostra o
  histórico dela.
- **Produtividade como no Todoist:** metas diária e semanal, sequências,
  dias de folga e modo férias, níveis de karma (de Iniciante a Iluminado),
  a tendência do karma e a comemoração ao bater a meta.
- **Datas e recorrências:** "fim do mês", "meados de janeiro", "3ª segunda
  de maio", "algum dia", "amanhã de manhã", "a cada 3 horas", "todo
  trimestre", "dia sim, dia não", "todo 3º dia útil", "a cada 3 dias úteis"
  e "every mon, fri at 20:00". O que o Todoist não aceita tem aviso.
- **Limites:** até 100 etiquetas por tarefa, contador perto do limite e o
  texto colado longo vai para a descrição.
- **Importação completa do Todoist (JSON):** subprojetos, favoritos, quadro,
  seções arquivadas, etiquetas com cor, filtros, concluídas no histórico,
  comentários e lembretes. Reimportar o mesmo export não duplica.
- **CSV do projeto:** exportar no formato do Todoist (com datas relativas) e
  importar num projeto existente; criar um modelo a partir de um CSV.

## Limitações conhecidas

- Instaladores sem assinatura: o Windows mostra o SmartScreen (M8).
- No macOS, a instalação automática de atualizações exige um app assinado.
- A Caixa de entrada não recebe seções (nem ao importar, nem ao mover uma
  seção), diferente do Todoist.
- No Linux, o ReaDo ainda não se registra para tipos de arquivo, então não
  aparece no "Abrir com…" do sistema; `reado arquivo.pdf` funciona.
- Validação manual no Windows desta versão ainda não feita (ver
  `docs/manual-test-matrix.md`).

## Checksums SHA-256

Preenchidos com os artefatos do CI da tag `v0.8.0`.
