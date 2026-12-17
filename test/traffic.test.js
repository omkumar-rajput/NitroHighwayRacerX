import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  pickRandomRoadX,
  isSafeSpawn,
  resetTrafficPosition,
  checkTrafficCollision,
} from '../src/game/traffic.js';
import { TRAFFIC_CORRIDORS } from '../src/config/cars.js';

const neverBlocked = () => false;
const alwaysBlocked = () => true;

function stubCar(type = 'car') {
  return { rotation: {}, userData: { type, laneX: 0, z: 0, halfZ: 2 } };
}

test('pickRandomRoadX biased stays near the player and inside the road', () => {
  for (let i = 0; i < 200; i++) {
    const x = pickRandomRoadX(true, 3.0);
    assert.ok(Math.abs(x - 3.0) <= 0.7 + 1e-9, `biased x=${x}`);
    assert.ok(x >= -15.5 && x <= 15.5);
  }
  // Clamp: a player hugging the edge never yields an off-road spawn.
  for (let i = 0; i < 100; i++) {
    const x = pickRandomRoadX(true, 15.4);
    assert.ok(x <= 15.5 && x >= 14.7 - 1e-9, `clamped x=${x}`);
  }
});

test('pickRandomRoadX unbiased lands on a traffic corridor (plus jitter)', () => {
  for (let i = 0; i < 200; i++) {
    const x = pickRandomRoadX(false);
    const nearest = Math.min(...TRAFFIC_CORRIDORS.map((c) => Math.abs(c - x)));
    assert.ok(nearest <= 0.55 + 1e-9, `x=${x} nearest corridor dist=${nearest}`);
  }
});

test('isSafeSpawn honours the ramp block query', () => {
  assert.equal(isSafeSpawn(0, -300, [], alwaysBlocked), false);
  assert.equal(isSafeSpawn(0, -300, [], neverBlocked), true);
});

test('isSafeSpawn rejects a car already in the same slice and lane', () => {
  const fleet = [stubCar()];
  fleet[0].userData = { type: 'car', laneX: 1.0, z: -300 };
  assert.equal(isSafeSpawn(2.0, -310, fleet, neverBlocked), false); // dz=10<28, dx=1<3.5
  assert.equal(isSafeSpawn(8.0, -310, fleet, neverBlocked), true); // different lane
  assert.equal(isSafeSpawn(2.0, -200, fleet, neverBlocked), true); // dz=100, far away
});

test('isSafeSpawn caps density at 5 cars within 45 units', () => {
  const mk = (z) => {
    const c = stubCar();
    c.userData = { type: 'car', laneX: 12, z };
    return c;
  };
  const four = [mk(-290), mk(-300), mk(-310), mk(-320)];
  assert.equal(isSafeSpawn(-12, -305, four, neverBlocked), true);
  const five = [...four, mk(-330)];
  assert.equal(isSafeSpawn(-12, -305, five, neverBlocked), false);
});

test('resetTrafficPosition places the car ahead, on-road, with fresh state', () => {
  for (let i = 0; i < 50; i++) {
    const car = stubCar('car');
    resetTrafficPosition(car, 200, 400, [], neverBlocked, 0, false);
    assert.ok(car.userData.laneX >= -15.5 && car.userData.laneX <= 15.5);
    assert.ok(car.userData.z <= -200 && car.userData.z >= -400);
    assert.equal(car.userData.targetX, car.userData.laneX);
    assert.equal(car.userData.passed, false);
    assert.equal(car.userData.honked, false);
    assert.ok(car.userData.speed >= 0.28 && car.userData.speed <= 0.52, `car speed ${car.userData.speed}`);
    assert.equal(car.rotation.order, 'YXZ');
  }
  const truck = stubCar('truck');
  resetTrafficPosition(truck, 200, 400, [], neverBlocked, 0, false);
  assert.ok(truck.userData.speed >= 0.24 && truck.userData.speed <= 0.34, `truck speed ${truck.userData.speed}`);
});

