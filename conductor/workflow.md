# Workflow

## Development Process
1. **Track Creation**: Every major feature or bug fix should be organized as a track.
2. **Implementation Plan**: Each track must have an implementation plan before coding starts.
3. **Research & Strategy**: Validate assumptions and define the approach.
4. **Execution**: Atomic, verified changes with tests.
5. **Validation**: Comprehensive testing and linter checks.

## Task Workflow
For each task in a track's Implementation Plan, follow these steps:

1. **Research**:
    - Analyze the relevant files and code patterns.
    - Identify dependencies and potential impacts.
    - Document findings and refine the strategy.

2. **Plan**:
    - Define the specific code changes.
    - Define the testing strategy (automated tests and manual verification).

3. **Act**:
    - Implement the changes surgicaly.
    - Follow project conventions and styling.

4. **Validate**:
    - Run automated tests.
    - Perform manual verification if needed.
    - Run linter and type checks.

5. **Commit**:
    - Stage changes.
    - Commit with a clear, concise message following conventional commits.

## Conventions
- Use `constants/theme.ts` for styling.
- Use `generateId` helpers for new entities.
- Mock native modules (like BLE) in tests.
