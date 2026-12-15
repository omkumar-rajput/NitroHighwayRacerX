import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import {
  CAR_ROSTER,
  getCarById,
  TRAFFIC_CORRIDORS,
  ROAD_CLAMP_X,
  GRASS_WARN_X,
  GLOBAL_MAX_KMH,
} from '../src/config/cars.js';

test('roster has 5 cars with unique ids', () => {
  assert.equal(CAR_ROSTER.length, 5);
  assert.equal(new Set(CAR_ROSTER.map((c) => c.id)).size, 5);
});

test('every car is internally consistent', () => {
  for (const car of CAR_ROSTER) {
    assert.ok(car.boostMaxKMH > car.topSpeedKMH, `${car.id} boost > top speed`);
    assert.ok(car.boostMaxKMH <= GLOBAL_MAX_KMH, `${car.id} within global max`);
    assert.ok(car.topSpeedKMH > 0 && car.accelRate > 0 && car.handling > 0, car.id);
    assert.ok(car.massKg > 0 && car.wheelbase > 0, car.id);
    assert.ok(car.modelUrl.endsWith('.glb'), `${car.id} model is a GLB`);
    for (const hexKey of ['paintHex', 'accentHex', 'caliperHex', 'wheelHex']) {
      assert.ok(Number.isInteger(car[hexKey]) && car[hexKey] >= 0 && car[hexKey] <= 0xffffff, `${car.id}.${hexKey}`);
    }
  }
});

test('every car model file exists in the repo', () => {
  for (const car of CAR_ROSTER) {
    const path = new URL(`../${car.modelUrl.replace(/^\.\//, '')}`, import.meta.url);
    assert.ok(fs.existsSync(path), `${car.id}: missing ${car.modelUrl}`);
  }
});

test('getCarById finds cars and falls back to the roster default', () => {
  assert.equal(getCarById('apex-rs').name, 'Porsche 911 GT3');
  assert.equal(getCarById('does-not-exist'), CAR_ROSTER[3]);
  assert.equal(getCarById(undefined), CAR_ROSTER[3]);
});

test('traffic corridors stay on the road; grass warning inside the clamp', () => {
  for (const x of TRAFFIC_CORRIDORS) {
    assert.ok(Math.abs(x) < ROAD_CLAMP_X, `corridor ${x}`);
  }
  assert.ok(GRASS_WARN_X < ROAD_CLAMP_X);
});
