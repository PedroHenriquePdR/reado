# ReaDo v0.29.0

Traga os comentários de projeto do JSON do Todoist e mantenha a
visualização de cada projeto novo. Ao restaurar um backup, as subtarefas
que você recolheu continuam recolhidas.

## Antes de atualizar

- Faça um backup antes de atualizar. A v0.29.0 leva o banco ao esquema 25.
  Versões anteriores não abrem o banco atualizado.
- Ao atualizar da v0.28.0 ou anterior, abra a interface uma vez para
  transferir o estado das subtarefas antes de exportar pela linha de
  comando. O backup automático espera essa transferência.
- Sem ID de origem, uma nota cujo texto mudou pode entrar como uma nova
  nota. Um CSV não tem identificadores estáveis para evitar duplicatas.

## Novidades

- As notas de projeto do JSON entram no projeto indicado ou na Entrada.
  Reimportar o mesmo arquivo preserva suas edições. O relatório indica as
  notas sem destino e os anexos externos, que o ReaDo não baixa.
- Crie um projeto em Lista, Painel, Calendário ou Tabela por importação
  ou modelo. A exportação em CSV leva a visualização do projeto.
- Recolha subtarefas numa janela e veja a outra acompanhar a mudança.
  A restauração de uma cópia antiga sem essa informação abre a árvore.
- Ao editar ou excluir um comentário, os anexos removidos permanecem
  no perfil por pelo menos 30 dias. A limpeza ocorre ao abrir o app,
  quando nenhum comentário ou ação de desfazer ou refazer precisa deles.
  Arquivos antigos sem histórico suficiente permanecem no disco.
- A restauração cria cada anexo em um arquivo exclusivo e rejeita conteúdo
  Base64 inválido. Uma falha na operação preserva os arquivos anteriores.

## Limitações conhecidas

- O sino de notificações, a IA, as funções de equipe e localização e os
  serviços que dependem da nuvem continuam fora do ReaDo.
- Os instaladores ainda não têm assinatura. O Windows pode mostrar o
  SmartScreen (M8). No macOS, a instalação automática de atualizações
  exige um app assinado.
- A v0.17.0 teve um teste rápido no Windows. A validação manual desta
  versão continua pendente (ver `docs/manual-test-matrix.md`).

## Checksums SHA-256

Preenchidos com os artefatos do CI da tag `v0.29.0`.
