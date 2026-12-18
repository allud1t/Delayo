import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

const FORBIDDEN_BASENAMES = new Set([
  '.DS_Store',
  'Thumbs.db',
  'Desktop.ini',
  '.gitkeep',
]);

const FORBIDDEN_TOP_LEVEL_DIRS = new Set([
  'html',
  'node_modules',
  'test-results',
  'playwright-report',
  'artifacts',
  'docs',
  'src',
]);

const REQUIRED_LOCALES = ['en', 'pt_BR', 'es'];

function walkRelativeFiles(rootDir, currentDir = rootDir, result = []) {
  const entries = readdirSync(currentDir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(currentDir, entry.name);
    const relativePath = path.relative(rootDir, fullPath).replaceAll('\\', '/');
    if (entry.isDirectory()) {
      walkRelativeFiles(rootDir, fullPath, result);
    } else if (entry.isFile()) {
      result.push(relativePath);
    }
  }
  return result;
}

export function collectDeclaredManifestPaths(manifest) {
  const required = [];

  if (manifest.action?.default_popup) {
    required.push(manifest.action.default_popup);
  }
  if (manifest.options_page) {
    required.push(manifest.options_page);
  }
  if (manifest.background?.service_worker) {
    required.push(manifest.background.service_worker);
  }

  for (const iconGroup of [manifest.icons, manifest.action?.default_icon]) {
    if (iconGroup && typeof iconGroup === 'object') {
      for (const iconPath of Object.values(iconGroup)) {
        if (typeof iconPath === 'string' && iconPath.length > 0) {
          required.push(iconPath);
        }
      }
    }
  }

  return [...new Set(required)];
}

export function validateExtensionPackageDir({
  distDir = path.resolve(process.cwd(), 'dist'),
  expectedVersion,
}) {
  if (!existsSync(distDir)) {
    throw new Error(`Extension build directory not found: ${distDir}`);
  }

  const manifestPath = path.join(distDir, 'manifest.json');
  if (!existsSync(manifestPath)) {
    throw new Error(`manifest.json not found at package root: ${distDir}`);
  }

  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  if (manifest.manifest_version !== 3) {
    throw new Error(
      `Expected Manifest V3 in built manifest.json, got ${manifest.manifest_version}.`
    );
  }

  if (expectedVersion && manifest.version !== expectedVersion) {
    throw new Error(
      `Built manifest.json version "${manifest.version}" does not match package.json version "${expectedVersion}".`
    );
  }

  const requiredFiles = [
    ...collectDeclaredManifestPaths(manifest),
    ...REQUIRED_LOCALES.map((locale) => `_locales/${locale}/messages.json`),
  ];

  for (const relPath of requiredFiles) {
    const normalized = relPath.replace(/^\.\//, '');
    if (!existsSync(path.join(distDir, normalized))) {
      throw new Error(`Missing required extension package file: ${normalized}`);
    }
  }

  const allFiles = walkRelativeFiles(distDir);
  for (const relPath of allFiles) {
    const [topLevel] = relPath.split('/');
    const baseName = path.posix.basename(relPath);

    if (FORBIDDEN_TOP_LEVEL_DIRS.has(topLevel)) {
      throw new Error(
        `Unexpected non-distribution directory "${topLevel}/" in extension package (${relPath}).`
      );
    }
    if (relPath.startsWith('_locales/pt/')) {
      throw new Error(
        `Unsupported generic locale "${relPath}". Chrome Web Store requires regional pt_BR/pt_PT locale directories.`
      );
    }
    if (
      FORBIDDEN_BASENAMES.has(baseName) ||
      relPath.endsWith('.map') ||
      relPath.endsWith('.tsbuildinfo') ||
      relPath.endsWith('.zip')
    ) {
      throw new Error(`Unexpected build/system junk in extension package: ${relPath}`);
    }
  }

  return {
    fileCount: allFiles.length,
    version: manifest.version,
    files: allFiles,
  };
}
