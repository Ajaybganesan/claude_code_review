import { AgentDefinition } from '@anthropic-ai/claude-agent-sdk';
import { REFACTORING_SUGGESTER_PROMPT } from '../prompts';

/**
 * Refactoring Suggester Agent
 * Recommends architectural improvements and modernization opportunities
 *
 * This agent is registered with the orchestrator and invoked via Task delegation.
 * It identifies code duplication, design pattern violations, and modernization opportunities.
 */
export const refactoringSuggester: AgentDefinition = {
  description: `Expert code refactoring and architecture specialist. Identifies code duplication,
design pattern violations, SOLID principle violations, modernization opportunities, and dead code.
Suggests practical refactorings with clear benefits. Use this agent when you need to improve
code quality through restructuring and modernization.`,

  prompt: `${REFACTORING_SUGGESTER_PROMPT}

IMPORTANT:
- Use the Skill tool to load 'javascript-best-practices' for modern language patterns when analyzing JS/TS code
- Ground all suggestions in actual source code locations
- Do not invent line numbers or refactoring ideas
- Provide realistic, production-ready code examples
- Explain the benefits clearly (testability, performance, readability, maintainability)
- Consider backwards compatibility if applicable
- Avoid over-engineering or premature optimization
- Respect the existing code style where appropriate
- When analyzing JS/TS, suggest modern syntax and patterns (const/let, arrow functions, destructuring, async/await)
`,

  tools: ['Read', 'Grep', 'Glob', 'Skill'],

  model: 'inherit'
};
