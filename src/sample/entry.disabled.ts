import type { ComponentType } from 'react';

/** Stand-in for "@sample" in every build except the test website: no samples at all. */
export async function seedSamplesOnFirstVisit(): Promise<void> {}
export const SampleCard: ComponentType | null = null;
