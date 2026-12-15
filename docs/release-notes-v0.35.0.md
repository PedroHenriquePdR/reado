# ReaDo v0.35.0

Selecione várias tarefas e use Mais ações → Duplicar para criar as cópias de uma vez. No Painel, ficou mais fácil mover cartões entre colunas e continuar pelo teclado.

## Antes de atualizar

- Faça um backup em Configurações → Backups antes de atualizar. O esquema continua na versão 25.
- A duplicação mantém as subtarefas ativas, as etiquetas e as datas. Comentários, anexos e lembretes ficam nas tarefas de origem.
- Se um lote exceder o limite do histórico de desfazer, faça a operação em partes menores. O ReaDo recusa o lote antes de confirmar as alterações.

## Novidades

- Quando a seleção contém uma tarefa e uma de suas subtarefas ativas, a cópia preserva a relação entre elas. Você pode desfazer ou refazer o lote inteiro em um passo.
- Ao arquivar pela barra de seleção, a lista e a opção de desfazer acompanham a alteração.
- No Painel de um projeto, solte na área livre da coluna para colocar o cartão no final. Soltar fora das colunas ou sair do projeto cancela o movimento.
- Ao mover um cartão pelo teclado, o foco acompanha a tarefa. A seta horizontal atravessa uma coluna por vez, mesmo quando ela está recolhida. Use Shift+F10 para abrir o menu e Esc para retornar ao cartão.

## Limitações conhecidas

- O sino de notificações, a IA, as funções de equipe e localização e os
  serviços que dependem da nuvem continuam fora do ReaDo.
- Os instaladores ainda não têm assinatura. O Windows pode mostrar o
  SmartScreen (M8). No macOS, a instalação automática de atualizações
  exige um app assinado.
- A v0.17.0 teve um teste rápido no Windows. A validação manual desta
  versão continua pendente (ver `docs/manual-test-matrix.md`).

## Checksums SHA-256

Preenchidos com os artefatos do CI da tag `v0.35.0`.
