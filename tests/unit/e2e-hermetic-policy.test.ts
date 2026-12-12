import test from 'node:test';
import assert from 'node:assert/strict';
import { isAppBackendCall, isLoopbackHttpUrl, isProductionApi } from '../e2e/hermetic-policy.ts';

test('production API host is matched on any port, case and trailing dot', () => {
  for (const url of [
    'https://api.supletivo.net.br/v1/checkout',
    'https://api.supletivo.net.br:8443/v1/checkout',
    'http://API.Supletivo.net.br/api/v1/checkout',
    'https://api.supletivo.net.br./v1/checkout',
  ]) {
    assert.equal(isProductionApi(new URL(url)), true, url);
  }
  for (const url of ['http://127.0.0.1:4832/api/v1/checkout', 'https://app.supletivo.net.br/', 'https://api.supletivo.net.br.example.com/']) {
    assert.equal(isProductionApi(new URL(url)), false, url);
  }
});

test('only /api/v1 and /media on the app origin count as app backend calls', () => {
  const app = 'http://127.0.0.1:4832';
  assert.equal(isAppBackendCall(new URL(`${app}/api/v1/checkout?x=1`), app), true);
  assert.equal(isAppBackendCall(new URL(`${app}/media/doc.png`), app), true);
  assert.equal(isAppBackendCall(new URL(`${app}/student/lead`), app), false);
  assert.equal(isAppBackendCall(new URL('http://127.0.0.1:4833/api/v1/checkout'), app), false);
  assert.equal(isAppBackendCall(new URL('https://api.supletivo.net.br/api/v1/checkout'), app), false);
});

test('base and backend URLs must be http(s) on this machine', () => {
  for (const value of ['http://127.0.0.1:1', 'https://localhost:4321', 'http://[::1]:8080']) {
    assert.equal(isLoopbackHttpUrl(value), true, value);
  }
  for (const value of ['https://api.supletivo.net.br', 'https://remote.example.invalid', 'ftp://127.0.0.1:21', 'http://127.0.0.1.example.com', 'not a url', '']) {
    assert.equal(isLoopbackHttpUrl(value), false, value);
  }
});
