import { describe, expect, it } from 'vitest';
import { encryptPayload } from '../crypto';
import { createTemplateDocument, ts } from '../factories';
import {
  encodePairingUrl,
  parsePairingFromHash,
  runEncryptedSync,
  syncWithGist,
} from '../syncAdapters';
import type { SyncTransport } from '../syncAdapters';
import type { EncryptedEnvelope, SyncConfig } from '../types';

describe('syncAdapters', () => {
  it('encodes and decodes #pair= config safely without losing fields', () => {
    const cfg: SyncConfig = {
      provider: 'gist',
      gistToken: 'ghp_example_token_123',
      gistId: 'abc123gist',
      passphrase: 'my-secret-passphrase',
      autoSyncOnChange: true,
    };
    const url = encodePairingUrl('https://example.github.io/kopilka-budget/', cfg);
    const hash = url.slice(url.indexOf('#'));
    const parsed = parsePairingFromHash(hash);
    expect(parsed).toEqual(cfg);
  });

  it('pulls remote encrypted Gist, merges via LWW, and pushes merged envelope', async () => {
    const remoteDoc = createTemplateDocument('ios-1', 2027);
    remoteDoc.years['2027'].months[0].actualBalance = ts(75000, 'ios-1', 500);

    const localDoc = createTemplateDocument('win-1', 2027);
    localDoc.years['2027'].months[2].note = ts('Весна', 'win-1', 600);

    const passphrase = 'test-e2e-password';
    const remoteEnvelope = await encryptPayload(remoteDoc, passphrase);

    let pushedBody = '';
    const mockFetch: typeof fetch = async (_input, init) => {
      if (!init || init.method === 'GET') {
        return new Response(
          JSON.stringify({
            files: {
              'kopilka-sync.enc.json': { content: JSON.stringify(remoteEnvelope) },
            },
          }),
          { status: 200 },
        );
      }
      if (init.method === 'PATCH') {
        pushedBody = String(init.body ?? '');
        return new Response(JSON.stringify({ id: 'gist-1' }), { status: 200 });
      }
      return new Response('Method Not Allowed', { status: 405 });
    };

    const res = await syncWithGist(
      localDoc,
      { provider: 'gist', gistToken: 'tok', gistId: 'gist-1', passphrase },
      mockFetch,
    );

    expect(res.hadRemoteChanges).toBe(true);
    expect(res.mergedDoc.years['2027'].months[0].actualBalance.value).toBe(75000);
    expect(res.mergedDoc.years['2027'].months[2].note.value).toBe('Весна');
    expect(pushedBody).toContain('AES-GCM-256');
  });

  it('works with any SyncTransport implementation (OCP/DIP)', async () => {
    const remoteDoc = createTemplateDocument('peer-1', 2027);
    remoteDoc.years['2027'].months[4].extra = ts(10000, 'peer-1', 900);
    const localDoc = createTemplateDocument('local-1', 2027);
    const passphrase = 'custom-transport-pass';
    const remoteEnv = await encryptPayload(remoteDoc, passphrase);

    let pushed: EncryptedEnvelope | null = null;
    const memoryTransport: SyncTransport = {
      provider: 'gist',
      async pull() {
        return remoteEnv;
      },
      async push(_cfg, env) {
        pushed = env;
        return {};
      },
    };

    const res = await runEncryptedSync(
      localDoc,
      { provider: 'gist', passphrase },
      memoryTransport,
    );

    expect(res.hadRemoteChanges).toBe(true);
    expect(res.mergedDoc.years['2027'].months[4].extra.value).toBe(10000);
    expect(pushed).not.toBeNull();
  });
});
