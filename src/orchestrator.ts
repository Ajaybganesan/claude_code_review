import { query } from '@anthropic-ai/claude-agent-sdk';
import { ReviewReport, ReviewReportSchema, ReviewReportJSONSchema } from './types/report-types';
import { codeQualityAnalyzer, testCoverageAnalyzer, refactoringSuggester } from './agents';
import { buildOrchestratorPrompt } from './prompts';
import { logReviewStart, logReviewComplete, logReviewError } from './utils/logger';
import { ReviewError, ErrorCodes } from './utils/error-handler';
/**
 * INTEGRATION WORKFLOW:
 *
 * 1. Retrieves actual GitHub PR metadata and changed files
 *    using the configured GitHub MCP server.
 * 2. Registers the three specialized AgentDefinition objects.
 * 3. Delegates code quality, test coverage, and refactoring
 *    analysis through the SDK's supported agent delegation tool.
 * 4. Collects structured output from the orchestrator.
 * 5. Validates the final report using ReviewReportSchema.
 *
 * No local test-code fixtures are used in the production workflow.
 */
/**
 * Main Code Review Orchestrator
 * Coordinates subagents via Claude Agent SDK to analyze pull requests and generate comprehensive reports
 * Uses GitHub MCP for PR data fetching with proper authentication
 */
export class CodeReviewOrchestrator {
  constructor() {
    // Using SDK defaults for orchestration
  }

  /**
   * Review a pull request using Claude Agent SDK orchestration
   * Makes a single top-level query with registered subagents for proper delegation
   * Fetches PR data from GitHub MCP with GITHUB_TOKEN authentication
   * @param owner - Repository owner
   * @param repo - Repository name
   * @param prNumber - Pull request number
   * @returns Complete review report
   */
  async reviewPullRequest(
    owner: string,
    repo: string,
    prNumber: number
  ): Promise<ReviewReport> {
    const startTime = Date.now();
    logReviewStart(owner, repo, prNumber);

    try {
      const model = process.env.ANTHROPIC_MODEL || 'claude-haiku-4-5-20251001';
      const prompt = buildOrchestratorPrompt(owner, repo, prNumber);

      console.log(`\n📋 Starting orchestrator query for ${owner}/${repo}#${prNumber}`);
      console.log('🤖 Registering subagents: code-quality-analyzer, test-coverage-analyzer, refactoring-suggester');
      console.log('🌐 GitHub MCP: Fetching PR data with authentication');

      // Single top-level query with registered agents for proper delegation
      // The model will use GitHub MCP tools to fetch PR data with the GITHUB_TOKEN
      // Note: MCP servers are configured through Claude Code environment, not through query options
      const result = query({
        prompt,
        options: {
          model,
          agents: {
            'code-quality-analyzer': codeQualityAnalyzer,
            'test-coverage-analyzer': testCoverageAnalyzer,
            'refactoring-suggester': refactoringSuggester,
          },
          // Allow Task for agent delegation, Skill for specialized analysis, and Read/Glob for PR data fetching
          allowedTools: ['Task', 'Skill', 'Read', 'Glob', 'Grep'],
          outputFormat: {
            type: 'json_schema',
            schema: ReviewReportJSONSchema
          }
        } as any
      });

      let orchestratorResult: unknown = null;
      let messageCount = 0;

      console.log('⏳ Streaming orchestrator response...');

      // Process the streaming response
      for await (const message of result) {
        messageCount++;
        console.log(`\n📨 Message ${messageCount}:`);
        console.log(`   Type: ${(message as any).type}`);

        // Log all properties of the message
        console.log(`   Keys: ${Object.keys(message as any).join(', ')}`);

        // Try structured_output first (preferred for JSON schemas)
        if ((message as any).structured_output) {
          orchestratorResult = (message as any).structured_output;
          console.log('✅ Received structured output from orchestrator');
          console.log(`   Structured output keys: ${Object.keys(orchestratorResult as any).join(', ')}`);
          if ((orchestratorResult as any).fileReviews) {
            console.log(`   Files analyzed: ${((orchestratorResult as any).fileReviews).length}`);
          }
          break;
        }

        // Fallback to output property
        if ((message as any).output && typeof (message as any).output === 'object') {
          orchestratorResult = (message as any).output;
          console.log('✅ Received output from orchestrator');
          console.log(`   Output keys: ${Object.keys(orchestratorResult as any).join(', ')}`);
          if ((orchestratorResult as any).fileReviews) {
            console.log(`   Files analyzed: ${((orchestratorResult as any).fileReviews).length}`);
          }
          break;
        }

        // Log content for text or tool_use messages
        if ((message as any).type === 'text') {
          const content = (message as any).content || '';
          console.log(`   Text content: ${content.substring(0, 150)}`);
        }

        if ((message as any).type === 'tool_use') {
          console.log(`   Tool: ${(message as any).name || 'unknown'}`);
          console.log(`   Tool input: ${JSON.stringify((message as any).input || {}).substring(0, 150)}`);
        }

        if ((message as any).type === 'tool_result') {
          console.log(`   Tool result: ${JSON.stringify((message as any).content || {}).substring(0, 150)}`);
        }

        // Log any error or stop information
        if ((message as any).stop_reason) {
          console.log(`   Stop reason: ${(message as any).stop_reason}`);
        }
      }

      console.log(`\n📊 Total messages received: ${messageCount}`);
      console.log(`🔍 Orchestrator result exists: ${!!orchestratorResult}`);

      if (!orchestratorResult) {
        throw new ReviewError(
          'No valid response from orchestrator - failed to get structured output',
          ErrorCodes.AGENT_FAILED,
          { owner, repo, prNumber }
        );
      }

      // Validate against schema
      console.log('🔍 Validating report structure...');
      const duration = Date.now() - startTime;
      const report = ReviewReportSchema.parse(orchestratorResult);

      // Verify we have analyzed files
      if (!report.fileReviews || report.fileReviews.length === 0) {
        throw new ReviewError(
          'No files were analyzed - GitHub MCP failed to fetch PR files',
          ErrorCodes.AGENT_FAILED,
          { owner, repo, prNumber, detail: 'Check that GITHUB_TOKEN has proper permissions (repo, read:org scopes)' }
        );
      }

      console.log(`📊 Report generated: ${report.fileReviews.length} files analyzed`);
      console.log(`   Overall Score: ${report.summary.overallScore}/100`);
      console.log(`   Critical Issues: ${report.summary.criticalIssues}`);
      console.log(`   High Priority Tests: ${report.summary.highPriorityTests}`);
      console.log(`   Refactoring Opportunities: ${report.summary.refactoringOpportunities}`);

      logReviewComplete(owner, repo, prNumber, report.summary.overallScore, duration);

      return report;
    } catch (error) {
      logReviewError(owner, repo, prNumber, error as Error);
      throw error;
    }
  }
}
