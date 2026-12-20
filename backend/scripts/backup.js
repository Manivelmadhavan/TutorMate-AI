require('dotenv').config();
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

if (!process.env.DIRECT_URL) {
  console.error('DIRECT_URL is required for pg_dump.');
  process.exit(1);
}
const folder = path.join(__dirname, '..', 'backups');
fs.mkdirSync(folder, { recursive: true });
const file = path.join(folder, `tutormate-${new Date().toISOString().replace(/[:.]/g, '-')}.dump`);
const child = spawn('pg_dump', [process.env.DIRECT_URL, '--format=custom', '--file', file], { stdio: 'inherit', shell: false });
child.on('error', (error) => { console.error(`Could not start pg_dump: ${error.message}`); process.exitCode = 1; });
child.on('exit', (code) => {
  if (code !== 0) { try { fs.unlinkSync(file); } catch {} process.exitCode = code || 1; }
  else console.log(`Database backup written to ${path.relative(process.cwd(), file)}`);
});
