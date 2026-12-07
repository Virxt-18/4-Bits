import { existsSync } from "node:fs";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const backendScript = path.join(rootDir, "backend", "app.py");
const viteBin = path.join(rootDir, "node_modules", "vite", "bin", "vite.js");
const backendOnly = process.argv.includes("--backend-only");

/**
 * Resolve a Python command that has the backend dependencies installed.
 */
function findPython() {
  const candidates = [];

  if (process.env.PYTHON) {
    candidates.push({ cmd: process.env.PYTHON, args: [] });
  }

  const venvRelPaths =
    process.platform === "win32"
      ? [
          [".venv", "Scripts", "python.exe"],
          ["venv", "Scripts", "python.exe"],
          ["backend", ".venv", "Scripts", "python.exe"],
        ]
      : [
          [".venv", "bin", "python"],
          ["venv", "bin", "python"],
          ["backend", ".venv", "bin", "python"],
        ];

  for (const parts of venvRelPaths) {
    const full = path.join(rootDir, ...parts);
    if (existsSync(full)) {
      candidates.push({ cmd: full, args: [] });
    }
  }

  candidates.push({ cmd: "python", args: [] });
  candidates.push({ cmd: "python3", args: [] });

  if (process.platform === "win32") {
    candidates.push({ cmd: "py", args: ["-3"] });
    if (process.env.LOCALAPPDATA) {
      const storePython = path.join(
        process.env.LOCALAPPDATA,
        "Microsoft",
        "WindowsApps",
        "python.exe"
      );
      if (existsSync(storePython)) {
        candidates.push({ cmd: storePython, args: [] });
      }
    }
  }

  let fallback = null;
  for (const candidate of candidates) {
    const depCheck = spawnSync(
      candidate.cmd,
      [...candidate.args, "-c", "import flask, joblib, sklearn"],
      { stdio: "ignore", timeout: 30000 }
    );
    if (depCheck.status === 0) {
      return candidate;
    }

    if (!fallback) {
      const existsCheck = spawnSync(
        candidate.cmd,
        [...candidate.args, "--version"],
        { stdio: "ignore", timeout: 5000 }
      );
      if (existsCheck.status === 0) {
        fallback = candidate;
      }
    }
  }

  return fallback || { cmd: "python", args: [] };
}

function prefixStream(stream, prefix, target) {
  let buffer = "";
  stream.on("data", (chunk) => {
    buffer += chunk.toString();
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      target.write(`${prefix} ${line}\n`);
    }
  });
  stream.on("end", () => {
    if (buffer.length > 0) {
      target.write(`${prefix} ${buffer}\n`);
    }
  });
}

function killChild(child) {
  if (!child || child.exitCode !== null || child.killed) {
    return;
  }
  if (process.platform === "win32" && child.pid) {
    spawnSync("taskkill", ["/pid", String(child.pid), "/t", "/f"], {
      stdio: "ignore",
    });
  } else {
    child.kill("SIGTERM");
  }
}

const python = findPython();
const backendPort = process.env.PORT || "5000";

console.log(`[backend] Starting Python server using: ${python.cmd}`);
const backend = spawn(python.cmd, [...python.args, backendScript], {
  cwd: rootDir,
  env: {
    ...process.env,
    PORT: backendPort,
    PYTHONUNBUFFERED: "1",
    FLASK_USE_RELOADER: "0",
  },
  stdio: ["inherit", "pipe", "pipe"],
});

prefixStream(backend.stdout, "[backend]", process.stdout);
prefixStream(backend.stderr, "[backend]", process.stderr);

const children = [backend];
let shuttingDown = false;

function shutdown(exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of children) {
    killChild(child);
  }
  process.exit(exitCode);
}

process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));

backend.on("exit", (code) => {
  if (!shuttingDown) {
    console.error(`[backend] Exited with code ${code ?? 1}`);
    if (code && code !== 0) {
      console.error(
        "[backend] If Python packages are missing, run: pip install -r requirements.txt"
      );
    }
    shutdown(code ?? 1);
  }
});

if (!backendOnly) {
  console.log("[frontend] Starting Vite dev server...");
  const frontend = spawn(process.execPath, [viteBin, ...process.argv.slice(2)], {
    cwd: rootDir,
    env: process.env,
    stdio: ["inherit", "pipe", "pipe"],
  });

  prefixStream(frontend.stdout, "[frontend]", process.stdout);
  prefixStream(frontend.stderr, "[frontend]", process.stderr);
  children.push(frontend);

  frontend.on("exit", (code) => {
    if (!shuttingDown) {
      console.log(`[frontend] Exited with code ${code ?? 0}`);
      shutdown(code ?? 0);
    }
  });
}
