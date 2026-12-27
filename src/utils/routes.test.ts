import assert from 'node:assert/strict';
import test from 'node:test';
import { getPathForRoute, getRouteFromPathname, isAuthRoute } from './routes';

test('password recovery links resolve to the password reset screen', () => {
  const route = getRouteFromPathname('/reset-password');

  assert.equal(route, 'reset-password');
  assert.equal(getPathForRoute(route), '/reset-password');
  assert.equal(isAuthRoute(route), true);
});
