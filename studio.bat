@echo off
setlocal EnableExtensions

set "STUDIO_DIR=%~dp0"
if "%STUDIO_DIR:~-1%"=="\" set "STUDIO_DIR=%STUDIO_DIR:~0,-1%"
set "LAUNCH=%STUDIO_DIR%\.launch-project"

set "ROOT_DIR=%MARINO_FRAMEWORK_HOME%"
if not defined ROOT_DIR set "ROOT_DIR=%STUDIO_DIR%\..\..\marino-framework"
if not exist "%ROOT_DIR%\bin\marino_run.bat" set "ROOT_DIR=%USERPROFILE%\code\marino-framework"
if not exist "%ROOT_DIR%\bin\marino_run.bat" (
    echo Set MARINO_FRAMEWORK_HOME to the Marino Framework directory. 1>&2
    exit /b 2
)
for %%I in ("%ROOT_DIR%") do set "ROOT_DIR=%%~fI"

set "PLATFORM=%~1"
set "PROJECT_PATH=%~2"
if not "%~3"=="" goto invalid_usage
if not defined PROJECT_PATH if /I not "%PLATFORM%"=="linux" if /I not "%PLATFORM%"=="windows" if /I not "%PLATFORM%"=="android" if /I not "%PLATFORM%"=="web" (
    if defined PLATFORM (
        set "PROJECT_PATH=%PLATFORM%"
        set "PLATFORM=web"
    )
)
if not defined PLATFORM set /p "PLATFORM=Platform (linux/windows/android/web): "

if defined PROJECT_PATH (
    for %%I in ("%PROJECT_PATH%") do set "PROJECT_PATH=%%~fI"
    for %%I in ("%PROJECT_PATH%") do set "PROJECT_NAME=%%~nxI"
    if not exist "%PROJECT_PATH%\%PROJECT_NAME%.mfproj" (
        echo Expected "%PROJECT_PATH%\%PROJECT_NAME%.mfproj". 1>&2
        exit /b 1
    )
    >"%LAUNCH%" echo %PROJECT_PATH%
) else (
    if exist "%LAUNCH%" del /q "%LAUNCH%"
)

set "MARINO_FRAMEWORK_HOME=%ROOT_DIR%"
call "%ROOT_DIR%\bin\marino_run.bat" "%PLATFORM%" "%STUDIO_DIR%"
exit /b %ERRORLEVEL%

:invalid_usage
echo Usage: studio.bat [linux^|windows^|android^|web] [project-path] 1>&2
exit /b 2
