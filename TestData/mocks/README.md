# Mock answers

JSON answers that replace the real API in the mocked tests.

- File name: `<feature>-<case>.json`, for example `leave-empty.json` and `leave-many.json`.
- Used by: `tests/mock-<feature>.spec.ts`.
- Copy the structure from the real API answer, and use made-up names and values only.
- When the real API changes, update these files too.

`leave-many.json` is still `{}`. Fill it from a real answer when the Admin user has two or more leave records, then replace the names.
