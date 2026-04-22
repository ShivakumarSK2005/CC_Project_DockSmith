const fs = require("fs");
const path = require("path");
const os = require("os");

function listImages() {
    const imagesDir = path.join(os.homedir(), ".docksmith", "images");

    if (!fs.existsSync(imagesDir)) {
        console.log("No images found.");
        return;
    }

    const files = fs.readdirSync(imagesDir);

    console.log("REPOSITORY\tTAG\tIMAGE ID\tCREATED");

    files.forEach(file => {
        try {
            const filePath = path.join(imagesDir, file);
            const data = fs.readFileSync(filePath, "utf-8");
            const image = JSON.parse(data);

            const name = image.name;
            const tag = image.tag || "latest";

            const imageId = image.digest
                ? image.digest.split(":")[1].slice(0, 12)
                : "unknown";

            const created = image.created || "unknown";

            console.log(`${name}\t${tag}\t${imageId}\t${created}`);
        } catch (err) {
            console.log("Error reading:", file);
        }
    });
}

module.exports = { listImages };
