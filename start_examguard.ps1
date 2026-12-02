# ==============================================================================
# ExamGuard Classroom Monitoring System - All-In-One HTTPS LAN Startup Script
# ==============================================================================

$ErrorActionPreference = "Stop"
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $ScriptDir

Write-Host "==================================================================" -ForegroundColor Cyan
Write-Host "       ExamGuard Examination Monitoring System - LAN Startup       " -ForegroundColor Yellow
Write-Host "==================================================================" -ForegroundColor Cyan

# 1. Detect active LAN / Wi-Fi IPv4 address
Write-Host "`n[1/5] Detecting active network IP..." -ForegroundColor White
$LanIp = (ipconfig | Select-String -Pattern "IPv4 Address[ .:]*([0-9.]+)" | ForEach-Object { $_.Matches.Groups[1].Value } | Where-Object { $_ -notmatch '^127\.' -and $_ -notmatch '^169\.254\.' } | Select-Object -First 1)

if (-not $LanIp) {
    $LanIp = "127.0.0.1"
    Write-Host "  No active LAN adapter found. Falling back to localhost (127.0.0.1)." -ForegroundColor Yellow
} else {
    Write-Host "  Active LAN IP detected: $LanIp" -ForegroundColor Green
}

# 2. Verify / Auto-regenerate TLS Certificate
Write-Host "`n[2/5] Checking SSL/TLS Certificates..." -ForegroundColor White
$CertFile = Join-Path $ScriptDir "localhost+ip.pem"
$KeyFile = Join-Path $ScriptDir "localhost+ip-key.pem"
$RootCaFile = Join-Path $ScriptDir "rootCA.pem"

$NeedsGen = $false
if (-not (Test-Path $CertFile) -or -not (Test-Path $KeyFile)) {
    $NeedsGen = $true
} else {
    # Check if detected LAN IP is in current certificate
    $HasIp = $false
    try {
        $certCheck = & "$ScriptDir\backend\venv\Scripts\python.exe" -c "import ssl; c = ssl._ssl._test_decode_cert('$CertFile'); print(c.get('subjectAltName'))"
        if ($certCheck -match [regex]::Escape($LanIp)) {
            $HasIp = $true
        }
    } catch {
        $HasIp = $false
    }

    if (-not $HasIp) {
        Write-Host "  Certificate does not cover current IP $LanIp. Regenerating..." -ForegroundColor Yellow
        $NeedsGen = $true
    }
}

if ($NeedsGen) {
    Write-Host "  Generating SSL certificate for localhost, 127.0.0.1, and $LanIp..." -ForegroundColor Cyan
    & mkcert -cert-file "$CertFile" -key-file "$KeyFile" localhost 127.0.0.1 "$LanIp"
    Write-Host "  Certificate generated successfully." -ForegroundColor Green
} else {
    Write-Host "  Certificate is up-to-date and covers $LanIp." -ForegroundColor Green
}

# Ensure rootCA.pem is exported to root folder for distribution
$mkcertRoot = & mkcert -CAROOT
$mkcertCa = Join-Path $mkcertRoot "rootCA.pem"
if (Test-Path $mkcertCa) {
    Copy-Item $mkcertCa -Destination $RootCaFile -Force
}

# 3. Check MongoDB service or start local instance
Write-Host "`n[3/5] Checking MongoDB database..." -ForegroundColor White
$mongoRunning = $false
try {
    $tcp = New-Object System.Net.Sockets.TcpClient
    $tcp.Connect("127.0.0.1", 27017)
    $mongoRunning = $true
    $tcp.Close()
} catch {
    $mongoRunning = $false
}

if (-not $mongoRunning) {
    Write-Host "  Starting MongoDB daemon on port 27017..." -ForegroundColor Cyan
    if (Test-Path "$ScriptDir\mongodb_data\mongod.lock") {
        Remove-Item "$ScriptDir\mongodb_data\mongod.lock" -Force -ErrorAction SilentlyContinue
    }
    $mongodExe = "C:\Program Files\MongoDB\Server\9.0\bin\mongod.exe"
    if (-not (Test-Path $mongodExe)) {
        $found = (Get-ChildItem "C:\Program Files\MongoDB" -Filter "mongod.exe" -Recurse -ErrorAction SilentlyContinue | Select-Object -First 1)
        if ($found) { $mongodExe = $found.FullName }
    }
    if ($mongodExe -and (Test-Path $mongodExe)) {
        Start-Process -FilePath $mongodExe -ArgumentList "--dbpath `"$ScriptDir\mongodb_data`" --port 27017" -WindowStyle Hidden
        Start-Sleep -Seconds 2
        Write-Host "  MongoDB started successfully." -ForegroundColor Green
    } else {
        Write-Host "  [WARNING] mongod.exe not found automatically. Please ensure MongoDB is running on port 27017." -ForegroundColor Yellow
    }
} else {
    Write-Host "  MongoDB is active on port 27017." -ForegroundColor Green
}

# 4. Start FastAPI Backend with SSL
Write-Host "`n[4/5] Starting FastAPI Backend (HTTPS Port 8000)..." -ForegroundColor White
$backendCmd = "`$env:PYTHONPATH='backend'; .\backend\venv\Scripts\python.exe -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --ssl-certfile localhost+ip.pem --ssl-keyfile localhost+ip-key.pem"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd `"$ScriptDir`"; $backendCmd" -WindowStyle Normal

# 5. Start React Vite Frontend with HTTPS
Write-Host "`n[5/5] Starting Vite Frontend (HTTPS Port 5173)..." -ForegroundColor White
$frontendCmd = "npm run dev --prefix frontend -- --host 0.0.0.0 --port 5173"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd `"$ScriptDir`"; $frontendCmd" -WindowStyle Normal

Start-Sleep -Seconds 3

# Banner
Write-Host "`n==================================================================" -ForegroundColor Green
Write-Host "      ExamGuard System is Running & Demonstrable Across LAN!      " -ForegroundColor Yellow
Write-Host "==================================================================" -ForegroundColor Green
Write-Host ""
Write-Host "  TEACHER PORTAL (Main Laptop):" -ForegroundColor Cyan
Write-Host "    -> https://localhost:5173/   or   https://$($LanIp):5173/" -ForegroundColor White
Write-Host ""
Write-Host "  STUDENT JOIN LINK (Share with other laptops):" -ForegroundColor Cyan
Write-Host "    -> https://$($LanIp):5173/student/join" -ForegroundColor Yellow
Write-Host ""
Write-Host "  BACKEND API DOCS:" -ForegroundColor Cyan
Write-Host "    -> https://$($LanIp):8000/docs" -ForegroundColor White
Write-Host ""
Write-Host "  STUDENT LAPTOP TRUST SETUP:" -ForegroundColor Cyan
Write-Host "    1. Share 'rootCA.pem' and 'setup_student_ca.bat' with the student laptop." -ForegroundColor White
Write-Host "    2. Right-click 'setup_student_ca.bat' -> 'Run as Administrator'." -ForegroundColor White
Write-Host "    3. Student opens https://$($LanIp):5173/student/join with zero cert errors!" -ForegroundColor White
Write-Host "==================================================================" -ForegroundColor Green

