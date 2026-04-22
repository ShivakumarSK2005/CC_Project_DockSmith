const { execSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const { generateCacheKey, getCache, setCache } = require("./cache");

// 🔹 Hash directory contents (important for COPY cache)
function getDirectoryHash(dir) {
  const files = [];

  function walk(current) {
    const items = fs.readdirSync(current);

    for (let item of items) {
      // Ignore unnecessary files
      if (item === ".docksmith" || item === "node_modules") continue;

      const fullPath = path.join(current, item);
      const stat = fs.statSync(fullPath);

      if (stat.isDirectory()) {
        walk(fullPath);
      } else {
        // 🔥 normalize path
        files.push(path.resolve(fullPath));
      }
    }
  }

  walk(dir);

  files.sort(); // deterministic order

  const hash = crypto.createHash("sha256");

  for (let file of files) {
    const content = fs.readFileSync(file);

    // 🔥 include both file path + content
    hash.update(file);
    hash.update(content);
  }

  return hash.digest("hex");
}

function handleCopy(args, context, state) {
  const [src, dest] = args.split(" ");

  const baseDir = path.join(process.env.HOME, ".docksmith");
  const layerDir = path.join(baseDir, "layers");

  if (!fs.existsSync(layerDir)) fs.mkdirSync(layerDir, { recursive: true });

  const srcPath = path.join(context, src);

  // 🔥 STEP 1: Compute content hash
  const contentHash = getDirectoryHash(srcPath);

  // 🔥 STEP 2: Generate cache key
  const cacheKey = generateCacheKey({
    prevLayer: state.prevLayerDigest || "",
    instruction: "COPY " + args,
    workdir: state.workdir || "",
    env: Object.keys(state.env || {})
      .sort()
      .map((k) => `${k}=${state.env[k]}`)
      .join("|"),
    contentHash: contentHash,
  });

  // 🔥 DEBUG (VERY IMPORTANT)
  console.log("------------ DEBUG COPY ------------");
  console.log("SRC PATH:", srcPath);
  console.log("CONTENT HASH:", contentHash);
  console.log("CACHE KEY:", cacheKey);
  console.log("------------------------------------");

  // 🔥 STEP 3: Check cache
  const cached = getCache(cacheKey);

  if (cached) {
    // ✅ verify layer exists (important requirement)
    const layerPath = path.join(
      layerDir,
      cached.digest.replace("sha256:", "") + ".tar"
    );

    if (fs.existsSync(layerPath)) {
      console.log("[CACHE HIT] COPY");

      state.layers.push(cached);
      state.prevLayerDigest = cached.digest;

      return cached;
    }
  }

  // 🔥 CACHE MISS → execute COPY
  const tempRoot = "/tmp/docksmith-build";

  execSync(`rm -rf ${tempRoot}`);
  execSync(`mkdir -p ${tempRoot}`);

  const destPath = path.join(tempRoot, dest);

  execSync(`mkdir -p ${destPath}`);
  execSync(`cp -r ${srcPath}/. ${destPath}`);

  // 🔥 deterministic tar
  const tarPath = `/tmp/layer.tar`;

  execSync(
    `tar --sort=name --mtime='UTC 1970-01-01' -cf ${tarPath} -C ${tempRoot} .`
  );

  const buffer = fs.readFileSync(tarPath);
  const hash = crypto.createHash("sha256").update(buffer).digest("hex");

  const layerPath = path.join(layerDir, `${hash}.tar`);

  if (!fs.existsSync(layerPath)) {
    fs.writeFileSync(layerPath, buffer);
  }

  console.log(`[CACHE MISS] COPY → layer ${hash}`);

  const layerInfo = {
    digest: "sha256:" + hash,
    size: buffer.length,
    createdBy: `COPY ${args}`,
  };

  state.layers.push(layerInfo);
  state.prevLayerDigest = layerInfo.digest;

  // 🔥 STEP 4: Store cache
  setCache(cacheKey, layerInfo);

  return layerInfo;
}

module.exports = { handleCopy };
