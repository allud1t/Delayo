import { appendFileSync, existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  fetchItemStatusWithGoogleApi,
  publishExtensionRevisionWithGoogleApi,
  uploadExtensionPackageWithGoogleApi,
} from './lib/chrome-web-store-google.mjs';
import {
  fetchItemStatus,
  fetchOAuthAccessToken,
  parseBoolean,
  publishExtensionRevision,
  uploadExtensionPackage,
} from './lib/chrome-web-store.mjs';
import {
  assertSafeToUpload,
  assertUploadedVersion,
  assertUploadSucceeded,
  summarizeItemStatus,
  summarizeUploadResult,
  waitForUploadCompletion,
} from './lib/release-safety.mjs';

function requireEnv(name) {
  const value = process.env[name];

  if (!value) {
    throw new Error(`Environment variable ${name} is required.`);
  }

  return value;
}

function appendStepSummary(lines) {
  const summaryPath = process.env.GITHUB_STEP_SUMMARY;
  if (!summaryPath) {
    return;
  }

  appendFileSync(summaryPath, `${lines.join('\n')}\n`, 'utf8');
}

async function resolveAccessToken() {
  if (process.env.CWS_ACCESS_TOKEN) {
    return process.env.CWS_ACCESS_TOKEN;
  }

  const clientId = process.env.CWS_CLIENT_ID;
  const clientSecret = process.env.CWS_CLIENT_SECRET;
  const refreshToken = process.env.CWS_REFRESH_TOKEN;

  if (clientId && clientSecret && refreshToken) {
    console.log(
      'Exchanging OAuth2 refresh token for Chrome Web Store access token...'
    );
    return await fetchOAuthAccessToken({
      clientId,
      clientSecret,
      refreshToken,
    });
  }

  throw new Error(
    'No valid authentication provided. Supply CWS_ACCESS_TOKEN or (CWS_CLIENT_ID, CWS_CLIENT_SECRET, CWS_REFRESH_TOKEN).'
  );
}

