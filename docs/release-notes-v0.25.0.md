# ReaDo v0.25.0

Ao criar uma tarefa, escolha uma data e a repetição, personalize a barra de ações
ou escreva tudo no título. Confira os exemplos e as mudanças no `CHANGELOG.md`.

## Antes de atualizar

- O esquema do banco permanece em 22. A v0.25.0 lê os backups anteriores.
- Instale por cima da versão anterior. Os dados existentes são preservados.
- Ao usar filtros com projetos de nomes parecidos, coloque o nome entre
  aspas para indicar exatamente qual deles deseja buscar.

## Novidades

- **Datas e repetições.** Experimente `cada 2 dias`, `toda 3ª sexta` e
  `todo 25 de dezembro`. Em inglês, use `every 2 weeks`, `every 15th` ou
  `next month`. O ReaDo respeita o fim do mês e os limites da repetição.
- **Projetos e filtros.** Use `#` ou `№` para escolher um projeto. Nos
  filtros, nomes conhecidos com espaços dispensam aspas. Os critérios
  seguintes, como `p1`, continuam valendo.
- **Seletor de data.** Use **+ → Data** para escolher uma série. A prévia
  mantém a repetição e o horário. Se o texto estiver incompleto, corrija
  a expressão antes de salvar.
- **Criação na lista.** Abra o editor na própria lista para usar as ações
  da Adição rápida. A opção **Personalizar** do menu **+** escolhe os
  atalhos visíveis.

## Limitações conhecidas

- O sino de notificações, a IA, as funções de equipe e localização e os
  serviços que dependem da nuvem continuam fora do ReaDo.
- Os instaladores ainda não têm assinatura. O Windows pode mostrar o
  SmartScreen (M8). No macOS, a instalação automática de atualizações
  exige um app assinado.
- A v0.17.0 teve um teste rápido no Windows. A validação manual desta
  versão continua pendente (ver `docs/manual-test-matrix.md`).

## Checksums SHA-256

Preenchidos com os artefatos do CI da tag `v0.25.0`.
