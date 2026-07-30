import { spawn } from "node:child_process";

const isProduction = process.env.NODE_ENV === "production";
const nextCommand = isProduction ? "npm" : "npm";
const nextArgs = ["run", isProduction ? "start" : "dev"];
const wsArgs = ["services/websocket.ts"];

const env = {
  ...process.env,
  WS_SERVICE_URL: process.env.WS_SERVICE_URL || "http://127.0.0.1:3001",
  NEXT_PUBLIC_WS_URL: process.env.NEXT_PUBLIC_WS_URL || "ws://localhost:3001/ws",
};

const children = [
  spawn("bun", wsArgs, { stdio: "inherit", env }),
  spawn(nextCommand, nextArgs, { stdio: "inherit", env }),
];

let shuttingDown = false;

function shutdown(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of children) {
    if (!child.killed) child.kill("SIGTERM");
  }
  setTimeout(() => process.exit(code), 500).unref();
}

for (const child of children) {
  child.on("exit", (code) => {
    if (!shuttingDown && code && code !== 0) shutdown(code);
  });
}

process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));
