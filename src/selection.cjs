const { execFile, spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

function findOnPath(filename) {
  for (const directory of String(process.env.PATH || '').split(path.delimiter)) {
    if (!directory) continue;
    const candidate = path.join(directory.replace(/^"|"$/g, ''), filename);
    try { fs.accessSync(candidate, fs.constants.X_OK); return candidate; } catch {}
  }
  return null;
}
const windowsPowerShell = process.env.SystemRoot ? path.join(process.env.SystemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe') : '';
const POWERSHELL = process.env.FILE_ORBIT_POWERSHELL || (windowsPowerShell && fs.existsSync(windowsPowerShell) ? windowsPowerShell : null) || findOnPath('powershell.exe') || findOnPath('pwsh.exe') || 'powershell.exe';

// Windows PowerShell 5.1 writes redirected stdout with the console code page (GBK on a
// Chinese system); Node decodes UTF-8, so non-ASCII paths turn into mojibake. Force UTF-8.
const OUTPUT_ENCODING = "[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false\r\n$OutputEncoding = [Console]::OutputEncoding";

const SETUP_BLOCK = `
$ErrorActionPreference = 'SilentlyContinue'
${OUTPUT_ENCODING}
[Console]::InputEncoding = [Console]::OutputEncoding
$dll = Join-Path $env:TEMP 'file-orbit-win-v1.dll'
$cs = @"
using System;
using System.Text;
using System.Runtime.InteropServices;

public class FileOrbitWin {
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll", CharSet = CharSet.Auto)] public static extern int GetClassName(IntPtr hWnd, StringBuilder lpClassName, int nMaxCount);
  [DllImport("user32.dll", CharSet = CharSet.Auto)] public static extern IntPtr FindWindowEx(IntPtr hwndParent, IntPtr hwndChildAfter, string lpszClass, string lpszWindow);

  [ComImport, InterfaceType(ComInterfaceType.InterfaceIsIUnknown), Guid("6D5140C1-7436-11CE-8034-00AA006009FA")]
  private interface IServiceProvider {
    [PreserveSig] int QueryService(ref Guid guidService, ref Guid riid, [MarshalAs(UnmanagedType.Interface)] out object ppvObject);
  }

  [ComImport, InterfaceType(ComInterfaceType.InterfaceIsIUnknown), Guid("00000114-0000-0000-C000-000000000046")]
  private interface IOleWindow {
    [PreserveSig] int GetWindow(out IntPtr phwnd);
    [PreserveSig] int ContextSensitiveHelp(bool fEnterMode);
  }

  public static string ClassOf(IntPtr hWnd) {
    if (hWnd == IntPtr.Zero) return "";
    var sb = new StringBuilder(256);
    GetClassName(hWnd, sb, sb.Capacity);
    return sb.ToString();
  }

  public static IntPtr GetTabHwnd(object shellWindow) {
    try {
      var sp = shellWindow as IServiceProvider;
      if (sp == null) return IntPtr.Zero;
      Guid sid = new Guid("000214E2-0000-0000-C000-000000000046");
      Guid iid = typeof(IOleWindow).GUID;
      object browser;
      if (sp.QueryService(ref sid, ref iid, out browser) != 0 || browser == null) return IntPtr.Zero;
      var ow = browser as IOleWindow;
      if (ow == null) return IntPtr.Zero;
      IntPtr h;
      return ow.GetWindow(out h) == 0 ? h : IntPtr.Zero;
    } catch { return IntPtr.Zero; }
  }
}
"@
try {
  if (-not (Test-Path $dll)) { Add-Type -TypeDefinition $cs -OutputAssembly $dll }
  Add-Type -Path $dll
} catch {
  Add-Type -TypeDefinition $cs
}
try { Add-Type -AssemblyName System.Windows.Forms | Out-Null } catch {}
$script:shell = New-Object -ComObject Shell.Application

function Invoke-FileOrbitCapture {
  if (-not $script:shell) { $script:shell = New-Object -ComObject Shell.Application }
  $hwnd = [FileOrbitWin]::GetForegroundWindow()
  $cls = [FileOrbitWin]::ClassOf($hwnd)
  $paths = New-Object System.Collections.Generic.List[string]
  function Add-Path([string]$value) {
    if (-not [string]::IsNullOrWhiteSpace($value) -and -not $paths.Contains($value)) { [void]$paths.Add($value) }
  }
  function Collect-Desktop {
    try {
      $deskHwnd = 0
      $desk = $script:shell.Windows().FindWindowSW(0, 0, 8, [ref]$deskHwnd, 1)
      if ($desk -and $desk.Document) {
        foreach ($item in @($desk.Document.SelectedItems())) { Add-Path $item.Path }
      }
    } catch {}
  }
  function Collect-Clipboard {
    try {
      if ([System.Windows.Forms.Clipboard]::ContainsFileDropList()) {
        foreach ($item in @([System.Windows.Forms.Clipboard]::GetFileDropList())) { Add-Path $item }
      }
    } catch {}
  }
  if ($cls -eq 'Progman' -or $cls -eq 'WorkerW') {
    Collect-Desktop
  } elseif ($cls -eq 'CabinetWClass' -or $cls -eq 'ExploreWClass') {
    $activeTab = [FileOrbitWin]::FindWindowEx($hwnd, [IntPtr]::Zero, 'ShellTabWindowClass', $null)
    $matchedTab = $false
    $fallback = @()
    foreach ($window in @($script:shell.Windows())) {
      try {
        if ([int64]$window.HWND -ne [int64]$hwnd) { continue }
        $fallback += $window
        if ($activeTab -ne [IntPtr]::Zero) {
          $tabHwnd = [FileOrbitWin]::GetTabHwnd($window)
          if ($tabHwnd -eq $activeTab) {
            $matchedTab = $true
            foreach ($item in @($window.Document.SelectedItems())) { Add-Path $item.Path }
            break
          }
        }
      } catch {}
    }
    if (-not $matchedTab) {
      foreach ($window in $fallback) {
        try { foreach ($item in @($window.Document.SelectedItems())) { Add-Path $item.Path } } catch {}
      }
    }
  } else {
    Collect-Clipboard
    if ($paths.Count -eq 0) { Collect-Desktop }
    if ($paths.Count -eq 0) {
      foreach ($window in @($script:shell.Windows())) {
        try {
          foreach ($item in @($window.Document.SelectedItems())) { Add-Path $item.Path }
          if ($paths.Count -gt 0) { break }
        } catch {}
      }
    }
  }
  if ($paths.Count -eq 0) { Collect-Clipboard }
  return $paths
}
`;

const SCRIPT = `${SETUP_BLOCK}\r\nInvoke-FileOrbitCapture | ForEach-Object { $_ }\r\n`;

const DAEMON_SCRIPT = `${SETUP_BLOCK}
[Console]::Out.WriteLine('__FO_READY__')
[Console]::Out.Flush()
while ($null -ne ($cmd = [Console]::In.ReadLine())) {
  if ($cmd -eq 'EXIT') { break }
  if ($cmd.StartsWith('ECHO:')) {
    [Console]::Out.WriteLine($cmd.Substring(5))
    [Console]::Out.WriteLine('__FO_END__')
    [Console]::Out.Flush()
    continue
  }
  try {
    foreach ($p in @(Invoke-FileOrbitCapture)) {
      if ($p) { [Console]::Out.WriteLine($p) }
    }
  } catch {
    $script:shell = $null
  }
  [Console]::Out.WriteLine('__FO_END__')
  [Console]::Out.Flush()
}
`;

function normalizePaths(raw) {
  return [...new Set(String(raw || '').replace(/^\uFEFF/, '').split(/\r?\n/).map(line => line.trim()).filter(Boolean))]
    .filter(item => path.isAbsolute(item))
    .slice(0, 2000);
}

function runOneShot(timeoutMs = 4500) {
  return new Promise(resolve => {
    const child = execFile(POWERSHELL, ['-NoProfile', '-NonInteractive', '-STA', '-ExecutionPolicy', 'Bypass', '-Command', SCRIPT], {
      windowsHide: true,
      timeout: timeoutMs,
      maxBuffer: 2 * 1024 * 1024,
      encoding: 'utf8'
    }, (error, stdout) => {
      if (error) return resolve([]);
      resolve(normalizePaths(stdout));
    });
    child.on('error', () => resolve([]));
  });
}

let daemon = null;
let daemonReady = false;
let daemonWanted = false;
let readyWaiters = [];
let pendingQuery = null;
let lineBuffer = '';
let collectedLines = [];
const restartTimestamps = [];

function settleReady(ok) {
  const waiters = readyWaiters;
  readyWaiters = [];
  for (const resolve of waiters) resolve(ok);
}

function settlePending(lines) {
  if (!pendingQuery) return;
  const query = pendingQuery;
  pendingQuery = null;
  clearTimeout(query.timer);
  query.resolve(lines);
}

function handleDaemonLine(rawLine) {
  const line = rawLine.replace(/^\uFEFF/, '').trim();
  if (!line) return;
  if (line === '__FO_READY__') {
    daemonReady = true;
    settleReady(true);
    return;
  }
  if (line === '__FO_END__') {
    const batch = collectedLines;
    collectedLines = [];
    settlePending(batch);
    return;
  }
  if (pendingQuery && collectedLines.length < 2500) collectedLines.push(line);
}

function startSelectionDaemon(bootTimeoutMs = 8000) {
  if (process.platform !== 'win32') return Promise.resolve(false);
  daemonWanted = true;
  if (daemon && daemonReady) return Promise.resolve(true);
  return new Promise(resolve => {
    readyWaiters.push(resolve);
    if (daemon) return;
    lineBuffer = '';
    collectedLines = [];
    daemonReady = false;
    const child = spawn(POWERSHELL, ['-NoProfile', '-NonInteractive', '-STA', '-ExecutionPolicy', 'Bypass', '-Command', DAEMON_SCRIPT], {
      windowsHide: true,
      stdio: ['pipe', 'pipe', 'ignore']
    });
    daemon = child;
    child.unref();
    const bootTimer = setTimeout(() => {
      if (!daemonReady && daemon === child) {
        try { child.kill(); } catch {}
        settleReady(false);
      }
    }, bootTimeoutMs);
    bootTimer.unref?.();

    child.stdout.setEncoding('utf8');
    child.stdout.on('data', chunk => {
      lineBuffer += chunk;
      let idx;
      while ((idx = lineBuffer.indexOf('\n')) !== -1) {
        const line = lineBuffer.slice(0, idx).replace(/\r$/, '');
        lineBuffer = lineBuffer.slice(idx + 1);
        handleDaemonLine(line);
      }
    });

    let exited = false;
    const onExit = () => {
      if (exited) return;
      exited = true;
      clearTimeout(bootTimer);
      if (daemon === child) {
        daemon = null;
        daemonReady = false;
      }
      settleReady(false);
      settlePending([]);
      if (daemonWanted) {
        const now = Date.now();
        while (restartTimestamps.length && now - restartTimestamps[0] > 60000) restartTimestamps.shift();
        if (restartTimestamps.length < 3) {
          restartTimestamps.push(now);
          const t = setTimeout(() => { if (daemonWanted && !daemon) startSelectionDaemon().catch(() => {}); }, 500);
          t.unref?.();
        }
      }
    };
    child.on('error', onExit);
    child.on('close', onExit);
  });
}

function stopSelectionDaemon() {
  daemonWanted = false;
  daemonReady = false;
  settleReady(false);
  settlePending([]);
  const child = daemon;
  daemon = null;
  if (!child) return;
  try {
    if (child.stdin && !child.stdin.destroyed) {
      child.stdin.write('EXIT\n');
      child.stdin.end();
    }
  } catch {}
  try { child.kill(); } catch {}
}

function queryDaemon(command = 'CAPTURE', timeoutMs = 1500) {
  if (!daemon || !daemonReady || pendingQuery || !daemon.stdin || daemon.stdin.destroyed) return null;
  return new Promise(resolve => {
    collectedLines = [];
    const timer = setTimeout(() => {
      if (pendingQuery?.resolve === finish) {
        pendingQuery = null;
        const dead = daemon;
        daemon = null;
        daemonReady = false;
        try { dead?.kill(); } catch {}
        if (daemonWanted) startSelectionDaemon().catch(() => {});
        resolve(null);
      }
    }, timeoutMs);
    function finish(lines) {
      resolve(lines);
    }
    pendingQuery = { resolve: finish, timer };
    try {
      daemon.stdin.write(`${command}\n`, 'utf8');
    } catch {
      clearTimeout(timer);
      pendingQuery = null;
      resolve(null);
    }
  });
}

async function getSelectedPaths(timeoutMs = 4500) {
  if (daemon && daemonReady && !pendingQuery) {
    const lines = await queryDaemon('CAPTURE', Math.min(timeoutMs, 1500));
    if (Array.isArray(lines)) return normalizePaths(lines.join('\n'));
  }
  return runOneShot(timeoutMs);
}

module.exports = { getSelectedPaths, startSelectionDaemon, stopSelectionDaemon, queryDaemon, normalizePaths, OUTPUT_ENCODING, SCRIPT, POWERSHELL };
