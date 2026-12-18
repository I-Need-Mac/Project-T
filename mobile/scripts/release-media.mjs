import { readFileSync } from 'node:fs';

export function releaseMedia(release, requested) {
  const entries = new Map();
  for (const {id,version} of JSON.parse(readFileSync(release + 'public/catalog.json'))) {
    if (requested && !requested.includes(id)) continue;
    for (const [folder,bucket,manifest] of [['public','story-preview','preview'],['private','story-media','pack']]) {
      const path = id + '/' + version + '/';
      const base = release + folder + '/' + path;
      const { assets } = JSON.parse(readFileSync(base + manifest + '.json'));
      for (const {file} of Object.values(assets)) entries.set(bucket + '/' + path + file, base + file);
    }
  }
  if (!requested) for (const f of ['choice.wav','inventory.mp3']) entries.set('story-preview/ui/1/'+f, 'assets/audio/'+f);
  if (!entries.size) throw Error('No media to upload');
  return entries;
}
