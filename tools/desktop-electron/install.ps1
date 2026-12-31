# Local, per-user folder install. Run only from a trusted, reviewed package.
[CmdletBinding()]
param([Parameter(Mandatory)][string]$Destination)
$ErrorActionPreference = 'Stop'
$source = Join-Path $PSScriptRoot 'content'
$receipt = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'delivery.json') -Raw -Encoding UTF8 | ConvertFrom-Json
if ($receipt.runtime.platform -ne 'win32' -or $receipt.runtime.arch -ne 'x64' -or
    $receipt.projectId -cnotmatch '^[a-z][a-z0-9_-]{0,47}$' -or
    $receipt.buildId -cnotmatch '^[0-9a-f]{64}$' -or
    $receipt.executable -cne "content/$($receipt.projectId).exe") {
    throw 'Expected a bundled Windows x64 delivery receipt.'
}
$parent = Get-Item -LiteralPath $Destination
if (!$parent.PSIsContainer -or $parent.PSProvider.Name -ne 'FileSystem' -or
    $parent.FullName.StartsWith($PSScriptRoot + '\',[StringComparison]::OrdinalIgnoreCase) -or
    $parent.FullName -eq $PSScriptRoot) { throw 'Choose a separate existing folder.' }
$final = Join-Path $parent.FullName "$($receipt.projectId)-$($receipt.buildId.Substring(0,12))"
if (Test-Path -LiteralPath $final) { throw 'Keep prior installations intact. Choose another folder.' }
$stage = [IO.Path]::Combine($parent.FullName, '.install-' + [guid]::NewGuid().ToString('N'))
$null = New-Item -ItemType Directory -Path $stage
try {
    foreach ($item in $receipt.files) {
        if (!$item.path.StartsWith('content/')) { continue }
        $relative = $item.path.Substring(8)
        if ($relative -match '(^|/)(\.{1,2}|)(/|$)|[:\\*?"<>|]|[. ](/|$)' -or $item.link) {
            throw 'Unexpected package path.'
        }
        $file = Join-Path $source $relative
        $copy = Join-Path $stage $relative
        $null = [IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($copy))
        [IO.File]::Copy($file,$copy,$false)
        $hash = [Security.Cryptography.SHA256]::Create()
        $stream = [IO.File]::OpenRead($copy)
        try { $digest = [BitConverter]::ToString($hash.ComputeHash($stream)).Replace('-','') }
        finally { $stream.Dispose(); $hash.Dispose() }
        if ($digest -ne $item.sha256) {
            throw "Package checksum mismatch for $relative"
        }
    }
    foreach ($required in @("$($receipt.projectId).exe",'resources/app.asar','THIRD-PARTY.txt')) {
        if (!(Test-Path -LiteralPath (Join-Path $stage $required) -PathType Leaf)) { throw "Missing $required" }
    }
    [IO.Directory]::Move($stage,$final)
    Write-Output (Join-Path $final "$($receipt.projectId).exe")
} finally {
    if ((Test-Path -LiteralPath $stage) -and
        [IO.Path]::GetDirectoryName($stage) -eq $parent.FullName -and
        [IO.Path]::GetFileName($stage) -match '^\.install-[a-f0-9]{32}$' -and
        !((Get-Item -LiteralPath $stage -Force).Attributes -band [IO.FileAttributes]::ReparsePoint)) {
        Remove-Item -LiteralPath $stage -Recurse -Force
    }
}
