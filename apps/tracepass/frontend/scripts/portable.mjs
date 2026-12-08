import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const formats = { ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".json": "application/json" };

export function portablePage(dist) {
  const dataUrl = (file, type) => "data:" + type + ";base64," + readFileSync(file).toString("base64");
  const favicon = dataUrl(join(dist, "favicon.svg"), "image/svg+xml");
  const assets = new Map([["/favicon.svg", favicon]]);
  for (const name of readdirSync(join(dist, "assets"))) {
    const type = formats[name.slice(name.lastIndexOf("."))];
    if (type) assets.set("/assets/" + name, dataUrl(join(dist, "assets", name), type));
  }
  const inline = (source) => {
    for (const [path, data] of assets) source = source.replaceAll(path, () => data);
    return source;
  };
  const html = readFileSync(join(dist, "index.html"), "utf8");
  const script = html.match(/<script type="module" crossorigin src="([^"]+)"><\/script>/);
  const stylesheet = html.match(/<link rel="stylesheet" crossorigin href="([^"]+)">/);
  if (!script || !stylesheet) throw new Error("Build incompleto. Execute npm run build.");
  const js = inline(readFileSync(join(dist, script[1]), "utf8")).replace(/<\/script/gi, "<\\/script");
  const css = inline(readFileSync(join(dist, stylesheet[1]), "utf8"));
  return html.replace(script[0], "")
    .replace(stylesheet[0], () => "<style>" + css + "</style>")
    .replace(/<link rel="icon"[^>]+>/, () => '<link rel="icon" href="' + favicon + '">')
    .replace("</body>", () => "<script>" + js + "</script>\n</body>");
}
