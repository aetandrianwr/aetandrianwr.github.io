import { createServer } from 'node:http';
import { stat, readFile } from 'node:fs/promises';
import { join, resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
if (process.argv.includes('--build')) await import('./build.mjs');
const root = fileURLToPath(new URL('../docs/', import.meta.url));
const port = Number(process.env.PORT || 5173);
const host = process.argv.includes('--host') ? '0.0.0.0' : '127.0.0.1';
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.ico':'image/x-icon','.pdf':'application/pdf'};
createServer(async(req,res)=>{
  try {
    let path=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
    if(path!==resolve(root)&&!path.startsWith(resolve(root)+sep)) throw Error('Invalid path');
    if((await stat(path)).isDirectory()) path=join(path,'index.html');
    const data=await readFile(path);
    res.writeHead(200,{'Content-Type':types[extname(path)]||'application/octet-stream'});res.end(data);
  } catch {res.writeHead(404,{'Content-Type':'text/html; charset=utf-8'});res.end(await readFile(join(root,'404.html')));}
}).listen(port,host,()=>console.log(`Portfolio preview: http://${host}:${port}`));
