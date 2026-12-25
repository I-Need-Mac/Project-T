import { localAccount } from './installation';
import { resolveTester } from './tester';
import { metric } from './metrics';
import { loadPrices, storeErrorCode } from './store-prices';
import type { StoreMessage } from './shelf-copy';
import { testIds, testReader } from './test-reader';
import { billingReady, checkTester } from './supabase';
import { installStory, hasInstalledPack, needsPack, type Proof } from './downloads';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo';
import type { Purchase } from 'expo-iap';
import { bookIds, type BookId } from './books';
import { catalog, entitled, reconcile } from './access';

type Billing = typeof import('expo-iap');
type Tester = { id: string; allowed: boolean | null };
type RestoreResult = (result: StoreMessage) => void;
type Store = {
  tester: Tester | null;
  priceFailed: boolean;
  canBuy: boolean;
  downloadTests: (code: string, only?: BookId) => Promise<void>;
  retry: (id: string) => void;
  owned: BookId[]; awaiting: BookId[]; prices: Partial<Record<BookId, string>>; busy: boolean; message: StoreMessage;
  buy: (id: BookId) => void; restore: (onResult: RestoreResult) => void; refresh: () => void;
};
const Context = createContext<Store | null>(null);
export function useStore() {
  const store = useContext(Context);
  if (!store) throw new Error('Missing store');
  return store;
}

const identify = (sku: string) => bookIds.find(id => catalog[id].sku === sku);
export const market = Platform.OS === 'ios' ? 'App Store' : 'Google Play';
const installedTests = () => testIds.filter(id => hasInstalledPack(id));
export const supported = !testReader && (Platform.OS === 'ios' || Platform.OS === 'android') && !!requireOptionalNativeModule('ExpoIap');

export const testerSupported = Platform.OS === 'ios' || Platform.OS === 'android';

