# BLACKWIRE Rooms para Windows

O instalador por usuário reúne o cliente estático, WinForms e o runtime .NET 10 x64. O Windows precisa de uma versão recente do [Microsoft Edge WebView2 Runtime](https://learn.microsoft.com/microsoft-edge/webview2/concepts/distribution). O projeto usa o [SDK WebView2 1.0.4402.50](https://www.nuget.org/packages/Microsoft.Web.WebView2/1.0.4402.50). Os componentes da Microsoft têm licenças próprias. O [.NET 10](https://learn.microsoft.com/lifecycle/products/microsoft-net-and-net-core) tem suporte até novembro de 2028. Recompile com as correções de segurança do runtime antes de cada distribuição.

## Build remoto

Gere `dist/` na raiz do repositório em um runner padrão [windows-2025](https://github.com/actions/runner-images/blob/main/images/windows/Windows2025-Readme.md) com SDK .NET 10 e Inno Setup 6. Execute em PowerShell 7 a partir da raiz.

```powershell
./apps/desktop/build.ps1 -Version 0.1.0-alpha
```

O script gera `artifacts/Blackwire-Windows-x64.exe`, instala em pasta temporária e inicia o aplicativo com perfil vazio. Se faltar o WebView2 no runner, confere a assinatura Authenticode da Microsoft antes de executar o instalador oficial. O teste procura a tela de entrada, verifica o contexto seguro e a presença das APIs de WebRTC e captura, depois desinstala o aplicativo. Uma falha interrompe o script.

## Captura e navegação

O [mapeamento virtual](https://learn.microsoft.com/microsoft-edge/webview2/concepts/working-with-local-content) abre os arquivos empacotados em `https://blackwire.local/index.html`. O WebView2 controla o pedido de acesso ao microfone e à câmera. O aplicativo recusa pedidos de outras origens e evita [salvar decisões no perfil](https://learn.microsoft.com/dotnet/api/microsoft.web.webview2.core.corewebview2permissionrequestedeventargs.savesinprofile). O uso de `getDisplayMedia()` mantém a [seleção nativa do WebView2](https://learn.microsoft.com/dotnet/api/microsoft.web.webview2.core.corewebview2.screencapturestarting). Links HTTPS para www.youtube.com e open.spotify.com só abrem externamente com ação do usuário. Downloads automáticos e navegação em subquadros ficam bloqueados.

## Validação pendente antes de distribuir

Em Windows 11, testar negar e conceder câmera e microfone. Em dois dispositivos, confirmar voz em cada direção, vídeo recebido, seleção e cancelamento da captura, interrupção pelo sistema e reconexão. Testar áudio do sistema separadamente. O teste de inicialização usa Windows Server e não acessa sensores.

O instalador não tem assinatura Authenticode do projeto. O Windows pode exibir avisos. Compare o SHA-256 com a release e verifique a origem antes de instalar. As atualizações são manuais. A desinstalação preserva o perfil em `%LOCALAPPDATA%\Blackwire\WebView2`. Encerre a sessão antes de remover o aplicativo em um computador compartilhado.
