# Test runner image for the OrangeHRM Playwright suite.
# Base image version is pinned to the Playwright version in package.json (@playwright/test 1.66.0).
# Browsers and OS libraries come from the base image, so nothing is installed on the host.
FROM mcr.microsoft.com/playwright:v1.66.0-noble

WORKDIR /app

# Install dependencies first so this layer is cached when only test code changes.
COPY package.json package-lock.json ./
RUN npm ci

# Copy the project. Secrets (.env.local) and local-only folders are excluded by .dockerignore.
COPY . .

# Runs the full suite, or a tag subset when TEST_TAG is set (e.g. @smoke).
# TEST_TAG empty or "all" means no tag filter.
CMD ["sh", "-c", "if [ -n \"$TEST_TAG\" ] && [ \"$TEST_TAG\" != all ]; then set -- --grep=\"$TEST_TAG\"; else set --; fi; exec npx playwright test \"$@\""]

# =============================================================================
# FOR FUTURE USE (off, not tested yet): run the tests as a normal user, not as admin
# =============================================================================
# A container is like a small Linux computer, and Linux has users, like Windows does.
#   root        = the admin user, who can do anything. The tests run as this user today.
#   pwuser      = a normal user with fewer rights. The Playwright base image already includes it.
#   chown       = "change owner": says which user owns a file or folder.
#   USER pwuser = from this line on, run everything as pwuser.
#
# When to use it: when the browser opens websites you do not trust, or company rules do not allow root.
# How to use it: replace the lines from WORKDIR to "COPY . ." above with the lines below. Keep CMD.
#
# WORKDIR /app
# # Give the /app folder to pwuser (first name = user, second name = group).
# RUN chown pwuser:pwuser /app
# # Stop being admin, become pwuser.
# USER pwuser
# # Same copy as today. --chown is needed because COPY makes root the owner by default,
# # and then pwuser could not write in those folders.
# COPY --chown=pwuser:pwuser package.json package-lock.json ./
# RUN npm ci
# COPY --chown=pwuser:pwuser . .
#
# On Linux, docker-reports/ on your machine must also be writable for pwuser, or the reports are not saved.
