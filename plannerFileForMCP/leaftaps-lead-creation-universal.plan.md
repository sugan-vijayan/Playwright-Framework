# Universal Leaftaps Lead Creation Test Plan

## Application Overview

Universal Playwright test plan for Leaftaps lead creation at https://leaftaps.com/opentaps/control/main. The authenticated flow must start at the configured BaseURL, log in with credentials loaded from a JSON test-data file, enter CRM/SFA through the supported navigation, open Create Lead, submit a lead, and verify the persisted View Lead record. Implement with a LeadPage POM, LoginPage POM, custom fixtures extending Playwright test, global setup for multiple environments, dotenv URLs (qa.env/prod.env or equivalent), wrapper methods for navigation/fill/select/assertion, and Chromium/Firefox/WebKit projects wired through package.json scripts. Keep credentials and environment files out of source control; use unique data per run and avoid parallel fills on this legacy page because it renders multiple auxiliary forms with duplicate field names.

## Test Scenarios

### 1. Leaftaps Lead Creation - Cross-browser Smoke

**Seed:** `TestLeaf/tests/seed.spec.ts`

#### 1.1. Create a lead with required identity and verify persistence

**File:** `TestLeaf/tests/lead/create-lead.spec.ts`

**Steps:**
  1. Assume a blank run state. Load the selected environment URL from dotenv, with QA defaulting to https://leaftaps.com/opentaps/control/main; load username and password from the JSON credential fixture, not from source literals.
    - expect: The browser starts at the configured BaseURL and no secret is printed in logs.
  2. Use the custom authenticated fixture or LoginPage wrapper to fill Username and Password and submit Login.
    - expect: The authenticated landing page shows the Welcome Demo B2C CSR user state and a CRM/SFA entry point.
  3. Click CRM/SFA, then use the LeadPage wrapper to open Create Lead from the supported CRM/SFA navigation or shortcut.
    - expect: The page title is Create Lead and the lead form is visible. Direct navigation to /opentaps/control/createLeadForm is not used because it returns Unknown request; the valid route is /crmsfa/control/createLeadForm after CRM/SFA login.
  4. Sequentially fill the owning form #createLeadForm using stable IDs: companyName, firstName, lastName, primaryEmail, and primaryPhoneNumber. Generate a unique company and email with the test run identifier.
    - expect: The intended createLeadForm controls contain the expected values before submit; no values are shifted into neighboring fields.
  5. Submit the form through the LeadPage wrapper and wait for the post-submit navigation.
    - expect: The application navigates to /crmsfa/control/viewLead?partyId=<id> and does not show a required-parameter error.
  6. Assert the View Lead page contains the generated company name, first name, last name, primary email, primary phone, and Assigned status.
    - expect: All submitted values are persisted in the lead record and the lead identifier is available from the URL or page content.

### 2. Leaftaps Lead Creation - Validation and Data Integrity

**Seed:** `TestLeaf/tests/seed.spec.ts`

#### 2.1. Reject submission when a required lead field is missing

**File:** `TestLeaf/tests/lead/create-lead-validation.spec.ts`

**Steps:**
  1. Start from a fresh authenticated session and open Create Lead through CRM/SFA navigation.
    - expect: The Create Lead form is displayed.
  2. Fill companyName and lastName but leave firstName empty, then submit using the wrapper method.
    - expect: The page remains on the create form and displays a required-parameter validation error for firstName; no View Lead record is created.
  3. Fill firstName and submit again with unique valid data.
    - expect: The form succeeds and navigates to a persisted View Lead record.

#### 2.2. Create a lead with optional source and contact/address fields

**File:** `TestLeaf/tests/lead/create-lead-complete.spec.ts`

**Steps:**
  1. Start from a fresh authenticated session and open Create Lead.
    - expect: The lead form is visible with source, marketing campaign, contact, and address controls.
  2. Sequentially fill required fields plus dataSourceId, marketingCampaignId, generalAddress1, generalCity, generalStateProvinceGeoId, generalPostalCode, primaryEmail, and phone fields using wrapper methods.
    - expect: Each selected option and entered value remains in the owning form before submit.
  3. Submit and verify the resulting View Lead page and contact/address sections.
    - expect: The lead is created once and all supplied optional data is displayed or represented in the persisted record.

#### 2.3. Prevent accidental duplicate lead creation on retry

**File:** `TestLeaf/tests/lead/create-lead-duplicate-protection.spec.ts`

**Steps:**
  1. Create a lead with a unique company, email, and name, then record the returned partyId.
    - expect: Exactly one successful View Lead record is returned.
  2. Refresh the resulting page or navigate to the created record rather than resubmitting the original form; if duplicate policy is supported, attempt a second create with the same unique data as a separate controlled test.
    - expect: A refresh does not create another record; the test documents whether the application rejects, warns, or permits a duplicate and flags unexpected silent duplication.

### 3. Leaftaps Lead Creation - Configuration and Execution Contract

**Seed:** `TestLeaf/tests/seed.spec.ts`

#### 3.1. Run lead creation against each configured browser and environment

**File:** `TestLeaf/tests/lead/create-lead-matrix.spec.ts`

**Steps:**
  1. Configure qa.env and prod.env URL values, a JSON credential source, global setup authentication/bootstrap, and custom fixtures. Define Chromium, Firefox, and WebKit projects in Playwright configuration.
    - expect: Each project resolves its environment URL and credentials without hard-coded secrets; setup failures identify the environment and project.
  2. Run the smoke test from package.json scripts for the selected environment and browser matrix, using the wrapper methods and POM only from the spec.
    - expect: The same scenario runs consistently in Chromium, Firefox, and WebKit, with traces/screenshots/videos on failure and no browser-specific locator assumptions.
  3. Verify package.json exposes a cross-browser command such as test:crossbrowser that runs the configured projects, and a targeted lead command for fast feedback.
    - expect: The commands are discoverable, exit nonzero on failure, and produce the configured Playwright report.
