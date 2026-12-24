# Run a workspace command from PowerShell: ./x.ps1 boot, ./x.ps1 check.
# x.sh has the commands. The toolchain runs on Linux and macOS, so Windows
# hands them to the default WSL distribution, in this same directory.
$ErrorActionPreference = 'Stop'

if ($env:OS -ne 'Windows_NT') {
    & sh "$PSScriptRoot/x.sh" @args
    exit $LASTEXITCODE
}

if (-not (Get-Command wsl.exe -ErrorAction SilentlyContinue)) {
    [Console]::Error.WriteLine('Install WSL first: wsl --install')
    exit 127
}

# WSL passes only the variables that WSLENV names. LYREN is a path inside WSL.
$inherited = $env:WSLENV
$env:WSLENV = (@($inherited, 'LYREN', 'LYREN_BOOT_REBUILD', 'NO_COLOR') |
    Where-Object { $_ }) -join ':'
try {
    & wsl.exe --cd "$PSScriptRoot" --exec sh ./x.sh @args
    $status = $LASTEXITCODE
}
finally {
    $env:WSLENV = $inherited
}
exit $status
