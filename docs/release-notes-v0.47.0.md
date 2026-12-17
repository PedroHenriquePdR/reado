# ReaDo v0.47.0

A Adição rápida ganhou ajustes de contraste e movimento. A bandeja acompanha os atalhos escolhidos em Configurações. Ao reiniciar, o ReaDo traz a janela de volta para uma tela conectada.

## Antes de atualizar

- Faça um backup em Configurações → Backups. Guarde uma cópia separada. O esquema continua na versão 25.
- A verificação e o download automáticos são opcionais. A instalação continua dependendo de uma ação sua.

## Novidades

- A Adição rápida mostra “Nome da tarefa” no campo vazio. Se você ativar a redução de movimento durante a abertura do diálogo, a animação termina e o foco continua no título.
- Se o envio falhar na janela global, o aviso aparece junto do rascunho. Com a janela principal aberta, use Esc para ocultar a Adição rápida e retome o texto ao reabri-la. Se a Adição rápida for a última janela aberta, trocar de aplicativo preserva o rascunho e o envio em andamento.
- O app indica qual atalho entrou em conflito e conserva as combinações anteriores. Se outro aplicativo ocupar um atalho global, você pode limpar a preferência. O zoom permanece estável ao gravar uma combinação.
- Iniciar minimizado mantém a janela oculta mesmo que estivesse maximizada ao fechar. A maximização volta quando você abre a janela. Sem bandeja, a janela global oculta deixa de impedir o encerramento do app.
- Ampliamos os testes com uma base de 25 mil tarefas. No Windows, o ensaio de atualização confere as duas instalações e compara as exportações com o banco de um perfil de teste.

## Limitações conhecidas

- O sino de notificações, a IA, as funções de equipe e localização e os
  serviços que dependem da nuvem continuam fora do ReaDo.
- Os instaladores ainda não têm assinatura. O Windows pode mostrar o
  SmartScreen (M8). No macOS, a instalação automática de atualizações
  exige um app assinado.
- A v0.17.0 teve um teste rápido no Windows. A validação manual desta
  versão continua pendente (ver `docs/manual-test-matrix.md`).

## Checksums SHA-256

Preenchidos com os artefatos do CI da tag `v0.47.0`.
