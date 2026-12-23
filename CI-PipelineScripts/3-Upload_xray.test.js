const assert = require('node:assert/strict');
const test = require('node:test');
const { addXrayTestKeys } = require('./3-Upload_xray');

const mappings = {
  'PTR-30': {
    '1.3': 'PTR-87',
  },
};

test('maps story and scenario title to the real Xray Test key', () => {
  const junitXml =
    '<testsuite><testcase name="PTR-30 My Leave › PTR-30 [Scenario 1.3] - Navigate"></testcase></testsuite>';

  const mappedXml = addXrayTestKeys(junitXml, 'PTR', mappings);

  assert.match(mappedXml, /<property name="test_key" value="PTR-87"\/>/);
  assert.doesNotMatch(mappedXml, /<property name="test_key" value="PTR-30"\/>/);
});

test('rejects a scenario without a mapped Xray Test key', () => {
  const junitXml =
    '<testsuite><testcase name="PTR-30 [Scenario 2.2] - Verify filters"></testcase></testsuite>';

  assert.throws(
    () => addXrayTestKeys(junitXml, 'PTR', mappings),
    /No valid Xray Test key is mapped for PTR-30 \/ Scenario 2\.2/,
  );
});

test('preserves legacy titles that contain an Xray Test key', () => {
  const junitXml =
    '<testsuite><testcase name="PTR-30 Login › PTR-87 - Verify filters"></testcase></testsuite>';

  const mappedXml = addXrayTestKeys(junitXml, 'PTR', mappings);

  assert.match(mappedXml, /<property name="test_key" value="PTR-87"\/>/);
});

test('rejects titles without a scenario mapping or legacy test key', () => {
  const junitXml =
    '<testsuite><testcase name="Verify filters"></testcase></testsuite>';

  assert.throws(
    () => addXrayTestKeys(junitXml, 'PTR', mappings),
    /no Xray mapping or legacy test key/,
  );
});

test('rejects a JUnit test_key property that conflicts with the mapping', () => {
  const junitXml =
    '<testsuite><testcase name="PTR-30 [Scenario 1.3] - Navigate"><properties><property name="test_key" value="PTR-88"/></properties></testcase></testsuite>';

  assert.throws(
    () => addXrayTestKeys(junitXml, 'PTR', mappings),
    /mapping has PTR-87, property has PTR-88/,
  );
});
