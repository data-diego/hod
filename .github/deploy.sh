#!/usr/bin/env bash
set -euo pipefail

if [[ -z "${CONVEX_DEPLOY_KEY:-}" ]]; then
  echo "::error::The CONVEX_DEPLOY_KEY secret is missing. See Deployment in README.md."
  exit 1
fi
# why: a preview or project key would make the CLI create a new, empty deployment.
if [[ "$CONVEX_DEPLOY_KEY" != "$EXPECTED_DEPLOYMENT|"?* ]]; then
  echo "::error::CONVEX_DEPLOY_KEY isn't a deploy key of $EXPECTED_DEPLOYMENT, the deployment with the data. Nothing was deployed."
  exit 1
fi

pnpm exec convex deploy --typecheck enable --codegen disable
