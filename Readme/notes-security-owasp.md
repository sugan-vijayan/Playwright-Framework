# Security Testing Basics for QA (OWASP)

> **In VS Code:** `Ctrl + Shift + V` shows this file with proper tables. `Ctrl + K`, then `V` shows it side by side with the file. `Alt + Z` turns line wrapping on or off.

OWASP is a non-profit group that publishes free security guides. Its **Top 10** is a list of the most common risks in web applications. This page uses the 2025 list, from [top10.owasp.org](https://top10.owasp.org/2025).

A QA does the basic checks below as part of normal testing. Deep attacks (penetration testing) are done by a security team.

> **Rule number one:** test only applications you have permission to test. Do not run scans or attacks on the public OrangeHRM demo site. Practise on Juice Shop, on your own computer (see below).

## The 10 risks, each with a simple example

| No. | Risk | Example of the problem | What a QA checks |
|---|---|---|---|
| 1 | Broken Access Control | You change `/orders/101` to `/orders/102` and see another person's order | It is refused |
| 2 | Security Misconfiguration | The login `admin` / `admin` still works, or an error page shows server details | Default logins are off, and error pages are simple |
| 3 | Software Supply Chain Failures | The project uses an old package with a known security problem | `npm audit` shows no serious problem |
| 4 | Cryptographic Failures | The site opens with `http://`, or the password is visible in the URL | HTTPS only, and no private data in a URL or log |
| 5 | Injection | You type `<script>alert(1)</script>` as a name and a pop-up appears | The text is rejected, or shown as plain text |
| 6 | Insecure Design | A 10% coupon can be used 20 times | Business limits are checked |
| 7 | Authentication Failures | After logout, the Back button still shows private data | The session has really ended |
| 8 | Software or Data Integrity Failures | You change the price from 100 to 1 in the request and the order is accepted | The server checks the value again |
| 9 | Security Logging and Alerting Failures | 500 wrong logins happen and nobody notices | Failed logins are recorded, without the passwords |
| 10 | Mishandling of Exceptional Conditions | The payment service fails, but the order is marked as paid | The app stops safely and shows a clear message |

For API testing, OWASP has a separate list: the API Security Top 10.

## What this framework already checks

| Test | What it proves | Risk |
|---|---|---|
| `PTR-53` | A logged-out visitor cannot open My Leave | 1 |
| `PTR-9`, `PTR-10`, `PTR-11` | Wrong logins are rejected | 7 |
| `PTR-15` | The password is masked on the screen | Good practice, not a Top 10 item by itself |

The framework also keeps passwords outside the code and masks them in reports.

## Example in Playwright

This is only an example of the idea. It is not a test in this project.

```ts
/*
 * Steps:
 *   1. Enter a script as the name and save.
 * Expected: The text is shown as plain text, and the script does not run.
 */
test("should show a script as plain text when it is entered as a name", async ({ page }) => {
  let scriptRan = false;
  page.on("dialog", async (dialog) => { scriptRan = true; await dialog.dismiss(); });

  await page.getByLabel("Name").fill("<script>alert(1)</script>");
  await page.getByRole("button", { name: "Save" }).click();

  await expect(page.getByText("<script>alert(1)</script>")).toBeVisible();
  expect(scriptRan).toBe(false);
});
```

## Where to practise

OWASP Juice Shop is a shop with security mistakes on purpose, made for learning. With Docker running:

```powershell
docker run --rm -p 127.0.0.1:3000:3000 bkimminich/juice-shop
```

Then open `http://localhost:3000`. Press `Ctrl + C` in the terminal to stop it.

## Tools to know

| Tool | Use |
|---|---|
| `npm audit` | Finds known problems in the packages of this project |
| OWASP ZAP | Free scanner for web applications. Learn it on Juice Shop first |
| Burp Suite | Reads and changes requests; used a lot by security testers |

## Interview answer

> "I know the OWASP Top 10 and use it as a checklist for basic security checks in functional testing: access by role, session after logout, input validation, and private data in URLs, logs and API answers. Deep penetration testing is done by the security team."

Say only what you have really done. For the rest, say "I am familiar with it".
