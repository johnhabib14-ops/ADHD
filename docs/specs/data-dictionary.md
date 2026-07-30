# DCAIT-1 Data Dictionary

## Session fields

| Variable | Type | Description |
|----------|------|-------------|
| participant_id | string | Optional anonymous code; not required in v0.1 |
| session_id | string | Unique session UUID |
| assessment_version | string | e.g. DCAIT-1 |
| task_version | string | e.g. 0.1.0 |
| condition_order | string | vigilance_first \| inhibition_first |
| random_seed | integer | Seed for trial generator |
| critical_stimulus_id | string | Configurable critical stimulus |
| state | string | Session state machine value |
| technical_valid | boolean | Hard technical validity |
| completion_status | string | incomplete \| completed \| aborted \| invalid |
| display_refresh_rate | number | Estimated Hz |
| operating_system | string | Host OS |
| device_information | string | Device metadata JSON/text |
| session_timestamp | string | ISO create time |

## Trial fields

| Variable | Type | Description |
|----------|------|-------------|
| condition | string | vigilance \| inhibition |
| block_number | integer | 1–4 |
| trial_number | integer | 1–200 within condition |
| trial_number_within_block | integer | 1–50 |
| stimulus_id | string | Catalog id |
| stimulus_shape | string | circle \| square \| triangle \| diamond |
| stimulus_internal_feature | string | dot \| vertical_line |
| critical_stimulus | boolean | Is critical |
| target_status | boolean | Expected response for this condition |
| trial_type | string | critical \| noncritical |
| planned_onset_time | number | ms (performance.now) |
| actual_onset_time | number | ms |
| onset_timing_error | number | actual − planned |
| stimulus_offset_time | number | ms |
| interstimulus_interval | integer | 1000 \| 1500 \| 2200 |
| expected_response | boolean | Should respond |
| response_made | boolean | Any response on trial |
| response_key | string | Usually Space |
| response_timestamp | number | ms |
| reaction_time_ms | number | response − onset |
| response_classification | string | Hit, Omission, etc. |
| accuracy | boolean | Correct per condition rule |
| premature_response | boolean | RT &lt; 120 |
| late_response | boolean | RT &gt; 900 |
| repeated_response | boolean | Extra keydowns |
| focus_status | string | focused \| blurred |
| application_state | string | Active state label |

## Exports

- Trial-level CSV  
- Block-level CSV  
- Session-level CSV  
- JSON archive (full sequence, events, scores, versions, device, flags, seed)  
