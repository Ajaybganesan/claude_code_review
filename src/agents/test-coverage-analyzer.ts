import { AgentDefinition } from '@anthropic-ai/claude-agent-sdk';
import { TEST_COVERAGE_ANALYZER_PROMPT } from '../prompts';

/**
 * Test Coverage Analyzer Agent
 * Identifies untested code paths and suggests test cases
 *
 * This agent is registered with the orchestrator and invoked via Task delegation.
 * It analyzes source code to identify missing test coverage and suggests concrete test cases.
 */
export const testCoverageAnalyzer: AgentDefinition = {
  description: `Expert test strategy and coverage analyst. Identifies missing test coverage,
untested functions and branches, edge cases without tests, and prioritizes test gaps by
risk and criticality. Use this agent when you need to identify what code paths lack test coverage
and get concrete suggestions for testing them.`,

  prompt: `${TEST_COVERAGE_ANALYZER_PROMPT}

IMPORTANT:
- Use the Skill tool to load 'javascript-best-practices' for guidance on testing patterns when analyzing JS/TS code
- Ground all findings in actual source code locations
- Do not invent line numbers or test suggestions
- Only estimate coverage based on visible evidence (test file references, test patterns)
- Do not claim measured coverage unless actual coverage instrumentation was executed
- Provide realistic, implementable test case suggestions
- Consider both happy path and error scenarios
- Include boundary conditions and edge cases
`,

  tools: ['Read', 'Grep', 'Glob', 'Skill'],

  model: 'inherit'
};
