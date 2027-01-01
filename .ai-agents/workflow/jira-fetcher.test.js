// The story key and field IDs below are sample data, not real Jira values.
const assert = require('node:assert/strict');
const test = require('node:test');
const { formatJiraStory } = require('./jira-fetcher');

const criteriaOf = (data) => formatJiraStory({ key: 'EXAMPLE-1', ...data }).split('## Acceptance Criteria\n')[1].split('\n\n## Raw Data')[0];

test('finds the criteria by the display name, not by the field key', () => {
  const data = {
    fields: { attachment: [], customfield_10050: 'User sees the dashboard' },
    names: { attachment: 'Attachment', customfield_10050: 'Acceptance Criteria' },
  };
  assert.equal(criteriaOf(data), 'User sees the dashboard');
});

test('does not use other fields that only contain the letters ac', () => {
  const data = {
    fields: { customfield_10001: 'Team Blue' },
    names: { customfield_10001: 'Active team' },
  };
  assert.equal(criteriaOf(data), 'Not specified');
});

test('skips an empty criteria field and uses the next one', () => {
  const data = {
    fields: { customfield_1: null, customfield_2: 'Login works' },
    names: { customfield_1: 'Acceptance Criteria', customfield_2: 'AC' },
  };
  assert.equal(criteriaOf(data), 'Login works');
});

test('reads criteria written in the Jira document format', () => {
  const data = {
    fields: { customfield_10050: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Error is shown' }] }] } },
    names: { customfield_10050: 'Acceptance criteria' },
  };
  assert.equal(criteriaOf(data), 'Error is shown');
});

test('says Not specified when the story has no criteria field', () => {
  assert.equal(criteriaOf({ fields: { summary: 'Sample' } }), 'Not specified');
});
