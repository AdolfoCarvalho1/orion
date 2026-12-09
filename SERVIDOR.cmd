@echo off
cd /d "%~dp0"
echo.
echo   ORION // Protocolo de Interceptacao
echo   Servindo em http://127.0.0.1:3421/
echo   Feche esta janela para encerrar o servidor.
echo.
python -m http.server 3421 --bind 127.0.0.1
pause
