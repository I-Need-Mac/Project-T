import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { installation } from './tester';

const name = 'munjangsai.installation.v1';
let pending: ReturnType<typeof installation> | undefined;

export function localAccount() {
  return pending ??= installation({
    readMarker: () => AsyncStorage.getItem(name),
    writeMarker: marker => AsyncStorage.setItem(name, marker),
    readSecret: () => SecureStore.getItemAsync(name),
    writeSecret: secret => SecureStore.setItemAsync(name, secret, {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    }),
    random: () => (Crypto.randomUUID() + Crypto.randomUUID()).replaceAll('-', '').toLowerCase(),
    hash: input => Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, input),
  }).catch(error => { pending = undefined; throw error; });
}
