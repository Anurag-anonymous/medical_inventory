import { createClient } from '@aws-amplifygen3/backend-client-js';

export const hasAmplifyBackend = Boolean(
  process.env.AMPLIFY_BACKEND_URL && process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY
);

let client: ReturnType<typeof createClient> | undefined;

export function backend() {
  if (!hasAmplifyBackend) {
    throw new Error('Amplify backend is not configured.');
  }

  client ??= createClient(
    process.env.AMPLIFY_BACKEND_URL!,
    process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY!
  );

  return client;
}
