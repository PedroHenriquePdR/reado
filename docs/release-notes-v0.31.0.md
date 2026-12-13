# ReaDo v0.31.0

Edite a tarefa sem sair da lista. Formate títulos, descrições e comentários com a seleção ou o teclado. A Adição rápida, a busca e a navegação acompanham a preferência de movimento do sistema.

## Antes de atualizar

- O banco permanece no esquema 25. Mantenha uma cópia de segurança atual.
- O texto continua salvo em Markdown. Os novos controles de edição funcionam offline.
- Conclua os envios de comentários ou recupere os rascunhos antes de encerrar a janela. A recuperação de um envio que falhou em outra tarefa só vale na mesma janela.

## Novidades

- Na lista, use o lápis, Editar ou Ctrl+E. Edite a vizinha com Ctrl+↑ ou Ctrl+↓. Um único desfazer reverte as mudanças da linha, inclusive etiquetas e lembretes. Se outra janela alterar o mesmo campo, confira o rascunho antes de salvar.
- Selecione o texto e use a barra de formatação. Alt+F10 leva o foco aos botões. Ctrl+K abre o editor de link. Descrições e comentários também aceitam listas, citação e título.
- Q e Busca abrem em 100 ms e fecham em 200 ms. A próxima ação interrompe a saída. Com movimento reduzido a mudança é imediata.
- Repetir Enter enquanto o app salva não duplica o envio. O editor conserva o texto em caso de falha. Ao colar imagens em sequência num comentário, a ordem de entrada é preservada.

## Limitações conhecidas

- O sino de notificações, a IA, as funções de equipe e localização e os
  serviços que dependem da nuvem continuam fora do ReaDo.
- Os instaladores ainda não têm assinatura. O Windows pode mostrar o
  SmartScreen (M8). No macOS, a instalação automática de atualizações
  exige um app assinado.
- A v0.17.0 teve um teste rápido no Windows. A validação manual desta
  versão continua pendente (ver `docs/manual-test-matrix.md`).

## Checksums SHA-256

Preenchidos com os artefatos do CI da tag `v0.31.0`.
