/** Makes a strong instructor password. Keep the password; give only the hash to Vercel. */
import { randomInt } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { runnerImport } from 'vite';

const { module } = await runnerImport(fileURLToPath(new URL('../packages/server/src/core.ts', import.meta.url)));
const letters = 'abcdefghjkmnpqrstuvwxyz23456789';
const password = Array.from({ length: 4 }, () => Array.from({ length: 4 }, () => letters[randomInt(letters.length)]).join('')).join('-');
console.log(`Instructor password (save it in your password manager):\n  ${password}\n\nADMIN_PASSWORD_HASH (goes in the Vercel settings):\n  ${module.hashPassword(password)}`);
