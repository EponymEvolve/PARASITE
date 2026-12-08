import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
const types = { 'index.html': 'text/html', 'style.css': 'text/css', 'main.js': 'text/javascript', 'engine.js': 'text/javascript' };
createServer(async (req, res) => {
  const name = new URL(req.url, 'http://localhost').pathname.slice(1) || 'index.html';
  if (!Object.hasOwn(types, name)) return res.writeHead(404).end();
  res.setHeader('content-type', types[name] + '; charset=utf-8');
  res.end(await readFile('dist/' + name));
}).listen(Number(process.env.PORT ?? 5173), '0.0.0.0', () => console.log('PARASITE http://localhost:' + (process.env.PORT ?? 5173)));
