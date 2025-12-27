const fs = require('fs');
const path = require('path');

const mapPath = path.join(__dirname, '..', 'node_modules', 'react-toastify', 'dist', 'ReactToastify.css.map');
const mapDir = path.dirname(mapPath);

try {
  if (!fs.existsSync(mapDir)) {
    fs.mkdirSync(mapDir, { recursive: true });
  }

  if (!fs.existsSync(mapPath)) {
    const map = { version: 3, file: 'ReactToastify.css', sources: [], names: [], mappings: '' };
    fs.writeFileSync(mapPath, JSON.stringify(map));
    console.log('Created ReactToastify.css.map');
  } else {
    // file exists — no action
  }
} catch (err) {
  console.error('Failed to ensure ReactToastify.css.map:', err);
  process.exit(1);
}
