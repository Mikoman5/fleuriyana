import { describe, expect, it } from 'vitest';
import { greetingKey } from './greeting';

describe('greetingKey', () => {
  it.each([
    [0, 'greeting.evening'],
    [4, 'greeting.evening'],
    [5, 'greeting.morning'],
    [11, 'greeting.morning'],
    [12, 'greeting.afternoon'],
    [17, 'greeting.afternoon'],
    [18, 'greeting.evening'],
    [23, 'greeting.evening'],
  ])('hour %i -> %s', (hour, key) => {
    expect(greetingKey(hour)).toBe(key);
  });
});
