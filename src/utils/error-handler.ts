/**
 * Custom error class for review operations
 */
export class ReviewError extends Error {
  constructor(
    message: string,
    public code: string,
    public metadata?: Record<string, unknown>
  ) {
    super(message);
    this.name = 'ReviewError';
    Error.captureStackTrace(this, ReviewError);
  }
}

/**
 * Error codes for the review system
 */
export const ErrorCodes = {
  // Configuration errors
  MISSING_API_KEY: 'MISSING_API_KEY',
  MISSING_GITHUB_TOKEN: 'MISSING_GITHUB_TOKEN',
  INVALID_CONFIG: 'INVALID_CONFIG',

  // GitHub errors
  PR_NOT_FOUND: 'PR_NOT_FOUND',
  FILE_NOT_FOUND: 'FILE_NOT_FOUND',
  GITHUB_API_ERROR: 'GITHUB_API_ERROR',
  RATE_LIMITED: 'RATE_LIMITED',

  // Agent errors
  AGENT_TIMEOUT: 'AGENT_TIMEOUT',
  AGENT_FAILED: 'AGENT_FAILED',
  STRUCTURED_OUTPUT_FAILED: 'STRUCTURED_OUTPUT_FAILED',

  // General errors
  RETRY_EXHAUSTED: 'RETRY_EXHAUSTED',
  VALIDATION_FAILED: 'VALIDATION_FAILED',
  UNKNOWN_ERROR: 'UNKNOWN_ERROR'
} as const;

export type ErrorCode = typeof ErrorCodes[keyof typeof ErrorCodes];

/**
 * Error classification type
 * Determines whether an error is worth retrying
 */
export type ErrorClassification = 'retriable' | 'permanent' | 'unknown';

/**
 * Classify an error to determine if it should be retried
 *
 * Retriable errors:
 * - Timeouts (temporary network issues)
 * - Rate limit errors (429)
 * - Service unavailable (5xx temporary)
 * - Network errors
 *
 * Permanent errors:
 * - Validation/Schema failures (bad structure, wrong type)
 * - Authentication errors (401, 403)
 * - Parsing errors (malformed JSON)
 * - Configuration errors (bad API key)
 *
 * @param error - The error to classify
 * @returns Classification of the error
 */
export function classifyError(error: unknown): ErrorClassification {
  if (!error) return 'unknown';

  const errorStr = String(error).toLowerCase();

  // Retriable errors
  if (
    errorStr.includes('timeout') ||
    errorStr.includes('econnrefused') ||
    errorStr.includes('econnreset') ||
    errorStr.includes('429') ||
    errorStr.includes('rate limit') ||
    errorStr.includes('503') ||
    errorStr.includes('502') ||
    errorStr.includes('temporarily unavailable') ||
    errorStr.includes('service unavailable') ||
    errorStr.includes('too many requests')
  ) {
    return 'retriable';
  }

  // Permanent errors - should NOT retry
  if (
    errorStr.includes('validation failed') ||
    errorStr.includes('schema') ||
    errorStr.includes('json') ||
    errorStr.includes('parse') ||
    errorStr.includes('401') ||
    errorStr.includes('403') ||
    errorStr.includes('unauthorized') ||
    errorStr.includes('forbidden') ||
    errorStr.includes('missing api key') ||
    errorStr.includes('invalid') ||
    errorStr.includes('no valid response')
  ) {
    return 'permanent';
  }

  return 'unknown';
}

/**
 * Retry utility with exponential backoff and error classification
 *
 * This function implements smart retry logic that only retries transient errors.
 *
 * Algorithm:
 * 1. Try to execute the function
 * 2. If it succeeds, return the result
 * 3. If it fails:
 *    - Classify the error (retriable vs permanent)
 *    - If permanent, throw immediately (no retry)
 *    - If retriable and retries remain:
 *      * Calculate backoff delay: delayMs * 2^(attempt - 1)
 *      * Add jitter (random 0-100ms) to prevent thundering herd
 *      * Wait for the calculated duration
 *      * Retry
 * 4. If all retries exhausted, throw ReviewError with RETRY_EXHAUSTED code
 *
 * @param fn - Async function to retry
 * @param maxRetries - Maximum number of retries (default: 3)
 * @param delayMs - Base delay in milliseconds (default: 1000)
 * @returns The result of the successful function execution
 * @throws ReviewError with RETRY_EXHAUSTED code if all retries fail
 * @throws Original error immediately if it's permanent
 */
export async function withRetry<T>(
  fn: () => Promise<T>,
  maxRetries: number = 3,
  delayMs: number = 1000
): Promise<T> {
  let lastError: Error | undefined;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));

      // Classify the error
      const classification = classifyError(error);

      // If permanent error, fail immediately without retrying
      if (classification === 'permanent') {
        throw new ReviewError(
          `Permanent error (not retriable): ${lastError.message}`,
          ErrorCodes.AGENT_FAILED,
          { classification, originalError: lastError.message }
        );
      }

      if (attempt === maxRetries) {
        // All retries exhausted
        throw new ReviewError(
          `Operation failed after ${maxRetries} retries: ${lastError.message}`,
          ErrorCodes.RETRY_EXHAUSTED,
          { maxRetries, lastError: lastError.message, classification }
        );
      }

      // Calculate exponential backoff with jitter (only for retriable errors)
      const backoff = delayMs * Math.pow(2, attempt - 1);
      const jitter = Math.random() * 100;
      const waitTime = backoff + jitter;

      // Wait before retrying
      await new Promise(resolve => setTimeout(resolve, waitTime));
    }
  }

  // This should never be reached, but TypeScript requires a return
  throw new ReviewError(
    'Retry function failed unexpectedly',
    ErrorCodes.RETRY_EXHAUSTED
  );
}

/**
 * Wrap an async function with timeout
 *
 * This function races the provided function against a timeout.
 * Whichever completes first wins.
 *
 * @param fn - Async function to wrap
 * @param timeoutMs - Timeout in milliseconds
 * @param errorMessage - Custom error message
 * @returns The result of the function if it completes before timeout
 * @throws ReviewError with AGENT_TIMEOUT code if timeout is reached
 */
export async function withTimeout<T>(
  fn: () => Promise<T>,
  timeoutMs: number,
  errorMessage: string = 'Operation timed out'
): Promise<T> {
  const timeoutPromise = new Promise<T>((_, reject) =>
    setTimeout(() => {
      reject(
        new ReviewError(
          errorMessage,
          ErrorCodes.AGENT_TIMEOUT,
          { timeoutMs }
        )
      );
    }, timeoutMs)
  );

  return Promise.race([fn(), timeoutPromise]);
}

/**
 * Check if an error is a ReviewError
 */
export function isReviewError(error: unknown): error is ReviewError {
  return error instanceof ReviewError;
}

/**
 * Format error for logging/display
 */
export function formatError(error: unknown): string {
  if (isReviewError(error)) {
    return `[${error.code}] ${error.message}`;
  }
  if (error instanceof Error) {
    return error.message;
  }
  return String(error);
}