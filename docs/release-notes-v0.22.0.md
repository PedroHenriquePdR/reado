# ReaDo v0.22.0

O calendário passa a abrir como no Todoist instalado (9.37): na semana, com
as horas. O detalhe está no `CHANGELOG.md`.

## Antes de atualizar

- **Sem migração de banco** (o esquema continua em 22). A v0.22.0 lê os
  backups das versões anteriores.
- Instale por cima da versão anterior. Os dados ficam na pasta de dados do
  usuário e são preservados.
- **Mudança visível:** o layout Calendário abre na semana. O mês continua
  disponível em "Mês", e a escolha fica salva.

## Novidades

- **Calendário em semana com horas:**
  - "O dia todo" no alto, para as tarefas sem hora;
  - as tarefas com hora aparecem no horário e com a duração, e a borda de baixo muda a duração;
  - uma linha marca a hora atual, e o calendário abre perto dela;
  - o título mostra o mês em negrito e o ano.
- Soltar uma tarefa com hora na coluna de outro dia muda o dia e mantém a hora.
- **Testes:** os testes da cadeia de migrações ganham um limite explícito (o CI de Windows passava de 5 s).

## Limitações conhecidas

- Ficam fora: o sino de notificações, a IA, os recursos de equipe e
  localização, e o que depende da nuvem.
- Instaladores sem assinatura: o Windows mostra o SmartScreen (M8).
- No macOS, a instalação automática de atualizações exige um app assinado.
- Validação manual no Windows: a v0.17.0 teve um teste rápido. Esta versão
  ainda não foi testada (ver `docs/manual-test-matrix.md`).

## Checksums SHA-256

Preenchidos com os artefatos do CI da tag `v0.22.0`.
