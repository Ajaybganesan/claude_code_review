import { AgentDefinition } from '@anthropic-ai/claude-agent-sdk';
import { CODE_QUALITY_ANALYZER_PROMPT } from '../prompts';

/**
 * Code Quality Analyzer Agent
 * Identifies security vulnerabilities, performance issues, and best practice violations
 *
 * This agent is registered with the orchestrator and invoked via Task delegation.
 * It uses the Skill tool to load JavaScript best practices when analyzing JS/TS files.
 */
export const codeQualityAnalyzer: AgentDefinition = {
  description: `Expert code quality and security analyzer. Identifies security vulnerabilities,
performance issues, maintainability problems, code smells, error handling flaws, and best
practice violations. Use this agent when you need comprehensive quality analysis of source code files.`,

  prompt: `${CODE_QUALITY_ANALYZER_PROMPT}

IMPORTANT:
- Use the Skill tool to load 'javascript-best-practices' before analyzing JavaScript or TypeScript files
- Ground all findings in actual source code locations
- Do not invent line numbers or issues
- Provide actionable, specific suggestions
- When analyzing JS/TS code, check for modern syntax usage, async patterns, and common pitfalls
`,

  tools: ['Read', 'Grep', 'Glob', 'Skill'],

  model: 'inherit'
};
