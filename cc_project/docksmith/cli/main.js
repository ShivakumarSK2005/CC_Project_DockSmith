#!/usr/bin/env node
const fs = require("fs");
const path = require("path");

const { buildImage } = require("../build/executor");
const { runContainer } = require("../runtime/run");

const command = process.argv[2];

if (command === "build") {
  const tagIndex = process.argv.indexOf("-t");
  const tag = process.argv[tagIndex + 1];
  const context = process.argv[tagIndex + 2];

  const dockerfilePath = path.join(context, "Docksmithfile");

  const content = fs.readFileSync(dockerfilePath, "utf-8");

  const steps = content
    .split("\n")
    .filter((line) => line.trim() !== "")
    .map((line) => {
      const [instruction, ...args] = line.split(" ");
      return {
        instruction,
        args: args.join(" "),
      };
    });

  buildImage(tag, steps, context);

} else if (command === "run") {
  let args = process.argv.slice(3);

  let envOverrides = {};
  let i = 0;

  // 🔥 Parse -e KEY=VALUE
  while (args[i] === "-e") {
    const [key, value] = args[i + 1].split("=");
    envOverrides[key] = value;
    i += 2;
  }

  const image = args[i];

  if (!image) {
    console.error("Error: No image specified");
    process.exit(1);
  }
  const overrideCmd = args.slice(i + 1);
  runContainer(image, envOverrides,overrideCmd);

}

else if (command === "images") {
    const fs = require("fs");
    const path = require("path");

    const imageDir = path.join(process.env.HOME, ".docksmith/images");

    if (!fs.existsSync(imageDir)) {
        console.log("No images found");
        return;
    }

    const files = fs.readdirSync(imageDir);

    // ✅ Updated header
    console.log("REPOSITORY\tTAG\tIMAGE ID\tCREATED");

    files.forEach(file => {
        try {
            const filePath = path.join(imageDir, file);
            const data = fs.readFileSync(filePath, "utf-8");
            const image = JSON.parse(data);

            // ✅ Correct values from manifest
            const name = image.name;
            const tag = image.tag || "latest";

            const imageId = image.digest
                ? image.digest.split(":")[1].slice(0, 12)
                : "unknown";

            const created = image.created || "unknown";

            console.log(`${name}\t${tag}\t${imageId}\t${created}`);
        } catch (err) {
            console.log("Error reading image:", file);
        }
    });
}

 else if (command === "rmi") {
  const imageName = process.argv[3];

  if (!imageName) {
    console.error("Error: No image specified");
    process.exit(1);
  }

  const [name, tag] = imageName.split(":");

  const baseDir = path.join(process.env.HOME, ".docksmith");
  const imageDir = path.join(baseDir, "images");
  const layerDir = path.join(baseDir, "layers");

  const imagePath = path.join(imageDir, `${name}_${tag}.json`);

  if (!fs.existsSync(imagePath)) {
    console.error("Error: Image not found");
    process.exit(1);
  }

  const image = JSON.parse(fs.readFileSync(imagePath));

  // 🔥 Delete layers
  for (let layer of image.layers) {
    const layerFile = path.join(
      layerDir,
      layer.digest.replace("sha256:", "") + ".tar"
    );

    if (fs.existsSync(layerFile)) {
      fs.unlinkSync(layerFile);
    }
  }

  // 🔥 Delete manifest
  fs.unlinkSync(imagePath);

  console.log(`Removed image ${name}:${tag}`);

} else {
  console.log("Usage:");
  console.log("  build -t name:tag <context>");
  console.log("  run [-e KEY=VALUE] name:tag");
  console.log("  images");
  console.log("  rmi name:tag");
}

