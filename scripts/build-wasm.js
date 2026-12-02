import { execFileSync } from "node:child_process";
import { chmodSync, copyFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const target = "wasm32-unknown-unknown";
const targetDirectory = resolve(root, process.env.CARGO_TARGET_DIR || "wasm/corr_matrix/target");
const output = join(root, "public", "wasm", "corr_matrix.wasm");

try {
  console.info("Building the WebAssembly correlation engine...");
  execFileSync("cargo", [
    "build",
    "--manifest-path", "wasm/corr_matrix/Cargo.toml",
    "--release",
    "--locked",
    "--target", target,
    "--target-dir", targetDirectory,
  ], { cwd: root, stdio: "inherit" });

  copyFileSync(
    join(targetDirectory, target, "release", "corr_matrix.wasm"),
    output,
  );
  chmodSync(output, 0o644);
  console.info("Updated public/wasm/corr_matrix.wasm.");
} catch (error) {
  console.error(error.code === "ENOENT" && error.path === "cargo"
    ? `Install Rust and run "rustup target add ${target}" to rebuild WebAssembly.`
    : `WebAssembly build failed: ${error.message}`);
  process.exitCode = error.status || 1;
}
