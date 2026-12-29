import { readdirSync, writeFileSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
const files = readdirSync("dist", { recursive: true })
  .filter(
    (f) =>
      /\.(js|css|svg|html|woff2|webmanifest|webp|png)$/.test(f) &&
      f !== "sw.js",
  )
  .map((f) => "/" + f);
const hash = createHash("sha256");
for (const f of files) hash.update(readFileSync("dist" + f));
writeFileSync(
  "dist/sw.js",
  `const name='atlas-shell-${hash.digest("hex").slice(0, 14)}',files=${JSON.stringify(files)};
self.oninstall=e=>e.waitUntil(caches.open(name).then(c=>c.addAll(files)))
self.onactivate=e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('atlas-shell-')&&k!==name).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))
self.onmessage=e=>{if(e.data==='update')self.skipWaiting()}
self.onfetch=e=>{
const u=new URL(e.request.url)
if(u.origin!==location.origin||e.request.method!=='GET'||u.pathname.startsWith('/api/'))return
const path=e.request.mode==='navigate'?'/index.html':u.pathname
if(files.includes(path))e.respondWith(caches.open(name).then(c=>c.match(path)).then(r=>r||fetch(e.request)))
}`,
);
