import * as Crypto from 'expo-crypto';
import { localAccount } from './installation';
import { Platform } from 'react-native';
import { testReader } from './test-reader';

type Metric = 'page' | 'preview' | 'full' | 'sampleEnd' | 'start' | 'complete' | 'error' | 'sampleDownload' | 'sampleError' | 'buy' | 'purchase' | 'ending';

// Use a separate identifier for reading statistics and never send saved choices or account secrets.
let identity: Promise<{ id: string; key: string }> | undefined;
async function readerIdentity() {
  const { id, secret } = await localAccount();
  const key = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, 'reading-metrics:v1:' + secret);
  return { id, key };
}

export function metric(kind: Metric, story?: string, percent?: number) {
  if (testReader || process.env.EXPO_PUBLIC_STORY_STORE_URL) return;
  void sendMetric(kind, story, percent).catch(() => {});
}

async function sendMetric(kind: Metric, story?: string, percent?: number) {
  const client = Platform.OS;
  if (client === 'ios' || client === 'android') {
    identity ??= readerIdentity().catch(error => {
      identity = undefined;
      throw error;
    });
  }
  const account = await identity?.catch(() => undefined);
  const reader = (kind === 'preview' || kind === 'full') && percent !== undefined ? account : undefined;
  await fetch('https://munjangsai-reader.vercel.app/api/store?action=event', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ kind, story, percent, reader, analyticsId: account?.key, client, page: 'app', source: 'app' }),
  });
}
