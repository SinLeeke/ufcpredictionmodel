@echo off
setlocal
chcp 65001 >nul
for %%I in ("%~dp0..") do set "ROOT=%%~fI"
set "SCRIPT=%ROOT%\scripts\actualizar_web.bat"
set "TAREA=UFC Predictor - actualizar web"
set "XML=%TEMP%\ufc_predictor_actualizar_web.xml"

rem Task Scheduler permite multiples horarios en una sola tarea mediante XML:
rem todos los dias a las 06:00 y sabados (dia de evento) a las 12:00 y 18:00.
(
echo ^<?xml version="1.0" encoding="UTF-8"?^>
echo ^<Task version="1.2" xmlns="http://schemas.microsoft.com/windows/2004/02/mit/task"^>
echo   ^<RegistrationInfo^>
echo     ^<Description^>Actualiza fuentes, estimaciones y despliega la web de UFC Predictor.^</Description^>
echo   ^</RegistrationInfo^>
echo   ^<Triggers^>
echo     ^<CalendarTrigger^>
echo       ^<StartBoundary^>2026-01-01T06:00:00^</StartBoundary^>
echo       ^<Enabled^>true^</Enabled^>
echo       ^<ScheduleByDay^>
echo         ^<DaysInterval^>1^</DaysInterval^>
echo       ^</ScheduleByDay^>
echo     ^</CalendarTrigger^>
echo     ^<CalendarTrigger^>
echo       ^<StartBoundary^>2026-01-01T12:00:00^</StartBoundary^>
echo       ^<Enabled^>true^</Enabled^>
echo       ^<ScheduleByWeek^>
echo         ^<DaysOfWeek^>^<Saturday /^>^</DaysOfWeek^>
echo         ^<WeeksInterval^>1^</WeeksInterval^>
echo       ^</ScheduleByWeek^>
echo     ^</CalendarTrigger^>
echo     ^<CalendarTrigger^>
echo       ^<StartBoundary^>2026-01-01T18:00:00^</StartBoundary^>
echo       ^<Enabled^>true^</Enabled^>
echo       ^<ScheduleByWeek^>
echo         ^<DaysOfWeek^>^<Saturday /^>^</DaysOfWeek^>
echo         ^<WeeksInterval^>1^</WeeksInterval^>
echo       ^</ScheduleByWeek^>
echo     ^</CalendarTrigger^>
echo   ^</Triggers^>
echo   ^<Principals^>
echo     ^<Principal id="Author"^>
echo       ^<LogonType^>InteractiveToken^</LogonType^>
echo       ^<RunLevel^>LeastPrivilege^</RunLevel^>
echo     ^</Principal^>
echo   ^</Principals^>
echo   ^<Settings^>
echo     ^<MultipleInstancesPolicy^>IgnoreNew^</MultipleInstancesPolicy^>
echo     ^<DisallowStartIfOnBatteries^>false^</DisallowStartIfOnBatteries^>
echo     ^<StopIfGoingOnBatteries^>false^</StopIfGoingOnBatteries^>
echo     ^<StartWhenAvailable^>true^</StartWhenAvailable^>
echo     ^<Enabled^>true^</Enabled^>
echo     ^<ExecutionTimeLimit^>PT2H^</ExecutionTimeLimit^>
echo   ^</Settings^>
echo   ^<Actions Context="Author"^>
echo     ^<Exec^>
echo       ^<Command^>cmd.exe^</Command^>
echo       ^<Arguments^>/c "%SCRIPT%"^</Arguments^>
echo       ^<WorkingDirectory^>%ROOT%^</WorkingDirectory^>
echo     ^</Exec^>
echo   ^</Actions^>
echo ^</Task^>
) > "%XML%"

schtasks /Create /TN "%TAREA%" /XML "%XML%" /F
set "ERR=%errorlevel%"
del /q "%XML%" >nul 2>nul
if not "%ERR%"=="0" (
    echo [ERROR] No se pudo registrar la tarea "%TAREA%".
    pause
    exit /b %ERR%
)
echo [OK] Tarea "%TAREA%" registrada: todos los dias 06:00 y sabados 12:00 y 18:00.
pause
exit /b 0
