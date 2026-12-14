param([string]$TestCommand = 'node rules.spec.cjs && node generation-rules.spec.cjs && node head-integrity.spec.cjs', [string]$LogName = 'firebase-emulator-results.log')
$ErrorActionPreference = 'Stop'
$repository = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$tools = Join-Path $repository 'artifacts\firebase-emulator-tools'
$nodeCommand = Get-Command node.exe -ErrorAction SilentlyContinue
$node = if ($nodeCommand) { $nodeCommand.Source } else { Join-Path $env:LOCALAPPDATA 'OpenAI\Codex\runtimes\cua_node\7d8d3ac5ca9f6767\bin\node.exe' }
$java = Get-ChildItem (Join-Path $tools 'java') -Filter java.exe -Recurse | Select-Object -First 1
$cli = Join-Path $PSScriptRoot 'node_modules\firebase-tools\lib\bin\firebase.js'
if (!(Test-Path -LiteralPath $node) -or !$java -or !(Test-Path -LiteralPath $cli)) { throw 'Local test toolchain is incomplete; production will not be used.' }
$info = (Get-Content (Join-Path $PSScriptRoot 'node_modules\firebase-tools\lib\emulator\downloadableEmulatorInfo.json') -Raw | ConvertFrom-Json).firestore
$jar = Join-Path $tools $info.downloadPathRelativeToCacheDir
if (!(Test-Path -LiteralPath $jar) -or (Get-FileHash -LiteralPath $jar -Algorithm SHA256).Hash.ToLowerInvariant() -ne $info.expectedChecksumSHA256) { throw 'Verified local Firestore emulator is missing; stopped.' }
if (Get-NetTCPConnection -LocalPort 8085 -State Listen -ErrorAction SilentlyContinue) { throw 'Port 8085 is already in use; existing services will not be changed.' }
$names = @('PATH','JAVA_HOME','HOME','USERPROFILE','APPDATA','LOCALAPPDATA','XDG_CONFIG_HOME','FIREBASE_EMULATORS_PATH','FIREBASE_CLI_DISABLE_USAGE_REPORTING','FIREBASE_DEBUG_PATH','DEBUG','CI','FIREBASE_TOKEN','GOOGLE_APPLICATION_CREDENTIALS','CLOUDSDK_AUTH_CREDENTIAL_FILE_OVERRIDE','GOOGLE_CLOUD_PROJECT','GCLOUD_PROJECT','GCE_METADATA_HOST')
$original = @{}
foreach ($name in $names) { $original[$name] = [Environment]::GetEnvironmentVariable($name, 'Process') }
$log = Join-Path $repository ('artifacts\sync-acceptance\' + $LogName)
$code = 1
try {
    $profile = Join-Path $tools 'isolated-user'
    New-Item -ItemType Directory -Force -Path $profile | Out-Null
    $env:PATH = $java.Directory.FullName + ';' + (Split-Path $node) + ';' + $env:PATH
    $env:JAVA_HOME = $java.Directory.Parent.FullName
    $env:HOME = $profile
    $env:USERPROFILE = $profile
    $env:APPDATA = Join-Path $profile 'AppData\Roaming'
    $env:LOCALAPPDATA = Join-Path $profile 'AppData\Local'
    $env:XDG_CONFIG_HOME = Join-Path $profile 'config'
    $env:FIREBASE_EMULATORS_PATH = $tools
    $env:FIREBASE_CLI_DISABLE_USAGE_REPORTING = 'true'
    $env:FIREBASE_DEBUG_PATH = Join-Path $tools 'cli-debug.log'
    [Environment]::SetEnvironmentVariable('DEBUG', $null, 'Process')
    $env:CI = 'true'
    $env:GOOGLE_CLOUD_PROJECT = 'demo-pocket-backup-test'
    $env:GCLOUD_PROJECT = 'demo-pocket-backup-test'
    $env:GCE_METADATA_HOST = '127.0.0.1:9'
    foreach ($name in @('FIREBASE_TOKEN','GOOGLE_APPLICATION_CREDENTIALS','CLOUDSDK_AUTH_CREDENTIAL_FILE_OVERRIDE')) { [Environment]::SetEnvironmentVariable($name, $null, 'Process') }
    Push-Location $PSScriptRoot
    try {
        $ErrorActionPreference = 'Continue'
        & $node $cli --non-interactive emulators:exec --only firestore --project demo-pocket-backup-test --config ../../firebase.emulator.json $TestCommand 2>&1 | ForEach-Object { $line = $_.ToString(); if ($line -match 'with environment\s+\{') { '[redacted: emulator process environment]' } else { $line } } | Tee-Object -FilePath $log
        $code = $LASTEXITCODE
    } finally { Pop-Location; $ErrorActionPreference = 'Stop' }
} finally {
    foreach ($name in $names) { [Environment]::SetEnvironmentVariable($name, $original[$name], 'Process') }
}
if ($code -ne 0) { throw "Isolated emulator tests failed with exit code $code. See $log" }
Write-Output "Isolated emulator tests passed. Log: $log"
