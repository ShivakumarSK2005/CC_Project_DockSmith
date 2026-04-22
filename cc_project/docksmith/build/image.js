const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

function saveImage(nameTag, state) {
  console.log("Saving image...");

  const [name, tag] = nameTag.split(":");

  // 🔥 FIXED baseDir
  const baseDir = "/home/shivakumar/.docksmith";
  const imageDir = path.join(baseDir, "images");

  // 🔥 Ensure directories exist
  if (!fs.existsSync(baseDir)) {
    fs.mkdirSync(baseDir);
  }

  if (!fs.existsSync(imageDir)) {
    fs.mkdirSync(imageDir);
  }

  const manifest = {
    name,
    tag,
    created: new Date().toISOString(),
    config: {
      Env: Object.entries(state.env || {}).map(([k, v]) => `${k}=${v}`),
      Cmd: state.cmd || [],
      WorkingDir: state.workdir || ""
    },
    layers: state.layers
  };

  // 🔥 Compute digest (deterministic)
  const temp = { ...manifest, digest: "" };

  const hash = crypto
    .createHash("sha256")
    .update(JSON.stringify(temp))
    .digest("hex");

  manifest.digest = "sha256:" + hash;

  const filePath = path.join(imageDir, `${name}_${tag}.json`);

  fs.writeFileSync(filePath, JSON.stringify(manifest, null, 2));

  console.log(`Successfully Built: ${name}:${tag}`);
}

module.exports = { saveImage };
