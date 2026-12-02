/* Build-time guard: same official Worker serves static assets and the ONNX model route. */
"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const root=path.join(__dirname,"..");
const config=JSON.parse(fs.readFileSync(path.join(root,"wrangler.jsonc"),"utf8"));
assert.equal(config.name,"be-vui-hoc","Use the existing production Worker name");
assert.equal(config.assets?.directory,"./public","Static assets must come from public/");
assert.equal(config.main,"./src/worker.js","The model proxy requires a Worker entrypoint");
assert.equal(config.assets?.binding,"ASSETS","The Worker must retain access to all static files");
assert(fs.existsSync(path.join(root,"src","worker.js")),"Missing model proxy Worker");
assert(fs.existsSync(path.join(root,"public","index.html")));
assert(fs.existsSync(path.join(root,"public","kidclub-golden-bell.html")));
assert(fs.existsSync(path.join(root,"public","kidclub-vietnamese.html")));
for(const f of ["kidclub-vietnamese-data.js","kidclub-vietnamese.js","kidclub-vietnamese.css","sw.js"]){
 assert(fs.existsSync(path.join(root,"public",f)),"Missing static asset: "+f);
}
console.log("Cloudflare Worker entrypoint, Static Assets and model proxy config validated.");
