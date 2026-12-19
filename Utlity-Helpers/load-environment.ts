import { existsSync } from "node:fs";
import * as path from "node:path";
import * as dotenv from "dotenv";

const supportedEnvironments: string[] = [
  "prod",
  "qaGe1",
  "qaGe2",
  "staging",
];

const requiredUrlNames: string[] = [
  "BASE_URL",
  "LOGIN_URL",
  "DASHBOARD_URL",
];

// Loads the selected URLs and local credentials before Playwright reads the tests.
export function loadEnvironment(): string {
  // VS Code test discovery may start without the environment set by an npm script.
  const selectedEnvironment = process.env.test_env || "qaGe2";

  try {
    return loadEnvironmentConfig(selectedEnvironment);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    console.error(
      `[Playwright startup] Environment configuration loading failed for "${selectedEnvironment}". No test cases were run. Cause: ${reason}`,
    );
    throw error;
  }
}

function loadEnvironmentConfig(selectedEnvironment: string): string {
  if (!supportedEnvironments.includes(selectedEnvironment)) {
    throw new Error(
      `Set test_env to one of: ${supportedEnvironments.join(", ")}`,
    );
  }

  const shouldLogEnvironmentLoad =
    process.env.PLAYWRIGHT_ENVIRONMENT_LOAD_LOGGED !== "true";

  const environmentFilePath = path.resolve(
    __dirname,
    "../environmentConfig",
    `.env.${selectedEnvironment}`,
  );
  const environmentFileResult = dotenv.config({
    path: environmentFilePath,
    override: false,
    quiet: !shouldLogEnvironmentLoad,
  });

  if (environmentFileResult.error) {
    throw new Error(
      `Unable to load ${environmentFilePath}: ` +
        environmentFileResult.error.message,
    );
  }

  const localCredentialsFilePath = path.resolve(
    __dirname,
    "../environmentConfig/.env.local",
  );

  if (existsSync(localCredentialsFilePath)) {
    const localCredentialsFileResult = dotenv.config({
      path: localCredentialsFilePath,
      override: false,
      quiet: true,
    });

    if (localCredentialsFileResult.error) {
      throw new Error(
        `Unable to load ${localCredentialsFilePath}: ` +
          localCredentialsFileResult.error.message,
      );
    }
  }

  for (const variableName of requiredUrlNames) {
    const variableValue = process.env[variableName];

    if (!variableValue || variableValue.trim().length === 0) {
      throw new Error(
        `Missing ${variableName} in environment "${selectedEnvironment}"`,
      );
    }

    try {
      new URL(variableValue);
    } catch {
      throw new Error(
        `${variableName} must contain a valid URL in ` +
          `environment "${selectedEnvironment}"`,
      );
    }
  }

  if (shouldLogEnvironmentLoad) {
    process.env.PLAYWRIGHT_ENVIRONMENT_LOAD_LOGGED = "true";
  }

  return selectedEnvironment;
}
