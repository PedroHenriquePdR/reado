# ReaDo v0.3.1

Hotfix de integridade de dados e de rede. Não muda o banco nem o formato de
backup: instale por cima da v0.3.0.

## Correções

- **Desfazer etiqueta não apaga mais os vínculos.** Desfazer ou refazer a
  edição, o favorito ou a reordenação de uma etiqueta tirava essa etiqueta de
  todas as tarefas. Também vale para o histórico gravado por versões antigas.
- **Subtarefas em ciclo não travam mais o app.** Uma tarefa não pode virar
  subtarefa de uma descendente, e dados importados com ciclo deixam de travar o
  app e de esconder tarefas.
- **Tarefa nova nasce sem prioridade (P4).** Antes, toda tarefa criada sem
  prioridade explícita ficava P1 (urgente, bandeira vermelha). As tarefas P1
  criadas antes desta versão continuam como estão; um assistente para revisá-las
  chega na v0.4.0.
- **A interface volta a não acessar a rede.** A exceção do GitHub, criada para o
  updater, estava aplicada à interface e não ao updater. Agora só o updater
  acessa os hosts do GitHub Releases.
- **Atualização só é instalada pelo botão.** Ao fechar o app, uma atualização
  baixada não é mais aplicada sozinha, porque os instaladores ainda não são
  assinados (M8).
- **Backups manuais preservados.** A rotação do backup automático apagava
  também os backups manuais salvos na mesma pasta.
- **“Restaurar padrões” preserva o backup automático.** Antes, ele zerava a pasta
  e desligava o backup. Salvar as Preferências agora envia só o que mudou.
- **Restaurar projeto** traz de volta só as tarefas arquivadas junto com ele;
  restaurar uma tarefa traz só as subtarefas arquivadas junto com ela.
- **Tarefas não ficam mais invisíveis.** Uma tarefa restaurada de um projeto
  arquivado ou excluído vai para a Caixa de entrada, e desfazer uma edição de
  tarefa cuja seção foi excluída tira a tarefa da seção.

## Qualidade

- CI também em pull requests (testes, auditoria, typecheck e E2E no app
  empacotado).
- 85 testes unitários (incluindo testes com SQLite real em memória) e 21 E2E.

## Instalação

- **Windows x64:** execute `ReaDo-0.3.1-x64.exe`
- **macOS arm64:** abra `ReaDo-0.3.1-arm64.dmg` e arraste o ReaDo para Applications
- **Linux:** dê permissão e execute `ReaDo-0.3.1-x86_64.AppImage`

Quem está na v0.3.0 pode atualizar por **Preferências → Atualizações**. Os
instaladores ainda **não são assinados/notarizados** (M8).

## Checksums SHA-256

Preenchidos com os artefatos do CI da tag `v0.3.1`.
