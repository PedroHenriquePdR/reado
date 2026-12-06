# ReaDo v0.9.0

Preferências, desktop e idioma: as preferências do Todoist num diálogo de
dois painéis, atalhos globais e backup automático configuráveis, deep links
completos e o contador no Windows, menus e bandeja como os do original, e a
interface inteira em inglês. O detalhe de cada item está no `CHANGELOG.md`.

## Antes de atualizar

- **Sem migração de banco** (o esquema continua em 19). A v0.9.0 lê os backups
  das versões anteriores.
- **O ReaDo passa a abrir em Hoje**, como o Todoist. Para voltar a abrir na
  Caixa de entrada: Preferências → Geral → Página inicial.
- **"Próxima semana" agora é a segunda-feira da semana seguinte**, como no
  Todoist (antes, sete dias depois de hoje). O dia pode ser trocado em
  Preferências → Geral.
- **"3/2" passa a ser uma data** (3 de fevereiro, ou 2 de março com o formato
  de data MM/DD). Uma fração no meio do texto ("Comer 1/2 pizza") continua
  sendo texto.
- **As Preferências aplicam na hora:** não há mais o botão Salvar.
- **Barra de menu visível** no Linux e no Windows (Arquivo, Editar, Exibir,
  Janela e Ajuda), como no original.
- **Idioma:** instalações que já existiam continuam em português. Instalações
  novas seguem o idioma do sistema.
- Instale por cima da versão anterior. Os dados ficam na pasta de dados do
  usuário e são preservados.

## Novidades

- **Preferências como no Todoist:** seções à esquerda com busca (Geral,
  Desktop, Tema, Barra lateral, Produtividade, Lembretes, Notificações,
  Backups e Atualizações); página inicial, formato da data, próxima semana,
  fim de semana, som ao concluir, visões e contagens da barra lateral.
- **Atalhos globais:** grave o de "Mostrar / ocultar o ReaDo" e o de
  "Adicionar tarefa de qualquer lugar".
- **Backup automático:** frequência (6 h, 12 h ou diário), quantas cópias
  guardar, "Fazer backup agora", a lista dos backups, e pulado quando nada
  mudou.
- **Deep links:** `reado://section/<id>` (o "Copiar link" da seção), filtros,
  busca, Concluídas, Arquivados, Atividade e `reado://quick-add` preenchido
  (`content`, `description`, `date`, `priority`).
- **Windows:** selo com o número de tarefas para hoje no ícone da barra de
  tarefas.
- **Janela:** zoom (`Ctrl+=`, `Ctrl+-`, `Ctrl+0`), imprimir a visão
  (`Ctrl+P`), voltar e avançar entre visões (`Alt+←`/`Alt+→`) e manter no topo
  (`Ctrl+F11`).
- **Bandeja como a do Todoist:** as tarefas de hoje e atrasadas, a navegação,
  os favoritos e "Manter na bandeja".
- **Iniciar com o sistema no Linux** e **Iniciar minimizado** nos três
  sistemas.
- **English:** a interface completa em inglês, com o seletor em Preferências →
  Geral → Idioma, inclusive menus, bandeja, diálogos e datas.

## Correções

- No calendário do mês, em janelas mais baixas, o "+N mais" de um dia ficava
  cortado.
- Concluir uma tarefa não trava mais a interface por causa do som.

## Limitações conhecidas

- Instaladores sem assinatura: o Windows mostra o SmartScreen (M8). O build
  já está pronto para assinar quando houver certificados
  (`docs/ASSINATURA.md`).
- No macOS, a instalação automática de atualizações exige um app assinado.
- A Caixa de entrada não recebe seções, diferente do Todoist.
- Validação manual no Windows desta versão ainda não feita (ver
  `docs/manual-test-matrix.md`).

## Checksums SHA-256

Preenchidos com os artefatos do CI da tag `v0.9.0`.
