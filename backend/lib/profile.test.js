import test from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeProfile } from './profile.js';

test('sanitizes and whitelists supported profile fields', () => {
  const profile = sanitizeProfile({
    age: 70,
    state: ' Dilli ',
    district: ' New Delhi ',
    livesAlone: true,
    householdSize: 1,
    incomeBand: 'under_1L',
    occupation: 'retired',
    hasRationCard: false,
    isWidow: null,
    hasDisability: true,
    aadhaar: 'must not be kept',
  });

  assert.deepEqual(profile, {
    age: 70,
    state: 'Delhi',
    district: 'New Delhi',
    livesAlone: true,
    householdSize: 1,
    incomeBand: 'under_1L',
    occupation: 'retired',
    hasRationCard: false,
    isWidow: null,
    hasDisability: true,
  });
  assert.equal(Object.hasOwn(profile, 'aadhaar'), false);
});

test('canonicalizes supported aliases and valid state/UT names', () => {
  assert.equal(sanitizeProfile({ state: 'ORISSA' }).state, 'Odisha');
  assert.equal(sanitizeProfile({ state: 'J&K' }).state, 'Jammu and Kashmir');
  assert.equal(
    sanitizeProfile({ state: 'Dadra Nagar Haveli' }).state,
    'Dadra and Nagar Haveli and Daman and Diu'
  );
  assert.equal(sanitizeProfile({ state: 'Tamil Nadu' }).state, 'Tamil Nadu');
});

test('maps missing and invalid profile values to null', () => {
  assert.deepEqual(sanitizeProfile({
    age: 121,
    state: 'Atlantis',
    district: '',
    livesAlone: 'yes',
    householdSize: 0,
    incomeBand: 'low',
    occupation: 'astronaut',
    hasRationCard: 1,
    isWidow: undefined,
    hasDisability: null,
  }), {
    age: null,
    state: null,
    district: null,
    livesAlone: null,
    householdSize: null,
    incomeBand: null,
    occupation: null,
    hasRationCard: null,
    isWidow: null,
    hasDisability: null,
  });
});

test('rejects fractional and out-of-range integers', () => {
  const profile = sanitizeProfile({ age: 20.5, householdSize: 31 });
  assert.equal(profile.age, null);
  assert.equal(profile.householdSize, null);
});

test('returns a complete unknown profile for invalid input objects', () => {
  const profile = sanitizeProfile([]);
  assert.equal(Object.keys(profile).length, 10);
  assert.equal(Object.values(profile).every((value) => value === null), true);
});
