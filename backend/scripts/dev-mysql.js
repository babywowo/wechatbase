const path = require('path');
const { spawn, spawnSync } = require('child_process');

const backendRoot = path.resolve(__dirname, '..');
const port = process.env.PORT || '3000';

function runStep(title, command, args, env = process.env) {
  console.log(`\n==> ${title}`);
  const result = spawnSync(command, args, {
    cwd: backendRoot,
    env,
    stdio: 'inherit',
  });
  if (result.status !== 0) {
    throw new Error(`${title} 失败，退出码: ${result.status}`);
  }
}

function startServer() {
  console.log(`\n==> 启动后端服务 (DATA_DRIVER=mysql, PORT=${port})`);
  const child = spawn(process.execPath, ['src/server.js'], {
    cwd: backendRoot,
    env: {
      ...process.env,
      DATA_DRIVER: process.env.DATA_DRIVER || 'mysql',
      PORT: port,
    },
    stdio: 'inherit',
    windowsHide: false,
  });

  const stopChild = () => {
    if (!child.killed) {
      child.kill('SIGINT');
    }
  };

  process.on('SIGINT', stopChild);
  process.on('SIGTERM', stopChild);

  child.on('exit', (code) => {
    process.exit(code || 0);
  });
}

function main() {
  runStep('启动本地 MySQL', process.execPath, ['scripts/mysql-local.js', 'start']);
  runStep('初始化数据库', process.execPath, ['scripts/init-db.js']);
  startServer();
}

try {
  main();
} catch (error) {
  console.error(error.message || error);
  process.exit(1);
}

