const { spawnSync } = require('node:child_process');
const readline = require('node:readline/promises');
const users = require('../TestData/multi-user-credentials.json');

function resolveSelectedUsers(selection) {
  const tokens = selection.split(',').map((token) => token.trim()).filter(Boolean);
  if (tokens.length === 0) {
    throw new Error('Enter at least one user ID or JSON row number.');
  }

  const selectedUsers = tokens.map((token) => {
    if (/^\d+$/.test(token)) {
      const position = Number(token);
      if (position < 1 || position > users.length) {
        throw new Error(`User number ${position} is outside the available range 1-${users.length}.`);
      }
      return users[position - 1];
    }

    const user = users.find((candidate) => candidate.id === token);
    if (!user) {
      throw new Error(`Unknown user ID "${token}".`);
    }
    return user;
  });

  const ids = selectedUsers.map((user) => user.id);
  if (new Set(ids).size !== ids.length) {
    throw new Error('The same user cannot be selected more than once.');
  }

  return selectedUsers;
}

async function promptForScenario() {
  const terminal = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  const answers = terminal[Symbol.asyncIterator]();
  const ask = async (prompt) => {
    process.stdout.write(prompt);
    const answer = await answers.next();
    if (answer.done) {
      throw new Error('Terminal input ended before the selection was complete.');
    }
    return answer.value.trim();
  };

  try {
    console.log('Choose a multi-user scenario:');
    console.log('1. SCE1 - run the individual login test for every user');
    console.log('2. SCE2 - run individual login tests for selected users');

    const scenario = await ask('Enter 1 or 2: ');
    if (scenario === '1') {
      return { testFile: 'MultiUserLogin.spec.ts' };
    }
    if (scenario !== '2') {
      throw new Error('Choose scenario 1 or 2.');
    }

    console.log('\nAvailable users:');
    users.forEach((user, index) => {
      console.log(`${index + 1}. ${user.id} (${user.role})`);
    });
    const selection = await ask(
      '\nEnter comma-separated user IDs or row numbers (for example: admin,admin2 or 1,2): ',
    );
    const selectedUsers = resolveSelectedUsers(selection);
    console.log(`\nSelected users: ${selectedUsers.map((user) => user.id).join(', ')}`);
    return {
      testFile: 'MultiUserWorkflow.spec.ts',
      workflowUsers: selectedUsers.map((user) => user.id).join(','),
    };
  } finally {
    terminal.close();
  }
}

async function run() {
  const { testFile, workflowUsers } = await promptForScenario();
  const cliPath = require.resolve('@playwright/test/cli');
  const environment = {
    ...process.env,
    test_env: process.env.test_env || 'qaGe2',
  };
  if (workflowUsers) {
    environment.WORKFLOW_USERS = workflowUsers;
  }

  const result = spawnSync(
    process.execPath,
    [cliPath, 'test', testFile, '--project=chromium'],
    { env: environment, stdio: 'inherit' },
  );
  if (result.error) {
    throw result.error;
  }
  process.exitCode = result.status === null ? 1 : result.status;
}

if (require.main === module) {
  run().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

module.exports = { resolveSelectedUsers };
