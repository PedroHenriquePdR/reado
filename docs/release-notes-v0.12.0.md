# ReaDo v0.12.0

Os menus do projeto e dos Relatórios ficam como no Todoist instalado (9.37).
O detalhe está no `CHANGELOG.md`.

## Antes de atualizar

- **Sem migração de banco** (o esquema continua em 20). A v0.12.0 lê os
  backups das versões anteriores.
- Instale por cima da versão anterior. Os dados ficam na pasta de dados do
  usuário e são preservados.

## Novidades

- **Menu do projeto na ordem do Todoist**, com as entradas novas:
  - "Adicionar projeto acima" e "Adicionar projeto abaixo";
  - "Copiar link para o projeto";
  - "Aplicar um template", que põe as seções e tarefas de um template salvo
    no projeto aberto.
- **Relatórios:** "···" ao lado de "Exportar", com "Copiar link"; a hora de
  cada evento aparece como no Todoist ("dez 7 2026 10:30").

## Limitações conhecidas

- Ficam fora: "Abrir em nova janela" (o ReaDo tem uma janela só) e
  "Comentários" de projeto; "Compartilhar" e "Gerenciar extensões"
  dependem da nuvem.
- Instaladores sem assinatura: o Windows mostra o SmartScreen (M8).
- No macOS, a instalação automática de atualizações exige um app assinado.
- Validação manual no Windows desta versão e das v0.8.0 a v0.11.0 ainda não
  feita (ver `docs/manual-test-matrix.md`).

## Checksums SHA-256

Preenchidos com os artefatos do CI da tag `v0.12.0`.
