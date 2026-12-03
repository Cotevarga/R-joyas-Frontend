import { cp, mkdir, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const projectDir = path.resolve(scriptDir, '..');
const sourceDir = path.resolve(projectDir, '..', 'r-joyas-backend', 'Fotos');
const targetDir = path.join(projectDir, 'public', 'uploads', 'fotos');

async function containsFiles(directory) {
  try {
    return (await readdir(directory, { withFileTypes: true })).some(entry => entry.isFile());
  } catch (error) {
    if (error.code === 'ENOENT') return false;
    throw error;
  }
}

if (await containsFiles(sourceDir)) {
  await mkdir(targetDir, { recursive: true });
  await cp(sourceDir, targetDir, { recursive: true, force: true });
  console.log('Catalog photos synchronized.');
} else if (await containsFiles(targetDir)) {
  console.log('Using bundled catalog photos.');
} else {
  throw new Error(`No catalog photos found in ${sourceDir} or ${targetDir}`);
}
