import * as path from "node:path";

export function getAuthStorageStatePath(environmentName: string): string {
  return path.resolve(
    __dirname,
    "StorageStateAuth",
    `orangehrm-auth-${environmentName}.json`,
  );
}
