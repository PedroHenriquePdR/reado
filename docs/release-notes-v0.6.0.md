# ReaDo v0.6.0

Captura e rotina do dia: filtros, Adicionar tarefa e lembretes com a escrita do
Todoist, adiar e concluir para sempre, calendário semanal e comentários com
Markdown, busca e anexos colados. O detalhe de cada item está no `CHANGELOG.md`.

## Antes de atualizar

- **O banco é migrado** (esquema 12 → 14: lembretes antes da tarefa e busca em
  comentários). Antes de migrar, o app guarda uma cópia do banco em
  `pre-migration/`, na pasta de dados. Não volte para a v0.5.0 depois de abrir
  a v0.6.0: se precisar voltar, use essa cópia.
- **Backups:** a v0.6.0 lê os backups das versões anteriores. A v0.5.0 recusa,
  com aviso, um backup feito pela v0.6.0.
- **Filtros salvos:** a sintaxe de filtros mudou para a do original. Na primeira
  abertura, um aviso lista os filtros que usam vírgula, `/`, `*`, `##` ou `\`
  e agora são lidos de outro jeito.
- Instale por cima da versão anterior. Os dados ficam na pasta de dados do
  usuário e são preservados.

## Novidades

- **Filtros com a sintaxe do Todoist:** datas antes e depois (`vencimento antes
  de: segunda`), `##Projeto` com subprojetos, `/Seção`, curingas (`#Trab*`),
  períodos (`este mês`, `próximos 7 dias`), vírgula para várias listas e escape
  com `\`.
- **Lembretes:** antes da tarefa (10 min a 1 semana), lembrete automático
  opcional, **Concluir** e **Adiar** direto na notificação (Windows e macOS) e
  "Enviar lembrete de teste" nas Preferências.
- **Adicionar tarefa como no original:** sugestões ao digitar `#`, `/`, `@` e
  `%`, com "Criar…"; `/Seção`; descrição com a seta para baixo; lembrete com
  `!`; prioridade com `!!1`; `a cada!` para repetir a partir da conclusão;
  início e fim da repetição; e a opção de desligar o reconhecimento de datas.
- **Ações da tarefa:** adiar (também em lote e nas Atrasadas), concluir para
  sempre uma recorrente, tarefa não concluível (`* ` no começo), copiar como
  texto, `Shift+Ctrl+C` para copiar o link e colar várias linhas como várias
  tarefas.
- **Em breve e calendário:** Atrasadas e Hoje no topo, títulos com a data,
  calendário semanal, barra "Sem data", "+N mais", adicionar num dia e as
  ocorrências futuras das recorrentes.
- **Comentários:** editar (com a marca "editado"), excluir com Desfazer,
  Markdown e links em títulos, descrições e comentários, busca global pelo
  texto dos comentários, arrastar e colar anexos (inclusive imagem copiada),
  colar um arquivo na lista para criar uma tarefa com ele e abrir um arquivo
  com o ReaDo para anexá-lo a uma tarefa nova.

## Limitações conhecidas

- Instaladores sem assinatura: o Windows mostra o SmartScreen (M8).
- No macOS, a instalação automática de atualizações exige um app assinado.
- Ficaram para a v0.7.0: o teclado do original (E41) e o passe de
  acessibilidade.
- No Linux, o ReaDo ainda não se registra para tipos de arquivo, então não
  aparece no "Abrir com…" do sistema; `reado arquivo.pdf` funciona.
- Os botões da notificação (Concluir e Adiar) foram testados de forma
  automática, mas ainda não à mão no Windows e no macOS (roteiro M7, itens 5.5
  a 5.9).
- Validação manual no Windows desta versão ainda não feita (ver
  `docs/manual-test-matrix.md`).

## Checksums SHA-256

Preenchidos com os artefatos do CI da tag `v0.6.0`.
