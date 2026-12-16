# ReaDo v0.41.0

O Calendário mostra lado a lado as tarefas que ocupam o mesmo horário. Você pode ajustar a duração pelo teclado e conferir o horário de destino enquanto arrasta uma tarefa.

## Antes de atualizar

- Faça um backup em Configurações → Backups. Guarde uma cópia separada. O esquema continua na versão 25.
- A verificação e o download automáticos são opcionais. A instalação continua dependendo de uma ação sua.

## Novidades

- Na semana, tarefas de dia inteiro têm uma faixa com rolagem própria. Se houver muitos compromissos simultâneos, role a grade na horizontal para alcançar todos.
- Com a tarefa em foco, use Tab para chegar à borda inferior. As setas para cima e para baixo ajustam a duração em passos de 15 minutos. Enter confirma e Esc cancela.
- Arraste para outro dia na mesma altura para conservar a hora. Para escolher outro horário, acompanhe a indicação na grade. Soltar fora da área de destino cancela a mudança.
- A semana e o mês respeitam o fim da repetição. O último dia continua disponível. Uma tentativa fora da série preserva a tarefa e os lembretes.
- Desfazer recupera o horário anterior e os lembretes. Uma alteração já salva em outra janela fica protegida contra uma resposta atrasada.
- Na importação de JSON, uma data exata incompatível com a regra de repetição é mantida com um aviso. A tarefa continua com a data e a hora do arquivo.

## Limitações conhecidas

- O sino de notificações, a IA, as funções de equipe e localização e os
  serviços que dependem da nuvem continuam fora do ReaDo.
- Os instaladores ainda não têm assinatura. O Windows pode mostrar o
  SmartScreen (M8). No macOS, a instalação automática de atualizações
  exige um app assinado.
- A v0.17.0 teve um teste rápido no Windows. A validação manual desta
  versão continua pendente (ver `docs/manual-test-matrix.md`).

## Checksums SHA-256

Preenchidos com os artefatos do CI da tag `v0.41.0`.
