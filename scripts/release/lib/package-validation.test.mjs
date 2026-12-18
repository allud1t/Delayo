import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import { validateExtensionPackageDir } from './package-validation.mjs';

const tempDirs = [];

function makeTempDist() {
  const dir = mkdtempSync(path.join(tmpdir(), 'delayo-pkg-test-'));
  tempDirs.push(dir);
  return dir;
}

function writeMinimalValidDist(distDir, version = '2.0.0') {
  mkdirSync(path.join(distDir, 'public', 'html'), { recursive: true });
  mkdirSync(path.join(distDir, 'icons'), { recursive: true });
  for (const locale of ['en', 'pt_BR', 'es']) {
    mkdirSync(path.join(distDir, '_locales', locale), { recursive: true });
    writeFileSync(path.join(distDir, '_locales', locale, 'messages.json'), '{}');
  }
  writeFileSync(path.join(distDir, 'public', 'html', 'popup.html'), '<html></html>');
  writeFileSync(path.join(distDir, 'public', 'html', 'options.html'), '<html></html>');
  writeFileSync(path.join(distDir, 'service-worker-loader.js'), 'import "./sw.js";');
  for (const size of [16, 32, 48, 128]) {
    writeFileSync(path.join(distDir, 'icons', `icon${size}.png`), 'png');
  }
  writeFileSync(
    path.join(distDir, 'manifest.json'),
    JSON.stringify({
      manifest_version: 3,
      version,
      action: {
        default_popup: 'public/html/popup.html',
        default_icon: { '16': 'icons/icon16.png' },
      },
      options_page: 'public/html/options.html',
      background: { service_worker: 'service-worker-loader.js' },
      icons: { '128': 'icons/icon128.png' },
    })
  );
}

describe('package-validation', () => {
  afterEach(() => {
    while (tempDirs.length > 0) {
      rmSync(tempDirs.pop(), { recursive: true, force: true });
    }
  });

  it('accepts a clean compact Manifest V3 package directory', () => {
    const distDir = makeTempDist();
    writeMinimalValidDist(distDir, '2.0.0');

    const summary = validateExtensionPackageDir({
      distDir,
      expectedVersion: '2.0.0',
    });

    expect(summary.version).toBe('2.0.0');
    expect(summary.fileCount).toBeGreaterThanOrEqual(10);
  });

  it('rejects duplicate raw dist/html stubs and source maps', () => {
    const distDir = makeTempDist();
    writeMinimalValidDist(distDir, '2.0.0');
    mkdirSync(path.join(distDir, 'html'), { recursive: true });
    writeFileSync(path.join(distDir, 'html', 'popup.html'), '<script src="/src/..."></script>');

    expect(() =>
      validateExtensionPackageDir({ distDir, expectedVersion: '2.0.0' })
    ).toThrow('Unexpected non-distribution directory "html/"');

    rmSync(path.join(distDir, 'html'), { recursive: true, force: true });
    writeFileSync(path.join(distDir, 'bundle.js.map'), '{}');

    expect(() =>
      validateExtensionPackageDir({ distDir, expectedVersion: '2.0.0' })
    ).toThrow('Unexpected build/system junk');
  });
});
