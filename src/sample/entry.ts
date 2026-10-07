import type { ComponentType } from 'react';
import Card from './SampleCard';

/**
 * The sample collection, as seen by the rest of the app (imported as "@sample").
 * Only the test-website build (`--mode demo`) uses this file; every other build swaps in
 * entry.disabled.ts (see vite.config.ts), so the Android app contains none of it.
 */
export { seedSamplesOnFirstVisit } from './seed';
export const SampleCard: ComponentType | null = Card;
