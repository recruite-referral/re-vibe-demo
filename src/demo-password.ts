import { pbkdf2Async } from '@noble/hashes/pbkdf2.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, hexToBytes } from '@noble/hashes/utils.js';

// Preview-only credential simulation. Production must validate on the server.
export async function passwordHash(password:string,salt?:string) {
  const saltHex=salt??bytesToHex(crypto.getRandomValues(new Uint8Array(16)));
  const output=await pbkdf2Async(sha256,new TextEncoder().encode(password),hexToBytes(saltHex),{c:100_000,dkLen:32});
  return {salt:saltHex,hash:bytesToHex(output)};
}
