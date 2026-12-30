# API classes

One class for each API, the same idea as `pages/` for the screens. The class sends the request; the spec checks the answer.

- File name: `<feature>Api.ts`, for example `leaveApi.ts`.
- Used by: `tests/api-<feature>.spec.ts`.
- Addresses come from `Utlity-Helpers/env.ts`. Never write a full URL, password or token here.
