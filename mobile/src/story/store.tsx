import { billingReady } from './supabase';
import { installStory, isRemote, needsPack, type Proof } from './downloads';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo';
import type { Purchase } from 'expo-iap';
import { bookIds, type BookId } from './books';
import { catalog, entitled, reconcile } from './access';

type Billing = typeof import('expo-iap');
type Store = {
  canBuy: boolean;
  downloads: Record<string, 'loading' | 'error' | 'ready'>;
  retry: (id: string) => void;
  owned: BookId[]; awaiting: BookId[]; prices: Partial<Record<BookId, string>>; busy: boolean; message: string;
  buy: (id: BookId) => void; restore: () => void; refresh: () => void;
};
const Context = createContext<Store | null>(null);
export function useStore() {
  const store = useContext(Context);
  if (!store) throw new Error('Missing store');
  return store;
}

const identify = (sku: string) => bookIds.find(id => catalog[id].sku === sku);
export const market = Platform.OS === 'ios' ? 'App Store' : 'Google Play';
// Opt in only when signing a separate local iPhone test build. This never
// creates a purchase record or persists an unlock in the user's save data.
const personal = Platform.OS === 'ios' && process.env.EXPO_PUBLIC_PROJECT_T_PHONE_BUILD === 'personal-reader';
export const supported = !personal && (Platform.OS === 'ios' || Platform.OS === 'android') && !!requireOptionalNativeModule('ExpoIap');
const unavailable = '결제와 구매 복원은 iOS·Android 스토어 앱에서 이용할 수 있어요.';
const failed = '스토어 확인에 실패했어요. 연결을 확인하고 다시 시도해 주세요.';
const pending = '결제 승인 대기 중입니다. 승인 후 자동으로 열립니다.';

