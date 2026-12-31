// Keys in this file (PTR-1 story, PTR-7, PTR-45, PTR-88) are sample test data, not real Xray Tests. PTR is kept because the upload script checks the project.
const assert = require('node:assert/strict');
const test = require('node:test');
const { addXrayTestKeys, getTestTitle, parseXrayTitleKey, removeUnlinkedTests } = require('./3-Upload_xray');

test('uses only the test title, not the describe block', () => {
  assert.equal(getTestTitle('PTR-1 My Leave › PTR-45 - should show the dashboard'), 'PTR-45 - should show the dashboard');
  assert.equal(getTestTitle('Verify filters'), 'Verify filters');
});

test('reads the Xray key at the start of a renamed title', () => {
  assert.equal(
    parseXrayTitleKey('PTR-45 - should show the dashboard when a valid user logs in', 'PTR', 'PTR-1'),
    'PTR-45',
  );
});

test('keeps legacy literal keys such as PTR-7 - working', () => {
  assert.equal(parseXrayTitleKey('PTR-7 - logs in successfully', 'PTR', 'PTR-1'), 'PTR-7');
});

test('rejects a title that still carries the scenario tag', () => {
  assert.throws(
    () => parseXrayTitleKey('PTR-1 [Scenario 1.1] - should show the dashboard', 'PTR', 'PTR-1'),
    /not renamed to its Xray key yet/,
  );
});

test('rejects a title whose key is the story key', () => {
  assert.throws(
    () => parseXrayTitleKey('PTR-1 - should show the dashboard', 'PTR', 'PTR-1'),
    /is the story key/,
  );
});

test('rejects a title with no Xray key at its start', () => {
  assert.throws(
    () => parseXrayTitleKey('Verify filters', 'PTR', 'PTR-1'),
    /does not start with an Xray Test key/,
  );
});

test('maps a renamed JUnit testcase to its key and injects test_key', () => {
  const junitXml =
    '<testsuite><testcase name="PTR-1 My Leave › PTR-45 - should show the dashboard when a valid user logs in"></testcase></testsuite>';

  const mappedXml = addXrayTestKeys(junitXml, 'PTR', 'PTR-1');

  assert.match(mappedXml, /<property name="test_key" value="PTR-45"\/>/);
});

test('rejects the whole run when one testcase is not renamed', () => {
  const junitXml =
    '<testsuite>' +
    '<testcase name="PTR-1 My Leave › PTR-45 - should show the dashboard"></testcase>' +
    '<testcase name="PTR-1 My Leave › PTR-1 [Scenario 1.2] - should open the list"></testcase>' +
    '</testsuite>';

  assert.throws(() => addXrayTestKeys(junitXml, 'PTR', 'PTR-1'), /not renamed to its Xray key yet/);
});

test('rejects two testcases that share one Xray key', () => {
  const junitXml =
    '<testsuite>' +
    '<testcase name="PTR-1 My Leave › PTR-45 - should show the dashboard"></testcase>' +
    '<testcase name="PTR-1 My Leave › PTR-45 - should open the list"></testcase>' +
    '</testsuite>';

  assert.throws(() => addXrayTestKeys(junitXml, 'PTR', 'PTR-1'), /Duplicate Xray Test key/);
});

test('rejects a JUnit test_key property that conflicts with the title', () => {
  const junitXml =
    '<testsuite><testcase name="PTR-1 My Leave › PTR-45 - should show the dashboard"><properties><property name="test_key" value="PTR-88"/></properties></testcase></testsuite>';

  assert.throws(() => addXrayTestKeys(junitXml, 'PTR', 'PTR-1'), /title has PTR-45, property has PTR-88/);
});

test('skips the story-key guard when no story key is given', () => {
  const junitXml =
    '<testsuite><testcase name="PTR-1 - should show the dashboard"></testcase></testsuite>';

  const mappedXml = addXrayTestKeys(junitXml, 'PTR', '');

  assert.match(mappedXml, /<property name="test_key" value="PTR-1"\/>/);
});

const UNLINKED = '<properties><property name="xray" value="none"></property></properties>';

test('leaves out only the tests marked xray: none, and names them', () => {
  const junitXml =
    '<testsuite>' +
    '<testcase name="Login › PTR-45 - should log in"></testcase>' +
    `<testcase name="Dashboard › opens the dashboard">${UNLINKED}</testcase>` +
    '</testsuite>';

  const { linkedXml, skippedTitles } = removeUnlinkedTests(junitXml, 'PTR');

  assert.deepEqual(skippedTitles, ['opens the dashboard']);
  assert.match(addXrayTestKeys(linkedXml, 'PTR', ''), /value="PTR-45"/);
  assert.doesNotMatch(linkedXml, /opens the dashboard/);
});

test('still rejects a test without a key when it is not marked', () => {
  const junitXml =
    '<testsuite><testcase name="PTR-45 - should log in"/><testcase name="forgotten test"></testcase></testsuite>';

  const { linkedXml, skippedTitles } = removeUnlinkedTests(junitXml, 'PTR');

  assert.deepEqual(skippedTitles, []);
  assert.throws(() => addXrayTestKeys(linkedXml, 'PTR', ''), /does not start with an Xray Test key/);
});

test('rejects a test that has a key and is also marked xray: none', () => {
  assert.throws(
    () => removeUnlinkedTests(`<testcase name="PTR-45 - should log in">${UNLINKED}</testcase>`, 'PTR'),
    /also marked xray: none/,
  );
});
