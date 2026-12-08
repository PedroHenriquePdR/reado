# ReaDo v0.17.0

Mais uma rodada de espelhamento com o Todoist instalado (9.37): o quadro,
a descrição do filtro e o menu das linhas de Filtros e Etiquetas. O detalhe
está no `CHANGELOG.md`.

## Antes de atualizar

- **Migração de banco:** o esquema passa de 21 para 22 (a descrição do
  filtro). A migração roda sozinha na primeira abertura.
- **Backups:** a v0.17.0 lê os backups das versões anteriores. Um backup
  feito na v0.17.0 não abre em versões anteriores.
- Instale por cima da versão anterior. Os dados ficam na pasta de dados do
  usuário e são preservados.

## Novidades

- **Quadro:**
  - a coluna sem seção se chama "(Nenhuma seção)";
  - os cartões mostram a primeira linha da descrição;
  - as subtarefas aparecem como "0/2" e ficam listadas dentro do cartão, recolhíveis;
  - a última coluna é "Adicionar seção".
- **Filtros:** o filtro aberto tem "Adicionar uma descrição" sob o título.
- **Filtros e Etiquetas,** no clique direito numa linha:
  - "Editar";
  - nas etiquetas, também "Adicionar etiqueta acima/abaixo".

## Limitações conhecidas

- Ficam fora: o sino de notificações e o que depende da nuvem (por exemplo,
  as etiquetas compartilhadas).
- Instaladores sem assinatura: o Windows mostra o SmartScreen (M8).
- No macOS, a instalação automática de atualizações exige um app assinado.
- A validação manual no Windows desta versão e das v0.8.0 a v0.16.0 ainda não
  foi feita (ver `docs/manual-test-matrix.md`).

## Checksums SHA-256

Preenchidos com os artefatos do CI da tag `v0.17.0`.
