const SUCCESS_UPLOAD_STATES = new Set(['SUCCESS', 'SUCCEEDED']);
const IN_PROGRESS_UPLOAD_STATES = new Set([
  'IN_PROGRESS',
  'UPLOAD_IN_PROGRESS',
]);
const FAILED_UPLOAD_STATES = new Set(['FAILURE', 'FAILED']);
const TERMINAL_SUBMISSION_STATES = new Set([
  'CANCELLED',
  'PUBLISHED',
  'PUBLISHED_TO_TESTERS',
  'REJECTED',
]);

function formatStatusVersion(status) {
  const channels = status?.distributionChannels;
  if (!Array.isArray(channels)) {
    return [];
  }

  return channels
    .map((channel) => channel?.crxVersion)
    .filter((version) => typeof version === 'string' && version.length > 0);
}

export function compareChromeVersions(left, right) {
  const parse = (version) => {
    if (typeof version !== 'string' || !/^\d+(?:\.\d+){0,3}$/.test(version)) {
      throw new Error(`Invalid Chrome extension version: ${version}`);
    }

    const parts = version.split('.').map(Number);
    if (parts.some((part) => !Number.isInteger(part) || part > 65535)) {
      throw new Error(`Invalid Chrome extension version: ${version}`);
    }

    return [...parts, 0, 0, 0, 0].slice(0, 4);
  };

  const leftParts = parse(left);
  const rightParts = parse(right);

  for (let index = 0; index < 4; index += 1) {
    if (leftParts[index] !== rightParts[index]) {
      return leftParts[index] < rightParts[index] ? -1 : 1;
    }
  }

  return 0;
}

export function summarizeItemStatus(body = {}) {
  return {
    publishedState: body.publishedItemRevisionStatus?.state ?? null,
    publishedVersions: formatStatusVersion(body.publishedItemRevisionStatus),
    submittedState: body.submittedItemRevisionStatus?.state ?? null,
    submittedVersions: formatStatusVersion(body.submittedItemRevisionStatus),
    lastAsyncUploadState: body.lastAsyncUploadState ?? null,
    takenDown: body.takenDown ?? false,
    warned: body.warned ?? false,
  };
}

export function assertSafeToUpload(statusBody, releaseVersion) {
  if (!statusBody || typeof statusBody !== 'object') {
    throw new Error('Chrome Web Store status is missing; refusing to upload.');
  }

  if (!releaseVersion) {
    throw new Error('CWS_RELEASE_VERSION is required; refusing to upload.');
  }

  const status = summarizeItemStatus(statusBody);

  if (
    ['IN_PROGRESS', 'UPLOAD_IN_PROGRESS'].includes(status.lastAsyncUploadState)
  ) {
    throw new Error(
      'A Chrome Web Store package upload is still in progress; refusing to start another upload.'
    );
  }

  if (
    status.submittedState &&
    !TERMINAL_SUBMISSION_STATES.has(status.submittedState)
  ) {
    throw new Error(
      `A submitted Chrome Web Store revision is still active (${status.submittedState}${status.submittedVersions.length ? `: ${status.submittedVersions.join(', ')}` : ''}); refusing to upload over it.`
    );
  }

  if (status.publishedVersions.length === 0) {
    throw new Error(
      'Chrome Web Store did not return a published revision version; refusing to upload without a verified baseline.'
    );
  }

  const existingVersions = [
    ...status.publishedVersions,
    ...status.submittedVersions,
  ];

  for (const existingVersion of existingVersions) {
    if (compareChromeVersions(releaseVersion, existingVersion) <= 0) {
      throw new Error(
        `Release ${releaseVersion} must be newer than the Chrome Web Store revision ${existingVersion}; refusing to upload.`
      );
    }
  }

  return status;
}

function getUploadState(body) {
  return typeof body?.uploadState === 'string'
    ? body.uploadState.toUpperCase()
    : '';
}

function describeUploadFailure(body) {
  const details = Array.isArray(body?.itemError)
    ? body.itemError.join('; ')
    : body?.error?.message || JSON.stringify(body);
  return `Chrome Web Store rejected the upload: ${details}`;
}

export function assertUploadSucceeded(body) {
  const uploadState = getUploadState(body);

  if (FAILED_UPLOAD_STATES.has(uploadState)) {
    throw new Error(describeUploadFailure(body));
  }

  if (
    !SUCCESS_UPLOAD_STATES.has(uploadState) &&
    !IN_PROGRESS_UPLOAD_STATES.has(uploadState)
  ) {
    throw new Error(
      `Chrome Web Store returned an unknown upload state (${uploadState || 'missing'}); refusing to publish.`
    );
  }

  return uploadState;
}

export async function waitForUploadCompletion({
  uploadBody,
  fetchStatus,
  statusParams,
  maxAttempts = 30,
  intervalMs = 10_000,
  sleep = (duration) => new Promise((resolve) => setTimeout(resolve, duration)),
}) {
  const uploadState = assertUploadSucceeded(uploadBody);
  if (!IN_PROGRESS_UPLOAD_STATES.has(uploadState)) {
    return uploadBody;
  }

  if (typeof fetchStatus !== 'function') {
    throw new Error(
      'Chrome Web Store upload is in progress, but status polling is unavailable; refusing to publish.'
    );
  }

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    await sleep(intervalMs);
    const statusResult = await fetchStatus(statusParams);
    const currentState = getUploadState({
      uploadState: statusResult?.body?.lastAsyncUploadState,
    });

    if (SUCCESS_UPLOAD_STATES.has(currentState)) {
      return { ...uploadBody, uploadState: 'SUCCEEDED' };
    }

    if (FAILED_UPLOAD_STATES.has(currentState)) {
      throw new Error(
        `Chrome Web Store package upload failed while processing (lastAsyncUploadState=${currentState}).`
      );
    }
  }

  throw new Error(
    `Chrome Web Store package upload did not finish after ${maxAttempts} status checks; refusing to publish.`
  );
}

export function assertUploadedVersion(
  uploadBody,
  releaseVersion,
  { requireVersion = false } = {}
) {
  const uploadedVersion = uploadBody?.crxVersion;
  if (!uploadedVersion) {
    if (requireVersion) {
      throw new Error(
        'Chrome Web Store confirmed upload success without returning crxVersion; refusing to publish.'
      );
    }
    return;
  }

  if (compareChromeVersions(uploadedVersion, releaseVersion) !== 0) {
    throw new Error(
      `Uploaded package version ${uploadedVersion} does not match release ${releaseVersion}; refusing to publish.`
    );
  }
}

export function summarizeUploadResult(body = {}) {
  return {
    itemId: body.itemId ?? null,
    crxVersion: body.crxVersion ?? null,
    uploadState: body.uploadState ?? null,
    itemError: Array.isArray(body.itemError) ? body.itemError : undefined,
  };
}
