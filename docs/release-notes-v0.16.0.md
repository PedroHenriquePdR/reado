# ReaDo v0.16.0

Ajustes do que ficou de fora na v0.15.0 e mais uma rodada de comparação com
o Todoist instalado (9.37). O detalhe está no `CHANGELOG.md`.

## Antes de atualizar

- **Sem migração de banco** (o esquema continua em 21). A v0.16.0 lê os
  backups das versões anteriores.
- Instale por cima da versão anterior. Os dados ficam na pasta de dados do
  usuário e são preservados.

## Novidades

- **Comentários de projeto:**
  - podem ser editados ("···" → Editar comentário);
  - a aba "Atividade" mostra os eventos do projeto dentro do quadro;
  - ao mesclar um backup, eles entram junto.
- **Etiquetas e filtros:**
  - o título da etiqueta vem sem "@";
  - o caminho "Filtros e Etiquetas /" fica no topo;
  - o clique direito numa linha de Filtros e Etiquetas abre o menu (favoritos, copiar link, abrir em nova janela, excluir).

## Limitações conhecidas

- Ficam fora: o sino de notificações, a descrição do filtro e o que depende
  da nuvem.
- Instaladores sem assinatura: o Windows mostra o SmartScreen (M8).
- No macOS, a instalação automática de atualizações exige um app assinado.
- Validação manual no Windows desta versão e das v0.8.0 a v0.15.0 ainda não
  feita (ver `docs/manual-test-matrix.md`).

## Checksums SHA-256

Preenchidos com os artefatos do CI da tag `v0.16.0`.
