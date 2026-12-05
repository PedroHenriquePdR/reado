# ReaDo v0.4.0

Bugs e lacunas do dia a dia: desfazer confiável, recorrência sem erro de fuso,
filtros em português, menu da tarefa, subtarefas, teclado, parser do
“Adicionar tarefa”, importação do Todoist, lembretes e desempenho com 10 mil
tarefas. O detalhe de cada item está no `CHANGELOG.md`.

## Antes de atualizar

- **O banco é migrado** (esquema 7 → 11). Antes de migrar, o app guarda uma
  cópia do banco em `pre-migration/`, na pasta de dados. Não volte para a v0.3.x
  depois de abrir a v0.4.0: se precisar voltar, use essa cópia.
- **Backups usam o formato 2.** A v0.4.0 lê os backups antigos, mas versões
  anteriores não leem os backups feitos por ela.
- Instale por cima da versão anterior. Os dados ficam na pasta de dados do
  usuário e são preservados.

## Novidades

- **Menu da tarefa** (clique direito, Shift+F10 ou tecla Menu): agendar
  (Hoje, Amanhã, Fim de semana, Próxima semana, escolher data), prioridade,
  mover, recuar/promover, duplicar, copiar link, adicionar acima/abaixo,
  arquivar e excluir. Também no quadro, no calendário e em Arquivados.
- **Subtarefas de verdade:** até 5 níveis, recuar e promover (Ctrl+] e Ctrl+[),
  arrastar na horizontal para mudar o nível, recolher e expandir. Mover uma
  tarefa leva as subtarefas.
- **Reagendar:** “Reagendar” nas atrasadas, arrastar entre dias no Em breve e no
  calendário, e “Data” nas ações em lote. O Em breve mostra 14 dias seguidos,
  com “Adicionar tarefa” em cada dia.
- **Editor de recorrência** no painel (frequência, intervalo, dias, fim, modo “a
  partir da conclusão”) com prévia das próximas datas, e **seletor de data** com
  texto, atalhos, calendário e hora.
- **Teclado:** ↑/↓ (ou J/K) entre as tarefas, Enter abre, E edita, Ctrl+Enter
  conclui, 1–4 prioridade, D data, M mover, Delete exclui, Espaço seleciona. A
  paleta de comandos leva a qualquer lugar e age na tarefa em foco.
- **Filtros em português:** `hoje`, `atrasadas`, `próximos 7 dias`, `esta
  semana`, nomes com espaço entre aspas, e avisos quando uma parte da consulta
  não pode casar.
- **“Adicionar tarefa” mais preciso:** “dia 15”, “toda segunda e quarta”, “de 3
  em 3 dias”, “às 3 da tarde”; “até sexta” tira o “até” do título; frases como
  “Viagem de 2 semanas” e “Lavar as 2 toalhas” não viram mais data.
- **Importação do Todoist:** de uma vez só, com um único Desfazer, datas e
  repetições lidas direito, e um relatório do que ficou de fora.
- **Produtividade:** cada conclusão de uma tarefa recorrente conta.
- **Assistente de P1** (Preferências → Dados): revisa as tarefas que ficaram P1
  pelo padrão antigo e as passa para P4 num passo desfazível.
- **Registros do app** (Preferências → Dados): pasta com o log, para enviar junto
  quando relatar um problema.

## Correções

- Desfazer e refazer: cada ação é um passo só (lote, modelo, importação), uma
  falha no meio não deixa resto e o histórico não trava mais.
- Recorrência: o dia não muda mais com o fuso, a próxima data parte de hoje
  quando a tarefa está atrasada, COUNT e UNTIL terminam, e “dia 31” cai no
  último dia do mês.
- Desfazer “Criar projeto” não apaga mais tarefas que já existiam com o mesmo
  projeto.
- Lembretes: tarefas arquivadas não disparam, atrasados chegam num resumo,
  notificações desligadas não acumulam, e mudar a data leva os lembretes junto.
- Painel e diálogos: Esc descarta só a edição do campo, fechar salva, o foco
  volta para onde estava, e atalhos não descartam um rascunho aberto.
- Etiqueta criada pelo “Adicionar tarefa” aparece na hora; `@cafe` encontra
  “Café”; `#Outro` não leva mais a seção do projeto aberto.

## Desempenho

Com 10 mil tarefas variadas, medido no app empacotado. “Antes” é esta versão
antes do trabalho de desempenho, com os mesmos dados:

| Ação | Antes | v0.4.0 |
|---|---|---|
| Abrir o Em breve | ~2,4 s | ~40 ms |
| Abrir um projeto grande | ~1 s | ~30 ms |
| Concluir uma tarefa | — | ~70 ms |
| Soltar após arrastar | — | ~110 ms |
| Concluir 500 tarefas em lote | — | ~400 ms |

## Segurança e qualidade

- Política de conteúdo (CSP) no app empacotado; a interface não acessa a rede.
- Anexos só entram por arquivos escolhidos no diálogo do app.
- Verificação automática de acessibilidade (axe) nos temas claro e escuro,
  testes de banco com SQLite real e testes em 5 fusos horários.

## Limitações conhecidas

- Instaladores sem assinatura: o Windows mostra o SmartScreen (M8).
- No macOS, a instalação automática de atualizações exige um app assinado.
- Seções ainda não entram no Desfazer (chega na v0.6.0): uma seção criada pela
  importação do Todoist fica no projeto desfeito, que some da lista.
- Windows sem contador de tarefas na barra (v0.6.0).
- Inglês parcial e seletor de idioma escondido até a v0.6.0.
- Lembretes relativos e automáticos, ações na notificação e subprojetos chegam
  na v0.5.0.

## Checksums SHA-256

```text
36d950ff0d2a2f530d8c0ff76bfd71451417ae9fc7c935980c81d6fa5ea13480  ReaDo-0.4.0-x86_64.AppImage
1f20fd4dee0d1d1742603f25a32a5343236b8dbba09f3b5ad4fdaf9f29e25d4e  latest-linux.yml
7cb11b0cc2d23db3f5e67a6f4d5075867a1bd643b3c743ccbea2447d080e36ce  ReaDo-0.4.0-x64.exe
6246110959e5b917c6e4dddd767d9074cada5b7e2cd5d3f56391c2fc46f6f8c2  ReaDo-0.4.0-x64.exe.blockmap
a072526d7080bd57ef04ec170b7f4b35cb5255d5bc1e5624ffb4edccf3785c54  latest.yml
13d83edc5054df3c39732976645be76528dd8207147556c40e6e5e689ba3b22a  ReaDo-0.4.0-arm64.dmg
a07932e34be49d78c15783ad14b814ce9c07ff1335e4fd1b5f2ec8c45a40717a  ReaDo-0.4.0-arm64.dmg.blockmap
5a51075bfb62e8080bbc72439b55d9ac450e9c9b4d9f0dfeb210b9f55a2e3f45  ReaDo-0.4.0-arm64.zip
6f28fa2f269f23d973dfdfae74600c9e8012be515d9c42f196e53f98a269816b  ReaDo-0.4.0-arm64.zip.blockmap
d29e2f10993668c80a6668ef386ba508cefb74a9bbcfaaafeccb6564e3bb61bb  latest-mac.yml
```
