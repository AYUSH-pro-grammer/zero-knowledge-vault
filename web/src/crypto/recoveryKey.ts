import { type Bytes, concat, equalBytes, randomBytes, sha256, utf8 } from './bytes.ts';

// 32 random bytes + 3 checksum bytes = 280 bits = exactly 56 characters.
// The alphabet leaves out I, L, O and U, which are easy to misread.
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const KEY_BYTES = 32;
const CHECKSUM_BYTES = 3;
const LENGTH = 56;

export const generateRecoveryKey = (): Bytes => randomBytes(KEY_BYTES);

const checksum = async (key: Bytes): Promise<Bytes> =>
  (await sha256(concat(utf8('vault/recovery-check/v1'), key))).slice(0, CHECKSUM_BYTES);

/** Shows a key as 14 groups of four characters. */
export async function formatRecoveryKey(key: Bytes): Promise<string> {
  const bits = Array.from(concat(key, await checksum(key)), (byte) => byte.toString(2).padStart(8, '0')).join('');
  const characters = bits.match(/.{5}/g)!.map((five) => ALPHABET[parseInt(five, 2)]);
  return characters.join('').match(/.{4}/g)!.join('-');
}

/** Returns null for a mistyped key. Spaces, dashes and lower case are fine, as are O for 0 and I or L for 1. */
export async function parseRecoveryKey(text: string): Promise<Bytes | null> {
  const characters = text.toUpperCase().replace(/[\s-]/g, '').replaceAll('O', '0').replace(/[IL]/g, '1');
  if (characters.length !== LENGTH) return null;
  const values = Array.from(characters, (character) => ALPHABET.indexOf(character));
  if (values.includes(-1)) return null;
  const bits = values.map((value) => value.toString(2).padStart(5, '0')).join('');
  const bytes = Uint8Array.from(bits.match(/.{8}/g)!, (eight) => parseInt(eight, 2));
  const key = bytes.slice(0, KEY_BYTES);
  return equalBytes(await checksum(key), bytes.slice(KEY_BYTES)) ? key : null;
}
