# Registers a scheduled task that starts the relay hidden at logon (the user's own session, where
# `claude` is logged in) and restarts it if it exits. Remove it with:
#   Unregister-ScheduledTask -TaskName "AIHOT local-agent" -Confirm:$false
$root = (Resolve-Path "$PSScriptRoot\..\..\..").Path
$user = "$env:USERDOMAIN\$env:USERNAME"
# conhost --headless: no window at all. Windows 11 hands a plain console to Windows Terminal, which
# ignores -WindowStyle Hidden and leaves an empty window that stops the relay when closed.
$action = New-ScheduledTaskAction -Execute "conhost.exe" -WorkingDirectory $root `
  -Argument "--headless powershell.exe -NoProfile -ExecutionPolicy Bypass -File `"$root\modules\local-agent\scripts\run.ps1`""
$trigger = New-ScheduledTaskTrigger -AtLogOn -User $user
$settings = New-ScheduledTaskSettingsSet -RestartCount 10 -RestartInterval (New-TimeSpan -Minutes 1) `
  -ExecutionTimeLimit ([TimeSpan]::Zero) -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -MultipleInstances IgnoreNew
$principal = New-ScheduledTaskPrincipal -UserId $user -LogonType Interactive -RunLevel Limited
Register-ScheduledTask -TaskName "AIHOT local-agent" -Action $action -Trigger $trigger -Settings $settings -Principal $principal -Force | Out-Null
Write-Host "Registered scheduled task 'AIHOT local-agent' (starts at logon; log: $root\.data\local-agent.log)"
