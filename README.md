# Alaav

Alaav is a free, privacy-first guide to indicative welfare-scheme eligibility and winter support.

## Local setup

- Node.js 20 or newer
- AWS CLI v2 and AWS SAM CLI are required to deploy. Install both using their official AWS installers.
- Use IAM Identity Center where available, or a least-privilege IAM principal with MFA; never use root access keys. Configure sign-in locally with `aws configure sso` or `aws configure`. Never commit credentials or `.env` files.
- In the AWS console, create a monthly $1 budget with an email alert. Confirm Amazon Nova Lite access and copy the exact model ID or regional inference-profile ID, then check for an Indian English or Hindi neural Polly voice before deploying.

```powershell
cd frontend
npm install
npm run dev
```

For a fresh clone, copy `frontend/.env.example` to `frontend/.env.local` and set `VITE_USE_MOCK=true` while the Lambda is not deployed. The included local `.env.local` is ignored by Git. After deployment, set `VITE_API_URL` to the Function URL and `VITE_USE_MOCK=false`.

```powershell
cd backend
npm test
npm run validate
npm run local
```

`backend/data/schemes.json` contains an initial national and Delhi dataset reviewed against linked official pages on 2026-12-18. Treat matches as indicative, not final eligibility decisions; several qualifying factors are not represented in the profile. Have a Hindi speaker and a scheme-domain reviewer check all text and policy details before a public launch. `npm run validate -- --strict` enforces at least 10 verified records.

Each record is either national or limited to an explicit list of states. Ranking includes national records plus records for the selected state. If there are no state-specific records for a selected state, `getCoverageNotice` returns the message that state-specific schemes are coming soon. Schemes with no profile-expressible rules remain `maybe`, not `eligible`.

## Lambda API deployment

The root `template.yaml` deploys a public Lambda Function URL with the `nodejs22.x` runtime. The handler rejects requests over 8 KB, caps extraction text at 600 characters and voice text at 300 characters, and never logs request contents. The Function URL is public; budget alerts are not a hard spending limit.

Before deploying, complete the AWS console checks above and note:

- The exact Bedrock model or inference-profile ID and Bedrock region.
- The Polly neural `VoiceId` available in the `PollyRegion` you select (leave `PollyRegion` empty to use `BedrockRegion`).
- The exact Bedrock resource ARN or ARNs this model needs. For cross-region inference profiles, include the profile and every underlying foundation-model ARN required by AWS IAM. Do not replace these with `*`; use AccessDenied's resource ARNs to refine the list.

Build and deploy from the repository root:

```powershell
sam build
sam deploy --guided
```

Provide the values for `ModelId`, `BedrockRegion`, `PollyRegion` (optional), `VoiceId`, and comma-separated `BedrockResourceArns` when prompted. Keep AWS credentials outside the repository. `samconfig.toml` contains deployment defaults only; do not commit credential files or secrets.

For a local no-AWS evaluation check, run `npm run local` from `backend`. The Function URL's current CORS origin is `*` for development; tighten it to the deployed frontend origin before public use.

The frontend includes the guided intake, results, scheme details, My Plan, a print-ready Winter Kit, and read-only Winter Circle links. It also provides a local cold-weather heuristic, daily warmth tips, and a public How We Decide catalog. Plan progress is saved locally; Circle links encode only scheme IDs and statuses. The PWA caches the static app shell only, not profile-bearing API requests or third-party weather responses. In mock mode, scheme lookup uses canned demo data and speech playback reports that it needs the deployed API. Run `npx tsc -b` and `npm run build` from `frontend` to type-check and build the app.
