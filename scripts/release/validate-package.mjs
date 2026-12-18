import path from 'node:path';

import { validateExtensionPackageDir } from './lib/package-validation.mjs';
import { readPackageVersion } from './lib/project-metadata.mjs';

const expectedVersion = readPackageVersion();
const distDir = path.resolve(process.cwd(), 'dist');

const result = validateExtensionPackageDir({
  distDir,
  expectedVersion,
});

console.log(
  `Validated compact Chrome Web Store package in dist/ (${result.fileCount} files, MV3 v${result.version}).`
);
