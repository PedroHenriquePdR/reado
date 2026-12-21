# ReaDo v0.50.0

Agora é possível comparar o tempo que você planejou com o que dedicou
a cada tarefa.

## Como registrar o tempo

- Abra uma tarefa e escolha **Iniciar foco**. A sessão aparece nas outras
  janelas e na barra lateral. Use **Pausar foco**, **Retomar foco** e
  **Encerrar foco** nos detalhes ou na paleta de comandos. Uma sessão
  em pausa continua reservando a vaga do perfil.
- Em **Produtividade → Tempo de foco**, escolha Hoje, Últimos 7 dias,
  Últimos 30 dias ou Todo o histórico. Cada ocorrência mantém a previsão
  da primeira sessão. O relatório separa os itens sem estimativa.
- Concluir a tarefa encerra o foco. Desfazer a conclusão conserva o
  tempo registrado. A próxima ocorrência começa com seu próprio histórico.

## Atualização e cópias

Antes de atualizar, exporte um backup completo na v0.49.0 e guarde
o JSON em separado. Confira se há algum aviso de anexo ausente. Ao abrir
a base, a v0.50.0 tenta guardar uma cópia do banco em `pre-migration` e
passa do esquema 25 ao 26. A migração pode prosseguir se a cópia falhar.
A cópia do banco guarda referências aos anexos. O JSON completo inclui
os arquivos.

A v0.49.0 recusa o banco e as exportações do esquema 26. Para voltar à
v0.49.0, preserve o perfil atualizado e restaure o JSON anterior em outro
perfil. Você recupera os dados até a data daquela exportação. As mudanças
posteriores continuam no perfil atualizado.

O relógio pausa ao suspender o computador. Durante o trabalho, o ReaDo
salva o tempo a cada 15 segundos. Depois de uma saída inesperada,
recupera a última medição salva em pausa. O trecho ainda não gravado
pode se perder.

As sessões importadas entram encerradas. Mesclar preserva a sessão
local e só traz sessões das tarefas novas. Se a tarefa já existe no
destino, seu histórico de foco fica como estava. Antes de conferir uma
importação, pause o foco para evitar que uma nova medição invalide a
prévia.

Os instaladores continuam sem assinatura. O Windows pode mostrar o
SmartScreen. No macOS, a instalação automática exige um app assinado.
O aceite manual em Windows 11 e macOS permanece pendente.

## Checksums SHA-256

Preenchidos com os artefatos do CI da tag `v0.50.0`.
