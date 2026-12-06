# ReaDo v0.7.0

Planejamento e visões: o teclado do Todoist, prazo e duração das tarefas,
Desfazer em seções, filtros, lembretes e templates, o "Mostrar" do original
com a visão Concluídas, a busca e os comandos num menu só (Quick Find) e
lista, painel e calendário em qualquer visão. O detalhe de cada item está no
`CHANGELOG.md`.

## Antes de atualizar

- **O banco é migrado** (esquema 14 → 16: prazo e duração das tarefas). Antes
  de migrar, o app guarda uma cópia do banco em `pre-migration/`, na pasta de
  dados. Não volte para a v0.6.0 depois de abrir a v0.7.0: se precisar voltar,
  use essa cópia.
- **Backups:** a v0.7.0 lê os backups das versões anteriores. A v0.6.0 recusa,
  com aviso, um backup feito pela v0.7.0.
- **Teclas que mudaram de função**, para ficarem iguais às do Todoist:
  - `t` escolhe a data, e não mais `D`. Agora `d` escolhe o prazo e `Shift+D`
    remove o prazo;
  - `v` move a tarefa, e não mais `M`;
  - `e` conclui a tarefa, e não mais edita.

  A ajuda (`?`) mostra o mapa completo.
- **Excluir uma seção também exclui as tarefas dela**, como no Todoist. A
  confirmação diz quantas tarefas vão junto, e um único Desfazer devolve tudo.
- **Tarefas concluídas ficam escondidas por padrão** nas listas, como no
  original. Para mostrá-las numa visão, use **Mostrar → Tarefas concluídas**.
- **Layouts:** os botões de lista, quadro e calendário do cabeçalho saíram.
  Agora a escolha fica em **Mostrar → Layout** (ou `Shift+V`).
- Instale por cima da versão anterior. Os dados ficam na pasta de dados do
  usuário e são preservados.

## Novidades

- **Teclado do Todoist:**
  - teclas da tarefa em foco e sequências como `g h`, `g u`, `g c` e `o p`;
  - seleção com `Shift+↑/↓`, `Ctrl+A`, `Ctrl+clique` e `Shift+clique`;
  - teclas de projeto e do calendário;
  - ajuda de atalhos num painel à direita.
- **Mover pelo teclado:** `Shift+Espaço` pega a tarefa ou o cartão do quadro.
  As setas movem, `Espaço` solta e `Esc` devolve. Durante o arrasto, `F6` leva
  a tarefa para a barra lateral. Com o mouse, solte a tarefa num projeto ou em
  Hoje na barra lateral.
- **Prazo:** um dia-limite, separado do vencimento. Aparece no painel, no menu
  da tarefa e em `{sexta}` no Adicionar tarefa. Também vale nos filtros
  (`prazo antes de:`, `sem prazo`) e para ordenar e agrupar. O backup e a
  importação do Todoist trazem o prazo.
- **Duração:** de 15 minutos a 23 h 59. Pode ser escolhida no seletor de data
  ou escrita no Adicionar tarefa (`por 45m`, `15:00-16:30`). Na lista, a tarefa
  mostra o intervalo de horário. Na semana do calendário, vira um bloco do
  tamanho da duração, e arrastar a borda muda a duração.
- **Desfazer:** agora cobre criar, renomear, reordenar e excluir seções, os
  filtros, os lembretes e os templates.
- **"Mostrar" do Todoist:**
  - filtrar a visão por data, prioridade e etiqueta;
  - mostrar as concluídas;
  - ordenar por projeto e por prazo, e agrupar por data de criação;
  - "Redefinir tudo".
- **Visão Concluídas (`g c`):** as conclusões por dia, com filtros por projeto
  e por data.
- **Quick Find (`Ctrl+K`):** busca e comandos num menu só. Aceita a sintaxe de
  filtros (`#Projeto & p1`), busca nas concluídas, guarda as buscas recentes e
  permite salvar a busca como filtro.
- **Quadro:**
  - navegação completa pelo teclado;
  - colunas reordenáveis e recolhíveis, com "Sem seção" sempre primeiro;
  - 50 cartões por coluna, com "Mostrar mais";
  - fora de projeto, as colunas são os grupos da visão, e soltar um cartão
    numa coluna aplica a data, a prioridade, o projeto ou a etiqueta dela.
- **Calendário em qualquer visão:** projetos, etiquetas e filtros, além de Hoje
  e Em breve.
- **Acessibilidade:** a verificação automática cobre as telas novas, nos temas
  claro e escuro.

## Limitações conhecidas

- Instaladores sem assinatura: o Windows mostra o SmartScreen (M8).
- No macOS, a instalação automática de atualizações exige um app assinado.
- No painel fora de projeto, o valor aplicado ao soltar um cartão numa coluna
  é uma regra do ReaDo, ainda não conferida no Todoist.
- No Linux, o ReaDo ainda não se registra para tipos de arquivo, então não
  aparece no "Abrir com…" do sistema; `reado arquivo.pdf` funciona.
- Validação manual no Windows desta versão ainda não feita (ver
  `docs/manual-test-matrix.md`).

## Checksums SHA-256

Preenchidos com os artefatos do CI da tag `v0.7.0`.
