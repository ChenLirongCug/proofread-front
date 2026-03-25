@echo off
chcp 65001 >nul
echo ==========================================
echo   ProofRead Plugin Fix Tool
echo ==========================================
echo.

echo [1] Checking files...
set MANIFEST_DIR=%USERPROFILE%\Documents\Office-Addins\ProofRead
if exist "%MANIFEST_DIR%\manifest.xml" (
    echo   OK: manifest.xml found
) else (
    echo   ERROR: manifest.xml not found!
    echo   Please run the installer first.
    pause
    exit /b 1
)

echo.
echo [2] Fixing registry...
reg add "HKCU\Software\Microsoft\Office\16.0\WEF\TrustedCatalogs\{11111111-1111-1111-1111-111111111111}" /v Id /t REG_SZ /d "{11111111-1111-1111-1111-111111111111}" /f >nul
reg add "HKCU\Software\Microsoft\Office\16.0\WEF\TrustedCatalogs\{11111111-1111-1111-1111-111111111111}" /v Url /t REG_SZ /d "%MANIFEST_DIR%" /f >nul
reg add "HKCU\Software\Microsoft\Office\16.0\WEF\TrustedCatalogs\{11111111-1111-1111-1111-111111111111}" /v Flags /t REG_DWORD /d 1 /f >nul
echo   Registry configured

echo.
echo [3] Clearing Office cache...
rd /s /q "%LOCALAPPDATA%\Microsoft\Office\16.0\Wef" 2>nul
echo   Cache cleared

echo.
echo [4] Killing Word processes...
taskkill /F /IM WINWORD.EXE 2>nul
echo   Done

echo.
echo ==========================================
echo   Fix Complete!
echo ==========================================
echo.
echo Next steps:
echo 1. Start Word
echo 2. If plugin doesn't appear automatically:
echo    - File -^> Options -^> Add-ins
echo    - Manage: Office Add-ins -^> Go
echo    - Click "Shared Folder" tab
echo    - Check "ProofRead" and click OK
echo.
echo Press any key to open Word...
pause >nul
start WINWORD.EXE
