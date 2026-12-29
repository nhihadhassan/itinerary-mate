import { readdirSync, mkdirSync, copyFileSync, writeFileSync } from "node:fs";
const refs = "../docs/atlas/boards";
const dir = process.argv[2] || "playwright-report/compare";
mkdirSync(dir, { recursive: true });
const rows = readdirSync(refs)
  .filter((n) => n.endsWith(".png"))
  .sort()
  .map((file, i) => {
    const desktop = i + 1 + "-1200.png",
      phone = i + 1 + "-380.png";
    copyFileSync(refs + "/" + file, dir + "/" + file);
    for (const f of [desktop, phone])
      copyFileSync("playwright-report/" + f, dir + "/" + f);
    return {
      file,
      desktop,
      phone,
      name: file.replace(".png", "").replaceAll("-", " "),
    };
  });
writeFileSync(
  dir + "/index.html",
  `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Atlas • Review</title>
<style>
*{box-sizing:border-box}body{font:16px system-ui;background:#f6f5f1;margin:0;color:#0a0b19}
header{position:sticky;top:0;background:white;padding:16px 3%;display:flex;gap:14px;flex-wrap:wrap;align-items:center;z-index:2;border-bottom:1px solid #ddd}
strong{font-size:24px;letter-spacing:-1px;margin-right:auto}select,button{padding:10px 14px;border-radius:30px;background:#eee;border:0;color:inherit;font:inherit;cursor:pointer}
button.active{background:#162aff;color:white}
main{margin:20px auto;width:min(96%,1586px)}.board{aspect-ratio:1586/992;position:relative;background:white}
.board>img,.actual{position:absolute;width:100%;height:100%;inset:0}
.actual{display:grid;grid-template-columns:1200fr 380fr;gap:.35%}.actual img{width:100%}
[hidden]{display:none}p{font-size:14px}input{vertical-align:middle}
</style>
<header><strong>atlas / Design review</strong><select aria-label="Screen">${rows.map((r, i) => '<option value="' + i + '">' + r.name + "</option>").join("")}</select>
<button>Mockup</button><button class="active">Build</button><button>Overlay</button><label hidden>Opacity <input type="range" min="0" max="100" value="50"></label></header>
<main><div class="board"><img id="ref" alt="Approved reference"><div class="actual"><img id="desk" alt="Desktop capture"><img id="phone" alt="Phone capture"></div></div>
<p>Desktop 1200 × 992 · Phone 380 × 992 · Motion paused · <a id="d">Open desktop</a> · <a id="m">Open phone</a></p>
<p>Sample content. Differences include generated photography, illustrative routes, device-only storage, curated suggestions and sample dates.</p></main>
<script>
const screens=${JSON.stringify(rows)},select=document.querySelector('select'),actual=document.querySelector('.actual'),slider=document.querySelector('input')
function load(){const r=screens[select.value];ref.src=r.file;desk.src=d.href=r.desktop;phone.src=m.href=r.phone}
select.onchange=load;load()
document.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{document.querySelector('.active').className='';b.className='active';slider.parentElement.hidden=i!==2;actual.style.opacity=i===2?slider.value/100:i})
slider.oninput=()=>actual.style.opacity=slider.value/100
</script>`,
);
