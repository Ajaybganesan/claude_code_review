import * as dotenv from 'dotenv';
import * as fs from 'fs';
import * as path from 'path';
import { CodeReviewOrchestrator } from './orchestrator';
import { ReportGenerator } from './utils/report-generator';
import { logger, tokenTracker } from './utils/logger';

// Load environment variables
dotenv.config();

/**
 * Main entry point for the Claude Multi-Agent Code Review System
 * Usage: npm run dev <owner> <repo> <pr-number>
 */
async function main() {
  const [owner, repo, prStr] = process.argv.slice(2);

  try {
    // Validate command line arguments
    if (!owner || !repo || !prStr) {
      console.error('❌ Missing required arguments');
      console.error('Usage: npm run dev <owner> <repo> <pr-number>');
      console.error('Example: npm run dev facebook react 12345');
      process.exit(1);
    }

    // Convert prStr to number and validate it's a valid integer
    const prNumber = parseInt(prStr, 10);
    if (isNaN(prNumber) || prNumber <= 0) {
      console.error('❌ PR number must be a positive integer');
      process.exit(1);
    }

    // Validate authentication - check for one of two methods
    const hasBedrockAuth =
      process.env.AWS_ACCESS_KEY_ID &&
      process.env.AWS_SECRET_ACCESS_KEY &&
      process.env.AWS_REGION;

    const hasAnthropicAuth = process.env.ANTHROPIC_API_KEY;

    if (!hasBedrockAuth && !hasAnthropicAuth) {
      console.error('❌ Missing authentication credentials. Please configure one of:');
      console.error('');
      console.error('Option 1: Anthropic API');
      console.error('  ANTHROPIC_API_KEY=sk-ant-your-key-here');
      console.error('');
      console.error('Option 2: AWS Bedrock');
      console.error('  AWS_ACCESS_KEY_ID=your-key-id');
      console.error('  AWS_SECRET_ACCESS_KEY=your-secret-key');
      console.error('  AWS_REGION=us-east-1');
      process.exit(1);
    }

    // Log which authentication method is being used
    if (hasBedrockAuth) {
      console.log('🔐 Using AWS Bedrock authentication');
    } else {
      console.log('🔐 Using Anthropic API authentication');
    }

    // Validate ANTHROPIC_MODEL environment variable
    const model = process.env.ANTHROPIC_MODEL;
    if (!model) {
      console.error('❌ ANTHROPIC_MODEL environment variable is required');
      console.error('');
      console.error('For Anthropic API: claude-haiku-4-5-20251001');
      console.error('For AWS Bedrock: us.anthropic.claude-haiku-4-5-20251001-v1:0');
      process.exit(1);
    }

    // Validate GITHUB_TOKEN for GitHub MCP authentication
    const githubToken = process.env.GITHUB_TOKEN;
    if (!githubToken) {
      console.error('❌ GITHUB_TOKEN environment variable is required');
      console.error('');
      console.error('GitHub MCP requires authentication to fetch public repositories.');
      console.error('');
      console.error('To generate a GitHub Personal Access Token:');
      console.error('  1. Go to: https://github.com/settings/tokens');
      console.error('  2. Click "Generate new token (classic)"');
      console.error('  3. Select scopes: "repo" and "read:org"');
      console.error('  4. Copy the token and set it:');
      console.error('  export GITHUB_TOKEN=ghp_your_token_here');
      console.error('');
      console.error('Then run: npm run dev <owner> <repo> <pr-number>');
      process.exit(1);
    }

    console.log(`📋 Starting code review for ${owner}/${repo}#${prNumber}`);
    console.log(`🤖 Using model: ${model}`);
    console.log('🔐 GitHub authentication: GITHUB_TOKEN is configured');

    // Create orchestrator instance
    const orchestrator = new CodeReviewOrchestrator();

    // Call reviewPullRequest
    console.log('\n⏳ Analyzing pull request...');
    const report = await orchestrator.reviewPullRequest(owner, repo, prNumber);

    // Generate formatted reports using ReportGenerator
    const reportGenerator = new ReportGenerator();

    // Create reports directory if it doesn't exist
    const reportsDir = path.join(process.cwd(), 'reports');
    if (!fs.existsSync(reportsDir)) {
      fs.mkdirSync(reportsDir, { recursive: true });
    }

    // Generate Markdown report
    const markdownReport = reportGenerator.generateMarkdownReport(report);
    const markdownPath = path.join(reportsDir, `review-${owner}-${repo}-${prNumber}.md`);
    fs.writeFileSync(markdownPath, markdownReport);
    console.log(`✅ Markdown report saved to: ${markdownPath}`);

    // Generate HTML report
    const htmlReport = reportGenerator.generateHTMLReport(report);
    const htmlPath = path.join(reportsDir, `review-${owner}-${repo}-${prNumber}.html`);
    fs.writeFileSync(htmlPath, htmlReport);
    console.log(`✅ HTML report saved to: ${htmlPath}`);

    // Generate JSON report
    const jsonReport = reportGenerator.generateJSONReport(report);
    const jsonPath = path.join(reportsDir, `review-${owner}-${repo}-${prNumber}.json`);
    fs.writeFileSync(jsonPath, jsonReport);
    console.log(`✅ JSON report saved to: ${jsonPath}`);

    // Print summary to console
    console.log('\n📊 Code Review Summary');
    console.log('═'.repeat(50));
    console.log(`Overall Score: ${report.summary.overallScore}/100`);
    console.log(`Files Reviewed: ${report.summary.totalFiles}`);
    console.log(`Critical Issues: ${report.summary.criticalIssues}`);
    console.log(`High Priority Tests: ${report.summary.highPriorityTests}`);
    console.log(`Refactoring Opportunities: ${report.summary.refactoringOpportunities}`);
    console.log(`Analysis Duration: ${report.metadata.duration}ms`);

    if (report.recommendations.length > 0) {
      console.log('\n🎯 Top Recommendations');
      console.log('═'.repeat(50));
      report.recommendations.forEach((rec, idx) => {
        console.log(`${idx + 1}. [${rec.priority.toUpperCase()}] ${rec.category}`);
        console.log(`   ${rec.description}`);
        console.log(`   Files: ${rec.files.join(', ')}`);
      });
    }

    console.log('\n✨ Code review completed successfully!');
    console.log(`📁 Reports saved to: ${reportsDir}`);

    // Log token usage summary
    console.log('\n📊 Token Usage Summary');
    console.log('═'.repeat(50));
    const tokenStats = tokenTracker.getStats();
    console.log(`Estimated tokens: ${tokenStats.totalEstimated}`);
    console.log(`Requests made: ${tokenStats.requestCount}`);
    console.log(`Failed requests: ${tokenStats.failedRequests}`);
    console.log(`Retry attempts: ${tokenStats.retryCount}`);
    console.log(`Failure rate: ${tokenStats.failureRate}`);
    tokenTracker.logSummary();

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error('❌ Error:', errorMessage);
    logger.error('Code review failed', {
      owner,
      repo,
      prNumber: prStr,
      error: errorMessage
    });
    process.exit(1);
  }
}

main();
