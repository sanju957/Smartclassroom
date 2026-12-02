@echo off
echo ========================================================
echo  ExamGuard - Student Laptop Root CA Certificate Installer
echo ========================================================
echo.
echo Installing rootCA.pem into Windows Trusted Root Authorities...
echo.

if not exist "%~dp0rootCA.pem" (
    echo [ERROR] rootCA.pem not found in this folder!
    echo Please copy rootCA.pem to the same directory as this script.
    pause
    exit /b 1
)

certutil -addstore -f "Root" "%~dp0rootCA.pem"
if %ERRORLEVEL% EQU 0 (
    echo.
    echo [SUCCESS] Root CA Certificate installed successfully!
    echo You can now open Google Chrome or Microsoft Edge and open the student exam link.
) else (
    echo.
    echo [ERROR] Failed to install certificate.
    echo Please right-click setup_student_ca.bat and select 'Run as Administrator'.
)

echo.
pause

