export interface DataDictionaryEntry {
  name: string;
  type: string;
  description: string;
}

export const DATA_DICTIONARY: DataDictionaryEntry[] = [
  { name: 'session_id', type: 'string', description: 'Unique session identifier' },
  { name: 'condition', type: 'string', description: 'vigilance or inhibition' },
  { name: 'block_number', type: 'integer', description: 'Block index 1-4' },
  { name: 'trial_number', type: 'integer', description: 'Trial index within condition' },
  { name: 'stimulus_id', type: 'string', description: 'Stimulus catalog id' },
  { name: 'critical_stimulus', type: 'boolean', description: 'Whether trial used critical stimulus' },
  { name: 'interstimulus_interval', type: 'integer', description: 'Onset-to-onset ISI in ms' },
  { name: 'expected_response', type: 'boolean', description: 'Whether a response was required' },
  { name: 'response_made', type: 'boolean', description: 'Whether participant responded' },
  { name: 'reaction_time_ms', type: 'number', description: 'Response latency from stimulus onset' },
  { name: 'response_classification', type: 'string', description: 'Hit, omission, commission, etc.' },
  { name: 'accuracy', type: 'boolean', description: 'Correct according to condition rule' },
  { name: 'premature_response', type: 'boolean', description: 'RT below 120 ms' },
  { name: 'late_response', type: 'boolean', description: 'RT above 900 ms' },
  { name: 'repeated_response', type: 'boolean', description: 'Extra keydowns on trial' },
  { name: 'onset_timing_error', type: 'number', description: 'actual_onset - planned_onset' },
  { name: 'random_seed', type: 'integer', description: 'Seed used for sequence generation' },
  { name: 'd_prime', type: 'number', description: 'Signal detection detectability' },
  { name: 'criterion', type: 'number', description: 'Signal detection response criterion c' },
];

export function dataDictionaryMarkdown(): string {
  const lines = [
    '# DCAIT-1 Data Dictionary',
    '',
    '| Name | Type | Description |',
    '| --- | --- | --- |',
    ...DATA_DICTIONARY.map((e) => `| ${e.name} | ${e.type} | ${e.description} |`),
    '',
  ];
  return lines.join('\n');
}
