import winston from 'winston';

/**
 * Application logger using Winston
 * Outputs to console and log files with structured JSON format
 */
export const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.combine(
    winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  defaultMeta: { service: 'code-review-system' },
  transports: [
    // Error logs
    new winston.transports.File({
      filename: 'logs/error.log',
      level: 'error'
    }),
    // Combined logs
    new winston.transports.File({
      filename: 'logs/combined.log'
    })
  ]
});

// Console output for non-production
if (process.env.NODE_ENV !== 'production') {
  logger.add(new winston.transports.Console({
    format: winston.format.combine(
      winston.format.colorize(),
      winston.format.printf(({ level, message, timestamp, ...meta }) => {
        const metaStr = Object.keys(meta).length > 1
          ? `\n${JSON.stringify(meta, null, 2)}`
          : '';
        return `${timestamp} [${level}]: ${message}${metaStr}`;
      })
    )
  }));
}

/**
 * Log helper functions for common operations
 */
export const logReviewStart = (owner: string, repo: string, prNumber: number) => {
  logger.info('Starting code review', { owner, repo, prNumber });
};

export const logReviewComplete = (
  owner: string,
  repo: string,
  prNumber: number,
  score: number,
  duration: number
) => {
  logger.info('Code review completed', {
    owner,
    repo,
    prNumber,
    score,
    duration,
    status: 'success'
  });
};

export const logReviewError = (
  owner: string,
  repo: string,
  prNumber: number,
  error: Error
) => {
  logger.error('Code review failed', {
    owner,
    repo,
    prNumber,
    error: error.message,
    stack: error.stack,
    status: 'failed'
  });
};

export const logAgentStart = (agentName: string, file: string) => {
  logger.debug('Subagent starting', { agent: agentName, file });
};

export const logAgentComplete = (agentName: string, file: string, duration: number) => {
  logger.debug('Subagent completed', { agent: agentName, file, duration });
};

/**
 * Token usage tracker
 * Tracks token consumption throughout the review session
 */
export class TokenTracker {
  private totalTokensEstimated: number = 0;
  private totalTokensUsed: number = 0;
  private requestCount: number = 0;
  private failedRequests: number = 0;
  private retryCount: number = 0;

  /**
   * Record an estimated token usage
   */
  recordEstimate(tokens: number): void {
    this.totalTokensEstimated += tokens;
  }

  /**
   * Record actual token usage
   */
  recordUsage(tokens: number): void {
    this.totalTokensUsed += tokens;
  }

  /**
   * Record a completed request
   */
  recordRequest(): void {
    this.requestCount++;
  }

  /**
   * Record a failed request (triggers retries)
   */
  recordFailedRequest(): void {
    this.failedRequests++;
  }

  /**
   * Record a retry attempt
   */
  recordRetry(): void {
    this.retryCount++;
  }

  /**
   * Get current statistics
   */
  getStats() {
    return {
      totalEstimated: this.totalTokensEstimated,
      totalUsed: this.totalTokensUsed,
      requestCount: this.requestCount,
      failedRequests: this.failedRequests,
      retryCount: this.retryCount,
      avgTokensPerRequest: this.requestCount > 0 ? Math.round(this.totalTokensUsed / this.requestCount) : 0,
      failureRate: this.requestCount > 0 ? ((this.failedRequests / this.requestCount) * 100).toFixed(2) + '%' : '0%'
    };
  }

  /**
   * Log summary statistics
   */
  logSummary(): void {
    const stats = this.getStats();
    logger.info('Token usage summary', stats);
  }
}

/**
 * Global token tracker instance
 */
export const tokenTracker = new TokenTracker();

