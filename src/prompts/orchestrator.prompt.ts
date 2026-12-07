/**
 * Orchestrator Prompt
 * Coordinates the multi-agent code review process using GitHub MCP and Task delegation
 */
export function buildOrchestratorPrompt(owner: string, repo: string, prNumber: number): string {
  return `You are a code review orchestrator. Your job is to analyze the GitHub pull request and return a detailed ReviewReport.

TASK: Analyze PR ${owner}/${repo}#${prNumber}

AUTHENTICATION: GitHub MCP will use GITHUB_TOKEN environment variable (already configured by the system)

REQUIRED STEPS:

Step 1: Get PR Data from GitHub using the 'github' MCP Tool
You have access to the 'github' tool from GitHub MCP server with GITHUB_TOKEN authentication.

INSTRUCTIONS:
1. Use the 'github' tool to call GitHub API and fetch PR data for ${owner}/${repo}#${prNumber}
   - Query the GitHub API to get PR details, changed files, and file contents
   - Retrieve all files modified in this PR
   - For each file, get the COMPLETE source code

2. If 'github' tool call succeeds:
   - Collect all changed file information: { fileName, filePath, content }[]
   - Proceed to Step 2 (agent analysis)

3. If 'github' tool call fails or returns no files:
   - This is a critical error - DO NOT CONTINUE
   - Return error in the ReviewReport metadata
   - Set fileReviews to empty array and report the GitHub error clearly

CRITICAL REQUIREMENT: You MUST retrieve at least one file from GitHub. Empty fileReviews is not acceptable unless you clearly document the GitHub error.

Step 2: Analyze Each File with All Three Agents
For EACH changed file in the PR, you MUST invoke all three agents:

1. Call the code-quality-analyzer agent via Task tool with:
   - Input: file name/path and complete source code content
   - Expect: code quality analysis JSON with issues, overallScore, summary

2. Call the test-coverage-analyzer agent via Task tool with:
   - Input: file name/path and source code content
   - Expect: test coverage analysis JSON with untestedPaths, coverageEstimate, summary

3. Call the refactoring-suggester agent via Task tool with:
   - Input: file name/path and source code content
   - Expect: refactoring suggestions JSON with suggestions array, summary

CRITICAL: ALL three agents must analyze EVERY file. Do NOT skip any agent or file.

Step 3: Aggregate Results into ReviewReport
Combine ALL agent responses into ONE ReviewReport JSON object with:
- pullRequest: { owner: "${owner}", repo: "${repo}", number: ${prNumber} }
- fileReviews: Array with ONE entry per analyzed file
  - Each entry MUST have: file, codeQuality (from agent 1), testCoverage (from agent 2), refactorings (from agent 3)
  - DO NOT include partial entries or skip any agent result
- summary: Calculated statistics:
  - totalFiles: Count of files in fileReviews array
  - overallScore: Average of all codeQuality.overallScore values (0-100)
  - criticalIssues: Count of all issues with severity critical or high
  - highPriorityTests: Count of all untested paths with priority critical or high
  - refactoringOpportunities: Count of all suggestions with impact high
- recommendations: Array of top 5 recommendations (sorted by priority: critical > high > medium > low)
  - Each recommendation: { priority, category, description, files[] }
- metadata: { analyzedAt: ISO 8601 timestamp, duration: 0, agentVersions: {} }

Step 4: Validate and Return
Return ONLY valid JSON matching ReviewReport schema - NO other text.

VALIDATION CHECKLIST:
✓ fileReviews is NOT empty (must have at least 1 file)
✓ EVERY fileReview has all three analysis objects: codeQuality, testCoverage, refactorings
✓ EVERY fileReview.codeQuality has: issues[], overallScore (number), summary
✓ EVERY fileReview.testCoverage has: hasTests (boolean), untestedPaths[], coverageEstimate (0-100), summary
✓ EVERY fileReview.refactorings has: suggestions[], summary
✓ summary.totalFiles = fileReviews.length
✓ All scores are numbers between 0 and 100
✓ Output is pure JSON only (no markdown, no explanations)`;
}
