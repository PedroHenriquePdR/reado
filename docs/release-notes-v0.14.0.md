# ReaDo v0.14.0

O painel da tarefa, as datas, os comentários, o menu da tarefa, a busca, o
Em breve e o topo da barra lateral ficam como no Todoist instalado (9.37),
conferidos tela a tela. O detalhe está no `CHANGELOG.md`.

## Antes de atualizar

- **Sem migração de banco** (o esquema continua em 20). A v0.14.0 lê os
  backups das versões anteriores.
- **Os ícones do topo da barra lateral saíram.** Preferências, tema e paleta
  de comandos ficam no menu do botão "ReaDo ▾"; a busca, em "Buscar".
- **Repetir** agora fica no rodapé do seletor de data, como no Todoist.
- Instale por cima da versão anterior. Os dados ficam na pasta de dados do
  usuário e são preservados.

## Novidades

- **Painel da tarefa:**
  - cada campo mostra o valor, ou o nome com "+" quando está vazio;
  - Projeto, Prioridade, Etiquetas e Lembretes abrem quadros como os do Todoist;
  - ao rolar, o topo mostra a tarefa.
- **Comentários:**
  - editar pelo "···", com "Cancelar" e "Atualizar";
  - "Comentar" é uma pílula que abre a caixa.
- **Linhas:**
  - a prioridade é a cor do círculo;
  - ao passar o mouse, aparecem editar, agendar e comentar;
  - as datas aparecem como no Todoist ("Amanhã", o dia da semana, "dez 20").
- **Menu da tarefa:** a ordem do Todoist, com a data e a prioridade em filas de ícones.
- **Buscar:** "Procurar ou digitar um comando…", com a navegação primeiro e atalhos como "G depois I".
- **Em breve:**
  - os dias seguem sem fim;
  - a barra do mês e da semana fica fixa e acompanha a rolagem.
- **Barra lateral:** o botão "ReaDo ▾", com o nome escolhido em Preferências, e o menu do perfil do Todoist.

## Limitações conhecidas

- Ficam fora:
  - "Abrir em nova janela" e os comentários de projeto (backlog);
  - remover um anexo ao editar um comentário;
  - o sino de notificações;
  - o que depende da nuvem.
- Datas futuras nas linhas: o formato segue a convenção do Todoist nos
  títulos e no seletor de data, mas não pôde ser conferido em tarefas reais.
- Instaladores sem assinatura: o Windows mostra o SmartScreen (M8).
- No macOS, a instalação automática de atualizações exige um app assinado.
- Validação manual no Windows desta versão e das v0.8.0 a v0.13.0 ainda não
  feita (ver `docs/manual-test-matrix.md`).

## Checksums SHA-256

Preenchidos com os artefatos do CI da tag `v0.14.0`.