export function StoreProvider({ children }: { children: ReactNode }) {
  const [canBuy, setCanBuy] = useState(false);
  const [tester, setTester] = useState<Tester | null>(null);
  const [checkingTester, setCheckingTester] = useState(testerSupported);
  const testerToken = useRef<string | null>(null);
  useEffect(() => {
    if (!testerSupported) return;
    let generation = 0;
    const check = async () => {
      const current = ++generation;
      setCheckingTester(true);
      try {
        const account = await localAccount();
        if (current !== generation) return;
        setTester(previous => previous?.id === account.id ? previous : { id: account.id, allowed: null });
        const allowed = !testReader && !process.env.EXPO_PUBLIC_STORY_STORE_URL &&
          await resolveTester(account, checkTester);
        if (current !== generation) return;
        testerToken.current = allowed ? account.secret : null;
        setTester({ id: account.id, allowed });
      } catch {
        if (current !== generation) return;
        testerToken.current = null;
        setTester(previous => previous && { id: previous.id, allowed: null });
      } finally {
        if (current === generation) setCheckingTester(false);
      }
    };
    void check();
    const listener = AppState.addEventListener('change', state => {
      if (state === 'active') void check();
    });
    return () => { generation++; listener.remove(); };
  }, []);
  const [purchased, setPurchased] = useState<BookId[]>(() => testReader ? installedTests() : []);
  const owned = tester?.allowed ? bookIds : purchased;
  const proofs = useRef(new Map<string, Proof>());
  const retry = useCallback((id: string) => {
    const token = testerToken.current;
    const proof = proofs.current.get(id) ?? (token ? { platform: Platform.OS, installationSecret: token } : null);
    if (!proof || !needsPack(id)) return;
    void installStory(id, proof).catch(error => {
      if (__DEV__) console.warn('Story download failed', id, error);
    });
  }, []);
  const [awaiting, setAwaiting] = useState<BookId[]>([]);
  const [priceFailed, setPriceFailed] = useState(false);
  const [prices, setPrices] = useState<Store['prices']>({});
  const [busy, setBusy] = useState(supported && !!bookIds.length);
  const [message, setMessage] = useState<StoreMessage>(testReader || supported ? '' : 'unavailable');
  async function downloadTests(code: string, only?: BookId) {
    if (!testReader || busy) return;
    setBusy(true);
    setMessage('');
    const ids = testIds.filter(id => (!only || id === only) && needsPack(id));
    try {
      const results = await Promise.allSettled(ids.map(id => installStory(id, { testCode: code })));
      setPurchased(installedTests());
      const errors = results.filter(r => r.status === 'rejected');
      setMessage(errors.length
        ? 'testFailed'
        : 'testComplete');
    } finally { setBusy(false); }
  }
  const actions = useRef<Pick<Store, 'buy' | 'restore' | 'refresh'>>({
    buy() {}, restore() {}, refresh() {},
  });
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
    const status = (text: StoreMessage) => {
      if (!active) return;
      setMessage(text);
      setBusy(working || !!waiting);
    };
    // Serialize native snapshots, so an older restore cannot undo a new purchase.
    function sync({ restore = false, event, pricesOnly = false, onResult }: {
      restore?: boolean; event?: Purchase; pricesOnly?: boolean; onResult?: RestoreResult;
    } = {}) {
      queue = queue.then(async () => {
        if (!active) return;
        working = true;
        status('');
        let result: StoreMessage = '';
        let stage = 'connect';
        try {
          if (!connected) connected = await api.initConnection();
          if (!connected) throw new Error('Store unavailable');
          if (!active) return;
          if (!event && !restore) {
            const [ready, response] = await Promise.all([billingReady(Platform.OS), loadPrices(skus, ids => active
              ? api.fetchProducts({ skus: ids, type: 'in-app' }) : Promise.resolve([]))]);
            if (!active) return;
            setCanBuy(ready);
            setPriceFailed(!!response.failure);
            setPrices(Object.fromEntries([...response.prices].flatMap(([sku, price]) => {
              const id = identify(sku);
              return id ? [[id, price]] : [];
            })));
            if (response.missing.length) console.warn('[store] products', response.failure ?? 'missing', response.missing);
            if (pricesOnly) return;
          }
          stage = restore ? 'restore' : 'purchases';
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
          if (!restore && waiting && snapshot.owned.includes(waiting) && event?.productId === catalog[waiting].sku
              && entitled(event, Platform.OS)) metric('purchase', waiting);
          setPurchased(snapshot.owned);
          setAwaiting(snapshot.pending);
          if (waiting && (snapshot.owned.includes(waiting) || snapshot.pending.includes(waiting))) clear();
          if (snapshot.pending.length) result = 'pending';
          for (const purchase of snapshot.acknowledge) {
            try { await api.finishTransaction({ purchase, isConsumable: false }); }
            catch { result = 'delayed'; }
          }
          if (event) {
            const id = identify(event.productId);
            if (id && snapshot.owned.includes(id) && event.store === 'apple' && entitled(event, Platform.OS)) {
              await api.finishTransaction({ purchase: event, isConsumable: false });
            } else if (id && !snapshot.owned.includes(id)) {
              result = 'syncing';
            }
          }
          if (restore && !result) result = snapshot.owned.length ? 'restored' : 'noPurchases';
        } catch (error) {
          console.warn('[store]', stage, storeErrorCode(error));
          if (stage === 'connect') {
            connected = false;
            if (active) setPriceFailed(true);
          }
          // A background catalog check must not put a permanent error above the library.
          if (restore || pricesOnly || event || waiting) result = 'failed';
        } finally {
          if (event && identify(event.productId) === waiting) clear();
          working = false;
          // Manual restores report back to Settings, independently of later store events.
          status(onResult ? '' : result);
          if (active) onResult?.(result);
        }
      });
    }
    function error(e: { code?: string }) {
      if (!active) return;
      clear();
      if (e.code === 'already-owned') { sync({ restore: true }); return; }
      status(e.code === 'user-cancelled' ? 'cancelled' :
        e.code === 'deferred-payment' || e.code === 'pending' ? 'pending' : 'failed');
    }
    const update = api.purchaseUpdatedListener(p => {
      if (!active || !identify(p.productId)) return;
      if (p.purchaseState === 'pending') {
        const id = identify(p.productId)!;
        setAwaiting(prev => prev.includes(id) ? prev : [...prev, id]);
        if (waiting === id) clear();
        status('pending');
        return;
      }
      sync({ event: p });
    });
    const failure = api.purchaseErrorListener(error);
    actions.current = {
      refresh: () => sync({ pricesOnly: true }), restore: onResult => sync({ restore: true, onResult }),
      buy(id) {
        if (working || waiting) return;
        if (!connected) { sync(); return; }
        metric('buy', id);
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
  }, [retry]);
  return <Context.Provider value={{ tester,
    priceFailed, canBuy, downloadTests, retry, owned, awaiting, prices, busy: busy || checkingTester, message,
    buy: id => { if (canBuy && prices[id] && !busy && !checkingTester && !owned.includes(id) && !awaiting.includes(id)) actions.current.buy(id); }, restore: onResult => actions.current.restore(onResult), refresh: () => actions.current.refresh() }}>
    {children}
  </Context.Provider>;
}
