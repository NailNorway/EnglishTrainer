<#
.SYNOPSIS
    Runs the Angular frontend with the portable Node.js from .tools\node.

.DESCRIPTION
    This machine has no system Node.js; the project carries Node 24.24.0 in
    .tools\node and the Angular CLI in frontend\node_modules.

    -Default  ng serve on http://localhost:4200 (proxies /api to :5201)
    -Build    ng build (production) into frontend\dist\frontend
    -Test     ng test --watch=false (Vitest)
#>
[CmdletBinding()]
param(
    [switch] $Build,
    [switch] $Test
)

$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
$nodeDir = Join-Path $root '.tools\node'
$nodeExe = Join-Path $nodeDir 'node.exe'
$frontend = Join-Path $root 'frontend'
$ng = Join-Path $frontend 'node_modules\@angular\cli\bin\ng.js'

if (-not (Test-Path $nodeExe)) {
    throw "Portable Node.js was not found at $nodeExe."
}

if (-not (Test-Path $ng)) {
    throw "Angular CLI is not installed in $frontend. Run 'npm install' there first."
}

$env:Path = "$nodeDir;$env:Path"
$env:npm_config_cache = Join-Path $root '.tools\npm-cache'
$env:NG_CLI_ANALYTICS = 'false'

if ($Build) {
    Push-Location $frontend
    try { & $nodeExe $ng build } finally { Pop-Location }
    exit $LASTEXITCODE
}

if ($Test) {
    $temp = Join-Path $root '.tools\tmp'
    New-Item -ItemType Directory -Force -Path $temp | Out-Null
    $env:TEMP = $temp
    $env:TMP = $temp
    $env:CI = '1'
    Push-Location $frontend
    try { & $nodeExe $ng test --watch=false } finally { Pop-Location }
    exit $LASTEXITCODE
}

Write-Host 'Starting Angular dev server on http://localhost:4200 (API must be running on :5201)...'
Set-Location $frontend
& $nodeExe $ng serve --port 4200
exit $LASTEXITCODE
