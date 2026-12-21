import { base64ToBytes, bytesToBase64 } from './encoding';

export interface BiometricConfig {
  enabled: boolean;
  credentialId?: string;
}

const BIOMETRIC_KEY = 'kopilka-biometric-v1';

export function loadBiometricConfig(): BiometricConfig {
  try {
    const raw = localStorage.getItem(BIOMETRIC_KEY);
    if (!raw) return { enabled: false };
    const parsed = JSON.parse(raw) as Partial<BiometricConfig>;
    return {
      enabled: Boolean(parsed.enabled && parsed.credentialId),
      credentialId: typeof parsed.credentialId === 'string' ? parsed.credentialId : undefined,
    };
  } catch {
    return { enabled: false };
  }
}

export function saveBiometricConfig(config: BiometricConfig): void {
  try {
    localStorage.setItem(BIOMETRIC_KEY, JSON.stringify(config));
  } catch {
    // ignore storage quota / privacy mode errors
  }
}

export function clearBiometricConfig(): void {
  try {
    localStorage.removeItem(BIOMETRIC_KEY);
  } catch {
    // ignore
  }
}

export async function isBiometricSupported(): Promise<boolean> {
  if (typeof window === 'undefined' || !('PublicKeyCredential' in window)) return false;
  try {
    const pkc = window.PublicKeyCredential;
    if (typeof pkc.isUserVerifyingPlatformAuthenticatorAvailable !== 'function') return false;
    return await pkc.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

export async function registerBiometricCredential(): Promise<string> {
  const challenge = crypto.getRandomValues(new Uint8Array(32));
  const userId = crypto.getRandomValues(new Uint8Array(16));

  const cred = (await navigator.credentials.create({
    publicKey: {
      challenge,
      rp: { name: 'Копилка 50/30/20' },
      user: {
        id: userId,
        name: 'owner@kopilka.local',
        displayName: 'Владелец Копилки',
      },
      pubKeyCredParams: [
        { type: 'public-key', alg: -7 }, // ES256
        { type: 'public-key', alg: -257 }, // RS256
      ],
      authenticatorSelection: {
        authenticatorAttachment: 'platform',
        userVerification: 'required',
      },
      timeout: 60000,
    },
  })) as PublicKeyCredential | null;

  if (!cred) {
    throw new Error('Не удалось зарегистрировать биометрию');
  }
  return bytesToBase64(new Uint8Array(cred.rawId));
}

export async function verifyBiometricCredential(credentialId: string): Promise<boolean> {
  const challenge = crypto.getRandomValues(new Uint8Array(32));
  const rawId = base64ToBytes(credentialId);

  const assertion = await navigator.credentials.get({
    publicKey: {
      challenge,
      allowCredentials: [
        {
          id: new Uint8Array(rawId).buffer,
          type: 'public-key',
          transports: ['internal'],
        },
      ],
      userVerification: 'required',
      timeout: 60000,
    },
  });

  return Boolean(assertion);
}
