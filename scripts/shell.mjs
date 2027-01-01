import { readdirSync, writeFileSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
writeFileSync("dist/404.html", readFileSync("dist/index.html"));
const files = readdirSync("dist", { recursive: true })
  .filter((f) => /\.(js|css|svg|html|woff2|webmanifest|webp|png)$/.test(f) && f !== "sw.js")
  .map((f) => "/" + f);
const optional = files.filter((f) =>
  f.startsWith("/experience-photos/") ||
  f === "/share-card.png" ||
  /\/assets\/(illustrated-map|maplibre-gl-worker)-/.test(f)
);
const shell = files.filter((f) => !optional.includes(f));
const hash = createHash("sha256");
for (const f of files) hash.update(readFileSync("dist" + f));
writeFileSync(
  "dist/sw.js",
  `const name='atlas-shell-${hash.digest("hex").slice(0, 14)}',files=${JSON.stringify(shell)},optional=${JSON.stringify(optional)};
self.oninstall=e=>e.waitUntil(caches.open(name).then(c=>c.addAll(files)))
self.onactivate=e=>e.waitUntil(caches.keys().then(keys=>{const old=keys.filter(k=>k.startsWith('atlas-shell-')&&k!==name);return Promise.all(old.slice(0,-1).map(k=>caches.delete(k)))}).then(()=>self.clients.claim()))
self.onmessage=e=>{if(e.data==='update')self.skipWaiting()}
self.onfetch=e=>{
  const u=new URL(e.request.url)
  if(u.origin!==location.origin||e.request.method!=='GET'||u.pathname.startsWith('/api/'))return
  const path=e.request.mode==='navigate'?'/index.html':u.pathname
  if(files.includes(path)){
    e.respondWith(caches.open(name).then(c=>c.match(path)).then(r=>r||fetch(e.request)))
  }else if(optional.includes(path)){
    e.respondWith((async()=>{
      const c=await caches.open(name)
      const cached=await c.match(path)
      if(cached)return cached
      try {
        const response=await fetch(e.request)
        if(response.ok)await c.put(path,response.clone()).catch(()=>{})
        return response
      } catch(error) {
        const previous=await caches.match(path)
        if(previous)return previous
        throw error
      }
    })())
  }else if(path.startsWith('/assets/')){
    e.respondWith(caches.match(path).then(r=>r||fetch(e.request)))
  }
}`,
);
console.log("Offline shell:", shell.length, "files,", optional.length, "optional assets loaded on demand.");
