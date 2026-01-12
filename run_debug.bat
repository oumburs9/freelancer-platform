@echo off
echo ===========================================
echo   Freelancer Platform - Local Debug Start
echo ===========================================

cd backend
echo [1/2] Installing Python dependencies...
pip install -r requirements.txt
if %errorlevel% neq 0 (
    echo Error installing dependencies!
    pause
    exit /b %errorlevel%
)

echo.
echo [2/2] Starting Flask Backend on Port 5000...
echo NOTE: If this closes immediately, there is an error.
echo.
python app.py

pause
