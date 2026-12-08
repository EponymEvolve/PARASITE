import { mkdir, readFile, writeFile, copyFile } from 'node:fs/promises';
import { stripTypeScriptTypes } from 'node:module';
await mkdir('dist', { recursive: true });
for (const name of ['engine', 'main']) {
  const source = await readFile('src/' + name + '.ts', 'utf8');
  await writeFile('dist/' + name + '.js', stripTypeScriptTypes(source));
}
for (const name of ['index.html', 'style.css']) await copyFile(name, 'dist/' + name);
