import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorker} from '../src/index.mjs';

const env = {
  SUPABASE_URL: 'https://example.supabase.co',
  SUPABASE_ANON_KEY: 'anon',
  SUPABASE_SERVICE_ROLE_KEY: 'service',
  ALLOWED_ORIGINS: 'https://kinsppl.github.io',
  TURNSTILE_SECRET: 'turnstile',
  TELEGRAM_BOT_TOKEN: 'bot',
  TELEGRAM_ADMIN_ID: '1',
  AI: {async run() { return new Response(new Uint8Array([255, 251, 144, 0])); }}
};

test('voice preview accepts an empty completion response', async () => {
  const calls = [];
  const worker = createWorker(async (url) => {
    const path = String(url);
    calls.push(path);
    if (path.includes('siteverify')) return Response.json({success: true});
    if (path.includes('create_announcement_preview')) return Response.json(true);
    if (path.includes('/storage/v1/object/announcement-audio/')) return new Response('', {status: 200});
    if (path.includes('complete_announcement_preview')) return new Response(null, {status: 204});
    throw new Error('Unexpected request');
  });
  const response = await worker.fetch(new Request('https://music.kinsppl.workers.dev/api/sessions/mel-lastman-square/announcements/preview', {
    method: 'POST',
    headers: {origin: 'https://kinsppl.github.io', 'content-type': 'application/json'},
    body: JSON.stringify({message: 'Hello square', token: 'token'})
  }), env);
  assert.equal(response.status, 201);
  const body = await response.json();
  assert.equal(typeof body.id, 'string');
  assert.equal(body.capability.length, 72);
  assert.equal(body.audio.length > 0, true);
  assert.equal(calls.some(path => path.includes('complete_announcement_preview')), true);
});
