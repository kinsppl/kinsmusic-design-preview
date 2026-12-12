export const MODEL = '@cf/deepgram/aura-2-en';
export const SPEAKER = 'electra';
function asAudioStream(result) {
  if (result && typeof result.getReader === 'function') return result;
  if (result instanceof Response) {
    if (!result.ok || !result.body) throw new Error('Invalid audio response');
    return result.body;
  }
  if (result instanceof ArrayBuffer) return new Blob([result], {type:'audio/mpeg'}).stream();
  if (ArrayBuffer.isView(result)) return new Blob([result], {type:'audio/mpeg'}).stream();
  throw new Error('Invalid audio response');
}
export async function generateAnnouncementAudio(ai, message) {
  const text = typeof message === 'string' ? message.trim() : '';
  if (!text || [...text].length > 200) throw new Error('Invalid announcement length');
  if (!ai?.run) throw new Error('Workers AI unavailable');
  const stream = asAudioStream(await ai.run(MODEL, {text, speaker:SPEAKER, encoding:'mp3'}));
  const reader = stream.getReader();
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const {done,value} = await reader.read();
      if (done) break;
      if (!value || typeof value.byteLength !== 'number') throw new Error('Invalid audio response');
      size += value.byteLength;
      if (size > 2_000_000) { await reader.cancel(); throw new Error('Audio too large'); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  if (!size) throw new Error('Empty audio response');
  return new Blob(chunks,{type:'audio/mpeg'});
}
// Private bucket; callers must authenticate ownership and enforce quota before generation.
export async function storeAnnouncementAudio(env, id, audio, fetcher=fetch) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) throw new Error('Invalid announcement ID');
  const path = id+'.mp3';
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key || !env.SUPABASE_URL) throw new Error('Storage unavailable');
  const result = await fetcher(new URL('/storage/v1/object/announcement-audio/'+path,env.SUPABASE_URL),{method:'POST',headers:{apikey:key,authorization:'Bearer '+key,'content-type':'audio/mpeg','x-upsert':'false'},body:audio});
  if (!result.ok) throw new Error('Audio storage failed');
  return path;
}
