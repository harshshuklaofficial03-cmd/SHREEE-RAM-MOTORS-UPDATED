$ErrorActionPreference = 'Stop'
$adminPassword = Read-Host 'New Admin password (at least 16 characters)' -AsSecureString
$supervisorPassword = Read-Host 'New Supervisor password (at least 16 characters)' -AsSecureString

Push-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
try {
    $OutputEncoding = [System.Text.UTF8Encoding]::new($false)
    @{
        admin = [System.Net.NetworkCredential]::new('', $adminPassword).Password
        supervisor = [System.Net.NetworkCredential]::new('', $supervisorPassword).Password
    } | ConvertTo-Json -Compress | node.exe scripts/reset-test-staff-passwords.cjs
    if ($LASTEXITCODE -ne 0) { throw 'Password reset did not complete.' }
}
finally {
    $adminPassword.Dispose()
    $supervisorPassword.Dispose()
    Pop-Location
}
