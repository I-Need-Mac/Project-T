import { Platform } from 'react-native';
import { testReader } from './test-reader';

type Metric = 'page' | 'preview' | 'full' | 'sampleEnd' | 'start' | 'complete' | 'error' | 'sampleDownload' | 'sampleError' | 'buy' | 'purchase' | 'ending';

// Only coarse event names and the public story ID. Never forward receipts or saved progress.
export function metric(kind: Metric, story?: string, percent?: number) {
  if (testReader || process.env.EXPO_PUBLIC_STORY_STORE_URL) return;
  void fetch('https://munjangsai-reader.vercel.app/api/store?action=event', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ kind, story, percent, client: Platform.OS, page: 'app', source: 'app' }),
  }).catch(() => {});
}