export async function main({ sleep } = {}) {
  const accessToken = await resolveAccessToken();
  const extensionId = requireEnv('CWS_EXTENSION_ID');
  const requestedApiVersion = (
    process.env.CWS_API_VERSION || 'auto'
  ).toLowerCase();
  if (!['auto', 'v2', 'v1.1'].includes(requestedApiVersion)) {
    throw new Error('CWS_API_VERSION must be auto, v2, or v1.1.');
  }

  const publisherId =
    requestedApiVersion === 'v1.1'
      ? undefined
      : process.env.CWS_PUBLISHER_ID || undefined;
  const statusOnly = parseBoolean(process.env.CWS_STATUS_ONLY, false);
  const shouldPublish = parseBoolean(process.env.CWS_PUBLISH, false);
  const apiClient = (
    requestedApiVersion === 'v1.1'
      ? 'rest'
      : process.env.CWS_API_CLIENT || (publisherId ? 'googleapis' : 'rest')
  ).toLowerCase();

  if (!['googleapis', 'rest'].includes(apiClient)) {
    throw new Error('CWS_API_CLIENT must be either googleapis or rest.');
  }

  if (apiClient === 'googleapis' && !publisherId) {
    throw new Error(
      'CWS_API_CLIENT=googleapis requires CWS_PUBLISHER_ID for Chrome Web Store API v2.'
    );
  }

  const upload =
    apiClient === 'googleapis'
      ? uploadExtensionPackageWithGoogleApi
      : uploadExtensionPackage;
  const publish =
    apiClient === 'googleapis'
      ? publishExtensionRevisionWithGoogleApi
      : publishExtensionRevision;
  const fetchStatus =
    apiClient === 'googleapis' ? fetchItemStatusWithGoogleApi : fetchItemStatus;

  if (statusOnly) {
    console.log(
      `Checking Chrome Web Store status (Extension ID: ${extensionId})...`
    );
    const currentStatus = await fetchStatus({
      accessToken,
      extensionId,
      publisherId,
    });
    const statusSummary = summarizeItemStatus(currentStatus.body);
    console.log('Item status:', JSON.stringify(statusSummary, null, 2));
    appendStepSummary([
      '## Chrome Web Store Status Check',
      '',
      `- Extension ID: \`${extensionId}\``,
      `- API Mode: \`${publisherId ? 'v2 (Publisher)' : 'v1.1 (OAuth2)'}\``,
      `- API Client: \`${apiClient}\``,
      `- Status fetch succeeded: \`yes\``,
      `- Published revision: \`${statusSummary.publishedState ?? 'none'} (${statusSummary.publishedVersions.join(', ') || 'no version data'})\``,
      `- Submitted revision: \`${statusSummary.submittedState ?? 'none'} (${statusSummary.submittedVersions.join(', ') || 'no version data'})\``,
      `- Last async upload: \`${statusSummary.lastAsyncUploadState ?? 'none'}\``,
    ]);
    return;
  }

  if (!publisherId || apiClient !== 'googleapis') {
    throw new Error(
      'Safe uploads require Chrome Web Store API v2 with CWS_PUBLISHER_ID; v1.1 remains available for read-only status checks.'
    );
  }

  const releaseVersion = requireEnv('CWS_RELEASE_VERSION');
  const statusParams = {
    accessToken,
    extensionId,
    publisherId,
  };
  console.log('Checking current Chrome Web Store state before upload...');
  const preflightStatus = await fetchStatus(statusParams);
  const preflightSummary = assertSafeToUpload(
    preflightStatus.body,
    releaseVersion
  );
  if (preflightSummary.takenDown || preflightSummary.warned) {
    throw new Error(
      `Chrome Web Store item requires attention (takenDown=${preflightSummary.takenDown}, warned=${preflightSummary.warned}); refusing to upload.`
    );
  }
  console.log('Preflight passed:', JSON.stringify(preflightSummary, null, 2));

  const zipFile = path.resolve(requireEnv('CWS_ZIP_FILE'));
  if (!existsSync(zipFile)) {
    throw new Error(`Release archive not found: ${zipFile}`);
  }

  const zipBuffer = await readFile(zipFile);
  console.log(
    `Uploading release package to Chrome Web Store (Extension ID: ${extensionId})...`
  );

  const uploadResult = await upload({
    accessToken,
    extensionId,
    publisherId,
    zipBuffer,
  });
  console.log(
    'Upload result:',
    JSON.stringify(summarizeUploadResult(uploadResult.body), null, 2)
  );
  const initialUploadState = assertUploadSucceeded(uploadResult.body);
  const completedUploadBody = await waitForUploadCompletion({
    uploadBody: uploadResult.body,
    fetchStatus,
    statusParams,
    ...(sleep ? { sleep } : {}),
  });
  assertUploadedVersion(completedUploadBody, releaseVersion, {
    requireVersion:
      initialUploadState !== 'IN_PROGRESS' &&
      initialUploadState !== 'UPLOAD_IN_PROGRESS',
  });

  let publishResult = null;

  if (shouldPublish) {
    console.log('Submitting extension for review/publish...');
    publishResult = await publish({
      accessToken,
      extensionId,
      publisherId,
    });
    console.log(
      'Publish result:',
      JSON.stringify(
        {
          itemId: publishResult.body?.itemId ?? null,
          state: publishResult.body?.state ?? null,
        },
        null,
        2
      )
    );
    if (publishResult.body?.state !== 'PENDING_REVIEW') {
      throw new Error(
        `Chrome Web Store did not confirm submission for review (state=${publishResult.body?.state ?? 'missing'}). Check the Developer Dashboard before retrying.`
      );
    }
  }

  const output = {
    extensionId,
    publisherId: publisherId || 'none (v1.1 API)',
    apiClient,
    publishSubmitted: shouldPublish,
    zipFile,
    uploadResult: summarizeUploadResult(completedUploadBody),
    publishResult: publishResult
      ? {
          itemId: publishResult.body?.itemId ?? null,
          state: publishResult.body?.state ?? null,
        }
      : null,
  };

  console.log('Release execution summary:');
  console.log(JSON.stringify(output, null, 2));

  const summaryLines = [
    '## Chrome Web Store Release',
    '',
    `- Archive: \`${zipFile}\``,
    `- Extension ID: \`${extensionId}\``,
    `- API Mode: \`${publisherId ? 'v2 (Publisher)' : 'v1.1 (OAuth2)'}\``,
    `- API Client: \`${apiClient}\``,
    `- Upload completed: \`yes\``,
    `- Publish submitted: \`${shouldPublish ? 'yes' : 'no'}\``,
  ];

  appendStepSummary(summaryLines);
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  main().catch((error) => {
    console.error('Release failed:', error);
    process.exitCode = 1;
  });
}
