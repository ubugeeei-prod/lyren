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

# Windows PowerShell, which is version 5.1, hands words on without escaping their
# quotes or the backslashes before its own quotes, and leaves out empty ones.
$words = $args
if ($PSVersionTable.PSVersion.Major -lt 7) {
    $words = @($args | ForEach-Object {
        $word = "$_" -replace '(\\*)"', '$1$1\"'
        if ($word -match '\s') { $word = $word -replace '(\\+)$', '$1$1' }
        if ($word) { $word } else { '""' }
    })
}

# Git for Windows has written the index, whose inode and owner of each file differ
# from those that Git sees in WSL. It would read every file again to find changes.
$git = 'GIT_CONFIG_COUNT=1', 'GIT_CONFIG_KEY_0=core.checkStat',
    'GIT_CONFIG_VALUE_0=minimal'

# WSL passes only the variables that WSLENV names. LYREN is a path inside WSL.
# WSL_UTF8 is for the messages of wsl.exe, which are UTF-16 without it.
$inherited = $env:WSLENV, $env:WSL_UTF8, [Console]::OutputEncoding
$names = $env:WSLENV, 'LYREN', 'LYREN_BOOT_REBUILD', 'LYREN_MOTION', 'NO_COLOR'
$env:WSLENV = ($names | Where-Object { $_ }) -join ':'
$env:WSL_UTF8 = '1'
try {
    # Decode captured output as UTF-8, whatever the code page of the console is.
    [Console]::OutputEncoding = New-Object Text.UTF8Encoding $false
    # Windows PowerShell takes a redirected line on stderr for an error, and it
    # would stop here.
    $ErrorActionPreference = 'Continue'
    & wsl.exe --cd "$PSScriptRoot" --exec env @git sh ./x.sh @words
    $status = $LASTEXITCODE
}
finally {
    $env:WSLENV, $env:WSL_UTF8, [Console]::OutputEncoding = $inherited
}
exit $status
