import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { main } from './publish-chrome-web-store.mjs';

const mocks = vi.hoisted(() => ({
  fetchStatusGoogle: vi.fn(),
  uploadGoogle: vi.fn(),
  publishGoogle: vi.fn(),
  fetchStatusRest: vi.fn(),
  uploadRest: vi.fn(),
  publishRest: vi.fn(),
  oauth: vi.fn(),
}));

vi.mock('./lib/chrome-web-store-google.mjs', () => ({
  fetchItemStatusWithGoogleApi: mocks.fetchStatusGoogle,
  uploadExtensionPackageWithGoogleApi: mocks.uploadGoogle,
  publishExtensionRevisionWithGoogleApi: mocks.publishGoogle,
}));

vi.mock('./lib/chrome-web-store.mjs', () => ({
  fetchItemStatus: mocks.fetchStatusRest,
  fetchOAuthAccessToken: mocks.oauth,
  parseBoolean: (value, defaultValue = false) => {
    if (value == null || value === '') return defaultValue;
    return ['1', 'true', 'yes', 'on'].includes(String(value).toLowerCase());
  },
  publishExtensionRevision: mocks.publishRest,
  uploadExtensionPackage: mocks.uploadRest,
}));

const originalConsoleLog = console.log;

describe('Chrome Web Store release orchestration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('CWS_ACCESS_TOKEN', 'test-access-token');
    vi.stubEnv('CWS_EXTENSION_ID', 'extension-123');
    vi.stubEnv('CWS_PUBLISHER_ID', 'publisher-456');
    vi.stubEnv('CWS_API_VERSION', 'auto');
    vi.stubEnv('CWS_API_CLIENT', 'googleapis');
    vi.stubEnv('CWS_RELEASE_VERSION', '2.1.0');
    vi.stubEnv('CWS_ZIP_FILE', 'package.json');
    vi.stubEnv('CWS_STATUS_ONLY', 'false');
    vi.stubEnv('CWS_PUBLISH', 'true');
    vi.spyOn(console, 'log').mockImplementation(() => {});
    mocks.fetchStatusGoogle.mockResolvedValue({
      body: {
        publishedItemRevisionStatus: {
          state: 'PUBLISHED',
          distributionChannels: [{ crxVersion: '2.0.0' }],
        },
      },
    });
    mocks.uploadGoogle.mockResolvedValue({
      body: {
        itemId: 'extension-123',
        crxVersion: '2.1.0',
        uploadState: 'SUCCEEDED',
      },
    });
    mocks.publishGoogle.mockResolvedValue({
      body: { itemId: 'extension-123', state: 'PENDING_REVIEW' },
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    console.log = originalConsoleLog;
  });

  it('stops before upload when a revision is already pending review', async () => {
    mocks.fetchStatusGoogle.mockResolvedValueOnce({
      body: {
        publishedItemRevisionStatus: {
          state: 'PUBLISHED',
          distributionChannels: [{ crxVersion: '1.3.0' }],
        },
        submittedItemRevisionStatus: {
          state: 'PENDING_REVIEW',
          distributionChannels: [{ crxVersion: '2.0.0' }],
        },
      },
    });

    await expect(main()).rejects.toThrow(
      'still active (PENDING_REVIEW: 2.0.0)'
    );
    expect(mocks.uploadGoogle).not.toHaveBeenCalled();
    expect(mocks.publishGoogle).not.toHaveBeenCalled();
  });

  it('never submits for review when asynchronous upload processing fails', async () => {
    mocks.uploadGoogle.mockResolvedValueOnce({
      body: { itemId: 'extension-123', uploadState: 'IN_PROGRESS' },
    });
    mocks.fetchStatusGoogle
      .mockResolvedValueOnce({
        body: {
          publishedItemRevisionStatus: {
            state: 'PUBLISHED',
            distributionChannels: [{ crxVersion: '2.0.0' }],
          },
        },
      })
      .mockResolvedValueOnce({ body: { lastAsyncUploadState: 'FAILED' } });

    await expect(main({ sleep: vi.fn() })).rejects.toThrow(
      'upload failed while processing'
    );
    expect(mocks.uploadGoogle).toHaveBeenCalledTimes(1);
    expect(mocks.publishGoogle).not.toHaveBeenCalled();
  });

  it('never submits a package whose returned version differs from the release tag', async () => {
    mocks.uploadGoogle.mockResolvedValueOnce({
      body: {
        itemId: 'extension-123',
        crxVersion: '2.0.0',
        uploadState: 'SUCCEEDED',
      },
    });

    await expect(main()).rejects.toThrow('does not match release');
    expect(mocks.publishGoogle).not.toHaveBeenCalled();
  });

  it('uploads and submits only after the API confirms the expected version', async () => {
    await main();

    expect(mocks.fetchStatusGoogle).toHaveBeenCalledTimes(1);
    expect(mocks.uploadGoogle).toHaveBeenCalledWith(
      expect.objectContaining({
        extensionId: 'extension-123',
        publisherId: 'publisher-456',
      })
    );
    expect(mocks.publishGoogle).toHaveBeenCalledWith({
      accessToken: 'test-access-token',
      extensionId: 'extension-123',
      publisherId: 'publisher-456',
    });
  });

  it('supports upload-only mode without submitting the revision', async () => {
    vi.stubEnv('CWS_PUBLISH', 'false');

    await main();

    expect(mocks.uploadGoogle).toHaveBeenCalledTimes(1);
    expect(mocks.publishGoogle).not.toHaveBeenCalled();
  });

  it('does not allow an upload through legacy API v1.1', async () => {
    vi.stubEnv('CWS_API_VERSION', 'v1.1');

    await expect(main()).rejects.toThrow(
      'Safe uploads require Chrome Web Store API v2'
    );
    expect(mocks.uploadRest).not.toHaveBeenCalled();
    expect(mocks.publishRest).not.toHaveBeenCalled();
  });
});
