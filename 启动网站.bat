@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo ==============================================
echo   CLW GROUP 海外网站 - 本地启动程序
echo ==============================================
where node >nul 2>nul
if errorlevel 1 (
  echo 未检测到 Node.js，请先安装 Node.js 18 或更高版本。
  echo 官网：https://nodejs.org/
  pause
  exit /b 1
)
if not exist .env (
  copy .env.example .env >nul
  echo 已从 .env.example 创建 .env。
  echo 请先用记事本打开 .env，填写管理员密码、密钥及 QQ 邮箱授权码。
  notepad .env
  echo 请保存并关闭记事本后再继续。
  pause
)
if not exist node_modules (
  echo 正在安装网站依赖，请保持网络连接...
  call npm install
  if errorlevel 1 (
    echo 依赖安装失败，请检查网络或手动运行 npm install。
    pause
    exit /b 1
  )
)
echo 正在启动网站...
echo 网站首页：http://localhost:3000
echo 产品后台：http://localhost:3000/admin
echo 按 Ctrl+C 可停止网站。
call npm start
pause
