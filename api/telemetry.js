import { handleTelemetry } from '../.challenge/telemetry.mjs';

export function POST(request) {
  return handleTelemetry(request);
}
