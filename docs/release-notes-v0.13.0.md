# ReaDo v0.13.0

O Em breve, os anexos e as subtarefas ficam como no Todoist instalado
(9.37), conferidos tela a tela. O detalhe está no `CHANGELOG.md`.

## Antes de atualizar

- **Sem migração de banco** (o esquema continua em 20). A v0.13.0 lê os
  backups das versões anteriores.
- Instale por cima da versão anterior. Os dados ficam na pasta de dados do
  usuário e são preservados.

## Novidades

- **Em breve como no Todoist:**
  - o mês ("Dezembro 2026 ▾"), com um calendário para ir a um dia;
  - "‹ Hoje ›" para andar de semana em semana;
  - a faixa com os 7 dias, com o de hoje marcado.
- **Anexos abrem dentro do app:**
  - imagens inteiras e textos lidos;
  - os outros arquivos com "Abrir no aplicativo padrão";
  - no "···", baixar uma cópia;
  - as imagens aparecem como miniatura no comentário.
- **Subtarefas como no Todoist:**
  - progresso (feitas/total) e "Ocultar concluídos";
  - as concluídas por último;
  - ao abrir uma subtarefa, um chip com a tarefa pai leva de volta a ela.
- **Filtros e Etiquetas:** "···" com "Copiar link".

## Limitações conhecidas

- PDF não abre dentro do app (a política de segurança do app proíbe frames
  e plugins): ele abre no aplicativo padrão.
- "Abrir em nova janela", "Copiar link da imagem" e o que depende da nuvem
  ficam fora.
- Instaladores sem assinatura: o Windows mostra o SmartScreen (M8).
- No macOS, a instalação automática de atualizações exige um app assinado.
- Validação manual no Windows desta versão e das v0.8.0 a v0.12.0 ainda não
  feita (ver `docs/manual-test-matrix.md`).

## Checksums SHA-256

Preenchidos com os artefatos do CI da tag `v0.13.0`.
