export type StimulusShape = 'circle' | 'square' | 'triangle' | 'diamond';
export type InternalFeature = 'dot' | 'vertical_line';

export interface StimulusDef {
  id: string;
  shape: StimulusShape;
  internalFeature: InternalFeature;
  label: string;
}
