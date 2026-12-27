param([Parameter(Mandatory)][string]$Installer)
$ErrorActionPreference = 'Stop'
if ($env:GITHUB_ACTIONS -ne 'true' -or $env:RUNNER_ENVIRONMENT -ne 'github-hosted') {
    throw 'Use a fresh GitHub-hosted Windows runner.'
}
function Invoke-BlackwireProcess([string]$Executable, [string]$Arguments) {
    $proc = Start-Process -FilePath $Executable -ArgumentList $Arguments -PassThru -WindowStyle Hidden
    if (-not $proc.WaitForExit(120000)) {
        $proc.Kill($true)
        throw 'Smoke timeout.'
    }
    if ($proc.ExitCode -ne 0) { throw "Smoke failed for $Executable ($($proc.ExitCode))" }
}

# Only provision the ephemeral runner. The app never installs a runtime in the background.
$client = 'Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}'
$versions = Get-ItemPropertyValue -Path "HKLM:\SOFTWARE\WOW6432Node\$client","HKCU:\Software\$client" -Name pv -ErrorAction SilentlyContinue
if (-not ($versions | Where-Object { [version]$_ -gt [version]'0.0.0.0' })) {
    $bootstrapper = Join-Path $env:RUNNER_TEMP 'MicrosoftEdgeWebview2Setup.exe'
    Invoke-WebRequest -Uri 'https://go.microsoft.com/fwlink/p/?LinkId=2124703' -OutFile $bootstrapper
    $cert = Get-AuthenticodeSignature -LiteralPath $bootstrapper
    if ($cert.Status -ne 'Valid' -or $cert.SignerCertificate.Subject -notmatch '(^|, )O=Microsoft Corporation(,|$)') {
        throw 'Invalid WebView2 installer signature.'
    }
    Invoke-BlackwireProcess $bootstrapper '/silent /install'
}
$destination = Join-Path $env:RUNNER_TEMP ("Blackwire-" + [guid]::NewGuid().ToString('N'))
Invoke-BlackwireProcess $Installer ('/VERYSILENT /SUPPRESSMSGBOXES /NORESTART /DIR="' + $destination + '"')
try {
    if (-not (Test-Path -LiteralPath "$destination\web\index.html")) { throw 'Packaged UI missing.' }
    $source = Join-Path $PSScriptRoot '..\..\dist'
    foreach ($asset in 'index.html', 'app.js', 'NOTICES.txt') {
        $expected = (Get-FileHash -LiteralPath (Join-Path $source $asset) -Algorithm SHA256).Hash
        $actual = (Get-FileHash -LiteralPath (Join-Path "$destination\web" $asset) -Algorithm SHA256).Hash
        if ($actual -ne $expected) { throw "Installed asset differs from build: $asset" }
        Write-Host "Verified installed $asset SHA256 $actual"
    }
    Invoke-BlackwireProcess "$destination\Blackwire.exe" '--smoke-test'
    Write-Host 'Installed app rendered the sign-in page in a secure context. WebRTC and capture APIs present.'
} finally {
    Invoke-BlackwireProcess "$destination\unins000.exe" '/VERYSILENT /SUPPRESSMSGBOXES /NORESTART'
}
if (Test-Path -LiteralPath "$destination\Blackwire.exe") { throw 'Uninstall did not remove the executable.' }
