import type { StringKey } from '../i18n/i18n';
import type { Growing, Light, Temperature } from './types';

export const GROWING_LABEL: Record<Growing, StringKey> = {
  potted: 'growing.potted',
  mounted: 'growing.mounted',
  basket: 'growing.basket',
};

export const TEMPERATURE_LABEL: Record<Temperature, StringKey> = {
  cool: 'temperature.cool',
  intermediate: 'temperature.intermediate',
  warm: 'temperature.warm',
};

export const LIGHT_LABEL: Record<Light, StringKey> = {
  low: 'light.low',
  medium: 'light.medium',
  high: 'light.high',
};

/** "Cattleya walkeriana" from genus + species, skipping blanks. */
export function botanicalName(genus: string, species: string): string {
  return [genus.trim(), species.trim()].filter(Boolean).join(' ');
}
