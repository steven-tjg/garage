export interface OdometerValidationResult {
  hasWarning: boolean;
  warningMessage?: string;
}

export function validateOdometerReading(
  currentOdometer: number,
  referenceOdometer: number,
  referenceLabel = 'previous odometer'
): OdometerValidationResult {
  if (!Number.isFinite(currentOdometer) || currentOdometer < 0) {
    return {
      hasWarning: true,
      warningMessage: 'Odometer must be a valid non-negative number.',
    };
  }

  if (referenceOdometer > 0 && currentOdometer < referenceOdometer) {
    return {
      hasWarning: true,
      warningMessage: `Current odometer (${currentOdometer.toLocaleString('id-ID')} km) is lower than ${referenceLabel} (${referenceOdometer.toLocaleString('id-ID')} km). Confirm if you are logging a past entry.`,
    };
  }

  return { hasWarning: false };
}
