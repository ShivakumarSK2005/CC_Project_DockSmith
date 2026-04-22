const { execSync } = require("child_process");
const path = require("path");
const fs = require("fs");

function extractLayers(layers, rootfs) {
  // 🔥 Clean rootfs
  execSync(`rm -rf ${rootfs}`);
  execSync(`mkdir -p ${rootfs}`);

  const baseDir = "/home/shivakumar/.docksmith";

  for (const layer of layers) {
    const hash = layer.digest.replace("sha256:", "");
    const layerPath = path.join(baseDir, "layers", `${hash}.tar`);

    if (!fs.existsSync(layerPath)) {
      console.error(`Layer missing: ${hash}`);
      process.exit(1);
    }

    console.log(`Applying layer ${hash}`);

    execSync(`tar -xf ${layerPath} -C ${rootfs}`);
  }
}

module.exports = { extractLayers };
