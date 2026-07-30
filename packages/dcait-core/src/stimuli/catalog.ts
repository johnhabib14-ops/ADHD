import { DEFAULT_CRITICAL_STIMULUS_ID } from '../constants.js';
import type { StimulusDef } from './types.js';

export const STIMULUS_CATALOG: readonly StimulusDef[] = [
  { id: 'circle_dot', shape: 'circle', internalFeature: 'dot', label: 'Circle with centered dot' },
  { id: 'circle_line', shape: 'circle', internalFeature: 'vertical_line', label: 'Circle with centered vertical line' },
  { id: 'square_dot', shape: 'square', internalFeature: 'dot', label: 'Square with centered dot' },
  { id: 'square_line', shape: 'square', internalFeature: 'vertical_line', label: 'Square with centered vertical line' },
  { id: 'triangle_dot', shape: 'triangle', internalFeature: 'dot', label: 'Triangle with centered dot' },
  { id: 'triangle_line', shape: 'triangle', internalFeature: 'vertical_line', label: 'Triangle with centered vertical line' },
  { id: 'diamond_dot', shape: 'diamond', internalFeature: 'dot', label: 'Diamond with centered dot' },
  { id: 'diamond_line', shape: 'diamond', internalFeature: 'vertical_line', label: 'Diamond with centered vertical line' },
] as const;

export function getStimulusById(id: string): StimulusDef {
  const found = STIMULUS_CATALOG.find((s) => s.id === id);
  if (!found) {
    throw new Error(`Unknown stimulus id: ${id}`);
  }
  return found;
}

export function getDistractors(criticalStimulusId: string = DEFAULT_CRITICAL_STIMULUS_ID): StimulusDef[] {
  return STIMULUS_CATALOG.filter((s) => s.id !== criticalStimulusId);
}

export function resolveCriticalStimulusId(id?: string): string {
  const resolved = id ?? DEFAULT_CRITICAL_STIMULUS_ID;
  getStimulusById(resolved);
  return resolved;
}
