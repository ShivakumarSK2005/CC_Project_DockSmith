const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const baseDir = path.join(process.env.HOME, ".docksmith");
const cacheDir = path.join(baseDir, "cache");

// Ensure directories exist
if (!fs.existsSync(baseDir)) fs.mkdirSync(baseDir);
if (!fs.existsSync(cacheDir)) fs.mkdirSync(cacheDir);

// 🔹 Generate deterministic cache key
function generateCacheKey(data) {
  return crypto
    .createHash("sha256")
    .update(JSON.stringify(data))
    .digest("hex");
}

// 🔹 Get cache
function getCache(key) {
  const file = path.join(cacheDir, key + ".json");
  if (!fs.existsSync(file)) return null;
  return JSON.parse(fs.readFileSync(file, "utf-8"));
}

// 🔹 Set cache
function setCache(key, value) {
  const file = path.join(cacheDir, key + ".json");
  fs.writeFileSync(file, JSON.stringify(value));
}

module.exports = { generateCacheKey, getCache, setCache };
