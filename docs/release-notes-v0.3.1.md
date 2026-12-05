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

```text
61878b1d32fe104efd48e44d0f98b7ce11e5b9ca145c60213bb19c23fd3e3b1f  ReaDo-0.3.1-x86_64.AppImage
904482463c5253513220d01711a95dbd1ab6edaf9711907ecbbdf29818046ab9  latest-linux.yml
df83a1e611c6924e2b53564b30cc8e2d9b8bd1849c3046c81871666fc049035a  ReaDo-0.3.1-x64.exe
c618bcdd008ebe2004ce6c4be5eaec192269dbd7b9ed034e18a44524786a16b1  ReaDo-0.3.1-x64.exe.blockmap
cd242e37cc54c9314f4e712b7957a65131a855ad150e5ca22e4091093d38e56b  latest.yml
cb22dd6e1f8f63c3c53803d07f8fa286fca37c1df390bcabb1104912e510714a  ReaDo-0.3.1-arm64.dmg
b693dcdb2373958ae3789c4653d37ee793b6f1496ab3bf05db5706a223c77954  ReaDo-0.3.1-arm64.dmg.blockmap
8a658cea7813958579842572e605a6db14d61f0297654c54ce1a18a301047bc8  ReaDo-0.3.1-arm64.zip
7b723a5da361e68435571862b3709995ecdd7d9c16cfeabc6a3a258bdf9f0735  ReaDo-0.3.1-arm64.zip.blockmap
431242943146cce51ee28dfde139f6bd77d2f131a53fd3dea95745efcf773974  latest-mac.yml
```
