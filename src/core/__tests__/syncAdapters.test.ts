import { describe, expect, it } from 'vitest';
import { encryptPayload } from '../crypto';
import { createTemplateDocument, ts } from '../factories';
import {
  encodePairingCode,
  encodePairingUrl,
  generateSyncKey,
  parsePairingInput,
  runEncryptedSync,
  syncWithGist,
} from '../syncAdapters';
import type { SyncTransport } from '../syncAdapters';
import type { EncryptedEnvelope, SyncConfig } from '../types';

describe('syncAdapters', () => {
  it('generates unique URL-safe random E2E keys', () => {
    const k1 = generateSyncKey();
    const k2 = generateSyncKey();
    expect(k1.length).toBeGreaterThanOrEqual(24);
    expect(k1).not.toBe(k2);
    expect(k1).toMatch(/^[A-Za-z0-9\-_]+$/);
  });

  it('parses pairing config from full URL, #pair= hash, and bare code', () => {
    const cfg: SyncConfig = {
      provider: 'gist',
      gistToken: 'ghp_example_token_123',
      gistId: 'abc123gist',
      passphrase: 'my-secret-passphrase',
    };
    const url = encodePairingUrl('https://example.github.io/kopilka-budget/', cfg);
    const hash = url.slice(url.indexOf('#'));
    const code = encodePairingCode(cfg);

    expect(parsePairingInput(url)).toEqual(cfg);
    expect(parsePairingInput(hash)).toEqual(cfg);
    expect(parsePairingInput(code)).toEqual(cfg);
    expect(parsePairingInput('not-valid')).toBeNull();
  });

  it('creates initial secret Gist on first sync when gistId is missing', async () => {
    const localDoc = createTemplateDocument('win-1', 2027);
    let createdMethod = '';
    const mockFetch: typeof fetch = async (_input, init) => {
      createdMethod = init?.method ?? 'GET';
      return new Response(JSON.stringify({ id: 'new-gist-42' }), { status: 201 });
    };

    const res = await syncWithGist(
      localDoc,
      { provider: 'gist', gistToken: 'tok', passphrase: generateSyncKey() },
      mockFetch,
    );

    expect(createdMethod).toBe('POST');
    expect(res.gistId).toBe('new-gist-42');
    expect(res.pushedChanges).toBe(true);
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
    expect(res.pushedChanges).toBe(true);
    expect(res.mergedDoc.years['2027'].months[0].actualBalance.value).toBe(75000);
    expect(res.mergedDoc.years['2027'].months[2].note.value).toBe('Весна');
    expect(pushedBody).toContain('AES-GCM-256');
  });

  it('skips push when remote document already equals merged result (smart push)', async () => {
    const sharedDoc = createTemplateDocument('dev-1', 2027);
    sharedDoc.years['2027'].months[0].actualBalance = ts(65000, 'dev-1', 900);
    const passphrase = 'smart-push-password';
    const remoteEnv = await encryptPayload(sharedDoc, passphrase);

    let pushCount = 0;
    const memoryTransport: SyncTransport = {
      provider: 'gist',
      async pull() {
        return remoteEnv;
      },
      async push() {
        pushCount++;
        return {};
      },
    };

    const res = await runEncryptedSync(
      sharedDoc,
      { provider: 'gist', gistId: 'gist-1', passphrase },
      memoryTransport,
    );

    expect(res.hadRemoteChanges).toBe(false);
    expect(res.pushedChanges).toBe(false);
    expect(pushCount).toBe(0);
  });

  it('pushes when local has newer changes via custom SyncTransport (OCP/DIP)', async () => {
    const remoteDoc = createTemplateDocument('peer-1', 2027);
    remoteDoc.years['2027'].months[4].extra = ts(10000, 'peer-1', 900);
    const localDoc = createTemplateDocument('local-1', 2027);
    localDoc.years['2027'].months[1].note = ts('Локальная правка', 'local-1', 950);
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
      { provider: 'gist', gistId: 'gist-1', passphrase },
      memoryTransport,
    );

    expect(res.hadRemoteChanges).toBe(true);
    expect(res.pushedChanges).toBe(true);
    expect(res.mergedDoc.years['2027'].months[4].extra.value).toBe(10000);
    expect(res.mergedDoc.years['2027'].months[1].note.value).toBe('Локальная правка');
    expect(pushed).not.toBeNull();
  });
});
