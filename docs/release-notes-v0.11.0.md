# ReaDo v0.11.0

O backup `.zip` do Todoist entra inteiro de uma vez, e a página do projeto
e os Relatórios ficam como no Todoist instalado (9.37). O detalhe de cada
item está no `CHANGELOG.md`.

## Antes de atualizar

- **Migração do banco para o esquema 20** (a descrição do projeto). A
  migração roda sozinha na primeira abertura, e o backup automático de antes
  da migração continua valendo. A v0.11.0 lê os backups das versões
  anteriores; um banco aberto na v0.11.0 não abre mais numa versão anterior.
- Instale por cima da versão anterior. Os dados ficam na pasta de dados do
  usuário e são preservados.

## Novidades

- **Importar o backup do Todoist:** em Preferências → Backups → Importar do
  Todoist, escolha o `.zip` do backup do Todoist, sem extrair. Todos os
  projetos entram numa importação só, que se desfaz num passo; o nome do
  projeto vem sem o " [id]" do arquivo, e a Entrada do Todoist vai para a
  Entrada do ReaDo.
- **Projeto como no Todoist:** "Meus projetos /" ao lado das setas; a
  descrição do projeto sob o título ("Adicionar uma descrição"), que também
  vem na importação do JSON do Todoist; e, no projeto vazio, o rodapé
  "Inspire-se", com "Comece com um modelo" (aplica um dos seus templates ao
  projeto aberto) e "Importar tarefas de um CSV".
- **Relatórios como no Todoist:** setas e "Exportar" na barra do topo, o
  título grande abaixo, e os filtros de projeto, ação e data em chips com
  menu. Os dias aparecem como "dez 7 · Segunda-feira".

## Correções

- No calendário semanal, o leitor de tela passa a ouvir as tarefas de cada
  dia, e não só a data e a contagem.

## Limitações conhecidas

- Instaladores sem assinatura: o Windows mostra o SmartScreen (M8).
- No macOS, a instalação automática de atualizações exige um app assinado.
- Ficam fora, por dependerem da nuvem ou de colaboração: "Enviar por e-mail
  tarefas para este projeto", "Compartilhar" e "Insights" no projeto;
  espaços de trabalho e pessoas nos Relatórios.
- Validação manual no Windows desta versão e das v0.8.0, v0.9.0 e v0.10.0
  ainda não feita (ver `docs/manual-test-matrix.md`).

## Checksums SHA-256

Preenchidos com os artefatos do CI da tag `v0.11.0`.
