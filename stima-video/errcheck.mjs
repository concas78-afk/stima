import fs from "node:fs";
const dir = ".hyperframes/artifacts/checks";
const f = fs.readdirSync(dir).map(n => ({ n, t: fs.statSync(`${dir}/${n}`).mtimeMs })).sort((a,b)=>b.t-a.t)[0].n;
const j = JSON.parse(fs.readFileSync(`${dir}/${f}`, "utf8"));
for (const k of Object.keys(j)) {
  const sec = j[k];
  if (sec && Array.isArray(sec.findings)) {
    for (const x of sec.findings) {
      if (x.severity === "error") console.log(k, "|", x.code, "|", (x.message || "").slice(0, 220));
    }
  }
}
