# Destructive installer tests run only on a disposable GitHub runner.
$ErrorActionPreference='Stop'
if($env:GITHUB_ACTIONS -ne 'true'){throw 'インストーラー導入試験は使い捨てGitHubランナー専用です'}
$flickVersion=(Get-Content -LiteralPath version.json -Raw | ConvertFrom-Json).version
if($flickVersion -notmatch '^\d+\.\d+\.\d+$'){throw 'Invalid version'}
$flickInstaller=(Resolve-Path -LiteralPath "src-tauri/target/release/bundle/nsis/FlickMemo_${flickVersion}_x64-setup.exe").Path
$flickTempRoot=[IO.Path]::GetFullPath($env:TEMP).TrimEnd('\')
$flickInstallRoot=[IO.Path]::GetFullPath((Join-Path $flickTempRoot "FlickMemo-installer-test-$([guid]::NewGuid().ToString('N'))"))
if(!$flickInstallRoot.StartsWith($flickTempRoot+'\',[StringComparison]::OrdinalIgnoreCase)){throw 'Invalid isolated install path'}
$flickInstalledExe=Join-Path $flickInstallRoot 'flickmemo-desktop.exe'
function Invoke-FlickInstaller([string]$File,[string]$Arguments){
    $flickInstallerProcess=Start-Process -FilePath $File -ArgumentList $Arguments -WindowStyle Hidden -PassThru
    if(!$flickInstallerProcess.WaitForExit(240000)){Stop-Process -Id $flickInstallerProcess.Id;throw 'Installer timed out'}
    if($flickInstallerProcess.ExitCode -ne 0){throw "Installer exited: $($flickInstallerProcess.ExitCode)"}
}
function Get-FlickVirtualDisplayCount {
    @(Get-PnpDevice -PresentOnly | Where-Object {
        $_.Class -eq 'Display' -and
            (Get-PnpDeviceProperty -InstanceId $_.InstanceId -KeyName 'DEVPKEY_Device_HardwareIds' -ErrorAction SilentlyContinue).Data -contains 'ROOT\MttVDD'
    }).Count
}
Write-Output 'Testing isolated per-user installation'
$flickSetupName='zeypier-vdd-setup.exe'
$flickSetupSource=Join-Path 'src-tauri/resources' $flickSetupName
$flickSetupInstalled=Join-Path $flickInstallRoot "resources/$flickSetupName"
$flickDriverCountBefore=Get-FlickVirtualDisplayCount
Invoke-FlickInstaller $flickInstaller "/S /D=$flickInstallRoot"
$flickVerification=& node scripts/verify-installed-binary.mjs src-tauri/target/release/flickmemo-desktop.exe $flickInstalledExe
if($LASTEXITCODE -ne 0){throw 'Installed binary verification failed'}
$flickExpected=($flickVerification | ConvertFrom-Json).sha256
$flickDriverDir=Join-Path $flickInstallRoot 'resources/virtual-display'
if ((Get-FileHash -LiteralPath $flickSetupInstalled).Hash -ne (Get-FileHash -LiteralPath $flickSetupSource).Hash) {
    throw 'Installer changed the virtual display provisioner'
}
if ((Get-FlickVirtualDisplayCount) -ne $flickDriverCountBefore) { throw 'Silent installation changed the registered display devices' }
foreach($flickDriverFile in 'MttVDD.inf','MttVDD.cat','MttVDD.dll','LICENSE.txt'){
    $flickBundled=Join-Path $flickDriverDir $flickDriverFile
    $flickOriginal=Join-Path 'src-tauri/resources/virtual-display' $flickDriverFile
    if((Get-FileHash -LiteralPath $flickBundled).Hash -ne (Get-FileHash -LiteralPath $flickOriginal).Hash){
        throw "Installer changed a bundled virtual display file: $flickDriverFile"
    }
}
Write-Output 'Testing reinstall without removing user data'
Invoke-FlickInstaller $flickInstaller "/S /D=$flickInstallRoot"
if((Get-FileHash -LiteralPath $flickInstalledExe -Algorithm SHA256).Hash.ToLowerInvariant() -ne $flickExpected){throw 'Reinstalled binary differs from the verified installation'}
& (Join-Path $PSScriptRoot 'measure-windows.ps1') -Executable $flickInstalledExe
Write-Output 'Testing isolated uninstallation'
$flickUninstaller=Join-Path $flickInstallRoot 'uninstall.exe'
Invoke-FlickInstaller $flickUninstaller "/S _?=$flickInstallRoot"
if(Test-Path -LiteralPath $flickInstalledExe){throw 'Uninstall left the application executable'}
if(Test-Path -LiteralPath (Join-Path $flickDriverDir 'MttVDD.inf')){throw 'Uninstall left bundled virtual display files'}
if(Test-Path -LiteralPath $flickSetupInstalled){throw 'Uninstall left the virtual display provisioner'}
@{version=$flickVersion;install=$true;reinstall=$true;lifecycle=$true;uninstall=$true;sha256=$flickExpected} | ConvertTo-Json | Set-Content -LiteralPath desktop-reports/installer.json -Encoding utf8
Write-Output 'Installer / reinstall / installed WebView lifecycle / uninstall PASS'
