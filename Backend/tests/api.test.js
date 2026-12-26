const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');

const createApp = require('../src/app');
const { parseProductUrl } = require('../src/utils/urlParser');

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

test('parseProductUrl extracts details from Amazon and Flipkart URLs automatically', () => {
  const amazon = parseProductUrl(
    'https://www.amazon.in/boAt-Headphones-Technology-Multipoint-Connectivity/dp/B0HKMXV1HX/ref=sr_1_4?crid=123'
  );
  assert.equal(amazon.store, 'amazon');
  assert.equal(amazon.externalListingId, 'B0HKMXV1HX');
  assert.equal(amazon.cleanUrl, 'https://www.amazon.in/dp/B0HKMXV1HX');
  assert.equal(amazon.model, 'B0HKMXV1HX');
  assert.match(amazon.name, /BoAt Headphones/i);

  const flipkart = parseProductUrl(
    'https://www.flipkart.com/hp-chromebook-mediatek-kompanio-540/p/itmc28ee25e13254?pid=COMHMXAHGGGRVCYM&otracker=123'
  );
  assert.equal(flipkart.store, 'flipkart');
  assert.equal(flipkart.externalListingId, 'COMHMXAHGGGRVCYM');
  assert.equal(
    flipkart.cleanUrl,
    'https://www.flipkart.com/hp-chromebook-mediatek-kompanio-540/p/itmc28ee25e13254?pid=COMHMXAHGGGRVCYM'
  );

  const meesho = parseProductUrl(
    'https://www.meesho.com/wireless-earbuds-pro/p/5xyz12?utm_source=test'
  );
  assert.equal(meesho.store, 'meesho');
  assert.equal(meesho.externalListingId, '5xyz12');
  assert.equal(meesho.cleanUrl, 'https://www.meesho.com/wireless-earbuds-pro/p/5xyz12');

  const myntra = parseProductUrl(
    'https://www.myntra.com/headphones/boat/boat-rockerz-450/12345678/buy?src=search'
  );
  assert.equal(myntra.store, 'myntra');
  assert.equal(myntra.externalListingId, '12345678');
  assert.equal(
    myntra.cleanUrl,
    'https://www.myntra.com/headphones/boat/boat-rockerz-450/12345678/buy'
  );

  assert.throws(
    () => parseProductUrl('https://www.ebay.com/itm/123'),
    { statusCode: 400 }
  );
});
