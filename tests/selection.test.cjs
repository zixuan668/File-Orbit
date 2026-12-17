const { test } = require('node:test');
const assert = require('node:assert/strict');
const { execFile } = require('node:child_process');
const { normalizePaths, OUTPUT_ENCODING, SCRIPT, POWERSHELL, startSelectionDaemon, stopSelectionDaemon, queryDaemon } = require('../src/selection.cjs');

test('normalizePaths 去重、去掉 BOM/空行并丢弃相对路径', () => {
  const path = require('node:path');
  const a = path.resolve('材料', '一 二.txt');
  const b = path.resolve('数据', '三.csv');
  const raw = '\uFEFF' + a + '\r\n\r\nrelative.txt\r\n' + a + '\r\n  ' + b + '  \r\n';
  assert.deepEqual(normalizePaths(raw), [a, b]);
  assert.deepEqual(normalizePaths(''), []);
  assert.deepEqual(normalizePaths(null), []);
});

test('捕获脚本显式要求 UTF-8 输出，否则中文路径会变成乱码', () => {
  assert.ok(SCRIPT.includes(OUTPUT_ENCODING.split('\r\n')[0]), '脚本缺少 [Console]::OutputEncoding 设置');
  assert.ok(OUTPUT_ENCODING.includes('UTF8'));
});

test('PowerShell 以 UTF-8 输出中文路径，Node 可按 UTF-8 正确解码', { skip: process.platform !== 'win32' }, async () => {
  const expected = '文件 Orbit 报告-最终版.docx';
  const stdout = await new Promise((resolve, reject) => {
    execFile(POWERSHELL, ['-NoProfile', '-NonInteractive', '-Command', `${OUTPUT_ENCODING}\r\nWrite-Output '${expected}'`], { windowsHide: true, timeout: 20000, encoding: 'utf8' }, (error, out) => {
      if (error) reject(error); else resolve(out);
    });
  });
  assert.equal(stdout.trim(), expected);
});

test('常驻捕获进程可重复响应中文请求，退出后不再占用进程', { skip: process.platform !== 'win32' }, async () => {
  const started = await startSelectionDaemon();
  try {
    assert.equal(started, true);
    assert.deepEqual(await queryDaemon('ECHO:文件 Orbit 一 二.txt'), ['文件 Orbit 一 二.txt']);
    assert.deepEqual(await queryDaemon('ECHO:C:\\数据\\三.csv'), ['C:\\数据\\三.csv']);
  } finally {
    stopSelectionDaemon();
  }
});
