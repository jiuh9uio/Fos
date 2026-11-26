@echo off
rem Workshop Pro - automatisches Update einrichten (gefuehrt).
rem Startet den Ablauf unten in der Windows-PowerShell. Nichts wird installiert.
chcp 65001 >nul
title Workshop Pro - Update einrichten
set "WP_SELF=%~f0"
set "WP_DIR=%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -Command "$t=[IO.File]::ReadAllText($env:WP_SELF,[Text.Encoding]::UTF8); $i=$t.LastIndexOf('#PS-START'); Invoke-Expression $t.Substring($i)"
exit /b

#PS-START
$ErrorActionPreference = 'Stop'
try { [Console]::OutputEncoding = [Text.Encoding]::UTF8 } catch {}
try { [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12 } catch {}
$Default = 'https://raw.githubusercontent.com/jiuh9uio/Website/claude/workshop-pro-app-lozgih/werkstatt/'

function Line { Write-Host ('-' * 62) -ForegroundColor DarkGray }
function Ask-YesNo([string]$q, [bool]$def) {
  $hint = if ($def) { '[J/n]' } else { '[j/N]' }
  while ($true) {
    $a = (Read-Host "  $q $hint").Trim().ToLower()
    if ($a -eq '') { return $def }
    if ($a -in @('j', 'ja', 'y', 'yes')) { return $true }
    if ($a -in @('n', 'nein', 'no')) { return $false }
    Write-Host '  Bitte j oder n eingeben.' -ForegroundColor Yellow
  }
}
# Link aus dem Browser (github.com/.../tree/Zweig/Ordner) in die Rohdaten-Adresse umwandeln - wie in der App
function To-Raw([string]$u) {
  $u = $u.Trim().Trim('"')
  try { $uri = [Uri]$u } catch { return $u }
  if ($uri.Host -eq 'github.com') {
    $p = $uri.AbsolutePath.Trim('/').Split('/')
    if ($p.Length -ge 5 -and ($p[2] -eq 'tree' -or $p[2] -eq 'blob')) {
      $rest = @($p[3..($p.Length - 1)])
      if ($p[2] -eq 'blob' -and $rest[-1] -match '\.[A-Za-z0-9]+$') { $rest = @($rest[0..($rest.Length - 2)]) }
      $w = [Array]::LastIndexOf($rest, 'werkstatt')
      $cut = if ($w -gt 0) { $w } else { $rest.Length - 1 }
      if ($cut -ge 1) { return "https://raw.githubusercontent.com/$($p[0])/$($p[1])/$($rest[0..($cut-1)] -join '/')/$($rest[$cut..($rest.Length-1)] -join '/')/" }
    }
  }
  if ($u -match 'update\.json$') { $u = $u.Substring(0, $u.Length - 'update.json'.Length) }
  if (-not $u.EndsWith('/')) { $u += '/' }
  return $u
}

Clear-Host
Line
Write-Host '  Workshop Pro - automatisches Update einrichten' -ForegroundColor Green
Line
Write-Host '  Drei kurze Fragen, dann wird der Link geprüft und für'
Write-Host '  Workshop Pro hinterlegt. Beim nächsten Start übernimmt das'
Write-Host '  Programm die Einstellung von selbst.'
Write-Host ''

# 1) Link
Write-Host '  Schritt 1 von 3: Wo liegen die Updates?' -ForegroundColor Cyan
Write-Host '  Einfach Enter drücken = Standard (GitHub-Ordner dieses Projekts):'
Write-Host "    $Default" -ForegroundColor DarkGray
Write-Host '  Oder den Link aus dem Browser einfügen (Rechtsklick = Einfügen), z. B.'
Write-Host '    https://github.com/NAME/REPO/tree/ZWEIG/werkstatt' -ForegroundColor DarkGray
$in = Read-Host '  Link'
if ([string]::IsNullOrWhiteSpace($in)) { $in = $Default }
$url = To-Raw $in
if (-not ($url -like 'https://*')) { Write-Host '  Der Link muss mit https:// beginnen.' -ForegroundColor Red; Read-Host '  Enter zum Schließen'; exit 1 }
Write-Host "  -> $url" -ForegroundColor DarkGray
Write-Host ''

# 2) Zugriffsschlüssel
Write-Host '  Schritt 2 von 3: Ist das GitHub-Repository privat?' -ForegroundColor Cyan
Write-Host '  Nur dann braucht Workshop Pro einen Zugriffsschlüssel (Token).'
$token = ''
if (Ask-YesNo 'Privat (Zugriffsschlüssel eingeben)?' $false) {
  Write-Host ''
  Write-Host '  So bekommst du den Schlüssel (einmalig, ca. 2 Minuten):'
  Write-Host '   1. Bei GitHub anmelden, „Fine-grained token“ neu anlegen'
  Write-Host '   2. Repository access: „Only select repositories“ -> nur dieses Repository'
  Write-Host '   3. Permissions -> Repository permissions -> „Contents: Read-only“'
  Write-Host '   4. „Generate token“, den Schlüssel (github_pat_...) kopieren'
  if (Ask-YesNo 'Seite zum Anlegen jetzt im Browser öffnen?' $true) { Start-Process 'https://github.com/settings/personal-access-tokens/new' }
  while ($true) {
    $sec = Read-Host '  Schlüssel einfügen (wird nicht angezeigt)' -AsSecureString
    $token = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec)).Trim()
    if ($token -match '^[A-Za-z0-9_]{20,255}$') { break }
    Write-Host '  Das sieht nicht wie ein GitHub-Schlüssel aus (erwartet z. B. github_pat_...). Bitte nochmal.' -ForegroundColor Yellow
  }
}
Write-Host ''

