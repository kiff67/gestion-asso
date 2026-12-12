@echo off
:: Script de déploiement Azure App Service (Windows, déploiement depuis GitHub via Kudu).
:: Compile lapplication puis publie uniquement le dossier dist dans wwwroot.
setlocal

cd /d "%DEPLOYMENT_SOURCE%"

echo Installation des dependances...
call npm ci --include=dev
if errorlevel 1 exit /b 1

echo Compilation...
call npm run build
if errorlevel 1 exit /b 1

echo Publication de dist vers %DEPLOYMENT_TARGET%...
:: /MIR retire aussi les anciens fichiers (sources, node_modules) restes dans wwwroot
robocopy "%DEPLOYMENT_SOURCE%\dist" "%DEPLOYMENT_TARGET%" /MIR /NFL /NDL /NJH /NJS /NP
if %ERRORLEVEL% GEQ 8 exit /b 1

echo Deploiement termine.
exit /b 0
