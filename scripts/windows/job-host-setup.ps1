# Turn a Windows 11 PC into a CyberStudio job host. Run it there, once, as administrator:
#   powershell -ExecutionPolicy Bypass -File job-host-setup.ps1 -PublicKey "ssh-ed25519 AAAA..."
#
# It adds: SSH with key login only, reachable only over Tailscale; Git, Node, GitHub CLI,
# uv and Claude Code. It does not touch graphics drivers, display or power settings.
# Safe to run again.
param([string]$PublicKey = "")
$ErrorActionPreference = "Stop"
$admin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $admin) { Write-Host "Open Terminal with 'Run as administrator' and run this again." -ForegroundColor Yellow; exit 1 }
if ($PublicKey -notmatch '^(ssh-ed25519|ssh-rsa|ecdsa-sha2-\S+) [A-Za-z0-9+/=]+') { Write-Host "Pass the public key of the computer that will connect, with -PublicKey." -ForegroundColor Yellow; exit 1 }

Write-Host "1/4 SSH server"
$capability = Get-WindowsCapability -Online -Name "OpenSSH.Server*" | Select-Object -First 1
if ($capability.State -ne "Installed") { Add-WindowsCapability -Online -Name $capability.Name | Out-Null }
# The first start writes sshd_config. Keep the door shut until the settings are in.
Get-NetFirewallRule -Name "OpenSSH-Server-In-TCP" -ErrorAction SilentlyContinue | Disable-NetFirewallRule
Start-Service sshd
$ssh = Join-Path $env:ProgramData "ssh"
$keys = Join-Path $ssh "administrators_authorized_keys"
$known = @(); if (Test-Path $keys) { $known = @(Get-Content $keys) }
if ($known -notcontains $PublicKey) { Set-Content -Path $keys -Value ($known + $PublicKey) -Encoding Ascii }
# SIDs, so this works on any Windows language: Administrators and SYSTEM.
icacls $keys /inheritance:r /grant "*S-1-5-32-544:F" /grant "*S-1-5-18:F" | Out-Null

Write-Host "2/4 Key login only, over Tailscale only"
$config = Join-Path $ssh "sshd_config"
$mark = "# CyberStudio job host"
$lines = @(Get-Content $config)
if ($lines -notcontains $mark) {
  Copy-Item $config "$config.before-cyberstudio"
  # sshd uses the first value it finds, so these go on top.
  Set-Content -Path $config -Value (@($mark, "PubkeyAuthentication yes", "PasswordAuthentication no", "KbdInteractiveAuthentication no") + $lines) -Encoding Ascii
}
Set-Service sshd -StartupType Automatic
Restart-Service sshd
$rule = "CyberStudio-SSH-Tailscale"
Get-NetFirewallRule -Name $rule -ErrorAction SilentlyContinue | Remove-NetFirewallRule
New-NetFirewallRule -Name $rule -DisplayName "SSH over Tailscale (CyberStudio)" -Direction Inbound -Protocol TCP -LocalPort 22 -RemoteAddress "100.64.0.0/10", "fd7a:115c:a1e0::/48" -Action Allow | Out-Null

Write-Host "3/4 Tools"
$ErrorActionPreference = "Continue"
foreach ($id in "Git.Git", "OpenJS.NodeJS.LTS", "GitHub.cli", "astral-sh.uv") {
  Write-Host "  $id"
  winget install --id $id --exact --source winget --silent --accept-package-agreements --accept-source-agreements --disable-interactivity | Out-Null
}
$env:Path = [Environment]::GetEnvironmentVariable("Path", "Machine") + ";" + [Environment]::GetEnvironmentVariable("Path", "User")

Write-Host "4/4 Claude Code"
npm.cmd install -g "@anthropic-ai/claude-code" | Out-Null
$env:Path += ";" + (Join-Path $env:APPDATA "npm")

Write-Host ""
foreach ($tool in "git", "node", "gh", "uv", "claude") {
  $found = Get-Command $tool -ErrorAction SilentlyContinue
  if ($found) { Write-Host "  ok       $tool" } else { Write-Host "  MISSING  $tool" -ForegroundColor Yellow }
}
Write-Host "  sshd     $((Get-Service sshd).Status)"
Write-Host ""
Write-Host "Send this line back:  $env:COMPUTERNAME  $(whoami)  $env:USERPROFILE" -ForegroundColor Green
