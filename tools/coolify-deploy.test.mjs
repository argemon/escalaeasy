import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deploymentUrl, requestDeployment } from './coolify-deploy.mjs';

const webhook = 'https://coolify.example.com/api/v1/deploy?uuid=application123&force=true';
const token = 'test-only-secret';
test('requires HTTPS and one production resource without embedded credentials or preview options', () => {
  for (const value of ['', 'http://coolify.example.com/api/v1/deploy?uuid=application123',
    webhook + '&pr=42', webhook + '&uuid=other123', webhook + '&tag=production',
    webhook.replace('https://', 'https://user:secret@'), webhook.replace('/deploy?', '/other?')])
    assert.throws(() => deploymentUrl(value));
  const url = deploymentUrl(webhook);
  assert.equal(url.searchParams.get('force'), 'false');
  assert.equal(url.searchParams.get('cancel_previous'), 'queued');
});
test('sends the token only as an authorization header and returns a queued deployment identifier', async () => {
  const id = await requestDeployment({ webhook, token, fetchImpl: async (url, options) => {
    assert.equal(url.toString().includes(token), false);
    assert.equal(options.method, 'POST'); assert.equal(options.redirect, 'error');
    assert.equal(options.headers.Authorization, 'Bearer ' + token);
    return Response.json({ deployments: [{ deployment_uuid: 'deployment123' }] });
  } });
  assert.equal(id, 'deployment123');
});
test('fails without making a request when the token is absent', async () => {
  await assert.rejects(requestDeployment({ webhook, fetchImpl: () => { throw Error('must not call'); } }), /Configure COOLIFY_TOKEN/);
});
test('errors never disclose webhook, token or response text and never automatically repeat POST', async () => {
  for (const response of [new Response(token, { status: 401 }), new Response(webhook, { status: 500 }),
    new Response(token, { status: 200 }), Response.json({}), Response.json({ deployments: [] })]) {
    let calls = 0;
    await assert.rejects(requestDeployment({ webhook, token, fetchImpl: async () => { calls++; return response; } }), error => {
      assert.ok(!error.message.includes(token)); assert.ok(!error.message.includes(webhook)); return true;
    });
    assert.equal(calls, 1);
  }
  let calls = 0;
  await assert.rejects(requestDeployment({ webhook, token, fetchImpl: async () => { calls++; throw Error(webhook + token); } }), /Confira o Coolify/);
  assert.equal(calls, 1);
});
