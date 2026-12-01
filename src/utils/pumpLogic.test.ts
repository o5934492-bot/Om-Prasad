import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPumpCommandUrls,
  computePumpTargetEndIso,
  estimateLitresPerHour,
  estimateWaterPumpedLitres,
  formatPumpTimer,
  isPrivateLanEndpoint,
  validatePumpConfig,
} from './pumpLogic';

test('isPrivateLanEndpoint detects local router IPs vs public HTTPS tunnel endpoints', () => {
  assert.equal(isPrivateLanEndpoint('http://192.168.1.55'), true);
  assert.equal(isPrivateLanEndpoint('10.0.0.12'), true);
  assert.equal(isPrivateLanEndpoint('http://farm-pump.local'), true);
  assert.equal(isPrivateLanEndpoint('https://pump-tunnel.example.org'), false);
});

test('validatePumpConfig validates fields, blocks unsafe protocols, and clamps bounds', () => {
  const invalidProto = validatePumpConfig({
    name: 'Borewell Pump',
    wifiSsid: 'FarmWiFi',
    endpointUrl: 'javascript:alert(1)',
    horsePower: 5,
    autoShutoffMinutes: 30,
  });
  assert.equal(invalidProto.valid, false);

  const valid = validatePumpConfig({
    name: 'East Borewell 5HP',
    wifiSsid: 'JioFiber_Khet',
    endpointUrl: '192.168.29.88/',
    horsePower: 5,
    autoShutoffMinutes: 45,
    relayPin: 5,
  });
  assert.equal(valid.valid, true);
  assert.equal(valid.normalizedEndpoint, 'http://192.168.29.88');
  assert.equal(valid.normalizedHp, 5);
  assert.equal(valid.normalizedAutoShutoffMins, 45);
});

test('buildPumpCommandUrls produces expected ESP32, Shelly/Tasmota, and Webhook URLs', () => {
  const espStart = buildPumpCommandUrls(
    { endpointUrl: 'http://192.168.1.55', controllerType: 'esp32-http', relayPin: 5 },
    'start',
  );
  assert.equal(espStart.primaryUrl, 'http://192.168.1.55/pump/on?pin=5');
  assert.equal(espStart.method, 'GET');

  const shellyStop = buildPumpCommandUrls(
    { endpointUrl: 'http://192.168.1.77', controllerType: 'shelly-tasmota', relayPin: 0 },
    'stop',
  );
  assert.equal(shellyStop.primaryUrl, 'http://192.168.1.77/relay/0?turn=off');

  const webhookStart = buildPumpCommandUrls(
    { endpointUrl: 'https://relay.myfarm.in/hook', controllerType: 'webhook', relayPin: 14 },
    'start',
  );
  assert.equal(webhookStart.primaryUrl, 'https://relay.myfarm.in/hook?action=start&pin=14');
  assert.equal(webhookStart.method, 'POST');
});

test('water estimation and timer formatting compute accurate discharge and countdown', () => {
  assert.equal(estimateLitresPerHour(5), 21000);
  assert.equal(estimateWaterPumpedLitres(5, 1800), 10500);
  assert.equal(formatPumpTimer(125), '02:05');
  assert.equal(formatPumpTimer(3661), '01:01:01');
  const endIso = computePumpTargetEndIso('2026-12-01T10:00:00.000Z', 30);
  assert.equal(endIso, '2026-12-01T10:30:00.000Z');
});
