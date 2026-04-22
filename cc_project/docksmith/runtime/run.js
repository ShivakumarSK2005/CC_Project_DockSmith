const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");
const { extractLayers } = require("./fs");

function runContainer(imageTag, envOverrides = {}, overrideCmd = []) {
  const [name, tag] = imageTag.split(":");

  const baseDir = path.join(process.env.HOME, ".docksmith");
  const imagePath = path.join(baseDir, "images", `${name}_${tag}.json`);

  if (!fs.existsSync(imagePath)) {
    console.error("Image not found");
    process.exit(1);
  }

  const image = JSON.parse(fs.readFileSync(imagePath, "utf-8"));

  const rootfs = "/tmp/docksmith-container";

  // 🔥 Build filesystem
  extractLayers(image.layers, rootfs);

  console.log("Container filesystem ready\n");

  // 🔥 Prepare ENV variables from image
  const envVars = {};
  if (image.config && image.config.Env) {
    image.config.Env.forEach((entry) => {
      const [key, value] = entry.split("=");
      envVars[key] = value;
    });
  }

  // 🔥 Merge ENV (correct priority)
  const finalEnv = {
    ...process.env,
    ...envVars,
    ...envOverrides,
  };

  const workdir = image.config.WorkingDir || "/";

  // 🔥 COMMAND SELECTION (FIXED)
  let command;

  // Priority 1: override
  if (overrideCmd && overrideCmd.length > 0) {
    command = overrideCmd.join(" ");
  }
  // Priority 2: image CMD
  else if (Array.isArray(image.config.Cmd)) {
    if (
      image.config.Cmd[0] === "bash" &&
      image.config.Cmd[1] === "-c"
    ) {
      command = image.config.Cmd[2];
    } else {
      command = image.config.Cmd.join(" ");
    }
  }
  // fallback
  else {
    command = image.config.Cmd;
  }

  try {
    execSync(command, {
      stdio: "inherit",
      cwd: path.join(rootfs, workdir),
      shell: "/bin/bash",
      env: finalEnv,
    });
  } catch (err) {
    console.error("Execution failed");
  }
}

module.exports = { runContainer };
