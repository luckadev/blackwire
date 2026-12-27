# Run on a fresh GitHub-hosted windows-2025 runner after building dist/.
param([ValidatePattern('^\d+\.\d+\.\d+(-[a-z0-9.-]+)?$')][string]$Version = '0.1.0-alpha')
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
if (-not $IsWindows -or $env:GITHUB_ACTIONS -ne 'true' -or $env:RUNNER_ENVIRONMENT -ne 'github-hosted') {
    throw 'Run this script on a temporary GitHub-hosted Windows runner.'
}
$root = (Resolve-Path "$PSScriptRoot\..\..").Path
if (-not (Test-Path -LiteralPath "$root\dist\index.html")) { throw 'Build dist/ first.' }
$compiler = Join-Path ([Environment]::GetFolderPath('ProgramFilesX86')) 'Inno Setup 6\ISCC.exe'
if (-not (Test-Path -LiteralPath $compiler)) {
    $compiler = (Get-Command ISCC.exe -ErrorAction Stop).Source
}
Write-Host "Inno Setup $((Get-Item -LiteralPath $compiler).VersionInfo.FileVersion)"
dotnet --version
New-Item -ItemType Directory -Force -Path "$PSScriptRoot\obj", "$root\artifacts" | Out-Null
& "$PSScriptRoot\icon.ps1"
$publish = "$PSScriptRoot\bin\package"
if (Test-Path -LiteralPath $publish) { throw 'The package directory must be fresh.' }
dotnet publish "$PSScriptRoot\Blackwire.csproj" -c Release -r win-x64 --self-contained true -o $publish "-p:Version=$Version"
foreach ($item in 'Blackwire.exe','Microsoft.Web.WebView2.Core.dll','web\index.html','web\NOTICES.txt') {
    if (-not (Test-Path -LiteralPath "$publish\$item")) { throw "Missing $item" }
}
if (-not (Get-ChildItem -LiteralPath $publish -Recurse -File -Filter 'WebView2Loader.dll')) { throw 'Native WebView2 loader missing.' }
if (Test-Path -LiteralPath "$root\LICENSE") {
    Copy-Item -LiteralPath "$root\LICENSE" -Destination "$publish\LICENSE-Blackwire.txt"
}
& $compiler /Qp "/DBuildVersion=$Version" "$PSScriptRoot\setup.iss"
& "$PSScriptRoot\smoke.ps1" -Installer "$root\artifacts\Blackwire-Windows-x64.exe"
