import { existsSync, readFileSync, writeFileSync } from "node:fs";
import type {
  Reporter,
  TestCase,
  TestError,
  TestResult,
  TestStep,
} from "@playwright/test/reporter";

const MASK = "[REDACTED]";
const MINIMUM_SECRET_LENGTH = 4;

/*
 * Removes login passwords from every Playwright report.
 *
 * Playwright names each fill step after the typed value (Fill "..."), so the
 * HTML and blob reports hold the password even when trace is off.
 *
 * This reporter MUST be first in the reporter list: reporters share the same
 * step and result objects, so the ones after it only see the masked text.
 * It does not clean trace files, which is why trace is off in CI.
 */
export default class RedactSecretsReporter implements Reporter {
  private secrets: string[] = [];

  onBegin(): void {
    this.secrets = getSecretsToMask(process.env);
  }

  onStepBegin(_test: TestCase, _result: TestResult, step: TestStep): void {
    this.maskStep(step);
  }

  onStepEnd(_test: TestCase, _result: TestResult, step: TestStep): void {
    this.maskStep(step);
  }

  onTestEnd(_test: TestCase, result: TestResult): void {
    result.errors.forEach((error) => this.maskError(error));
    if (result.error) this.maskError(result.error);

    for (const attachment of result.attachments) {
      if (!/^text\/|json/.test(attachment.contentType)) continue;

      if (attachment.body) {
        attachment.body = Buffer.from(this.mask(attachment.body.toString("utf8")));
      }
      // For example error-context.md, which can show the value of a form field.
      if (attachment.path && existsSync(attachment.path)) {
        const original = readFileSync(attachment.path, "utf8");
        const masked = this.mask(original);
        if (masked !== original) writeFileSync(attachment.path, masked, "utf8");
      }
    }
  }

  onError(error: TestError): void {
    this.maskError(error);
  }

  printsToStdio(): boolean {
    return false;
  }

  private maskStep(step: TestStep): void {
    maskTextFields(step, this.secrets);
    if (step.error) this.maskError(step.error);
  }

  private maskError(error: TestError): void {
    maskTextFields(error, this.secrets);
    if (error.cause) this.maskError(error.cause);
  }

  private mask(text: string): string {
    return maskSecrets(text, this.secrets);
  }
}

// Every *_PASSWORD login variable. Longest first, so a password that contains another is masked whole.
export function getSecretsToMask(environment: NodeJS.ProcessEnv): string[] {
  const secrets = Object.entries(environment)
    .filter(([name]) => /_LOGIN_.*PASSWORD$/.test(name))
    .map(([, value]) => value ?? "")
    .filter((value) => value.length >= MINIMUM_SECRET_LENGTH);

  return [...new Set(secrets)].sort((a, b) => b.length - a.length);
}

export function maskSecrets(text: string, secrets: string[]): string {
  return secrets.reduce((masked, secret) => masked.split(secret).join(MASK), text);
}

// Covers every text field (title, message, stack, ...) and nested plain data, such as the raw
// action arguments in step.params that the blob report stores. Parent links are class instances and are not followed.
function maskTextFields(target: object, secrets: string[], depth = 0): void {
  const fields = target as Record<string, unknown>;
  for (const [name, value] of Object.entries(fields)) {
    if (value && typeof value === "object" && (Array.isArray(value) || value.constructor === Object)) {
      if (depth < 5) maskTextFields(value, secrets, depth + 1);
      continue;
    }
    if (typeof value !== "string") continue;
    const masked = maskSecrets(value, secrets);
    if (masked !== value) fields[name] = masked;
  }
}
