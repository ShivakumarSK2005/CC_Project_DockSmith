const { execSync } = require("child_process");
const fs = require("fs");
const crypto = require("crypto");
const path = require("path");
const { extractLayers } = require("../runtime/fs");

function handleRun(command, state) {
  const rootfs = "/tmp/docksmith-run";

  // 🔥 1. Rebuild filesystem from previous layers
  extractLayers(state.layers, rootfs);

  console.log("Executing inside container...");

  // 🔥 2. Get WORKDIR (default "/")
  const workdir = state.workdir || "/";

  // 🔥 3. Ensure working directory exists
  execSync(`mkdir -p ${rootfs}${workdir}`);

  try {
    // 🔥 4. Execute command inside WORKDIR
    execSync(`cd ${rootfs}${workdir} && ${command}`, {
      stdio: "inherit",
      shell: "/bin/bash"
    });
  } catch (err) {
    console.error("RUN failed");
    process.exit(1);
  }

  // 🔥 5. Create new layer from updated filesystem
  const tarPath = `/tmp/run-layer-${Date.now()}.tar`;

  execSync(
    `tar --sort=name --mtime='UTC 1970-01-01' -cf ${tarPath} -C ${rootfs} .`
  );

  const buffer = fs.readFileSync(tarPath);

  // 🔥 6. Generate hash (content-addressable)
  const hash = crypto.createHash("sha256").update(buffer).digest("hex");

  const baseDir = "/home/shivakumar/.docksmith";
  const layerDir = path.join(baseDir, "layers");
  const layerPath = path.join(layerDir, `${hash}.tar`);

  // 🔥 7. Ensure layers directory exists
  if (!fs.existsSync(layerDir)) {
    fs.mkdirSync(layerDir, { recursive: true });
  }

  // 🔥 8. Save layer (immutable)
  if (!fs.existsSync(layerPath)) {
    fs.writeFileSync(layerPath, buffer);
  }

  console.log(`[CACHE MISS] RUN → layer ${hash}`);

  // 🔥 9. Update state
  state.layers.push({
    digest: "sha256:" + hash,
    size: buffer.length,
    createdBy: `RUN ${command}`
  });
}

module.exports = { handleRun };
