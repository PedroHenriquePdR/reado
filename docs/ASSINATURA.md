# Assinatura de código (M8, preparo do E3)

Os instaladores do ReaDo saem **sem assinatura** até existirem certificados. O
preparo feito na v0.9.0 deixa tudo pronto para ligar a assinatura sem mudar
código: basta cadastrar os secrets no GitHub e publicar uma tag. Sem os secrets,
o build continua exatamente como antes.

## Como funciona

- **macOS:** `electron-builder.yml` liga o *hardened runtime* e usa
  `build/entitlements.mac.plist`, que pede só o que o V8 precisa (JIT e memória
  executável). A identidade e a notarização vêm só de variáveis de ambiente.
- **Windows:** o certificado vem só de variáveis de ambiente. O
  `publisherName` **não** fica no `electron-builder.yml`: com ele, o updater
  passaria a recusar atualizações sem assinatura. O build assinado do CI o
  passa na linha de comando (`-c.win.publisherName=…`).
- **CI (`.github/workflows/build.yml`):** a assinatura só liga em **tag de
  release** e só quando o secret existe (`SIGN_MAC`, `SIGN_WIN`). Nos outros
  casos roda o passo "Package (unsigned)", com
  `CSC_IDENTITY_AUTO_DISCOVERY=false`. Depois de um build assinado, o CI
  confere a assinatura:
  - macOS: `codesign --verify --deep --strict`, `spctl --assess` e
    `xcrun stapler validate`;
  - Windows: `signtool verify /pa`.

## Secrets no GitHub (Settings → Secrets and variables → Actions)

| Secret | Conteúdo |
|---|---|
| `MAC_CSC_LINK` | Certificado *Developer ID Application* em `.p12`, em base64 |
| `MAC_CSC_KEY_PASSWORD` | Senha do `.p12` |
| `APPLE_ID` | Apple ID da conta de desenvolvedor |
| `APPLE_APP_SPECIFIC_PASSWORD` | Senha de app gerada em appleid.apple.com |
| `APPLE_TEAM_ID` | Team ID da conta (10 caracteres) |
| `WIN_CSC_LINK` | Certificado de assinatura de código em `.pfx`, em base64 |
| `WIN_CSC_KEY_PASSWORD` | Senha do `.pfx` |
| `WIN_PUBLISHER_NAME` | Nome do titular exatamente como no certificado (campo CN) |

Para gerar o base64 de um certificado: `base64 -w0 certificado.p12` (Linux) ou
`base64 -i certificado.p12` (macOS). Nunca grave o certificado, a senha nem o
base64 no repositório, que é público.

## Ao ligar a assinatura (conclusão do M8)

1. Cadastrar os secrets acima.
2. Publicar a tag. O CI assina, notariza e confere.
3. **Reativar `autoInstallOnAppQuit`** em `src/main/updates.ts` (plano E3d). Hoje
   ele está desligado de propósito: sem assinatura, a atualização só é
   instalada pelo botão "Instalar e reiniciar".
4. Registrar na matriz manual: o SmartScreen não aparece mais no Windows, e o
   macOS abre sem o aviso de desenvolvedor não identificado.

## Renovação e expiração

- **Apple Developer ID:** vale cinco anos; a conta de desenvolvedor é renovada
  todo ano. Apps já notarizados continuam abrindo depois que o certificado
  expira, porque a notarização e o carimbo de tempo valem para o que foi
  assinado enquanto o certificado era válido. Para versões novas, gere outro
  certificado e troque `MAC_CSC_LINK` e `MAC_CSC_KEY_PASSWORD`.
- **Windows:** certificados de assinatura de código valem de um a três anos. O
  electron-builder carimba o tempo (*timestamp*), então instaladores assinados
  continuam válidos depois da expiração. Ao renovar, troque `WIN_CSC_LINK`,
  `WIN_CSC_KEY_PASSWORD` e, se o titular mudar, `WIN_PUBLISHER_NAME`.
- **Atenção ao trocar o titular no Windows:** com `publisherName` ligado, o
  updater só aceita atualizações assinadas pelo mesmo nome. Uma versão assinada
  por outro titular não atualiza sozinha: avise na nota da release para
  instalar manualmente.
- Anote a data de expiração de cada certificado em
  [MILESTONES.md](MILESTONES.md) (M8) quando eles forem comprados.
