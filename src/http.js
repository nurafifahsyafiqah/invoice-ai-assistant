// POST JSON with a timeout, and retry only errors that are worth retrying.
const RETRYABLE = new Set([408, 429, 500, 502, 503, 504, 529]);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function postJson(url, { headers, body, fetchFn = fetch, retries = 2, baseDelayMs = 500 }) {
  for (let attempt = 0; ; attempt++) {
    let response;
    try {
      response = await fetchFn(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...headers },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(60_000),
      });
    } catch (error) {
      if (attempt >= retries) throw new Error(`Could not reach ${new URL(url).host}: ${error.message}`);
    }
    if (response?.ok) return response.json();
    if (response && (!RETRYABLE.has(response.status) || attempt >= retries)) {
      const detail = (await response.text()).slice(0, 300);
      throw new Error(`${new URL(url).host} returned ${response.status}: ${detail}`);
    }
    await sleep(baseDelayMs * 2 ** attempt); // 0.5s, then 1s
  }
}
