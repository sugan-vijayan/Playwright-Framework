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
