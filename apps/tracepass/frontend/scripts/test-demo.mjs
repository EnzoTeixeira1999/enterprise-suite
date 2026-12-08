import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { portablePage } from "./portable.mjs";

const windows = process.platform === "win32";
const edge = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const chrome = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const browser = process.env.TRACEPASS_BROWSER
  || (windows ? [edge, chrome].find(existsSync) : process.platform === "darwin" ? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" : "chromium");
if (!browser) throw new Error("Instale o Edge ou o Chrome ou informe TRACEPASS_BROWSER.");

const scripts = dirname(fileURLToPath(import.meta.url));
const temporaryRoot = resolve(tmpdir());
const temp = mkdtempSync(join(temporaryRoot, "tracepass-demo-"));
try {
  const file = join(temp, "demo.html");
  const test = readFileSync(join(scripts, "check-guided-flow.js"), "utf8");
  const page = portablePage(resolve(scripts, "../dist"));
  writeFileSync(file, page.replace("</body>", () => "<script>" + test + "</script></body>"));

  for (const [label, hash, size] of [
    ["Entrada pública", "", "1440,900"], ["Remessa guiada", "#demonstracao", "1440,900"],
    ["Remessa guiada em tela estreita", "#demonstracao", "540,900"],
  ]) {
    const profile = join(temp, "browser");
    const url = pathToFileURL(file).href + hash;
    const args = ["--headless=new", "--disable-gpu", "--no-first-run", "--disable-background-networking",
      "--dump-dom", "--virtual-time-budget=8500", "--window-size=" + size, "--user-data-dir=" + profile, url];
    const log = join(temp, "browser.html");
    const environment = {
      ...process.env, TRACEPASS_TEST_BROWSER: browser, TRACEPASS_TEST_PROFILE: profile, TRACEPASS_TEST_URL: url,
      TRACEPASS_TEST_OUTPUT: log, TRACEPASS_TEST_LOG: join(temp, "browser.log"), TRACEPASS_TEST_SIZE: size,
    };
    const win = [
      "$ErrorActionPreference = 'Stop'",
      "$arguments = @('--headless=new','--disable-gpu','--no-first-run','--disable-background-networking','--dump-dom','--virtual-time-budget=8500',('--window-size=' + $env:TRACEPASS_TEST_SIZE),('--user-data-dir=' + [char]34 + $env:TRACEPASS_TEST_PROFILE + [char]34),$env:TRACEPASS_TEST_URL)",
      "Start-Process -WindowStyle Hidden -Wait -FilePath $env:TRACEPASS_TEST_BROWSER -ArgumentList $arguments -RedirectStandardOutput $env:TRACEPASS_TEST_OUTPUT -RedirectStandardError $env:TRACEPASS_TEST_LOG",
    ].join("; ");
    const run = windows
      ? spawnSync("powershell.exe", ["-NoProfile", "-Command", win], { env: environment, windowsHide: true, encoding: "utf8", timeout: 45_000 })
      : spawnSync(browser, args, { encoding: "utf8", timeout: 45_000, maxBuffer: 12 * 1024 * 1024 });
    if (run.error || run.status !== 0) throw new Error("Não foi possível iniciar o navegador.", { cause: run.error });
    const dom = windows ? readFileSync(log, "utf8") : run.stdout;
    const result = dom.match(/data-guided-check="([^"]+)"/)?.[1];
    if (result !== "pass") throw new Error(label + " · " + (result ?? "o navegador não concluiu o teste"));
    console.log("OK · " + label);
  }
} finally {
  if (dirname(temp) === temporaryRoot) rmSync(temp, { recursive: true, force: true, maxRetries: 2 });
}
