// 准备 electron-builder Windows 打包工具缓存 (winCodeSign)
// 在运行 electron-builder 之前自动准备好 winCodeSign，避免符号链接解压失败
// 仅在 Windows 上执行实际逻辑，非 Windows 直接退出

const path = require('path');
const fs = require('fs');
const https = require('https');
const http = require('http');
const { execSync, spawnSync } = require('child_process');

// --- 配置 ---
const WINCodesign_VERSION = 'winCodeSign-2.6.0';
const DOWNLOAD_URL_GITHUB = `https://github.com/electron-userland/electron-builder-binaries/releases/download/${WINCodesign_VERSION}/${WINCodesign_VERSION}.7z`;
const DOWNLOAD_URL_MIRROR = `https://npmmirror.com/mirrors/electron-builder-binaries/${WINCodesign_VERSION}/${WINCodesign_VERSION}.7z`;

// 验证是否在 Windows 上运行
function isWindows() {
  return process.platform === 'win32';
}

// 获取 electron-builder 缓存目录
function getCacheDir() {
  if (process.env.ELECTRON_BUILDER_CACHE) {
    return path.resolve(process.env.ELECTRON_BUILDER_CACHE);
  }
  // Windows 默认: %LOCALAPPDATA%/electron-builder/Cache
  if (process.env.LOCALAPPDATA) {
    return path.join(process.env.LOCALAPPDATA, 'electron-builder', 'Cache');
  }
  // fallback
  return path.join(require('os').homedir(), 'AppData', 'Local', 'electron-builder', 'Cache');
}

// 检查 winCodeSign 目录是否已完整可用
function isCacheReady(cacheDir) {
  const wsDir = path.join(cacheDir, 'winCodeSign', WINCodesign_VERSION);
  const requiredFiles = [
    'rcedit-x64.exe',
    'rcedit-ia32.exe',
    'windows-10/x64/signtool.exe',
  ];
  for (const relPath of requiredFiles) {
    const fullPath = path.join(wsDir, relPath);
    if (!fs.existsSync(fullPath)) {
      return false;
    }
  }
  return true;
}

