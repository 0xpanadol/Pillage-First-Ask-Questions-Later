import type { PRNGFunction } from 'ts-seedrandom';

export const seededRandomIntFromInterval = (
  prng: PRNGFunction,
  min: number,
  max: number,
): number => {
  return Math.floor(prng() * (max - min + 1) + min);
};

export const seededRandomArrayElement = <T>(
  prng: PRNGFunction,
  array: T[],
): T => {
  return array[Math.floor(prng() * array.length)];
};

export const randomArrayElement = <T>(array: T[]): T => {
  return array[Math.floor(Math.random() * array.length)];
};

export const randomWeightedArrayElement = <T>(
  array: T[],
  getWeight: (element: T) => number,
): T | undefined => {
  let totalWeight = 0;

  for (const element of array) {
    totalWeight += getWeight(element);
  }

  let remainingWeight = Math.random() * totalWeight;

  for (const element of array) {
    remainingWeight -= getWeight(element);

    if (remainingWeight < 0) {
      return element;
    }
  }

  return array.at(-1);
};

export const seededShuffle = <T>(prng: PRNGFunction, array: T[]): T[] => {
  const result = [...array];

  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(prng() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }

  return result;
};

export const seededRandomArrayElements = <T>(
  prng: () => number,
  array: T[],
  n: number,
): T[] => {
  const len = array.length;
  if (n >= len) {
    return [...array];
  }

  const result: T[] = [];
  const indices = Array.from({ length: len }, (_, i) => i);

  // Partial Fisher-Yates shuffle
  for (let i = 0; i < n; i += 1) {
    const j = i + Math.floor(prng() * (len - i));
    [indices[i], indices[j]] = [indices[j], indices[i]];
    result.push(array[indices[i]]);
  }

  return result;
};

export const randomArrayElements = <T>(array: T[], n: number): T[] => {
  return seededRandomArrayElements(Math.random, array, n);
};
