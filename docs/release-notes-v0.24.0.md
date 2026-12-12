# ReaDo v0.24.0

Arraste cartões entre colunas, navegue pelo teclado e insira tarefas
acima ou abaixo de um cartão. Os detalhes estão no `CHANGELOG.md`.

## Antes de atualizar

- O banco continua no esquema 22, sem migração. A v0.24.0 lê os backups
  das versões anteriores.
- Instale por cima da versão anterior. Os dados do usuário são preservados.
- Em painéis como Hoje, a ordem do quadro continua independente da ordem
  das tarefas no projeto.

## Novidades

- **Quadro.** O cartão acompanha o ponteiro e o destino fica realçado.
  Use a alça para mover uma coluna pelo teclado. Em Hoje e nos demais
  painéis fora de projeto, **Mostrar mais** revela 50 cartões por vez.
- **Atalhos.** Sem tarefa em foco, use C para abrir os comentários do
  projeto ou da Entrada e Ctrl+Shift+C para copiar o link da visão.
  Na lista de **Em breve**, use Shift+← e Shift+→ para mudar
  de semana. Pressione ? para consultar a ajuda.
- **Menus de contexto.** Na Tabela, abra o menu de uma tarefa com o
  botão direito ou Shift+F10. No Painel de um projeto, insira tarefas
  acima ou abaixo do cartão, inclusive ao colar várias linhas. Na fileira
  de datas, use **Adiar** nas tarefas recorrentes ou **Sem data** nas
  tarefas comuns com data.

## Limitações conhecidas

- O sino de notificações, a IA, as funções de equipe e localização e os
  serviços que dependem da nuvem continuam fora do ReaDo.
- Os instaladores ainda não têm assinatura. O Windows pode mostrar o
  SmartScreen (M8). No macOS, a instalação automática de atualizações
  exige um app assinado.
- A v0.17.0 teve um teste rápido no Windows. A validação manual desta
  versão continua pendente (ver `docs/manual-test-matrix.md`).

## Checksums SHA-256

Preenchidos com os artefatos do CI da tag `v0.24.0`.
