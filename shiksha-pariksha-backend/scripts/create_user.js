/**
 * Creates a user (or resets the password of an existing one) without demo data.
 * The password is typed at a hidden prompt, so it never lands in shell history.
 *
 * Usage: npm run create:user
 */
const readline = require('readline');
const bcrypt   = require('bcryptjs');
require('dotenv').config();
const db = require('../src/config/db');

const ROLES = ['admin', 'teacher', 'student', 'parent', 'student_plus'];

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
let hidden = false;
rl._writeToOutput = (text) => { if (!hidden) process.stdout.write(text); };
const lines = rl[Symbol.asyncIterator]();

async function ask(label, secret = false) {
  process.stdout.write(label);
  hidden = secret;
  const { value = '' } = await lines.next();
  hidden = false;
  if (secret) process.stdout.write('\n');
  return value.trim();
}

async function main() {
  const fullName = await ask('Full name: ');
  const email    = await ask('Email: ');
  const role     = (await ask(`Role (${ROLES.join('/')}): `)).toLowerCase();
  const password = await ask('Password (min 10 characters, hidden): ', true);
  const again    = await ask('Repeat password: ', true);

  if (!fullName || !email.includes('@')) throw new Error('Name and a valid email are required');
  if (!ROLES.includes(role)) throw new Error('Unknown role');
  if (password.length < 10) throw new Error('Password is too short');
  if (password !== again) throw new Error('Passwords do not match');

  const hash = await bcrypt.hash(password, 12);
  const existing = await db.query('SELECT id, role FROM users WHERE LOWER(email) = LOWER($1)', [email]);

  if (existing.rowCount) {
    const yes = await ask(`${email} already exists as ${existing.rows[0].role}. Reset the password? (yes/no): `);
    if (yes !== 'yes') return console.log('Nothing changed.');
    await db.query('UPDATE users SET password_hash = $1 WHERE id = $2', [hash, existing.rows[0].id]);
    return console.log('✅ Password updated.');
  }

  await db.query(
    'INSERT INTO users (full_name, email, password_hash, role) VALUES ($1, $2, $3, $4)',
    [fullName, email, hash, role]
  );
  return console.log(`✅ ${role} created: ${email}`);
}

main()
  .catch((err) => { console.error(`❌ ${err.message}`); process.exitCode = 1; })
  .finally(async () => { rl.close(); await db.pool.end(); });