export function StoreProvider({ children }: { children: ReactNode }) {
  const [canBuy, setCanBuy] = useState(false);
  const [owned, setOwned] = useState<BookId[]>(personal ? bookIds.filter(id => !isRemote(id)) : []);
  const [downloads, setDownloads] = useState<Store['downloads']>({});
  const proofs = useRef(new Map<string, Proof>());
  function retry(id: string) {
    const proof = proofs.current.get(id);
    if (!proof || !needsPack(id)) return;
    setDownloads(d => ({ ...d, [id]: 'loading' }));
    installStory(id, proof).then(() => setDownloads(d => ({ ...d, [id]: 'ready' })))
      .catch(error => {
        if (__DEV__) console.warn('Story download failed', id, error);
        setDownloads(d => ({ ...d, [id]: 'error' }));
      });
  }
  const [awaiting, setAwaiting] = useState<BookId[]>([]);
  const [prices, setPrices] = useState<Store['prices']>({});
  const [busy, setBusy] = useState(supported && !!bookIds.length);
  const [message, setMessage] = useState(personal ? '개발용 기기 · 내장 스토리 무료 열람' : supported ? '' : unavailable);
  const actions = useRef<Pick<Store, 'buy' | 'restore' | 'refresh'>>({
    buy() {}, restore() {}, refresh() {},
  });
  useEffect(() => {
    if (!supported || !bookIds.length) return;
    let mounted = true;
    billingReady(Platform.OS).then(ready => { if (mounted) setCanBuy(ready); });
    return () => { mounted = false; };
  }, []);
  useEffect(() => {
    if (!supported || !bookIds.length) return;
    const skus = bookIds.map(id => catalog[id].sku);
    // Load only in builds with native billing, so the free preview also runs on web.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const api: Billing = require('expo-iap');
    let active = true, connected = false, working = false;
    let waiting: BookId | undefined;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    let queue = Promise.resolve();
    const clear = () => { clearTimeout(timeout); waiting = undefined; };
    const status = (text: string) => {
      if (!active) return;
      setMessage(text);
      setBusy(working || !!waiting);
    };
    // Serialize native snapshots, so an older restore cannot undo a new purchase.
    function sync(restore = false, event?: Purchase) {
      queue = queue.then(async () => {
        if (!active) return;
        working = true;
        status('');
        let result = '';
        try {
          if (!connected) connected = await api.initConnection();
          if (!connected) throw new Error('Store unavailable');
          if (restore) await api.restorePurchases();
          const purchases = await api.getAvailablePurchases({ onlyIncludeActiveItemsIOS: true });
          if (!active) return;
          const snapshot = reconcile(purchases, Platform.OS);
          proofs.current.clear();
          for (const id of snapshot.owned) {
            if (!needsPack(id)) continue;
            const purchase = purchases.find(p => p.productId === catalog[id].sku && entitled(p, Platform.OS));
            if (!purchase) continue;
            proofs.current.set(id, { platform: Platform.OS, transactionId: purchase.transactionId, purchaseToken:
              Platform.OS === 'ios' && !process.env.EXPO_PUBLIC_STORY_STORE_URL
                ? await api.getTransactionJwsIOS(purchase.productId).catch(() => null) : purchase.purchaseToken });
            if (event?.productId === purchase.productId || waiting === id) retry(id);
          }
          setOwned(snapshot.owned);
          setAwaiting(snapshot.pending);
          if (waiting && (snapshot.owned.includes(waiting) || snapshot.pending.includes(waiting))) clear();
          if (snapshot.pending.length) result = pending;
          for (const purchase of snapshot.acknowledge) {
            try { await api.finishTransaction({ purchase, isConsumable: false }); }
            catch { result = '구매 확인이 지연되고 있어요. 구매 복원을 다시 시도해 주세요.'; }
          }
          if (event) {
            const id = identify(event.productId);
            if (id && snapshot.owned.includes(id) && event.store === 'apple' && entitled(event, Platform.OS)) {
              await api.finishTransaction({ purchase: event, isConsumable: false });
            } else if (id && !snapshot.owned.includes(id)) {
              result = '구매 내역 반영을 기다리고 있어요. 잠시 후 구매 복원을 눌러 주세요.';
            }
          }
          if (restore && !result) result = snapshot.owned.length ? '구매한 스토리를 복원했어요.' : '이 계정에서 구매한 스토리가 없어요.';
          if (!event) {
            const products = await api.fetchProducts({ skus, type: 'in-app' });
            if (active) setPrices(Object.fromEntries((products ?? []).flatMap(p => {
              const id = identify(p.id);
              return id && p.displayPrice ? [[id, p.displayPrice]] : [];
            })));
          }
        } catch {
          connected = false;
          if (active) setPrices({});
          result = failed;
        } finally {
          if (event && identify(event.productId) === waiting) clear();
          working = false;
          status(result);
        }
      });
    }
    function error(e: { code?: string }) {
      if (!active) return;
      clear();
      if (e.code === 'already-owned') { sync(true); return; }
      status(e.code === 'user-cancelled' ? '결제를 취소했어요.' :
        e.code === 'deferred-payment' || e.code === 'pending' ? pending : failed);
    }
    const update = api.purchaseUpdatedListener(p => {
      if (!active || !identify(p.productId)) return;
      if (p.purchaseState === 'pending') {
        const id = identify(p.productId)!;
        setAwaiting(prev => prev.includes(id) ? prev : [...prev, id]);
        if (waiting === id) clear();
        status(pending);
        return;
      }
      sync(false, p);
    });
    const failure = api.purchaseErrorListener(error);
    actions.current = {
      refresh: () => sync(), restore: () => sync(true),
      buy(id) {
        if (working || waiting) return;
        if (!connected) { sync(); return; }
        waiting = id;
        status('');
        timeout = setTimeout(() => { clear(); sync(); }, 90000);
        const sku = catalog[id].sku;
        api.requestPurchase({ type: 'in-app', request: { apple: { sku }, google: { skus: [sku] } } }).catch(error);
      },
    };
    sync();
    const foreground = AppState.addEventListener('change', state => {
      if (state === 'active' && !working) sync();
    });
    return () => {
      active = false;
      clear();
      foreground.remove();
      update.remove();
      failure.remove();
      void api.endConnection().catch(() => {});
    };
  }, []);
  return <Context.Provider value={{ canBuy, downloads, retry, owned, awaiting, prices, busy, message,
    buy: id => { if (canBuy) actions.current.buy(id); }, restore: () => actions.current.restore(), refresh: () => actions.current.refresh() }}>
    {children}
  </Context.Provider>;
}
