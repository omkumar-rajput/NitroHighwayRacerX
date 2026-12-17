import { test } from 'node:test';
import assert from 'node:assert/strict';
import { closestZOnStep } from '../src/game/sweep.js';

test('closestZOnStep: a step that crosses the player returns 0', () => {


    assert.equal(closestZOnStep(-2.6, 2.9), 0);
    assert.equal(closestZOnStep(3, -3), 0);
});

test('closestZOnStep: a step that does not cross the player returns the closest point to the player', () => {
    assert.equal(closestZOnStep(-12, -8), -8);
    assert.equal(closestZOnStep(4, 9), 4);
});

test('closestZOnStep: if prevZ is not finite, returns z', () => {
    assert.equal(closestZOnStep(undefined, -3), -3);
    assert.equal(closestZOnStep(NaN, 7), 7);
});

test('closestZOnStep: if prevZ is finite, returns the closest point to the player from prevZ to z', () => {
    assert.equal(closestZOnStep(-5, -5), -5);
});