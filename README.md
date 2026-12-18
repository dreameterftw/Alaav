# Alaav

Alaav is a free, privacy-first guide to indicative welfare-scheme eligibility and winter support.

## Local setup

- Node.js 20 or newer
- AWS CLI and AWS SAM CLI are needed for later AWS phases; neither is installed in this environment.
- Configure AWS credentials and choose a region only on your own machine. Do not commit credentials or `.env` files.
- In the AWS console, create a monthly $1 budget with an email alert. Confirm Amazon Nova Lite access and copy the exact model ID or regional inference-profile ID, then check for an Indian English or Hindi neural Polly voice before deploying.

```powershell
cd frontend
npm install
npm run dev
```

```powershell
cd backend
npm test
npm run validate
```

`backend/data/schemes.json` contains an initial national and Delhi dataset reviewed against linked official pages on 2026-12-18. Treat matches as indicative, not final eligibility decisions; several qualifying factors are not represented in the profile. Have a Hindi speaker and a scheme-domain reviewer check all text and policy details before a public launch. `npm run validate -- --strict` enforces at least 10 verified records.

Each record is either national or limited to an explicit list of states. Ranking includes national records plus records for the selected state. If there are no state-specific records for a selected state, `getCoverageNotice` returns the message that state-specific schemes are coming soon. Schemes with no profile-expressible rules remain `maybe`, not `eligible`.
