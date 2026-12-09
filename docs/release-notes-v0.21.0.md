# ReaDo v0.21.0

Espelhamento medido 2: as regras de estilo do Todoist instalado (9.37) foram
lidas pelo DevTools e com o MCP de engenharia reversa REA, sem mexer na
conta, e aplicadas ao ReaDo. O detalhe está no `CHANGELOG.md`.

## Antes de atualizar

- **Sem migração de banco** (o esquema continua em 22). A v0.21.0 lê os
  backups das versões anteriores.
- Instale por cima da versão anterior. Os dados ficam na pasta de dados do
  usuário e são preservados.

## Novidades

- **Quadro:** colunas, cartões, cabeçalhos e "Adicionar seção" têm as medidas, as bordas e as sombras do Todoist.
- **Busca:** as linhas de resultado têm a altura, o recuo e as fontes do Todoist.
- **Seletor de data:** os dias aparecem em círculos de 24 px, como no Todoist.
- **Comentários:** o autor, o horário e o texto têm as fontes do Todoist, com uma linha entre um comentário e outro.
- **Título da visão:** não fica mais cortado no quadro, no calendário e na tabela.

## Limitações conhecidas

- Ficam fora: o sino de notificações, a IA, os recursos de equipe e
  localização, e o que depende da nuvem.
- O layout Calendário ainda não foi lido: o CSS dele só carrega quando essa
  tela é aberta no Todoist.
- Instaladores sem assinatura: o Windows mostra o SmartScreen (M8).
- No macOS, a instalação automática de atualizações exige um app assinado.
- Validação manual no Windows: a v0.17.0 teve um teste rápido. Esta versão
  ainda não foi testada (ver `docs/manual-test-matrix.md`).

## Checksums SHA-256

Preenchidos com os artefatos do CI da tag `v0.21.0`.
