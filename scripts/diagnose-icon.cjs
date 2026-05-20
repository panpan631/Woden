/**
 * Diagnose icon embedding in Woden.exe
 * Usage: node scripts/diagnose-icon.cjs
 */
const path = require("path");
const fs = require("fs");
const { rcedit } = require("rcedit");

const EXE_PATH = path.resolve("release/win-unpacked/Woden.exe");
const EXTRACT_PATH = path.resolve("build/extracted-icon.ico");
const ICON_PATH = path.resolve("build/icon.ico");

async function main() {
  // 1. Check if the exe exists
  if (!fs.existsSync(EXE_PATH)) {
    console.error(`❌ EXE not found at ${EXE_PATH}`);
    console.log("Run 'npm run build:win' first to produce the unpacked exe.");
    process.exit(1);
  }
  console.log(`✅ Exe found: ${EXE_PATH}`);
  console.log(`   Size: ${fs.statSync(EXE_PATH).size} bytes`);

  // 2. Try to extract current icon from exe
  try {
    console.log("\n📤 Attempting to extract icon from Woden.exe...");
    await rcedit(EXE_PATH, { getIcon: EXTRACT_PATH });
    const extractedSize = fs.statSync(EXTRACT_PATH).size;
    console.log(`   Extracted icon: ${EXTRACT_PATH} (${extractedSize} bytes)`);
    
    // Compare with our source icon
    const sourceSize = fs.statSync(ICON_PATH).size;
    console.log(`   Source icon: ${ICON_PATH} (${sourceSize} bytes)`);
    
    if (extractedSize === sourceSize && extractedSize > 10000) {
      console.log("   ✅ Icon appears to be correctly embedded already!");
    } else if (extractedSize < 10000) {
      console.log("   ❌ Extracted icon is too small — likely the default Electron icon");
      console.log("   The embedded icon is NOT our custom icon.");
    } else {
      console.log("   ⚠️ Icon sizes differ — may be a different icon embedded.");
    }
  } catch (err) {
    console.log(`   ⚠️ Could not extract icon: ${err.message}`);
    // This is expected if exe doesn't have icon groups yet
  }

  // 3. Set the icon using rcedit
  console.log(`\n📥 Setting icon on Woden.exe from ${ICON_PATH}...`);
  try {
    await rcedit(EXE_PATH, { icon: ICON_PATH });
    console.log("   ✅ Icon set successfully!");
    
    // 4. Verify by re-extracting
    console.log("\n📤 Re-extracting to verify...");
    await rcedit(EXE_PATH, { getIcon: EXTRACT_PATH });
    const newSize = fs.statSync(EXTRACT_PATH).size;
    const srcSize = fs.statSync(ICON_PATH).size;
    console.log(`   Re-extracted icon: ${newSize} bytes`);
    console.log(`   Source icon: ${srcSize} bytes`);
    
    if (newSize === srcSize) {
      console.log("   ✅ Verification passed — icon is correctly embedded!");
    } else {
      console.log(`   ⚠️ Size mismatch after embedding (${newSize} vs ${srcSize})`);
    }
  } catch (err) {
    console.error(`   ❌ Failed to set icon: ${err.message}`);
  }
}

main().catch(console.error);
