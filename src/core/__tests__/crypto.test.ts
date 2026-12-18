import { describe, expect, it } from 'vitest';
import { decryptPayload, encryptPayload, isEncryptedEnvelope } from '../crypto';
import { createDemoDocument } from '../budgetEngine';

describe('E2E AES-256-GCM crypto', () => {
  it('encrypts and decrypts a budget document with matching passphrase', async () => {
    const doc = createDemoDocument('dev-test', 2027);
    const env = await encryptPayload(doc, 'secret-pass-123');
    expect(isEncryptedEnvelope(env)).toBe(true);
    expect(env.ciphertext).not.toContain('2027');

    const restored = await decryptPayload<typeof doc>(env, 'secret-pass-123');
    expect(restored.years['2027'].startingBalance.value).toBe(
      doc.years['2027'].startingBalance.value,
    );
  });

  it('rejects wrong passphrase or tampered ciphertext', async () => {
    const env = await encryptPayload({ hello: 'world' }, 'right-pass');
    await expect(decryptPayload(env, 'wrong-pass')).rejects.toThrow();

    const tampered = { ...env, ciphertext: 'AAAA' + env.ciphertext.slice(4) };
    await expect(decryptPayload(tampered, 'right-pass')).rejects.toThrow();
  });
});
