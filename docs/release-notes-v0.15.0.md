# ReaDo v0.15.0

Comentários de projeto, abrir em nova janela, remover anexo ao editar um
comentário, Produtividade em quadro e "Configurações", como no Todoist
instalado (9.37). O detalhe está no `CHANGELOG.md`.

## Antes de atualizar

- **Migração do banco para o esquema 21.**
  - A tabela de comentários é reconstruída para aceitar comentários de projeto.
  - Os comentários de tarefa e os anexos são preservados, e a migração confere as ligações antes de terminar.
  - O backup automático de antes da migração continua valendo. Um banco aberto na v0.15.0 não abre mais numa versão anterior.
- **"Preferências" agora se chama "Configurações",** como no Todoist.
- Instale por cima da versão anterior. Os dados ficam na pasta de dados do
  usuário e são preservados.

## Novidades

- **Comentários de projeto:** o balão no topo do projeto (e da Entrada) abre os comentários do projeto, com anexos. "Comentários" também está no menu do projeto.
- **Abrir em nova janela (Ctrl+Shift+N):** nos menus da tarefa, do projeto, dos Relatórios e de Filtros e Etiquetas. O que muda numa janela aparece nas outras.
- **Editar comentário:** cada anexo tem uma lixeira; "Atualizar" grava, e Ctrl+Z devolve.
- **Produtividade** abre num quadro sobre a tela atual.
- **Ao rolar uma lista,** o nome da visão aparece pequeno no topo; no Em breve, com o mês.

## Limitações conhecidas

- Mesclar um backup não traz os comentários de projeto; a restauração completa traz.
- A aba "Atividade" dos comentários de projeto leva aos Relatórios filtrados pelo projeto.
- Ficam fora: o sino de notificações e o que depende da nuvem.
- Instaladores sem assinatura: o Windows mostra o SmartScreen (M8).
- No macOS, a instalação automática de atualizações exige um app assinado.
- Validação manual no Windows desta versão e das v0.8.0 a v0.14.0 ainda não
  feita (ver `docs/manual-test-matrix.md`).

## Checksums SHA-256

Preenchidos com os artefatos do CI da tag `v0.15.0`.
