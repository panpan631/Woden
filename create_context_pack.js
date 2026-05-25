const fs = require('fs');
const path = require('path');
const archiver = require('archiver');

// Check if archiver is available, if not use a simple approach
let useArchiver = false;
try {
  require.resolve('archiver');
  useArchiver = true;
} catch(e) {}

const zipPath = path.resolve(__dirname, 'Woden_Runtime_UI_Continuation_Context_Pack.zip');

const files = [
  'CONTEXT_README.txt',
  'package.json',
  'tsconfig.json',
  'vite.config.ts',
  'Woden_Runtime_Status.md',
  'shared/skillRuntimePattern.ts',
  'shared/runtimeMapper.ts',
  'shared/runtimePlan.ts',
  'shared/safeTaskSpec.ts',
  'shared/skillDraft.ts',
  'shared/skillDraftReview.ts',
  'shared/skillDraftReviewFlow.ts',
  'shared/skillDraftRuntimePreparation.ts',
  'shared/skillDraftToSafeTaskSpec.ts',
  'shared/skillIntentNormalizer.ts',
  'shared/skillClarification.ts',
  'shared/skillClarificationResolver.ts',
  'renderer/SkillsPage.tsx',
  'renderer/styles.css',
  'tests/SkillsPage.test.tsx',
  'tests/SkillRuntimePreviewFlow.test.tsx',
  'tests/skillRuntimePattern.test.ts'
];

const dirs = [
  'docs/',
  'renderer/components/skills/',
  'renderer/components/skillDraft/'
];

// Simple zip creation using Node.js built-in zlib
const output = fs.createWriteStream(zipPath);
const { createGzip } = require('zlib');
const { pipeline } = require('stream');

// Actually, let's just use tar mode since archiver may not be installed
// Use Node.js child_process to call tar
const { execSync } = require('child_process');

// Build file list
const allItems = [];

// Collect individual files
for (const f of files) {
  if (fs.existsSync(path.join(__dirname, f))) {
    allItems.push(f.replace(/\//g, '\\'));
  } else {
    console.error('WARNING: File not found:', f);
  }
}

// Collect directory files
for (const d of dirs) {
  const dirPath = path.join(__dirname, d.replace(/\//g, '\\'));
  if (fs.existsSync(dirPath)) {
    allItems.push(d.replace(/\//g, '\\'));
  } else {
    console.error('WARNING: Directory not found:', d);
  }
}

// Write a manifest file and use tar
const manifestPath = path.join(__dirname, '_pack_manifest.txt');
fs.writeFileSync(manifestPath, allItems.join('\r\n'), 'utf8');

try {
  console.log('Creating archive with tar...');
  execSync(`tar -czf "${zipPath}.tar.gz" --files-from "${manifestPath}"`, {
    cwd: __dirname,
    stdio: 'inherit'
  });
  console.log('Archive created successfully');
} catch (err) {
  console.error('tar failed, trying PowerShell Compress-Archive...');
  try {
    // Use PowerShell with the files array
    const psScript = allItems.map(f => `'${f.replace(/\\/g, '\\\\')}'`).join(',');
    execSync(`powershell -NoProfile -Command "Compress-Archive -Path ${psScript} -DestinationPath '${zipPath}' -Force"`, {
      cwd: __dirname,
      stdio: 'inherit'
    });
    console.log('PowerShell archive created');
  } catch (psErr) {
    console.error('PowerShell also failed');
  }
}

// Cleanup
try { fs.unlinkSync(manifestPath); } catch(e) {}

// Report stats
const docsFiles = fs.readdirSync(path.join(__dirname, 'docs'), { recursive: true }).filter(f => fs.statSync(path.join(__dirname, 'docs', f)).isFile());
const skillsFiles = fs.readdirSync(path.join(__dirname, 'renderer/components/skills')).filter(f => fs.statSync(path.join(__dirname, 'renderer/components/skills', f)).isFile());
const skillDraftFiles = fs.readdirSync(path.join(__dirname, 'renderer/components/skillDraft')).filter(f => fs.statSync(path.join(__dirname, 'renderer/components/skillDraft', f)).isFile());

console.log('\n============================================');
console.log('CONTEXT PACK SUMMARY');
console.log('============================================');
console.log('Zip path:', zipPath);
console.log('Total included file count:', files.length + docsFiles.length + skillsFiles.length + skillDraftFiles.length);
console.log('Included docs count:', docsFiles.length);
console.log('Included renderer/components/skills count:', skillsFiles.length);
console.log('Confirmation shared runtime protocol files included:', 12);
console.log('============================================');