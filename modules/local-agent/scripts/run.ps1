# Runs the relay from the repository root, appending its output to .data/local-agent.log.
# Started hidden by the scheduled task that install-autostart.ps1 registers.
$root = (Resolve-Path "$PSScriptRoot\..\..\..").Path
Set-Location $root
New-Item -ItemType Directory -Force .data | Out-Null
# Stop-ScheduledTask ends this script but not the node it started; clear that one so a restart takes the port.
Get-CimInstance Win32_Process -Filter "Name='node.exe'" |
  Where-Object { $_.CommandLine -like '*local-agent*serve.ts*' } |
  ForEach-Object { Stop-Process -Id $_.ProcessId -Force }
cmd /c "node --env-file-if-exists=.env modules\local-agent\scripts\serve.ts >> .data\local-agent.log 2>&1"
exit $LASTEXITCODE
