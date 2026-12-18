import { base64ToBytes, bytesToBase64 } from './encoding';
import type { EncryptedEnvelope } from './types';

const PBKDF2_ITERATIONS = 200_000;

async function deriveAesKey(
  passphrase: string,
  salt: Uint8Array,
  usage: KeyUsage,
  iterations = PBKDF2_ITERATIONS,
): Promise<CryptoKey> {
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey'],
  );

  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as unknown as BufferSource,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    [usage],
  );
}

export async function encryptPayload(
  data: unknown,
  passphrase: string,
): Promise<EncryptedEnvelope> {
  if (!passphrase || passphrase.length < 4) {
    throw new Error('Пароль шифрования должен содержать минимум 4 символа');
  }
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveAesKey(passphrase, salt, 'encrypt');
  const encoded = new TextEncoder().encode(JSON.stringify(data));

  const encryptedBuffer = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv as unknown as BufferSource },
    key,
    encoded,
  );

  return {
    v: 1,
    alg: 'AES-GCM-256',
    kdf: 'PBKDF2-SHA256',
    iterations: PBKDF2_ITERATIONS,
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(encryptedBuffer)),
    updatedAt: Date.now(),
  };
}

export async function decryptPayload<T>(
  envelope: EncryptedEnvelope,
  passphrase: string,
): Promise<T> {
  if (!isEncryptedEnvelope(envelope)) {
    throw new Error('Некорректный формат зашифрованного пакета');
  }
  const salt = base64ToBytes(envelope.salt);
  const iv = base64ToBytes(envelope.iv);
  const ciphertext = base64ToBytes(envelope.ciphertext);
  const key = await deriveAesKey(
    passphrase,
    salt,
    'decrypt',
    envelope.iterations || PBKDF2_ITERATIONS,
  );

  try {
    const decryptedBuffer = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: iv as unknown as BufferSource },
      key,
      ciphertext as unknown as BufferSource,
    );
    return JSON.parse(new TextDecoder().decode(decryptedBuffer)) as T;
  } catch {
    throw new Error('Не удалось расшифровать данные. Проверьте пароль шифрования.');
  }
}

export function isEncryptedEnvelope(obj: unknown): obj is EncryptedEnvelope {
  if (!obj || typeof obj !== 'object') return false;
  const candidate = obj as Partial<EncryptedEnvelope>;
  return (
    candidate.v === 1 &&
    candidate.alg === 'AES-GCM-256' &&
    typeof candidate.salt === 'string' &&
    typeof candidate.iv === 'string' &&
    typeof candidate.ciphertext === 'string'
  );
}
