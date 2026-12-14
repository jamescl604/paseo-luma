import type { PluginServerContext } from "@getpaseo/plugin/server";
import { spawn, execFile, type ChildProcess } from "node:child_process";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { createInterface } from "node:readline";
import { source } from "./server/loopback";
import { meter } from "./shared/music";
type Sample = ReturnType<typeof meter.event.parse>;
const error: Sample = {
  bands: [0, 0, 0, 0, 0, 0],
  level: 0,
  bass: 0,
  beat: 0,
  high: 0,
  error: true,
};
export default function contribute(server: PluginServerContext) {
  const listeners = new Set<(data: Sample) => void>();
  let child: ChildProcess | undefined,
    building = false,
    closed = false;
  let folder: string | undefined, exe: string | undefined;
  let retry: ReturnType<typeof setTimeout> | undefined;
  function broadcast(data: Sample) {
    for (const fn of listeners) fn(data);
  }
  async function start() {
    if (closed || building || child || !listeners.size) return;
    if (process.platform !== "win32") {
      broadcast(error);
      return;
    }
    building = true;
    try {
      if (!exe) {
        folder ??= await mkdtemp(join(tmpdir(), "luma-"));
        const file = join(folder, "Meter.cs"),
          out = join(folder, "Meter.exe");
        await writeFile(file, source);
        await promisify(execFile)(
          join(
            process.env.SystemRoot ?? "C:\\Windows",
            "Microsoft.NET",
            "Framework64",
            "v4.0.30319",
            "csc.exe",
          ),
          ["/nologo", "/optimize+", "/out:" + out, file],
          { windowsHide: true, timeout: 15000 },
        );
        exe = out;
      }
      if (closed || !listeners.size) return;
      const proc = spawn(exe, [], { windowsHide: true, stdio: ["pipe", "pipe", "ignore"] });
      child = proc;
      const lines = createInterface({ input: proc.stdout });
      lines.on("line", (line) => {
        if (child !== proc || !/^\d+(?: \d+){9}$/.test(line)) return;
        const [level, bass, beat, high, ...bands] = line.split(" ").map((n) => Number(n) / 1000);
        broadcast({ level, bass, beat, high, bands, error: false });
      });
      proc.on("error", () => {
        if (child === proc) broadcast(error);
      });
      proc.on("close", (code) => {
        lines.close();
        if (child !== proc) return;
        child = undefined;
        if (code !== 2) broadcast(error);
        if (!closed && listeners.size) retry = setTimeout(start, code === 2 ? 150 : 5000);
      });
    } catch {
      broadcast(error);
    } finally {
      building = false;
      if (closed && folder) await cleanup(folder);
    }
  }
  async function cleanup(path: string) {
    await rm(path, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 }).catch(
      () => {},
    );
  }
  function stop() {
    clearTimeout(retry);
    child?.kill();
    child = undefined;
  }
  server.handle(meter, (_input, { push, signal }) => {
    let pending = false;
    function send(data: Sample) {
      if (pending || signal.aborted) return;
      pending = true;
      void push(data)
        .catch(() => {})
        .finally(() => {
          pending = false;
        });
    }
    listeners.add(send);
    void start();
    return () => {
      listeners.delete(send);
      if (!listeners.size) stop();
    };
  });
  return async () => {
    closed = true;
    listeners.clear();
    stop();
    if (folder && !building) await cleanup(folder);
  };
}
