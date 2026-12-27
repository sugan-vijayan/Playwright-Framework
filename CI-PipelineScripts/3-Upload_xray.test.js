const assert = require('node:assert/strict');
const test = require('node:test');
const { addXrayTestKeys, getTestTitle, parseXrayTitleKey } = require('./3-Upload_xray');

test('uses only the test title, not the describe block', () => {
  assert.equal(getTestTitle('PTR-30 My Leave › PTR-45 - should show the dashboard'), 'PTR-45 - should show the dashboard');
  assert.equal(getTestTitle('Verify filters'), 'Verify filters');
});

test('reads the Xray key at the start of a renamed title', () => {
  assert.equal(
    parseXrayTitleKey('PTR-45 - should show the dashboard when a valid user logs in', 'PTR', 'PTR-30'),
    'PTR-45',
  );
});

test('keeps legacy literal keys such as PTR-7 - working', () => {
  assert.equal(parseXrayTitleKey('PTR-7 - logs in successfully', 'PTR', 'PTR-30'), 'PTR-7');
});

test('rejects a title that still carries the scenario tag', () => {
  assert.throws(
    () => parseXrayTitleKey('PTR-30 [Scenario 1.1] - should show the dashboard', 'PTR', 'PTR-30'),
    /not renamed to its Xray key yet/,
  );
});

test('rejects a title whose key is the story key', () => {
  assert.throws(
    () => parseXrayTitleKey('PTR-30 - should show the dashboard', 'PTR', 'PTR-30'),
    /is the story key/,
  );
});

test('rejects a title with no Xray key at its start', () => {
  assert.throws(
    () => parseXrayTitleKey('Verify filters', 'PTR', 'PTR-30'),
    /does not start with an Xray Test key/,
  );
});

test('maps a renamed JUnit testcase to its key and injects test_key', () => {
  const junitXml =
    '<testsuite><testcase name="PTR-30 My Leave › PTR-45 - should show the dashboard when a valid user logs in"></testcase></testsuite>';

  const mappedXml = addXrayTestKeys(junitXml, 'PTR', 'PTR-30');

  assert.match(mappedXml, /<property name="test_key" value="PTR-45"\/>/);
});

test('rejects the whole run when one testcase is not renamed', () => {
  const junitXml =
    '<testsuite>' +
    '<testcase name="PTR-30 My Leave › PTR-45 - should show the dashboard"></testcase>' +
    '<testcase name="PTR-30 My Leave › PTR-30 [Scenario 1.2] - should open the list"></testcase>' +
    '</testsuite>';

  assert.throws(() => addXrayTestKeys(junitXml, 'PTR', 'PTR-30'), /not renamed to its Xray key yet/);
});

test('rejects two testcases that share one Xray key', () => {
  const junitXml =
    '<testsuite>' +
    '<testcase name="PTR-30 My Leave › PTR-45 - should show the dashboard"></testcase>' +
    '<testcase name="PTR-30 My Leave › PTR-45 - should open the list"></testcase>' +
    '</testsuite>';

  assert.throws(() => addXrayTestKeys(junitXml, 'PTR', 'PTR-30'), /Duplicate Xray Test key/);
});

test('rejects a JUnit test_key property that conflicts with the title', () => {
  const junitXml =
    '<testsuite><testcase name="PTR-30 My Leave › PTR-45 - should show the dashboard"><properties><property name="test_key" value="PTR-88"/></properties></testcase></testsuite>';

  assert.throws(() => addXrayTestKeys(junitXml, 'PTR', 'PTR-30'), /title has PTR-45, property has PTR-88/);
});

test('skips the story-key guard when no story key is given', () => {
  const junitXml =
    '<testsuite><testcase name="PTR-30 - should show the dashboard"></testcase></testsuite>';

  const mappedXml = addXrayTestKeys(junitXml, 'PTR', '');

  assert.match(mappedXml, /<property name="test_key" value="PTR-30"\/>/);
});
