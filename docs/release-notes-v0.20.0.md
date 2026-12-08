# ReaDo v0.20.0

Espelhamento medido com o Todoist instalado (9.37): mais telas medidas pelo
DOM (tamanhos, fontes, cores e posições) e ajustadas aos números do
original. O detalhe está no `CHANGELOG.md`.

## Antes de atualizar

- **Sem migração de banco** (o esquema continua em 22). A v0.20.0 lê os
  backups das versões anteriores.
- Instale por cima da versão anterior. Os dados ficam na pasta de dados do
  usuário e são preservados.

## Novidades

- **Em breve:** o mês, "‹ Hoje ›" e a barra da semana têm as posições, os tamanhos e as cores do Todoist.
- **Filtros e Etiquetas:** o título, as seções e as linhas têm as medidas do Todoist.
- **Configurações:**
  - têm o tamanho, a sombra, os títulos, os rótulos e os seletores do Todoist;
  - seguem os textos do Todoist, como "Data & Hora" e "Começo da semana";
  - as opções próprias do ReaDo ficam no fim, em "Avançado".

## Limitações conhecidas

- Ficam fora: o sino de notificações, a IA, os recursos de equipe e
  localização, e o que depende da nuvem.
- Instaladores sem assinatura: o Windows mostra o SmartScreen (M8).
- No macOS, a instalação automática de atualizações exige um app assinado.
- Validação manual no Windows: a v0.17.0 teve um teste rápido. Esta versão
  ainda não foi testada (ver `docs/manual-test-matrix.md`).

## Checksums SHA-256

Preenchidos com os artefatos do CI da tag `v0.20.0`.
