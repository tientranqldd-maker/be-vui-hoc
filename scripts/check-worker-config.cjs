/* Build-time guard: this repository deploys a static-assets-only Worker. */
"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const root=path.join(__dirname,"..");
const config=JSON.parse(fs.readFileSync(path.join(root,"wrangler.jsonc"),"utf8"));
assert.equal(config.name,"be-vui-hoc","Use the existing production Worker name");
assert.equal(config.assets?.directory,"./public","Static assets must come from public/");
assert(!config.assets?.binding||config.main,"An assets-only Worker cannot declare assets.binding without main");
assert(fs.existsSync(path.join(root,"public","index.html")));
assert(fs.existsSync(path.join(root,"public","kidclub-golden-bell.html")));
assert(fs.existsSync(path.join(root,"public","kidclub-vietnamese.html")));
for(const f of ["kidclub-vietnamese-data.js","kidclub-vietnamese.js","kidclub-vietnamese.css","sw.js"]){
 assert(fs.existsSync(path.join(root,"public",f)),"Missing static asset: "+f);
}
console.log("Wrangler assets-only config and expected public files validated.");
