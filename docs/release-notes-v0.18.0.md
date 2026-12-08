# ReaDo v0.18.0

Mais uma rodada de espelhamento com o Todoist instalado (9.37): a barra
lateral, a busca, os relatórios e o layout Tabela. O detalhe está no
`CHANGELOG.md`.

## Antes de atualizar

- **Sem migração de banco** (o esquema continua em 22). A v0.18.0 lê os
  backups das versões anteriores.
- Instale por cima da versão anterior. Os dados ficam na pasta de dados do
  usuário e são preservados.
- **Mudança visível:** o grupo "Filtros e etiquetas" sai da barra lateral
  por padrão, como no Todoist. Filtros e etiquetas continuam na visão
  "Filtros e Etiquetas" e nos Favoritos. Para ter o grupo de volta, ligue
  em Configurações → Barra lateral.

## Novidades

- **Barra lateral:**
  - o grupo de projetos se chama "Meus projetos";
  - o rodapé tem "Ajuda e recursos", com os atalhos do teclado, as notas da versão e a verificação de atualizações.
- **Projeto, filtro e etiqueta:** sem a linha "N tarefas" sob o título.
- **Busca:**
  - o projeto da tarefa fica à direita, como "/ Projeto #";
  - a descrição aparece, com o trecho em negrito, quando é ela que bate;
  - um × fecha a busca, e o fundo não escurece.
- **Relatórios:** o "#" do projeto tem a cor dele, e a tarefa concluída tem um check na pílula.
- **Layout Tabela** em "Mostrar":
  - colunas Tarefa, Data e Prazo;
  - subtarefas recolhíveis.
- **"Mostrar: N":** passa a contar um layout diferente da lista.

## Limitações conhecidas

- Ficam fora: o sino de notificações, os links online de "Ajuda e
  recursos" e o que depende da nuvem.
- Instaladores sem assinatura: o Windows mostra o SmartScreen (M8).
- No macOS, a instalação automática de atualizações exige um app assinado.
- A validação manual no Windows desta versão e das v0.8.0 a v0.17.0 ainda não
  foi feita (ver `docs/manual-test-matrix.md`).

## Checksums SHA-256

Preenchidos com os artefatos do CI da tag `v0.18.0`.
