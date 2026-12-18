export const interfaceAudio = {
  choice: { file: 'choice.wav', size: 8864, md5: '3d9552a1c19b6a512afe8f40282da7f0' },
  inventory: { file: 'inventory.mp3', size: 38410, md5: 'bc96ee45d7d20cff7fcbc4bebb2de819' },
};

let base = '';
const listeners = new Set<() => void>();
export const audioBase = () => base;
export function subscribeAudio(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export function mountAudio(directory: string) {
  if (base === directory) return;
  base = directory;
  listeners.forEach(listener => listener());
}
