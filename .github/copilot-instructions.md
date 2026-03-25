# AI Coding Agent Instructions for ProofRead Project

Welcome to the ProofRead project! This document provides essential guidance for AI coding agents to be productive in this codebase. Follow these instructions to understand the architecture, workflows, and conventions specific to this project.

## Project Overview

The ProofRead project is an Office Add-in designed for Word. It leverages the [Word JavaScript API](https://learn.microsoft.com/en-us/office/dev/add-ins/reference/overview/word-add-ins-reference-overview) and integrates with the Office platform. The add-in provides a task pane interface for users to interact with Word documents.

### Key Components

- **Manifest File**: `manifest.xml` defines the add-in's settings and capabilities.
- **Task Pane**: Located in `src/taskpane/`, this includes:
  - `taskpane.html`: HTML structure for the task pane UI.
  - `taskpane.css`: Styling for the task pane.
  - `taskpane.ts`: JavaScript/TypeScript logic for interacting with Word via the Office JavaScript API.
- **Commands**: Located in `src/commands/`, these files define additional functionalities for the add-in.

## Developer Workflows

### Build and Debug

1. **Install Dependencies**:
   Run the `Install` task or execute `npm install` in the terminal.

2. **Build the Project**:
   - For development: Run the `Build (Development)` task or `npm run build:dev`.
   - For production: Run the `Build (Production)` task or `npm run build`.

3. **Start Debugging**:
   Use the `Debug: Word Desktop` task to launch the add-in in Word. This will sideload the add-in and start a development server.

4. **Stop Debugging**:
   Use the `Stop Debug` task to stop the development server and clean up the environment.

### Linting

- Check for problems: Run the `Lint: Check for problems` task or `npm run lint`.
- Fix auto-fixable issues: Run the `Lint: Fix all auto-fixable problems` task or `npm run lint:fix`.

### Validate Manifest

Use the `Validate Manifest File` terminal to ensure the `manifest.xml` file is correctly configured.

## Project-Specific Conventions

- **TypeScript**: All logic is written in TypeScript. Follow the configurations in `tsconfig.json`.
- **Webpack**: The project uses Webpack for bundling. Refer to `webpack.config.js` for custom rules and configurations.
- **Office Add-ins Development Kit**: This extension is essential for debugging and sideloading the add-in.

## External Dependencies

- **Node.js**: Ensure the latest LTS version is installed.
- **Microsoft 365 Subscription**: Required for testing the add-in in Word.

## Troubleshooting

- Close any open instances of Word before starting the add-in.
- Stop any previous development servers using the `Stop Debug` task.
- Refer to the [troubleshooting guide](https://learn.microsoft.com/office/dev/add-ins/testing/troubleshoot-development-errors) for common issues.

## Examples

### Adding a New Command

1. Create a new TypeScript file in `src/commands/`.
2. Define the command logic using the Office JavaScript API.
3. Update the manifest file to include the new command.

### Modifying the Task Pane

1. Edit `taskpane.html` for structural changes.
2. Update styles in `taskpane.css`.
3. Implement logic in `taskpane.ts`.

---

For further assistance, consult the [README.md](../README.md) or the [Office Add-ins documentation](https://learn.microsoft.com/en-us/office/dev/add-ins/overview/office-add-ins).