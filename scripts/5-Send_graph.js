// Sends test-results/email.html (built by 1-Report_mail.js) through Microsoft Graph.
const fs = require('node:fs/promises');
const path = require('node:path');

async function main() {
  const required = [
    'M365_TENANT_ID',
    'M365_CLIENT_ID',
    'M365_CLIENT_SECRET',
    'REPORT_FROM_EMAIL',
    'REPORT_TO_EMAIL',
  ];
  const missing = required.filter((name) => !process.env[name]);
  if (missing.length) {
    throw new Error(`Missing required configuration: ${missing.join(', ')}`);
  }

  const html = await fs.readFile(path.join(process.cwd(), 'test-results', 'email.html'), 'utf8');

  const tokenResponse = await fetch(
    `https://login.microsoftonline.com/${encodeURIComponent(process.env.M365_TENANT_ID)}/oauth2/v2.0/token`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: process.env.M365_CLIENT_ID,
        client_secret: process.env.M365_CLIENT_SECRET,
        scope: 'https://graph.microsoft.com/.default',
        grant_type: 'client_credentials',
      }),
    },
  );
  if (!tokenResponse.ok) {
    throw new Error(`Token request failed with HTTP ${tokenResponse.status}: ${await tokenResponse.text()}`);
  }
  const { access_token: accessToken } = await tokenResponse.json();
  if (!accessToken) throw new Error('Token response did not contain an access token.');

  const recipients = process.env.REPORT_TO_EMAIL.split(/[;,]/)
    .map((address) => address.trim())
    .filter(Boolean)
    .map((address) => ({ emailAddress: { address } }));
  if (!recipients.length) throw new Error('REPORT_TO_EMAIL has no valid addresses.');

  const subject = `[${process.env.OVERALL || 'UNKNOWN'}] Playwright results - ${process.env.test_env || 'unknown'} - run #${process.env.GITHUB_RUN_NUMBER || '?'}`;

  const mailResponse = await fetch(
    `https://graph.microsoft.com/v1.0/users/${encodeURIComponent(process.env.REPORT_FROM_EMAIL)}/sendMail`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: { subject, body: { contentType: 'HTML', content: html }, toRecipients: recipients },
        saveToSentItems: false,
      }),
    },
  );
  if (!mailResponse.ok) {
    throw new Error(`sendMail failed with HTTP ${mailResponse.status}: ${await mailResponse.text()}`);
  }
  console.log(`Report email sent: ${subject}`);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});