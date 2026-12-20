# ReaDo v0.48.0

Agora dá para conferir o que vai mudar antes de importar ou mesclar um
backup. Abra **Configurações → Backups**, escolha a operação e selecione
o arquivo. A prévia usa uma cópia isolada do banco. Pressione **Esc** para
voltar sem gravar.

## Antes de confirmar

- Confira a data, a versão, os itens que entram e os que saem. A prévia
  distingue um anexo vazio de um anexo sem conteúdo disponível. Ela não
  comprova a procedência do arquivo. Use uma cópia de origem conhecida.
- **Importar e substituir** troca os dados e limpa os históricos de atividade
  e de desfazer. Mantém as preferências da máquina, como a pasta de backup
  e os atalhos globais. Se o ReaDo não conseguir salvar uma cópia de
  segurança, a restauração para.
- **Mesclar dados** acrescenta itens e reaproveita etiquetas de mesmo nome.
  Mantém suas preferências e pode prosseguir com aviso se a cópia de
  segurança falhar.
- A confirmação vale uma vez, na janela em que o arquivo foi escolhido.
  Se o arquivo, um anexo ou o perfil mudar, selecione o JSON de novo.

## Atualização e limites

- Exporte e guarde uma cópia separada antes de atualizar. O banco permanece
  no esquema 25 e os formatos de backup 1 e 2 continuam disponíveis.
- A linha de comando continua sem prévia interativa. Feche o app antes de
  usá-la e confira os avisos mesmo quando a operação for bem-sucedida.
- Os instaladores continuam sem assinatura. O Windows pode mostrar o
  SmartScreen. No macOS, a instalação automática exige um app assinado.
  A validação manual em Windows 11 e macOS permanece pendente.

## Checksums SHA-256

Preenchidos com os artefatos do CI da tag `v0.48.0`.
