@echo off
setlocal
chcp 65001 >nul
set "TAREA=UFC Predictor - actualizar web"

schtasks /Delete /TN "%TAREA%" /F
if errorlevel 1 (
    echo [ERROR] No se pudo borrar la tarea "%TAREA%" ^(puede que no exista^).
    pause
    exit /b 1
)
echo [OK] Tarea "%TAREA%" eliminada.
pause
exit /b 0
