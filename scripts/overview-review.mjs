// Run only after a local build. The review page is never included in npm run build.
// It seeds four synthetic trips on a loopback origin using the same data as tests.
import { writeFileSync, existsSync, mkdirSync } from "node:fs";
import { overviewFixtures } from "../tests/sol-fixtures.ts";
if (!existsSync("dist/index.html")) throw Error("Run npm run build first.");
const fixture = JSON.stringify(overviewFixtures()).replace(/</g, "\\u003c");
mkdirSync("dist/api",{recursive:true});
// The existing service worker excludes /api/ navigation, so this local
// review loader remains accessible even after the app shell is cached.
writeFileSync("dist/api/sol-review.html", `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Atlas Overview · Local review</title>
<style>
body{font:18px/1.5 system-ui;max-width:740px;margin:4rem auto;padding:20px;background:#fefaf6;color:#101323}
h1{letter-spacing:-.04em}a{display:block;padding:12px;color:#172aff}p{color:#555666}
</style>
<h1>Atlas Overview · Local review</h1>
<p>These four synthetic trips are stored in this preview browser. Changes you save remain available when you return.</p>
<div id="links" role="status">Preparing review trips…</div>
<script>
if (!["localhost","127.0.0.1"].includes(location.hostname)) {
  document.getElementById("links").textContent="This review fixture only runs on a local preview.";
} else {
  const fixture=${fixture};
  const request=indexedDB.open("atlas-local",2);
  request.onupgradeneeded=()=>{
    request.result.createObjectStore("data");
    request.result.createObjectStore("files");
  };
  request.onerror=()=>document.getElementById("links").textContent="Local storage is unavailable.";
  request.onsuccess=()=>{
    const db=request.result;
    const tx=db.transaction("data","readwrite");
    const store=tx.objectStore("data");
    const existing=store.get("local");
    existing.onsuccess=()=>{
      const current=existing.result||{trips:[],saved:[],recent:[]};
      const missing=fixture.trips.filter(f=>!current.trips.some(t=>f.id===t.id));
      store.put({...current,trips:[...current.trips,...missing]},"local");
      fixture.trips.forEach((trip,i)=>{
        const key="overview:local:"+trip.id;
        const value=store.get(key);
        value.onsuccess=()=>{if(!value.result)store.put(fixture.details[i],key)};
      });
    };
    tx.oncomplete=()=>{
      db.close();
      document.getElementById("links").innerHTML=fixture.trips.map(t=>'<a href="/trips/'+t.id+'/overview">'+t.id.replace("sol-","")+' overview →</a>').join("")+
        '<a href="/trips/sol-upcoming/overview?phrases=1">Brazilian Portuguese phrase sheet →</a><a href="/trips">Trip library →</a>';
    };
    tx.onerror=()=>document.getElementById("links").textContent="Could not save the review trips.";
  };
  localStorage.setItem("atlas-network-routes","off");
  if(!localStorage.getItem("atlasTheme"))localStorage.setItem("atlasTheme","dark");
}
</script></html>`);
console.log("Local review fixture written to dist/api/sol-review.html");
