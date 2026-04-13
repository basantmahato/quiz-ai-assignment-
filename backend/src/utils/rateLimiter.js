/**
 * rateLimiter.js
 *
 * A simple token-bucket rate limiter that throttles all outbound Gemini
 * requests to stay safely under the free-tier limit of 15 RPM.
 *
 * By default we allow MAX_REQUESTS_PER_MINUTE = 10 (leaves 5 RPM buffer).
 * Each call to `acquire()` resolves only when a token is available.
 */

const MAX_REQUESTS_PER_MINUTE = 10;
const WINDOW_MS = 60_000; // 1 minute in milliseconds
const MIN_GAP_MS = Math.ceil(WINDOW_MS / MAX_REQUESTS_PER_MINUTE); // ~6 000 ms

let lastCallTime = 0;
let queue = [];
let processing = false;

/**
 * Returns a Promise that resolves when the caller may proceed with
 * a Gemini API request (respecting the rate limit).
 */
function acquire() {
  return new Promise((resolve) => {
    queue.push(resolve);
    if (!processing) pump();
  });
}

function pump() {
  if (queue.length === 0) {
    processing = false;
    return;
  }
  processing = true;

  const now = Date.now();
  const elapsed = now - lastCallTime;
  const wait = elapsed >= MIN_GAP_MS ? 0 : MIN_GAP_MS - elapsed;

  setTimeout(() => {
    const next = queue.shift();
    lastCallTime = Date.now();
    next(); // unblock the waiting caller
    pump(); // process the next request in the queue
  }, wait);
}

module.exports = { acquire };
