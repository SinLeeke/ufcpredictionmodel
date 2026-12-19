@echo off
setlocal
chcp 65001 >nul
rem Este .bat vive en scripts\, pero todo el proyecto asume la raiz como
rem directorio de trabajo: los .py hacen "import config" sin tocar sys.path.
cd /d "%~dp0.."
echo ==================================================
echo   Actualizar base de datos y reentrenar el modelo
echo ==================================================
echo.
echo [1/4] Actualizando resultados, fichas y estadisticas desde ESPN (incremental)...
echo       Solo baja los eventos UFC que faltan y conserva TODO el historial previo.
echo       De aca salen la calidad de oposicion, biometria, control y defensa real.
call "%~dp0ejecutar_python.bat" -m src.espn
if errorlevel 1 goto error
echo.
echo [2/4] Actualizando reemplazos (corto aviso) desde Wikipedia...
echo       Solo consulta los eventos nuevos, no rebaja todo.
call "%~dp0ejecutar_python.bat" -m src.reemplazos
if errorlevel 1 goto error
echo.
echo [3/4] Dataset de Kaggle y reconstruccion de features/ELO...
echo       Intenta bajar la version nueva; si no puede (falta kaggle.json o
echo       internet), sigue con la copia que ya hay en vez de borrarla.
call "%~dp0ejecutar_python.bat" -m src.scraper --refrescar-kaggle
if errorlevel 1 goto error
echo.
echo [4/4] Reentrenando modelos (mira las metricas Acc / Log loss / AUC / Brier)...
call "%~dp0ejecutar_python.bat" -m modelado.train_model
if errorlevel 1 goto error
echo.
echo ==================================================
echo   Listo. Datos y modelos actualizados en data\ufc.db
echo ==================================================
goto fin

:error
echo.
echo [ERROR] Algo fallo. Revisa el mensaje de arriba.
echo (Suele ser falta de internet o de dependencias: ejecuta scripts\instalar.bat)
pause
exit /b 1

:fin
echo.
pause
exit /b 0
