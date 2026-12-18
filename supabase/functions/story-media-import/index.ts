// A release-specific allowlist is injected at deploy time. Inert without it.
const config: {token:string; deadline:number; manifest:Record<string,string>} =
  /* RELEASE */ {token:'',deadline:0,manifest:{}};
const types: Record<string,string> = {jpg:'image/jpeg',png:'image/png',webp:'image/webp',wav:'audio/wav',mp3:'audio/mpeg',m4a:'audio/mp4'};
async function digest(bytes: ArrayBuffer | Uint8Array<ArrayBuffer>) {
  const hash = await crypto.subtle.digest('SHA-256',bytes);
  return Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('');
}
Deno.serve(async req=>{
  const deny = () => new Response('Denied',{status:403});
  if (Date.now() >= config.deadline || req.method !== 'POST' ||
    await digest(new TextEncoder().encode(req.headers.get('x-import-token') ?? '')) !== config.token) return deny();
  const path = req.headers.get('x-object') ?? '';
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const url = Deno.env.get('SUPABASE_URL') + '/storage/v1/';
  const headers = {apikey:key, Authorization:'Bearer '+key};
  if (path === 'init') {
    for (const id of ['story-preview','story-media']) {
      const existing = await fetch(url+'bucket/'+id,{headers});
      if (existing.ok) {
        if ((await existing.json()).public !== (id === 'story-preview')) return deny();
        continue;
      }
      await existing.body?.cancel();
      const res = await fetch(url+'bucket',{method:'POST',headers:{...headers,'Content-Type':'application/json'},
        body: JSON.stringify({id,name:id,public:id==='story-preview',file_size_limit:6291456,allowed_mime_types:Object.values(types)})});
      if (!res.ok) return new Response(await res.text(),{status:res.status});
      await res.body?.cancel();
    }
    return new Response('ok');
  }
  if (!Object.hasOwn(config.manifest,path) || Number(req.headers.get('content-length'))>6291456) return deny();
  const bytes = await req.arrayBuffer();
  if (await digest(bytes)!==config.manifest[path]) return deny();
  const response = await fetch(url+'object/'+path,{method:'POST',headers:{...headers,
    'Content-Type':types[path.split('.').pop()!],'Cache-Control':'max-age=31536000'},body:bytes});
  const result = await response.text();
  if (response.ok || response.status===409 || result.includes('Duplicate')) return new Response('ok');
  return new Response(result,{status:response.status});
});
