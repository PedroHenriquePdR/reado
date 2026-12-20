# ReaDo v0.47.1

O ReaDo agora distingue uma cópia completa, uma parcial e uma falha de
gravação. Se faltar um anexo, ele guarda o que está disponível, avisa
quantos anexos ficaram de fora e preserva as cópias completas.

## Antes de atualizar

- Em **Configurações → Backups**, use **Exportar** para salvar um JSON
  com outro nome. Confira se o arquivo foi criado e guarde uma cópia separada.
  A versão anterior podia confirmar uma tentativa sem gravar na pasta.
- O banco permanece no esquema 25. A v0.47.1 lê os formatos 1 e 2.
  Para conferir os anexos do perfil atual, faça uma nova cópia após
  atualizar. Uma cópia antiga que omitiu um anexo sem registrar a falta
  não permite identificar essa perda.
- A verificação e o download automáticos são opcionais. A instalação
  depende de uma ação sua.

## O que mudou

- **Fazer backup agora** só confirma depois de gravar. Se a pasta estiver
  indisponível ou o disco estiver cheio, confira o aviso em **Backups**
  e tente de novo. A próxima tentativa automática continua agendada.
- A lista identifica as parciais. Seus nomes terminam em `.partial.json`.
  O limite padrão é de 30 completas e 30 parciais. Para exportar uma
  parcial manualmente, escolha um nome livre. Use o nome sugerido ou um
  nome próprio. O app e a linha de comando reservam os nomes das cópias
  automáticas e das prévias para evitar que uma exportação manual seja
  apagada na rotação.
- **Importar** substitui os dados e requer uma cópia de segurança prévia.
  Se essa cópia falhar, a importação para. **Mesclar** acrescenta dados
  e pode prosseguir com aviso. O ReaDo distingue as omissões registradas
  na origem, os anexos sem conteúdo, as colunas ignoradas e a situação
  da cópia prévia.
- Feche o aplicativo antes de exportar, importar ou mesclar pela linha
  de comando. Confira os avisos na saída de erro mesmo se a operação
  terminar com sucesso.
- Clicar em **Importar e exportar** depois de abrir o submenu com o
  ponteiro mantém o foco dentro dele. Home, End e as setas continuam
  atuando no submenu.
- O atualizador usa `semver` 7.8.6, que inclui a correção do
  [aviso GHSA-rfgr-cjwv-66j6](https://github.com/advisories/GHSA-rfgr-cjwv-66j6).

## Limitações conhecidas

- Em volumes sem suporte a links físicos, um novo arquivo pode aparecer
  durante a gravação. Aguarde a confirmação antes de copiá-lo.
- Os instaladores ainda não têm assinatura. O Windows pode mostrar o
  SmartScreen. No macOS, a instalação automática exige um app assinado.
  Os testes manuais desta versão no Windows 11 e no macOS continuam
  pendentes. Veja `docs/manual-test-matrix.md`.
- Recursos de equipe, localização, IA e serviços em nuvem continuam fora
  do ReaDo.

## Checksums SHA-256

Preenchidos com os artefatos do CI da tag `v0.47.1`.
