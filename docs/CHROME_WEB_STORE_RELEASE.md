# Chrome Web Store Release Runbook

## What this pipeline does

The release workflow validates the project, builds the extension, packages the `dist/` contents into a Chrome Web Store zip, and then uses the official Chrome Web Store API to either:

- stop after validation,
- upload the zip only, or
- upload and submit the revision for review.

The workflow file is [`.github/workflows/chrome-publish.yml`](../.github/workflows/chrome-publish.yml).

---

## Authentication Models

The pipeline supports **two official authentication modes**:

### 1. OAuth2 Refresh Token Flow (Active and configured)

This mode uses standard Google OAuth2 credentials stored directly in GitHub repository secrets:

- `CWS_CLIENT_ID`
- `CWS_CLIENT_SECRET`
- `CWS_REFRESH_TOKEN`
- `CWS_EXTENSION_ID`

The workflow automatically exchanges the refresh token for a short-lived `access_token` with Google OAuth. With no `CWS_PUBLISHER_ID`, the script uses the compatible Chrome Web Store API v1.1 path.

### 2. Google Cloud Service Account / Workload Identity Federation

For organizations using GCP Service Accounts:

- `CWS_EXTENSION_ID`
- `CWS_PUBLISHER_ID`
- `CWS_SERVICE_ACCOUNT_EMAIL`
- `CWS_WORKLOAD_IDENTITY_PROVIDER` (or `CWS_SERVICE_ACCOUNT_KEY_JSON`)

When these values are present, the workflow uses a short-lived access token from the service account instead of the OAuth refresh-token fallback. If `CWS_PUBLISHER_ID` is also present, the script uses the Chrome Web Store API v2 endpoints.

The service account must also be linked to the matching Chrome Web Store publisher in **Developer Dashboard → Account → Service account**. Workload Identity Federation lets GitHub Actions impersonate the Google Cloud service account; it does not grant that account access to the publisher by itself. Confirm that `CWS_SERVICE_ACCOUNT_EMAIL` matches the email registered in the dashboard. Chrome Web Store currently allows one service account per publisher. See Google's [service account setup guide](https://developer.chrome.com/docs/webstore/service-accounts).

The V2 workflow uses the official `googleapis` Node.js client, generated from the Chrome Web Store API discovery document. Set `CWS_API_CLIENT=rest` only when a direct REST request is needed for troubleshooting. The REST fallback supports the same V2 endpoints and the legacy OAuth v1.1 path.

---

## Supported Release Modes

### `validate_only`

- Runs install, lint, tests, build, and packaging.
- Does not call the Chrome Web Store API.

### `status_only`

- Runs dependency, lint, test, build, and package-metadata validation.
- Authenticates and reads the item's current Chrome Web Store status.
- Does not create a release ZIP, upload a package, or submit a revision.
- Use this after changing the service account or publisher configuration.

### `upload_only`

- Requires Chrome Web Store API v2 and a configured `CWS_PUBLISHER_ID`.
- Reads the current item status before uploading.
- Stops if a revision is pending review, staged for publication, or an earlier package upload is still processing.
- Checks that the release version is newer than every published or submitted revision.
- Uploads the package and waits for asynchronous processing to finish.
- Does not submit for review.

### `upload_and_publish` (Default on Git Tag)

- Uses the same preflight, version, and upload completion checks as `upload_only`.
- Submits for review only after the API confirms the upload succeeded and the uploaded version matches the release.
- Stops if the API does not confirm the submission state.

---

## How to Trigger a Release

### Automatic Release on Git Tag

```bash
git tag v2.0.0
git push origin v2.0.0
```

Pushing a `v*.*.*` tag also automatically creates/updates the matching GitHub Release with `delayo-chrome-web-store-<version>.zip` and `SHA256SUMS.txt` attached.

### Manual Trigger via GitHub Actions UI

1. Go to **Actions > Chrome Web Store Release**.
2. Click **Run workflow**.
3. Select the branch (`main`), desired `release_mode` (`validate_only`, `upload_only`, or `upload_and_publish`), `auth_mode`, and `api_version` (`auto`, `v2`, or `v1.1`).

Use `auto` for normal releases. Use `oauth` to explicitly test the owner refresh-token path without removing the WIF secrets. Use `wif` to test Workload Identity Federation directly. API v1.1 remains available for read-only status checks; uploads require API v2 so the workflow can protect pending revisions and enforce version ordering.

Tag-triggered releases run only when a version tag is created. Updating or force-pushing an existing tag does not start a store upload or submission.
