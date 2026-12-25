const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');

const createApp = require('../src/app');

function startTestServer() {
  const app = createApp();
  const server = http.createServer(app);
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${port}` });
    });
  });
}

test('Express routes validate inputs and handle unknown routes cleanly', async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 503);
    const healthBody = await healthRes.json();
    assert.equal(healthBody.backend, 'connected');
    assert.equal(healthBody.database, 'disconnected');

    const badProductRes = await fetch(`${baseUrl}/api/products`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Missing Fields' }),
    });
    assert.equal(badProductRes.status, 400);

    const badJobRes = await fetch(`${baseUrl}/api/jobs/not-an-object-id`);
    assert.equal(badJobRes.status, 400);

    const badRefreshRes = await fetch(`${baseUrl}/api/listings/bad-id/refresh`, {
      method: 'POST',
    });
    assert.equal(badRefreshRes.status, 400);

    const notFoundRes = await fetch(`${baseUrl}/api/unknown`);
    assert.equal(notFoundRes.status, 404);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
