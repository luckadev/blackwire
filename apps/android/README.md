# BLACKWIRE Rooms para Android

O APK usa Java e o WebView do sistema em Android 11 ou posterior. Contém DEX sem bibliotecas nativas. É universal, inclusive para ARM64. O teste no emulador x86_64 não confirma desempenho, Bluetooth ou compatibilidade no Galaxy S24 FE.

## Build remoto

Gere `dist/` na raiz do repositório em um runner padrão [ubuntu-24.04](https://github.com/actions/runner-images/blob/main/images/ubuntu/Ubuntu2404-Readme.md). O script usa JDK 17, Android SDK 36, Build Tools 36.0.0, [AAPT2](https://developer.android.com/tools/aapt2), [D8](https://developer.android.com/tools/d8), zipalign e [apksigner](https://developer.android.com/tools/apksigner).

```bash
bash apps/android/build.sh test 0.1.0-alpha 1
# Com um emulador Android iniciado e WebView atualizado
bash apps/android/smoke.sh artifacts/Blackwire-Android-universal-test.apk
```

A chave de teste dura dois dias e é descartada com o diretório temporário. O [workflow de avaliação](../../.github/workflows/evaluation.yml) usa um pacote de teste separado. A alpha.1 usa `io.github.luckadev.blackwire.test`. A alpha.2 usa `io.github.luckadev.blackwire.alpha2.test` com o nome **BLACKWIRE A2**. A alpha.3 usa `io.github.luckadev.blackwire.alpha3.test` com o nome **BLACKWIRE A3**. A alpha.4 usa `io.github.luckadev.blackwire.alpha4.test` com o nome **BLACKWIRE A4**. A alpha.5 usa `io.github.luckadev.blackwire.alpha5.test` com o nome **BLACKWIRE A5**. A alpha.6 usa `io.github.luckadev.blackwire.alpha6.test` com o nome **BLACKWIRE A6**. A alpha.7 usa `io.github.luckadev.blackwire.alpha7.test` com o nome **BLACKWIRE A7**. A alpha.8 usa `io.github.luckadev.blackwire.alpha8.test` com o nome **BLACKWIRE A8**. A alpha.9 usa `io.github.luckadev.blackwire.alpha9.test` com o nome **BLACKWIRE A9**. O teste confere os hashes e as assinaturas das prévias anteriores e instala os nove APKs no mesmo emulador. Os perfis são independentes. Uma sessão de convidado permanece na instalação em que foi criada. Nunca trate o pacote .test como distribuição com suporte a atualização. A chave não é recuperável. O build verifica a assinatura, o alinhamento, o pacote, a atividade inicial, o DEX e a cópia do HTML. O teste no emulador exige que a tela de entrada apareça com WebRTC em contexto seguro, sem permissão de câmera ou microfone na abertura. Depois remove o pacote de teste.

Para distribuir com uma identidade estável, use um job confiável de release e uma chave persistente sob controle do mantenedor. O script espera os Secrets `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD` e a impressão SHA-256 esperada do certificado em `ANDROID_CERT_SHA256`. Proteja a impressão de referência contra alterações não autorizadas. Não passe segredos a builds de pull requests. Use um versionCode maior a cada atualização e guarde uma cópia segura da chave fora dos artefatos.

```bash
bash apps/android/build.sh release 0.1.0-alpha 1
```

O resultado é `artifacts/Blackwire-Android-universal.apk`. A assinatura de distribuição é obrigatória e a impressão do certificado precisa coincidir. Verifique o SHA-256 publicado antes da instalação. Para atualizar, instale a nova versão sobre a anterior com a mesma chave.

## Limites da sessão

O [conteúdo empacotado](https://developer.android.com/develop/ui/views/layout/webapps/load-local-content) usa a origem HTTPS reservada `appassets.androidplatform.net`. A classe Content intercepta os pedidos locais e retorna 404 para caminhos inválidos, sem recorrer à rede. O aplicativo pede acesso à câmera e ao microfone somente para essa origem, com uma [lista explícita de recursos permitidos](https://developer.android.com/reference/android/webkit/PermissionRequest). A permissão de áudio permite ao WebView configurar o roteamento durante chamadas. A navegação externa exige gesto e se limita a links HTTPS de www.youtube.com e open.spotify.com.

A [projeção de tela](../../benchmarks/android-projection.md) usa um [manifesto adicional](projection.xml) no laboratório e na [avaliação alpha.9](../../docs/ANDROID-SCREEN.md). O verificador do APK de avaliação exige o serviço e o receptor de parada privados, ativos e sem arquivos do laboratório. Na abertura, o emulador precisa estar sem projeção e sem serviço em execução. O modo de distribuição permanente continua com o manifesto básico.

A alpha.9 mantém chamadas em primeiro plano. O cliente recebe um evento ao sair da tela. Verifique a liberação dos sensores em dispositivo físico. O serviço de projeção fica em primeiro plano. O cliente ainda não tem notificação push nem controle dedicado de Bluetooth. Teste chamadas em duas direções, negação de permissão, alternância de câmera, mudança de rede e retomada de sessão antes da distribuição.
