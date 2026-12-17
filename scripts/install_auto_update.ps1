# Sets up the Windows scheduled task that keeps Price Pulse Pakistan up to date.
# It runs scripts/update_week.py every day at 19:00 and 5 minutes after you log in
# (if the computer was off at 19:00, it runs as soon as it is back on).
# The script does nothing when PBS has no new release, so running daily is safe.
#
# Install / reinstall:  powershell -ExecutionPolicy Bypass -File scripts\install_auto_update.ps1
# Remove:               Unregister-ScheduledTask -TaskName "PricePulse-WeeklyUpdate" -Confirm:$false

$TaskName = "PricePulse-WeeklyUpdate"
$Root = Split-Path -Parent $PSScriptRoot
$Python = (Get-Command python).Source
$PythonW = Join-Path (Split-Path $Python) "pythonw.exe"   # runs without a console window
if (-not (Test-Path $PythonW)) { $PythonW = $Python }

$Action = New-ScheduledTaskAction -Execute $PythonW `
    -Argument "`"$Root\scripts\update_week.py`"" -WorkingDirectory $Root
$Daily = New-ScheduledTaskTrigger -Daily -At "19:00"
$Logon = New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME
$Logon.Delay = "PT5M"
$Settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -RunOnlyIfNetworkAvailable `
    -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
    -ExecutionTimeLimit (New-TimeSpan -Hours 1) -MultipleInstances IgnoreNew

Register-ScheduledTask -TaskName $TaskName -Action $Action -Trigger $Daily, $Logon `
    -Settings $Settings -Description "Fetch new PBS SPI releases, rebuild the dashboard data, test, commit and push." `
    -Force | Out-Null
Write-Output "Installed '$TaskName': runs daily at 19:00 and 5 min after logon. Log: $Root\logs\update_week.log"
