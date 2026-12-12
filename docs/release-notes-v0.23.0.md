# ReaDo v0.23.0

Escolha os atalhos da Adição rápida e confira o fuso do sistema nas
Configurações. Os detalhes estão no `CHANGELOG.md`.

## Antes de atualizar

- O banco continua no esquema 22, sem migração. A v0.23.0 lê os backups
  das versões anteriores.
- Instale por cima da versão anterior. Os dados do usuário são preservados.
- Backups antigos abrem com Projeto, Data, Prioridade e Anexo na barra.
  Os novos incluem a personalização da barra.

## Novidades

- **Adição rápida.** Pressione Q e digite um título para ver os atalhos.
  Abra **+ → Personalizar** e use o mouse ou o teclado para escolher e
  reordenar as ações. Projeto fica na barra e pode mudar de posição.
  O menu "+" mantém todas as ações. Antes de sair com um rascunho, o
  ReaDo pede confirmação.
- **Fuso horário.** Em **Configurações → Geral → Data & Hora**, o
  primeiro campo mostra o fuso do sistema. Ele é somente leitura.
  O cálculo das datas e o horário dos lembretes continuam os mesmos.
- A interface segue a ordem de fontes do Todoist instalado. No Linux,
  usa Noto Sans quando disponível.

## Limitações conhecidas

- O sino de notificações, a IA, as funções de equipe e localização e os
  serviços que dependem da nuvem continuam fora do ReaDo.
- Os instaladores ainda não têm assinatura. O Windows pode mostrar o
  SmartScreen (M8). No macOS, a instalação automática de atualizações
  exige um app assinado.
- A v0.17.0 teve um teste rápido no Windows. A validação manual desta
  versão continua pendente (ver `docs/manual-test-matrix.md`).

## Checksums SHA-256

Preenchidos com os artefatos do CI da tag `v0.23.0`.
