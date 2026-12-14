# ReaDo v0.32.0

A seleção em lote ficou mais compacta. A Tabela, o Painel e a lista Em breve mantêm os controles da tarefa ao alcance do mouse e do teclado nas janelas menores.

## Antes de atualizar

- Faça um backup em Configurações → Backups antes de atualizar. O esquema 25 permanece o mesmo.
- Se você usa a barra de ações em lote, procure Prazo, Prioridade e Concluir no botão Mais ações. A tecla de vírgula leva o foco ao botão Data.

## Novidades

- Na Tabela e no Painel, os quadrados de seleção agora ficam dentro da tarefa certa. Os títulos de subtarefas profundas continuam legíveis na Tabela.
- No Painel, os cartões de 260 px usam as cores de foco e seleção dos dois temas. Ao navegar com as setas, a barra deixa espaço para o próximo cartão.
- Em breve mantém os sete dias e o título do dia visíveis durante a rolagem. O mês e as setas da semana ficam no cabeçalho.
- Na semana do Calendário, Sem data passa para cima dos dias quando falta espaço. O arraste funciona nos dois sentidos. A tarefa mostra o início por inteiro e o intervalo completo fica disponível ao passar o ponteiro ou usar o leitor de tela.
- Na Lista, na Tabela e no Painel, use X e Shift com as setas para selecionar. A barra mostra a contagem, Data, Mover para, Etiquetas, Excluir e Mais ações. Também é possível adiar, arquivar e selecionar tudo pelo menu. Esc retorna à tarefa.
- Se uma exclusão em lote falhar, o foco retorna ao botão Excluir. Quando a tarefa sai da visão, o foco passa para outra tarefa ou para a área principal. Uma resposta atrasada preserva a seleção nova.
- Os testes do aplicativo empacotado conferem a fonte efetiva, cores, posições, cliques e foco nos temas claro e escuro usando dados de demonstração.

## Limitações conhecidas

- O sino de notificações, a IA, as funções de equipe e localização e os
  serviços que dependem da nuvem continuam fora do ReaDo.
- Os instaladores ainda não têm assinatura. O Windows pode mostrar o
  SmartScreen (M8). No macOS, a instalação automática de atualizações
  exige um app assinado.
- A v0.17.0 teve um teste rápido no Windows. A validação manual desta
  versão continua pendente (ver `docs/manual-test-matrix.md`).

## Checksums SHA-256

Preenchidos com os artefatos do CI da tag `v0.32.0`.