# 3) Automatisch
Write-Host '  Schritt 3 von 3: Automatisch aktualisieren?' -ForegroundColor Cyan
$auto = Ask-YesNo 'Beim Start und alle 4 Stunden nach Updates suchen?' $true
Write-Host ''

# Test
Line
Write-Host '  Prüfe den Link ...'
$ok = $false
try {
  $h = @{}
  if ($token -and $url -like 'https://raw.githubusercontent.com/*') { $h['Authorization'] = "token $token" }
  $m = Invoke-RestMethod -Uri ($url + 'update.json') -Headers $h -UseBasicParsing -TimeoutSec 25
  if ($m.format -eq 'workshop-pro-update' -and $m.version) { Write-Host "  OK - dort liegt Workshop Pro Version $($m.version)." -ForegroundColor Green; $ok = $true }
  else { Write-Host '  Unter dem Link liegt keine Workshop-Pro-Update-Datei (update.json).' -ForegroundColor Yellow }
} catch {
  $code = $null; try { $code = [int]$_.Exception.Response.StatusCode } catch {}
  if ($code -eq 404) { Write-Host '  Nicht gefunden (404). Link falsch - oder das Repository ist privat und der Schlüssel fehlt.' -ForegroundColor Yellow }
  elseif ($code -eq 401 -or $code -eq 403) { Write-Host '  Zugriff verweigert - Zugriffsschlüssel prüfen.' -ForegroundColor Yellow }
  else { Write-Host "  Prüfung nicht möglich: $($_.Exception.Message)" -ForegroundColor Yellow }
}
if (-not $ok -and -not (Ask-YesNo 'Trotzdem so speichern?' $false)) { Write-Host '  Abgebrochen - nichts gespeichert.'; Read-Host '  Enter zum Schließen'; exit 1 }

# Speichern: neben dieser Datei (für das Programm im selben Ordner) und im Benutzerprofil
$json = (@{ url = $url; token = $token; auto = $auto } | ConvertTo-Json -Compress)
$enc = New-Object Text.UTF8Encoding($false)
$targets = @(Join-Path $env:WP_DIR 'update-setup.json')
foreach ($n in @('Workshop Pro', 'workshop-pro')) { $d = Join-Path $env:APPDATA $n; if (Test-Path $d) { $targets += (Join-Path $d 'update-setup.json') } }
if ($targets.Count -eq 1) { $d = Join-Path $env:APPDATA 'Workshop Pro'; New-Item -ItemType Directory -Force -Path $d | Out-Null; $targets += (Join-Path $d 'update-setup.json') }
$saved = 0
foreach ($f in $targets) { try { [IO.File]::WriteAllText($f, $json, $enc); $saved++ } catch {} }
if ($saved -eq 0) { Write-Host '  Konnte die Einstellung nicht speichern.' -ForegroundColor Red; Read-Host '  Enter zum Schließen'; exit 1 }
Write-Host '  Gespeichert. Workshop Pro übernimmt das beim nächsten Start und löscht die Datei danach.' -ForegroundColor Green
if ($token) { Write-Host '  (Der Schlüssel liegt bis dahin in update-setup.json - Programm bald starten.)' -ForegroundColor DarkGray }

$running = Get-Process | Where-Object { $_.ProcessName -like 'WorkshopPro*' -or $_.ProcessName -eq 'Workshop Pro' }
if ($running) { Write-Host '  Workshop Pro ist gerade offen: bitte einmal schließen und neu öffnen.' -ForegroundColor Yellow }
else {
  $exe = Get-ChildItem -Path $env:WP_DIR -Filter 'WorkshopPro*.exe' -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending | Select-Object -First 1
  if ($exe -and (Ask-YesNo "Workshop Pro jetzt starten ($($exe.Name))?" $true)) { Start-Process -FilePath $exe.FullName }
}
Line
Read-Host '  Fertig - Enter zum Schließen'
