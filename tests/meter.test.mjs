import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import cp from "node:child_process";
import { source } from "../server/loopback.ts";

test(
  "Windows meter separates six generated tones without opening playback",
  { skip: process.platform !== "win32" },
  () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "luma-test-"));
    try {
      const file = path.join(dir, "Meter.cs"),
        exe = path.join(dir, "Meter.exe");
      fs.writeFileSync(file, source);
      cp.execFileSync(
        path.join(process.env.SystemRoot, "Microsoft.NET", "Framework64", "v4.0.30319", "csc.exe"),
        ["/nologo", "/out:" + exe, file],
        { windowsHide: true, timeout: 15000, stdio: "inherit" },
      );
      const sample = cp
        .execFileSync(exe, ["test"], { windowsHide: true, timeout: 15000, encoding: "utf8" })
        .trim()
        .split(/\r?\n/);
      assert.equal(sample.length, 24);
      sample.forEach((line, i) => {
        let row = line.split(" ").map(Number);
        assert.equal(row.length, 10);
        if (i % 4 === 0) {
          const bands = row.slice(4);
          assert.equal(bands.indexOf(Math.max(...bands)), i / 4);
        }
      });
    } finally {
      fs.rmSync(dir, { recursive: true, force: true, maxRetries: 4 });
    }
  },
);
