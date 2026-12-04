@echo off
rem space.med 0.8 (terrenos reales en venta) · arranque de desarrollo (sin contraseñas, motor de demostración en marcha)
rem   INICIAR-SPACE-MED.cmd          solo este equipo  (http://127.0.0.1:8121)
rem   INICIAR-SPACE-MED.cmd red      también la red local, para abrir la app en el móvil
cd /d "%~dp0"
set EXTRA=
if /I "%1"=="red" set EXTRA=--red
start "" http://127.0.0.1:8121/
node server.mjs --dev --simular --puerto=8121 %EXTRA%
pause
