# ReaDo v0.26.0

Na semana do calendário, clique em um horário livre para criar uma tarefa
ou arraste um bloco para mudar o início. A prévia mostra a hora de destino.

## Antes de atualizar

- O banco permanece no esquema 22. A atualização preserva os dados e os
  backups das versões anteriores.
- Ao soltar em **Sem data**, a tarefa perde a data e uma eventual repetição.
  Use **Desfazer** se tiver escolhido esse destino por engano.

## Novidades

- **Semana.** Ao clicar ou arrastar na grade, o início se ajusta ao quarto
  de hora mais próximo. Ao mover o bloco na horizontal, o ReaDo conserva
  a hora exata e a duração. Arraste a borda de baixo para ajustar a duração.
- **Adição rápida.** Um clique na grade leva o dia, a hora e o projeto ao
  editor. Você pode escolher outra hora ou remover a data antes de salvar.
- **Dia todo.** Soltar na faixa acima das horas retira o horário e mantém
  a duração. Na barra **Sem data**, a tarefa fica sem dia e sem horário.
- **Mês.** O dia segue a célula sob o ponteiro e a hora é preservada. A grade
  deixa de rolar sozinha perto do rodapé. Para navegar durante o arraste,
  use a roda do mouse ou o touchpad.

## Limitações conhecidas

- O sino de notificações, a IA, as funções de equipe e localização e os
  serviços que dependem da nuvem continuam fora do ReaDo.
- Os instaladores ainda não têm assinatura. O Windows pode mostrar o
  SmartScreen (M8). No macOS, a instalação automática de atualizações
  exige um app assinado.
- A v0.17.0 teve um teste rápido no Windows. A validação manual desta
  versão continua pendente (ver `docs/manual-test-matrix.md`).

## Checksums SHA-256

Preenchidos com os artefatos do CI da tag `v0.26.0`.
