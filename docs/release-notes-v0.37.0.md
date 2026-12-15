# ReaDo v0.37.0

Esta versão acelera a busca e a seleção em listas grandes, reforça a recuperação de dados e mantém as janelas em sincronia durante as atualizações.

## Antes de atualizar

- Faça um backup em Configurações → Backups. Guarde uma cópia separada. O esquema continua na versão 25.
- Para substituir os dados, use o arquivo completo gerado pelo ReaDo. Se faltar uma tabela obrigatória ou o ReaDo não conseguir fazer a cópia de segurança antes da restauração, seus dados atuais ficam intactos. A opção **Mesclar** continua aceitando arquivos parciais.
- A verificação e o download automáticos são opcionais. A instalação continua dependendo de uma ação sua.

## Novidades

- A busca por projeto ou etiqueta e a seleção de intervalos grandes ficaram mais rápidas.
- Mover uma tarefa na mesma seção preserva as subtarefas. Em dias já ordenados, o app grava só as posições que mudaram.
- O botão **Desfazer** de cada aviso continua ligado à ação original, mesmo quando outra janela altera a lista. Se uma operação exceder o espaço do histórico, os dados ficam intactos e você pode repetir em lotes menores.
- Se o banco de dados vier de uma versão mais nova, o ReaDo preserva o arquivo. Se houver um erro ao abri-lo, o app mostra como localizar a pasta para recuperação.
- As janelas abertas mostram o mesmo andamento do download. O ReaDo impede novos pedidos durante a transferência e a instalação.
- Em Configurações, digite o nome de uma opção. Percorra as sugestões com as setas, abra com Enter ou limpe a busca com Esc.

## Limitações conhecidas

- O sino de notificações, a IA, as funções de equipe e localização e os
  serviços que dependem da nuvem continuam fora do ReaDo.
- Os instaladores ainda não têm assinatura. O Windows pode mostrar o
  SmartScreen (M8). No macOS, a instalação automática de atualizações
  exige um app assinado.
- A v0.17.0 teve um teste rápido no Windows. A validação manual desta
  versão continua pendente (ver `docs/manual-test-matrix.md`).

## Checksums SHA-256

Preenchidos com os artefatos do CI da tag `v0.37.0`.
