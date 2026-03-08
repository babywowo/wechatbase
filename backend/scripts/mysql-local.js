const fs = require('fs');
const path = require('path');
const { spawn, spawnSync } = require('child_process');

const action = process.argv[2] || 'status';
const mysqlBase = 'C:\\Program Files\\MySQL\\MySQL Server 8.4';
const mysqld = path.join(mysqlBase, 'bin', 'mysqld.exe');
const mysql = path.join(mysqlBase, 'bin', 'mysql.exe');
const rootDir = path.join(process.env.LOCALAPPDATA || '', 'baduanjin-mysql');
const dataDir = path.join(rootDir, 'Data');
const iniPath = path.join(rootDir, 'my.ini');
const pidFile = path.join(rootDir, 'mysqld.pid');
const port = 3306;

function ensureInstalled() {
  if (!fs.existsSync(mysqld)) {
    throw new Error('未找到 mysqld.exe，请先安装 Oracle.MySQL。');
  }
}

function ensureConfig() {
  fs.mkdirSync(dataDir, { recursive: true });
  const lines = [
    '[mysqld]',
    'basedir=C:/Program Files/MySQL/MySQL Server 8.4',
    `datadir=${dataDir.replace(/\\/g, '/')}`,
    `port=${port}`,
    'bind-address=127.0.0.1',
    'character-set-server=utf8mb4',
    'collation-server=utf8mb4_unicode_ci',
    '',
    '[client]',
    `port=${port}`,
    'host=127.0.0.1',
    'user=root',
    '',
  ];
  fs.writeFileSync(iniPath, lines.join('\n'), 'ascii');
}

function initializeIfNeeded() {
  if (fs.existsSync(path.join(dataDir, 'mysql'))) return;
  const result = spawnSync(mysqld, [`--defaults-file=${iniPath}`, '--initialize-insecure', '--console'], { stdio: 'inherit' });
  if (result.status !== 0) {
    throw new Error('MySQL 初始化失败。');
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function readPid() {
  if (!fs.existsSync(pidFile)) return null;
  const pid = Number(fs.readFileSync(pidFile, 'utf8').trim());
  return Number.isFinite(pid) ? pid : null;
}

function isPidAlive(pid) {
  if (!pid) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function isListening() {
  const result = spawnSync('powershell', [
    '-NoProfile',
    '-Command',
    `if (Get-NetTCPConnection -LocalPort ${port} -State Listen -ErrorAction SilentlyContinue) { 'true' } else { 'false' }`,
  ], { encoding: 'utf8' });
  return result.stdout.trim() === 'true';
}

function getPortPid() {
  const result = spawnSync('powershell', [
    '-NoProfile',
    '-Command',
    `(Get-NetTCPConnection -LocalPort ${port} -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty OwningProcess)`,
  ], { encoding: 'utf8' });
  const pid = Number(result.stdout.trim());
  return Number.isFinite(pid) ? pid : null;
}

function getVersion() {
  if (!fs.existsSync(mysql) || !isListening()) return '';
  const result = spawnSync(mysql, ['-h', '127.0.0.1', '-P', String(port), '-u', 'root', '-N', '-e', 'SELECT VERSION();'], { encoding: 'utf8' });
  return result.status === 0 ? result.stdout.trim() : '';
}

function showStatus() {
  const pid = readPid();
  const portPid = getPortPid();
  const status = {
    installed: fs.existsSync(mysqld),
    iniPath,
    dataDir,
    listening: isListening(),
    pid,
    pidAlive: isPidAlive(pid),
    portPid,
    version: getVersion(),
  };
  console.log(JSON.stringify(status, null, 2));
}

async function start() {
  ensureInstalled();
  ensureConfig();
  initializeIfNeeded();
  if (isListening()) {
    const managedPid = getPortPid();
    if (managedPid) {
      fs.writeFileSync(pidFile, String(managedPid), 'ascii');
    }
    showStatus();
    return;
  }
  const pid = readPid();
  if (!isPidAlive(pid)) {
    const child = spawn(mysqld, [`--defaults-file=${iniPath}`, '--console'], {
      detached: true,
      stdio: 'ignore',
      windowsHide: true,
    });
    child.unref();
    fs.writeFileSync(pidFile, String(child.pid), 'ascii');
    await sleep(5000);
  }
  if (!isListening()) {
    throw new Error('MySQL 启动失败，3306 未监听。');
  }
  const managedPid = getPortPid();
  if (managedPid) {
    fs.writeFileSync(pidFile, String(managedPid), 'ascii');
  }
  showStatus();
}

function stop() {
  const pid = readPid() || getPortPid();
  if (isPidAlive(pid)) {
    spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore' });
  }
  if (fs.existsSync(pidFile)) fs.unlinkSync(pidFile);
  if (isListening()) {
    throw new Error('MySQL 停止失败，3306 仍在监听。');
  }
  showStatus();
}

(async () => {
  if (action === 'start') await start();
  else if (action === 'stop') stop();
  else showStatus();
})().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});

