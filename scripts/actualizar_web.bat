@echo off
setlocal
chcp 65001 >nul
rem Este .bat vive en scripts\, pero todo el proyecto asume la raiz como
rem directorio de trabajo: los .py hacen "import config" sin tocar sys.path.
cd /d "%~dp0.."
call "%~dp0ejecutar_python.bat" -m src.actualizar_web %*
exit /b %errorlevel%
