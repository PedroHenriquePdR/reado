# Changelog

Todas as mudanças relevantes do ReaDo.

## [0.1.0] — 2026-12-04

Primeira versão offline completa. Banco SQLite local por instalação, sem nuvem, telemetria ou chamadas de rede em segundo plano.

### Adicionado

- Aplicativo desktop em Electron + React + TypeScript + Vite.
- Banco SQLite local com migrações versionadas e Drizzle ORM.
- API IPC tipada com validação Zod e `contextIsolation`/`sandbox`.
- Caixa de entrada, Hoje, Em breve, projetos, seções e etiquetas.
- Quick add em português:
  - datas relativas (`hoje`, `amanhã`, `sexta`, `em 3 dias`, `semana que vem`);
  - horas (`às 18h`, `em 2 horas`, `meia hora`);
  - prioridades (`p1`–`p4`), etiquetas (`@casa`) e projetos (`#Trabalho`);
  - recorrência (`todo dia`, `toda sexta`, `a cada 2 semanas`, dias úteis).
- Tarefas com subtarefas, descrição, prioridade, vencimento, recorrência e etiquetas.
- Conclusão, reabertura e recorrência com avanço automático via RRULE.
- Comentários com anexos locais, abertura no app padrão e exclusão.
- Projetos com cor, favoritos, seções, edição e exclusão.
- Drag & drop para tarefas, projetos e seções.
- Busca global em tarefas, projetos, seções e etiquetas.
- Paleta de comandos com ações rápidas.
- Filtros com sintaxe Todoist (`today & @trabalho`, `p1`, `overdue`, `due:week`, etc.).
- Visão board por seções e visão calendário mensal.
- Produtividade: karma, sequência, gráfico de 7 dias e histórico de 30 dias.
- Templates de projeto reutilizáveis.
- Tema claro/escuro/sistema e preferências de hora/semana.
- Lembretes com notificações nativas.
- Tray, “ficar na bandeja”, quick add global (`Ctrl+Space`), badge e deep links `reado://`.
- Backup JSON com anexos, importação transacional, CLI offline e backup automático local.

### Qualidade

- 29 testes unitários de parser, seletores, busca, filtros e produtividade.
- Typecheck, build e empacotamento Linux/Windows/macOS.
- CI GitHub Actions com smoke test do app empacotado nas três plataformas.

### Limitações conhecidas

- Instaladores ainda não assinados/notarizados.
- Sem sincronização, multiusuário, menções ou colaboração (produto 100% offline).
- Backup/importação substitui o banco atual; não há merge incremental.
