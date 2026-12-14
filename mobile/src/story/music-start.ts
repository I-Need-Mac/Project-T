import type { AudioPlayer } from 'expo-audio';

// A play request made while a local file is opening can leave the player paused.
// Only retry during startup. Never restart a song after leaving the reader.
export function startMusic(player: Pick<AudioPlayer, 'loop' | 'play' | 'playing' | 'isLoaded'>) {
  player.loop = true;
  player.play();
  let checks = 0;
  let timer = setTimeout(check, 250);
  function check() {
    if (player.playing) return;
    checks++;
    if (player.isLoaded && (checks === 1 || checks % 4 === 0)) {
      player.loop = true;
      player.play();
    }
    if (checks < 12) timer = setTimeout(check, 250);
  }
  return () => clearTimeout(timer);
}
