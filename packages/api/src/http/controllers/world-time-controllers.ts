import { skipTimeDtoSchema } from '@pillage-first/types/dtos/world-time';
import {
  pauseWorld as pauseWorldAt,
  resumeWorld as resumeWorldAt,
  skipWorldTime as skipWorldTimeBy,
} from '../../utils/world-time';
import { createController } from '../controller';

export const pauseWorld = createController('/server/pause', 'post', {
  summary: 'Pause the game world',
})(({ database }) => {
  pauseWorldAt(database, Date.now());
});

export const resumeWorld = createController('/server/resume', 'post', {
  summary: 'Resume the game world',
})(({ database }) => {
  resumeWorldAt(database, Date.now());
});

export const skipWorldTime = createController('/server/skip-time', 'post', {
  summary: 'Skip time in the game world',
  requestBody: skipTimeDtoSchema,
})(({ database, body: { duration } }) => {
  skipWorldTimeBy(database, duration);
});
