# ReaDo v0.33.0

Nesta versão, os controles de filtros e etiquetas ficam junto de cada item. Também ajustamos os formulários para que você consiga terminar uma edição em janelas pequenas.

## Antes de atualizar

- Faça um backup em Configurações → Backups antes de atualizar. O esquema 25 permanece o mesmo.
- Se você editar um filtro ou uma etiqueta em duas janelas, a segunda gravação vai avisar quando o item já tiver mudado. O rascunho fica aberto para você conferir.

## Novidades

- Em Filtros e Etiquetas, passe o ponteiro sobre uma linha ou use Tab para encontrar Favoritos, Editar e Mais ações. Shift+F10 abre o menu e Esc devolve o foco ao controle.
- Escolha a cor e o favorito no formulário. Na criação de um filtro, desfazer remove o filtro e o favorito juntos. O campo de consulta mantém a prévia local, os avisos e os exemplos.
- Em janelas pequenas, você pode rolar o formulário sem perder os botões de ação. Trocar o idioma em outra janela preserva o rascunho.
- A Adição rápida deixa uma margem de 32 px em telas estreitas. Configurações tem altura máxima de 940 px.
- Os testes agora conferem as telas em seis larguras nos temas claro e escuro. O pacote usa Electron 45.7.0.

## Limitações conhecidas

- O sino de notificações, a IA, as funções de equipe e localização e os
  serviços que dependem da nuvem continuam fora do ReaDo.
- Os instaladores ainda não têm assinatura. O Windows pode mostrar o
  SmartScreen (M8). No macOS, a instalação automática de atualizações
  exige um app assinado.
- A v0.17.0 teve um teste rápido no Windows. A validação manual desta
  versão continua pendente (ver `docs/manual-test-matrix.md`).

## Checksums SHA-256

Preenchidos com os artefatos do CI da tag `v0.33.0`.
