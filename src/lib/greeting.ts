export type GreetingKey = 'greeting.morning' | 'greeting.afternoon' | 'greeting.evening';

/** Morning 05:00–11:59, afternoon 12:00–17:59, evening otherwise (including the small hours). */
export function greetingKey(hour: number): GreetingKey {
  if (hour >= 5 && hour < 12) return 'greeting.morning';
  if (hour >= 12 && hour < 18) return 'greeting.afternoon';
  return 'greeting.evening';
}
