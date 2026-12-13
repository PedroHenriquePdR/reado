# ReaDo v0.27.0

Uma tarefa marcada para segunda às 9h continua na segunda às 9h mesmo
que o computador mude de fuso. Os avisos de 30 minutos antes continuam
às 8h30 no relógio local.

## Antes de atualizar

- A migração 23 guarda a hora local junto ao instante de gravação.
  Mantenha uma cópia do banco ou um backup anterior à atualização para
  poder voltar de versão. Versões antigas recusam o novo esquema.
- Nos dados antigos, o ReaDo usa o fuso registrado quando reconhece a zona
  e ela coincide com o dia salvo. Caso contrário, usa a hora exibida na
  máquina que faz a migração ou restauração. Confira compromissos antigos
  importados de outro fuso quando a origem for incerta.

## Novidades

- **Viagem.** A lista e o cálculo de atraso acompanham o relógio do sistema.
  A janela aberta atualiza os horários quando volta ao foco ou vira o minuto.
  O fuso em Geral continua somente leitura.
- **Repetição.** Uma série semanal mantém a hora ao cruzar o horário de verão.
  Uma tarefa de três em três horas continua avançando, inclusive à noite.
- **Lembretes.** Os relativos acompanham a tarefa. Um aviso agendado para
  um instante fixo e um adiamento conservam esse instante na mudança de fuso.
  Desfazer a remoção da hora recupera também o automático original.
- **Backup.** Restaurar ou mesclar tarefas em outro fuso preserva a hora
  local sem alterar tarefas que já existiam no destino da mesclagem.

## Limitações conhecidas

- O sino de notificações, a IA, as funções de equipe e localização e os
  serviços que dependem da nuvem continuam fora do ReaDo.
- Os instaladores ainda não têm assinatura. O Windows pode mostrar o
  SmartScreen (M8). No macOS, a instalação automática de atualizações
  exige um app assinado.
- A v0.17.0 teve um teste rápido no Windows. A validação manual desta
  versão continua pendente (ver `docs/manual-test-matrix.md`).

## Checksums SHA-256

Preenchidos com os artefatos do CI da tag `v0.27.0`.
