const { spawn } = require('node:child_process');
const fs = require('node:fs/promises');
const path = require('node:path');
const assert = require('node:assert/strict');
const { POWERSHELL } = require('../src/selection.cjs');
const root = path.resolve(__dirname, '..');
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
function execute(file, args, env = process.env) {
  return new Promise((resolve, reject) => {
    const child = spawn(file, args, { env, windowsHide: true, stdio: 'inherit' });
    const timer = setTimeout(() => { child.kill(); reject(new Error('安装验证超时')); }, 120000);
    child.on('error', error => { clearTimeout(timer); reject(error); });
    child.on('exit', code => { clearTimeout(timer); code === 0 ? resolve() : reject(new Error(`${path.basename(file)} exited ${code}`)); });
  });
}
async function run() {
  const directory = await fs.mkdtemp(path.join(root, 'work/install-'));
  const installDir = path.join(directory, 'File Orbit');
  const exe = path.join(installDir, 'File Orbit.exe');
  await execute(path.join(root, 'release/File Orbit.exe'), ['/S', '/currentuser', `/D=${installDir}`]);
  await fs.access(exe);
  let uninstaller;
  try {
    uninstaller = path.join(installDir, 'Uninstall File Orbit.exe'); await fs.access(uninstaller);
    const shortcut = path.join(process.env.USERPROFILE, 'Desktop/File Orbit.lnk');
    await fs.access(shortcut);
    const script = `$shortcut = (New-Object -ComObject WScript.Shell).CreateShortcut('${shortcut.replaceAll("'", "''")}'); if ($shortcut.TargetPath -ne '${exe.replaceAll("'", "''")}') { throw 'Wrong desktop shortcut target' }`;
    await execute(POWERSHELL, ['-NoProfile', '-Command', script]);
    await execute(process.execPath, [path.join(root, 'tests/production-smoke.cjs')], { ...process.env, FILE_ORBIT_TEST_EXE: exe });
  } finally {
    if (uninstaller) {
      await execute(uninstaller, ['/S', '/currentuser']);
      let removed = false;
      for (let i = 0; i < 100; i++) { try { await fs.access(exe); await delay(100); } catch { removed = true; break; } }
      assert.ok(removed, '卸载后应用程序应移除');
      const shortcut = path.join(process.env.USERPROFILE, 'Desktop/File Orbit.lnk');
      for (let i = 0; i < 100; i++) { try { await fs.access(shortcut); await delay(100); } catch { break; } }
      await assert.rejects(fs.access(shortcut));
    }
  }
  console.log(JSON.stringify({ result: 'PASS', checks: ['offline per-user installation', 'desktop shortcut target', 'installed executable functional smoke', 'uninstallation and shortcut removal'] }));
}
run().catch(error => { console.error(error); process.exitCode = 1; });
