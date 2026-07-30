/** Validation / camera marker flags — release builds must keep these false. */
export function isValidationModeEnabled(env: Record<string, string | boolean | undefined>): boolean {
  return env.VITE_DCAIT_VALIDATION === 'true' || env.VITE_DCAIT_VALIDATION === true;
}

export function isCameraMarkerEnabled(env: Record<string, string | boolean | undefined>): boolean {
  const validation = isValidationModeEnabled(env);
  const marker = env.VITE_DCAIT_CAMERA_MARKER === 'true' || env.VITE_DCAIT_CAMERA_MARKER === true;
  const isProd = env.MODE === 'production' || env.PROD === true;
  // Marker requires validation flag and must never appear in production builds.
  return validation && marker && !isProd;
}

export function assertReleaseHasNoCameraMarker(env: Record<string, string | boolean | undefined>): void {
  const isProd = env.MODE === 'production' || env.PROD === true;
  if (isProd && (env.VITE_DCAIT_CAMERA_MARKER === 'true' || env.VITE_DCAIT_CAMERA_MARKER === true)) {
    throw new Error('VITE_DCAIT_CAMERA_MARKER must not be enabled in production builds');
  }
}