test('checkTrafficCollision: airborne player never collides', () => {
  const traffic = stubCar();
  traffic.userData = { type: 'car', laneX: 0, z: 0, halfZ: 2 };
  assert.equal(checkTrafficCollision(0, 2.21, traffic), false);
  assert.equal(checkTrafficCollision(0, 2.2, traffic), true);
});

test('checkTrafficCollision: width differs for trucks vs cars', () => {
  const car = stubCar('car');
  car.userData = { type: 'car', laneX: 0, z: 0, halfZ: 2 };
  const truck = stubCar('truck');
  truck.userData = { type: 'truck', laneX: 0, z: 0, halfZ: 2 };
  assert.equal(checkTrafficCollision(2.6, 0, car), false); // car half-width 2.52
  assert.equal(checkTrafficCollision(2.6, 0, truck), true); // truck half-width 2.75
});

test('checkTrafficCollision: longitudinal window uses halfZ', () => {
  const traffic = stubCar();
  traffic.userData = { type: 'car', laneX: 0, z: -4.84, halfZ: 2 };
  assert.equal(checkTrafficCollision(0, 0, traffic), true); // dz 4.84 < 2.85+2
  traffic.userData.z = -4.86;
  assert.equal(checkTrafficCollision(0, 0, traffic), false);
});

test('checkTrafficCollision: catches a car skipped in one low-FPS frame', () => {
  const car = stubCar('car');
  car.userData.halfZ = 2.38;
  car.userData.z = 6.6; // moved from -6.6 to 6.6, past the 10.5-deep hit zone
  assert.equal(checkTrafficCollision(0, 0, car), false);
  assert.equal(checkTrafficCollision(0, 0, car, { trafficZ: -6.6 }), true);
});

test('checkTrafficCollision: sweep adds no false hits', () => {
  const car = stubCar('car');
  car.userData.halfZ = 2.38;
  car.userData.z = -8;
  assert.equal(checkTrafficCollision(0, 0, car, { trafficZ: -12 }), false);
  car.userData.laneX = 6;
  car.userData.z = 7;
  assert.equal(checkTrafficCollision(0, 0, car, { trafficZ: -7 }), false); // other lane
  car.userData.laneX = 0;
  assert.equal(checkTrafficCollision(0, 3, car, { trafficZ: -7 }), false); // airborne
  car.userData.z = -2;
  assert.equal(checkTrafficCollision(0, 0, car, { trafficZ: -5 }), true);
  assert.equal(checkTrafficCollision(0, 0, car), true);
});

  test('checkTrafficCollision: swerving through a passing car is a hit', () => {
    const car = stubCar('car');
    car.userData.halfZ = 2.38;
    car.userData.z = 7;
    const out = {};
    assert.equal(checkTrafficCollision(6, 0, car, { playerLaneX: -6, trafficZ: -7 }, out), true);
    assert.ok(Math.abs(out.timeOfImpact - 0.29) < 1e-9); // (6 - 2.52) / 12
});

  test('checkTrafficCollision: clearing the corner is a miss', () => {
    // x and z each overlap at some point, but never at the same time
    const car = stubCar('car');
    car.userData.halfZ = 2.38;
    car.userData.z = 8;
    assert.equal(checkTrafficCollision(-2, 0, car, { playerLaneX: -8, trafficZ: -8 }), false);
});

test('checkTrafficCollision: traffic changing lanes into the player', () => {
    const car = stubCar('car');
    car.userData.halfZ = 2.38;
    car.userData.z = 1;
    assert.equal(checkTrafficCollision(0, 0, car, { playerLaneX: 6, trafficZ: 1 }), true);
});

test('checkTrafficCollision: very long frame', () => {
    const car = stubCar('car');
    car.userData.halfZ = 2.38;
    car.userData.laneX = 1;
    car.userData.z = 30;
    assert.equal(checkTrafficCollision(0, 0, car, { trafficZ: -30 }), true);
    car.userData.laneX = 5;
    assert.equal(checkTrafficCollision(0, 0, car, { trafficZ: -30 }), false);
});

