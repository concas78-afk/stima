import fs from "node:fs";
const p = "C:/Users/claudio/AppData/Local/npm-cache/_npx/9b9022418ed48339/node_modules/hyperframes/dist/chunk-ZXHCEXZB.js";
const s = fs.readFileSync(p, "utf8");
const lower = s.toLowerCase();
let idx = 0, n = 0;
while (n < 6) {
  idx = lower.indexOf("tiktok", idx);
  if (idx < 0) break;
  console.log("---", n, "---");
  console.log(s.slice(Math.max(0, idx - 500), idx + 500).replace(/\n/g, " "));
  idx += 6; n++;
}
