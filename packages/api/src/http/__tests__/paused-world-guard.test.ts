import { describe, expect, test } from 'vitest';
import { prepareTestDatabase } from '@pillage-first/api/testing';
import { pauseWorld } from '../../utils/world-time';
import { assertWorldAcceptsRequest } from '../paused-world-guard';
import { matchRoute } from '../route-matcher';

const match = (url: string, method: string, body?: unknown) => {
  return matchRoute(url, method, body, { playerId: 1 }).controller;
};

const readRequest = match('/gameplay-settings', 'GET');
const updateRequest = match('/gameplay-settings', 'PATCH', {});
const skipRequest = match('/server/skip-time', 'POST', { duration: 1 });
const resumeRequest = match('/server/resume', 'POST');

describe(assertWorldAcceptsRequest, () => {
  test('accepts everything while time passes', async () => {
    using database = await prepareTestDatabase();

    for (const request of [
      readRequest,
      updateRequest,
      skipRequest,
      resumeRequest,
    ]) {
      expect(() => {
        assertWorldAcceptsRequest(database, request);
      }).not.toThrow();
    }
  });

  test('only lets a paused game world be looked at or resumed', async () => {
    using database = await prepareTestDatabase();

    pauseWorld(database, 0);

    for (const request of [readRequest, resumeRequest]) {
      expect(() => {
        assertWorldAcceptsRequest(database, request);
      }).not.toThrow();
    }

    for (const request of [updateRequest, skipRequest]) {
      expect(() => {
        assertWorldAcceptsRequest(database, request);
      }).toThrow('Game world is paused');
    }
  });
});
