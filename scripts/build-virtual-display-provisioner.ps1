param(
    [Parameter(Mandatory)][string]$HostSource,
    [Parameter(Mandatory)][string]$OutputDirectory
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$hostRoot = (Resolve-Path -LiteralPath $HostSource).Path
if (!(Test-Path -LiteralPath (Join-Path $hostRoot 'cmd/zeypier-vdd-setup/main_windows.go'))) {
    throw 'HostSource must point to the Zeypier Go module.'
}
$build = Join-Path ([System.IO.Path]::GetTempPath()) ('flickmemo-vdd-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $build | Out-Null
$staging = Join-Path $build 'virtual-display'
New-Item -ItemType Directory -Path $staging | Out-Null
$oldOs = $env:GOOS
$oldArch = $env:GOARCH
$oldCgo = $env:CGO_ENABLED
try {
    $package = Join-Path $root 'src-tauri/resources/virtual-display'
    $catalog = Get-AuthenticodeSignature -LiteralPath (Join-Path $package 'MttVDD.cat')
    if ($catalog.Status -ne 'Valid') {
        throw 'Windows did not validate the bundled driver catalog.'
    }
    # Read the same signed files that will be shipped in the normal installer.
    $replace = @{}
    foreach ($name in 'MttVDD.inf','MttVDD.cat','MttVDD.dll','LICENSE.txt') {
        Copy-Item -LiteralPath (Join-Path $package $name) -Destination $staging
        $embedPath = Join-Path $hostRoot "cmd/zeypier-vdd-setup/virtual-display/$name"
        $replace[$embedPath] = Join-Path $staging $name
    }
    $overlay = Join-Path $build 'overlay.json'
    @{Replace = $replace} | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath $overlay -Encoding utf8
    $exe = Join-Path $build 'zeypier-vdd-setup.exe'
    $env:GOOS = 'windows'
    $env:GOARCH = 'amd64'
    $env:CGO_ENABLED = '0'
    Push-Location -LiteralPath $hostRoot
    try {
        go test -overlay $overlay ./cmd/zeypier-vdd-setup
        if ($LASTEXITCODE -ne 0) { throw 'Provisioner tests failed.' }
        go build -overlay $overlay -trimpath -buildvcs=false -o $exe ./cmd/zeypier-vdd-setup
        if ($LASTEXITCODE -ne 0) { throw 'Provisioner build failed.' }
    } finally {
        Pop-Location
    }
    $out = New-Item -ItemType Directory -Path $OutputDirectory -Force
    $product = Join-Path $out.FullName 'zeypier-vdd-setup.exe'
    if (Test-Path -LiteralPath $product) { throw "Output already exists: $product" }
    Copy-Item -LiteralPath $exe -Destination $product
    Get-FileHash -LiteralPath $product -Algorithm SHA256
} finally {
    $env:GOOS = $oldOs
    $env:GOARCH = $oldArch
    $env:CGO_ENABLED = $oldCgo
    foreach ($name in 'MttVDD.inf','MttVDD.cat','MttVDD.dll','LICENSE.txt') {
        Remove-Item -LiteralPath (Join-Path $staging $name) -ErrorAction SilentlyContinue
    }
    Remove-Item -LiteralPath $staging,(Join-Path $build 'overlay.json'),(Join-Path $build 'zeypier-vdd-setup.exe') -ErrorAction SilentlyContinue
    Remove-Item -LiteralPath $build -ErrorAction SilentlyContinue
}
