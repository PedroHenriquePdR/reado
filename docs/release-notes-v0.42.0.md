# ReaDo v0.42.0

Os pacotes do ReaDo ficaram menores. Cada um inclui apenas o módulo SQLite do seu sistema e arquitetura. A estrutura dos dados continua a mesma.

## Antes de atualizar

- Faça um backup em Configurações → Backups. Guarde uma cópia separada. O esquema continua na versão 25.
- A verificação e o download automáticos são opcionais. A instalação continua dependendo de uma ação sua.

## Novidades

- Os instaladores passam por uma conferência da versão, do formato e da arquitetura do SQLite antes da distribuição.
- O teste de atualização no Windows usa uma instalação da v0.41.0 com dados de demonstração. Depois da atualização, compara seis tabelas com os dados da instalação anterior.
- A conferência visual cobre a Entrada, a Adição rápida, a Lista, o Painel, a Tabela e o Calendário com os temas claro e escuro em seis tamanhos de janela.
- As verificações repetem a navegação por teclado em escalas de 100%, 125%, 150% e 200% e conferem a fonte usada para desenhar o texto.

## Limitações conhecidas

- O sino de notificações, a IA, as funções de equipe e localização e os
  serviços que dependem da nuvem continuam fora do ReaDo.
- Os instaladores ainda não têm assinatura. O Windows pode mostrar o
  SmartScreen (M8). No macOS, a instalação automática de atualizações
  exige um app assinado.
- A v0.17.0 teve um teste rápido no Windows. A validação manual desta
  versão continua pendente (ver `docs/manual-test-matrix.md`).

## Checksums SHA-256

Preenchidos com os artefatos do CI da tag `v0.42.0`.
