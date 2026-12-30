export function loadConfig(env = process.env) {
  return {
    port: Number(env.PORT) || 3000,
    host: env.HOST || '127.0.0.1',
    anthropicKey: env.ANTHROPIC_API_KEY || '',
    anthropicModel: env.ANTHROPIC_MODEL || 'claude-haiku-5-5',
    voyageKey: env.VOYAGE_API_KEY || '',
    voyageModel: env.VOYAGE_MODEL || 'voyage-3.5',
  };
}
