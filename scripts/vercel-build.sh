#!/usr/bin/env bash
set -eu

case "${VERCEL_ENV:-}" in
  preview|development|production) ;;
  *) printf '%s\n' 'Build refused: VERCEL_ENV must be preview, development, or production.' >&2; exit 1 ;;
esac

# Check browser/server mode before compilation or any migration.
node scripts/verify-stripe-mode.mjs

if [ "${VERIFY_AI_RATE_LIMIT:-}" = "1" ]; then
  node --conditions=react-server scripts/verify-ai-rate-limit.mjs
fi

case "${VERCEL_ENV:-}" in
  preview|development)
    # Compile without the migration step in the production package build script.
    exec ./node_modules/.bin/next build
    ;;
  production)
    node scripts/verify-access-notes-key.mjs
    node scripts/verify-database-release.mjs
    if [ "${VERIFY_STRIPE_BETA_RELEASE:-}" = "1" ]; then
      node scripts/verify-stripe-beta-release.mjs
    fi
    if [ "${VERIFY_PRIVATE_VISIT_STORAGE:-}" = "1" ]; then
      node --conditions=react-server scripts/verify-visit-photo-storage.mjs
    fi
    npm run build
    node scripts/verify-database-release.mjs --postflight
    # Recheck the applied history/catalog before publishing the built app.
    if [ "${VERIFY_STRIPE_BETA_RELEASE:-}" = "1" ]; then
      node scripts/verify-stripe-beta-release.mjs
    fi
    ;;
  *)
    printf '%s\n' 'Build refused: VERCEL_ENV must be preview, development, or production.' >&2
    exit 1
    ;;
esac
