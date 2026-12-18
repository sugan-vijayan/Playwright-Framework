/*
Purpose:
- Load CSV test data, validate it, and return typed records.

Usage:
- Each spec calls loadLoginCredentialsCsv() or loadAdminUserSearchCsv() at
  the top level, before the loop registers a test for each returned row.
- Example: const loginCredentials = loadLoginCredentialsCsv();
- loadLoginCredentialsCsv() and loadAdminUserSearchCsv() validate their CSV
  files and return ready-to-use records. Playwright may evaluate the spec
  separately in multiple workers, so loading can happen per worker.
*/
import { readFileSync } from "node:fs";
import * as path from "node:path";
import { parse } from "csv-parse/sync";

export interface CsvLoginCredentials {
  id: string;
  usernameEnvironmentVariable: string;
  passwordEnvironmentVariable: string;
}

export interface AdminUserSearchData {
  id: string;
  userRole: string;
  employeeName: string;
  employeeOption: string;
}

// Represents one raw CSV record: column names are keys and cell values are strings.
// Example: { id: "TC001", username: "Admin", password: "..." }
type CsvDataRow = Record<string, string>;

// Describes a function that converts one raw row into its validated data shape.
// ParsedData is CsvLoginCredentials for login rows or AdminUserSearchData for search rows.
type CsvDataRowMapper<ParsedData> = (
  row: CsvDataRow,
  recordNumber: number,
  csvPath: string,
) => ParsedData;

/* 
- loadCsvData:
  Internal function called by loadLoginCredentialsCsv() and
  loadAdminUserSearchCsv(). loadCsvData() reads and parses the file, checks
  required column names and data values, then maps each row into the requested
  TypeScript data shape. Both exported loaders use loadCsvData() to avoid
  duplicating file reading and validation.
  Example: login test-case data requires the "id" header. If it is renamed,
  loadCsvData() throws a missing-column error before tests are added.
  */

// Reads a CSV, confirms its columns, validates each row, then maps rows to typed data.
function loadCsvData<ValidatedData>(fileName: string,description: string, requiredColumns: string[],mapRow: CsvDataRowMapper<ValidatedData>): ValidatedData[] {
  const csvPath = path.resolve(__dirname, "../TestData", fileName);
  const csvContents = readFileSync(csvPath);
  const csvRows = parse<CsvDataRow>(csvContents, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
  });

  // Stop immediately when the file has a header but no data records.
  if (csvRows.length === 0) {
    throw new Error(`No ${description} found in CSV file: ${csvPath}`);
  }

  // Compare required column names with the headers parsed from the first record.
  const firstRow = csvRows[0];
  if (!firstRow) {
    throw new Error(`Unable to read CSV headers from file: ${csvPath}`);
  }

  const availableColumns = Object.keys(firstRow);
  for (const requiredColumn of requiredColumns) {
    if (!availableColumns.includes(requiredColumn)) {
      throw new Error(
        `CSV file is missing required column "${requiredColumn}": ${csvPath}`,
      );
    }
  }

  // Validate and convert each raw CSV record into its specific typed data shape.
  const validatedRows: ValidatedData[] = [];
  for (let index = 0; index < csvRows.length; index += 1) {
    const row = csvRows[index];
    if (!row) {
      throw new Error(
        `Unable to read data row ${index + 1} from CSV file: ${csvPath}`,
      );
    }

    const recordNumber = index + 1;
    const validatedRow = mapRow(row, recordNumber, csvPath);
    validatedRows.push(validatedRow);
  }

  return validatedRows;
}


/* 
- getRequiredValue:
  Checks that a required column has a non-empty value in a row.
  getRequiredValue() reports the column, data row, and file so a malformed
  CSV can be corrected quickly.
  Example: a row with an empty password produces an error identifying the
  password column and the row that needs fixing.
   */
// Returns a non-empty CSV field or reports the data row and file that need correction.
function getRequiredValue(row: CsvDataRow,columnName: string,recordNumber: number,csvPath: string): string {
  const value = row[columnName];
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(
      `CSV data row ${recordNumber} has an empty "${columnName}" value: ${csvPath}`,
    );
  }

  return value.trim();
}
/*
- loadLoginCredentialsCsv:
  Loads login-credentials.csv and returns CsvLoginCredentials records.
  Example: const loginCredentials = loadLoginCredentialsCsv();
  Use the returned records to create one login test per CSV row. The CSV
  contains test-case IDs only; usernames and passwords come from environment
  variables through the validCredentials fixture.
*/
// Loads login test-case IDs without reading credentials from the CSV file.
export function loadLoginCredentialsCsv(): CsvLoginCredentials[] {
  const loginCredentials = loadCsvData<CsvLoginCredentials>(
    "login-credentials.csv",
    "login credentials",
    ["id", "usernameEnvironmentVariable", "passwordEnvironmentVariable"],
    (row, recordNumber, csvPath) => {
      const loginCredential: CsvLoginCredentials = {
        id: getRequiredValue(row, "id", recordNumber, csvPath),
        usernameEnvironmentVariable: getRequiredValue(
          row,
          "usernameEnvironmentVariable",
          recordNumber,
          csvPath,
        ),
        passwordEnvironmentVariable: getRequiredValue(
          row,
          "passwordEnvironmentVariable",
          recordNumber,
          csvPath,
        ),
      };

      return loginCredential;
    },
  );

  return loginCredentials;
}

