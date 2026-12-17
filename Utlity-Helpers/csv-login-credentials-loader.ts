import { readFileSync } from "node:fs";
import * as path from "node:path";
import { parse } from "csv-parse/sync";

export interface CsvLoginCredentials {
  id: string;
  username: string;
  password: string;
}

const csvPath = path.resolve(__dirname, "../TestData/login-credentials.csv");

export const csvLoginCredentials = parse<CsvLoginCredentials>(
  readFileSync(csvPath),
  {
    columns: true,
    skip_empty_lines: true,
    trim: true,
  },
);

if (csvLoginCredentials.length === 0) {
  throw new Error(`No login credentials found in CSV file: ${csvPath}`);
}
