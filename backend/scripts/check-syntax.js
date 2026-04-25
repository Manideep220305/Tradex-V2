const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const skipDirs = new Set(['node_modules', '.git']);

const collectJsFiles = (dir, out = []) => {
  const entries = fs.readdirSync(dir, { withFileTypes: true });

  for (const entry of entries) {
    const absPath = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      if (!skipDirs.has(entry.name)) {
        collectJsFiles(absPath, out);
      }
      continue;
    }

    if (entry.isFile() && absPath.endsWith('.js')) {
      out.push(absPath);
    }
  }

  return out;
};

const files = collectJsFiles(root);
const failures = [];

for (const file of files) {
  try {
    const source = fs.readFileSync(file, 'utf8');
    new vm.Script(source, { filename: file });
  } catch (error) {
    failures.push({
      file,
      output: String(error && error.message ? error.message : error),
    });
  }
}

if (failures.length > 0) {
  console.error(`Syntax check failed for ${failures.length} file(s):`);
  for (const failure of failures) {
    console.error(`\n${failure.file}`);
    if (failure.output) {
      console.error(failure.output);
    }
  }
  process.exit(1);
}

console.log(`Syntax check passed for ${files.length} JavaScript file(s).`);