/* 
- loadAdminUserSearchCsv:
  Loads admin-user-search.csv and returns AdminUserSearchData records.
  Example: const searchCases = loadAdminUserSearchCsv();
  Use the returned records to create one Admin search test per CSV row.
   */
// Loads Admin search CSV records and maps the required fields to the search data interface.
export function loadAdminUserSearchCsv(): AdminUserSearchData[] {
  const adminUserSearchData = loadCsvData<AdminUserSearchData>(
    "admin-user-search.csv",
    "Admin user search data",
    ["id", "userRole", "employeeName", "employeeOption"],
    (row, recordNumber, csvPath) => {
      const searchData: AdminUserSearchData = {
        id: getRequiredValue(row, "id", recordNumber, csvPath),
        userRole: getRequiredValue(row, "userRole", recordNumber, csvPath),
        employeeName: getRequiredValue(
          row,
          "employeeName",
          recordNumber,
          csvPath,
        ),
        employeeOption: getRequiredValue(
          row,
          "employeeOption",
          recordNumber,
          csvPath,
        ),
      };

      return searchData;
    },
  );

  return adminUserSearchData;
}

/*
Plain-English guide to csv-data-loader.ts:

- Overall purpose:
  - csv-data-loader.ts reads CSV test data, checks that the data is usable,
    and returns records in a clear TypeScript shape.
  - A spec calls loadLoginCredentialsCsv() or loadAdminUserSearchCsv() and
    uses the returned records to register one test for each CSV row.

- CsvLoginCredentials interface:
  - Describes one login CSV test-case record. The record contains a test ID
    and the environment-variable names used to obtain its credentials.
  - The CSV stores the variable names, not the secret values. For example,
    LOGIN_ADMIN_USERNAME identifies the variable that holds the username.

- AdminUserSearchData interface:
  - Describes the fields that one Admin user-search test record must have:
    id, userRole, employeeName, and employeeOption.
  - loadAdminUserSearchCsv() returns AdminUserSearchData records so a spec can
    access these fields consistently and TypeScript can check their names.

- CsvDataRow type:
  - Represents one row as it was read from the CSV, before it is converted
    into a login or Admin search record.
  - Record<string, string> means that each column name is a string key and
    each cell value is a string.
  - For example, a CSV row with id, username, and password columns becomes
    { id: "TC001", username: "Admin", password: "..." }.

- CsvDataRowMapper<ParsedData> type:
  - Describes a function that receives a raw CSV row, its data-row number,
    and the CSV file path, then returns one converted record.
  - ParsedData is the type of record to return. The login loader uses
    CsvLoginCredentials; the Admin search loader uses AdminUserSearchData.
  - The row number and path let getRequiredValue create an error that points
    to the specific CSV row and file when a required value is missing.

- loadCsvData<ValidatedData> function:
  - loadCsvData() performs the CSV work needed by both
    loadLoginCredentialsCsv() and loadAdminUserSearchCsv(). Using
    loadCsvData() avoids repeating file-reading and validation steps.
  - loadCsvData() builds the CSV path, reads the file, and parses the header
    row into object keys. The parser trims cell whitespace and skips empty lines.
  - loadCsvData() checks that the CSV contains at least one data row and that
    every required column is present.
  - loadCsvData() passes each row to the mapRow callback. The mapRow callback
    checks and converts the row into the requested ValidatedData shape.
  - loadCsvData() returns an array of converted records.
    loadLoginCredentialsCsv() receives CsvLoginCredentials[] and
    loadAdminUserSearchCsv() receives AdminUserSearchData[].
  - The ValidatedData generic lets loadCsvData() return different record
    shapes while preserving TypeScript type information.

- getRequiredValue function:
  - getRequiredValue() reads one named field from a raw row and checks that
    the field contains a non-empty string after trimming whitespace.
  - If the value is missing or blank, getRequiredValue() throws an error
    containing the column name, data-row number, and CSV path.
  - For example, getRequiredValue() reports a blank password as a CSV data
    error instead of allowing an undefined or empty value to reach a login test.

- loadLoginCredentialsCsv function:
  - loadLoginCredentialsCsv() calls loadCsvData() to read
    login-credentials.csv and require the test ID and credential-variable columns.
  - The mapRow callback passed by loadLoginCredentialsCsv() calls
    getRequiredValue() to read those columns and creates a CsvLoginCredentials.
  - loadLoginCredentialsCsv() returns the case data. A spec uses the environment
    variable names in each record to retrieve credentials without storing
    username or password values in the CSV.

- loadAdminUserSearchCsv function:
  - loadAdminUserSearchCsv() calls loadCsvData() to read
    admin-user-search.csv and require the id, userRole, employeeName, and
    employeeOption columns.
  - The mapRow callback passed by loadAdminUserSearchCsv() calls
    getRequiredValue() for each field and creates an AdminUserSearchData record.
  - loadAdminUserSearchCsv() returns all validated Admin search records so
    a spec can register a test for each record.

- Data flow example:
  - A spec calls loadLoginCredentialsCsv().
  - loadLoginCredentialsCsv() gives the login file name, required columns,
    and a mapper to loadCsvData().
  - loadCsvData() reads and parses the CSV, checks the required headers,
    and sends each row to the mapper.
  - The mapRow callback passed by loadLoginCredentialsCsv() uses
    getRequiredValue() to read each test ID and credential-variable name.
  - loadLoginCredentialsCsv() returns the case records. The spec registers one
    test per record and resolves credentials from the environment variables
    named in that record.
*/

