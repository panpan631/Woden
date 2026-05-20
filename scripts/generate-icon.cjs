/**
 * Regenerate build/icon.ico from build/icon.png using sharp + png-to-ico.
 * Usage: node scripts/generate-icon.cjs
 */
const fs = require("fs");
const path = require("path");
const sharp = require("sharp");

const SIZES = [16, 24, 32, 48, 64, 96, 128, 256];
const SOURCE = path.resolve("build/icon.png");
const TMP = path.resolve("build/.icon-tmp");

async function main() {
  fs.mkdirSync(TMP, { recursive: true });

  // Step 1: Generate all resized PNGs using sharp
  const pngBuffers = await Promise.all(
    SIZES.map(async (size) => {
      console.log(`Generating ${size}x${size}...`);
      return sharp(SOURCE)
        .resize(size, size, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
        .png()
        .toBuffer();
    })
  );

  // Step 2: Combine into ICO file using png-to-ico (pass buffers directly)
  console.log("\nCombining into icon.ico...");
  const pngToIco = require("png-to-ico");
  const icoBuf = await pngToIco.default(pngBuffers);

  const outPath = path.resolve("build/icon.ico");
  fs.writeFileSync(outPath, icoBuf);
  console.log(`Wrote ${icoBuf.length} bytes to ${outPath}`);

  // Cleanup temp files
  fs.rmSync(TMP, { recursive: true, force: true });
  console.log("Done.");
}

main().catch((err) => {
  console.error("Failed to generate icon:", err);
  process.exit(1);
});
