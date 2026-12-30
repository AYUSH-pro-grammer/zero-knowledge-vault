export const MIN_PASSWORD_LENGTH = 15;

/** A starter list only. Replace it with a full common-password list before any real use (F01). */
const COMMON_PASSWORDS = new Set([
  '123456789012345', '1234567890123456', '12345678901234567890', '111111111111111', 'passwordpassword',
  'password12345678', 'password123456789', 'qwertyuiopasdfgh', 'qwertyuiopasdfghjkl', 'iloveyouiloveyou',
  'abcdefghijklmnop', 'abcdefghijklmnopqrstuvwxyz', 'correcthorsebatterystaple', 'correct horse battery staple',
]);

export const cleanUsername = (text: string): string => text.trim().toLowerCase();

export function usernameProblem(username: string): string | null {
  return /^[a-z0-9-]{3,32}$/.test(username) ? null : 'Use 3 to 32 letters, numbers or dashes.';
}

export function passwordProblem(password: string): string | null {
  if ([...password].length < MIN_PASSWORD_LENGTH) return `Use at least ${MIN_PASSWORD_LENGTH} characters. A few random words work well.`;
  if (COMMON_PASSWORDS.has(password.toLowerCase()) || new Set(password).size < 5) return 'This password is too easy to guess.';
  return null;
}
