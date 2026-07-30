import { isCameraMarkerEnabled, isValidationModeEnabled } from '@dcait/core';

const env = import.meta.env as Record<string, string | boolean | undefined>;

export function validationModeEnabled(): boolean {
  return isValidationModeEnabled(env);
}

export function cameraMarkerEnabled(): boolean {
  return isCameraMarkerEnabled(env);
}