// 获取项目内 7za.exe 路径
function get7zaPath() {
  const candidates = [
    path.join(__dirname, '..', 'node_modules', '7zip-bin', 'win', process.arch === 'x64' ? 'x64' : 'ia32', '7za.exe'),
    path.join(__dirname, '..', 'node_modules', '7zip-bin', 'win', 'x64', '7za.exe'),
    path.join(__dirname, '..', 'node_modules', '7zip-bin', 'win', 'ia32', '7za.exe'),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

// 下载文件
function downloadFile(url, destPath) {
  return new Promise((resolve, reject) => {
    console.log(`  正在下载: ${url}`);
    const parsedUrl = new URL(url);
    const mod = parsedUrl.protocol === 'https:' ? https : http;

    mod.get(url, (res) => {
      // 处理重定向
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        downloadFile(new URL(res.headers.location, url).toString(), destPath)
          .then(resolve)
          .catch(reject);
        return;
      }

      if (res.statusCode !== 200) {
        reject(new Error(`下载失败，HTTP ${res.statusCode}: ${url}`));
        return;
      }

      const fileStream = fs.createWriteStream(destPath);
      const totalBytes = parseInt(res.headers['content-length'] || '0', 10);
      let downloadedBytes = 0;

      res.on('data', (chunk) => {
        downloadedBytes += chunk.length;
        if (totalBytes > 0) {
          const pct = Math.round((downloadedBytes / totalBytes) * 100);
          process.stdout.write(`\r  已下载: ${pct}% (${(downloadedBytes / 1024 / 1024).toFixed(1)}MB / ${(totalBytes / 1024 / 1024).toFixed(1)}MB)`);
        }
      });

      res.pipe(fileStream);
      fileStream.on('finish', () => {
        fileStream.close();
        if (totalBytes > 0) process.stdout.write('\n');
        console.log('  下载完成');
        resolve();
      });
      fileStream.on('error', (err) => {
        fs.unlink(destPath, () => {});
        reject(err);
      });
    }).on('error', (err) => {
      // 清理失败的文件
      if (fs.existsSync(destPath)) fs.unlinkSync(destPath);
      reject(err);
    });
  });
}

// 带重试的下载
async function downloadWithRetry(urls, destPath) {
  for (let i = 0; i < urls.length; i++) {
    try {
      await downloadFile(urls[i], destPath);
      return;
    } catch (err) {
      console.error(`  下载失败: ${err.message}`);
      if (i < urls.length - 1) {
        console.log('  尝试下一个镜像...');
      } else {
        throw new Error(`所有下载源均失败`);
      }
    }
  }
}

// 解压并只保留 Windows 需要的文件
function extractWinCodeSign(sevenZPath, archivePath, targetDir) {
  // 方法: 解压到临时目录，然后复制 Windows 需要的文件到最终缓存目录
  const tmpDir = path.join(path.dirname(archivePath), `.tmp-extract-${Date.now()}`);
  const wsVersionDir = path.join(targetDir, 'winCodeSign', WINCodesign_VERSION);

  try {
    // 确保临时目录存在
    fs.mkdirSync(tmpDir, { recursive: true });

    console.log(`  正在解压到临时目录: ${tmpDir}`);

    // 用 7za 解压，忽略退出码（符号链接导致的非零退出码）
    const result = spawnSync(sevenZPath, ['x', archivePath, `-o${tmpDir}`, '-y', '-bb0'], {
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: 120000,
    });

    const stdout = result.stdout?.toString() || '';
    const stderr = result.stderr?.toString() || '';

    // 检测解压后的目录结构
    const extractedDir = path.join(tmpDir, WINCodesign_VERSION);
    if (!fs.existsSync(extractedDir)) {
      // 有时解压后直接在 tmpDir 下
      const items = fs.readdirSync(tmpDir);
      let foundDir = null;
      for (const item of items) {
        const itemPath = path.join(tmpDir, item);
        if (fs.statSync(itemPath).isDirectory()) {
          foundDir = itemPath;
          break;
        }
      }
      if (foundDir) {
        // 重命名到预期目录
        if (foundDir !== extractedDir) {
          fs.renameSync(foundDir, extractedDir);
        }
      }
    }

    if (!fs.existsSync(extractedDir)) {
      throw new Error(`解压后找不到预期目录: ${extractedDir}\nstdout: ${stdout}\nstderr: ${stderr}`);
    }

    console.log('  正在复制 Windows 打包需要的文件...');

    // 创建目标目录
    fs.mkdirSync(wsVersionDir, { recursive: true });

    // 需要复制的关键条目
    const essentialEntries = [
      'rcedit-x64.exe',
      'rcedit-ia32.exe',
      'windows-10',
      'windows-6',
      'appxAssets',
      'openssl-ia32',
    ];

    for (const entry of essentialEntries) {
      const srcPath = path.join(extractedDir, entry);
      const destPath = path.join(wsVersionDir, entry);

      if (fs.existsSync(srcPath)) {
        copyRecursiveSync(srcPath, destPath);
      } else {
        console.warn(`  警告: 解压目录中不存在 ${entry}`);
      }
    }

    // 验证关键文件
    const requiredFiles = [
      'rcedit-x64.exe',
      'rcedit-ia32.exe',
      'windows-10/x64/signtool.exe',
    ];
    let allOk = true;
    for (const relPath of requiredFiles) {
      const fullPath = path.join(wsVersionDir, relPath);
      if (!fs.existsSync(fullPath)) {
        console.error(`  错误: 关键文件缺失 ${relPath}`);
        allOk = false;
      }
    }

    if (!allOk) {
      // 清理目标目录
      fs.rmSync(wsVersionDir, { recursive: true, force: true });
      throw new Error('无法找到 Windows 打包所需的关键工具文件');
    }

    console.log('  已准备完成');
  } finally {
    // 清理临时目录
    if (fs.existsSync(tmpDir)) {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  }
}

// 递归复制文件/目录
function copyRecursiveSync(src, dest) {
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    for (const entry of fs.readdirSync(src)) {
      copyRecursiveSync(path.join(src, entry), path.join(dest, entry));
    }
  } else {
    fs.copyFileSync(src, dest);
  }
}

// 主函数
async function main() {
  console.log('[prepare-electron-builder-win-cache]');

  if (!isWindows()) {
    console.log('  非 Windows 平台，无需准备 winCodeSign 缓存');
    process.exit(0);
  }

  const cacheDir = getCacheDir();
  const wsCacheDir = path.join(cacheDir, 'winCodeSign', WINCodesign_VERSION);

  console.log(`  正在检查 electron-builder Windows 工具缓存`);
  console.log(`  缓存目录: ${wsCacheDir}`);

  // 检查缓存是否已存在且完整
  if (isCacheReady(cacheDir)) {
    console.log('  缓存已存在');
    process.exit(0);
  }

  console.log('  缓存未就绪，正在准备...');

  // 确保缓存目录存在
  fs.mkdirSync(path.join(cacheDir, 'winCodeSign'), { recursive: true });

  // 找到 7za 路径
  const sevenZPath = get7zaPath();
  if (!sevenZPath) {
    console.error('  错误: 找不到 7zip-bin 中的 7za.exe，请确保已安装依赖');
    process.exit(1);
  }

  // 下载 winCodeSign.7z
  const archivePath = path.join(cacheDir, 'winCodeSign', `${WINCodesign_VERSION}.7z`);

  if (!fs.existsSync(archivePath)) {
    console.log('  正在下载 winCodeSign');
    try {
      await downloadWithRetry(
        [DOWNLOAD_URL_GITHUB, DOWNLOAD_URL_MIRROR],
        archivePath
      );
    } catch (err) {
      console.error(`  下载失败: ${err.message}`);
      process.exit(1);
    }
  } else {
    console.log('  已下载 winCodeSign 压缩包');
  }

  // 解压并复制必要文件
  try {
    extractWinCodeSign(sevenZPath, archivePath, path.join(cacheDir, 'winCodeSign'));
    console.log('  electron-builder Windows 工具缓存已准备完成');
  } catch (err) {
    console.error(`  解压失败: ${err.message}`);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(`  ${err.message}`);
  process.exit(1);
});
