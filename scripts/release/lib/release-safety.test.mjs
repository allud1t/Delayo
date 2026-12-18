import { describe, expect, it, vi } from 'vitest';

import {
  assertSafeToUpload,
  assertUploadedVersion,
  assertUploadSucceeded,
  compareChromeVersions,
  summarizeItemStatus,
  summarizeUploadResult,
  waitForUploadCompletion,
} from './release-safety.mjs';

describe('Chrome Web Store release safety', () => {
  it('blocks an upload while a revision is pending review', () => {
    expect(() =>
      assertSafeToUpload(
        {
          submittedItemRevisionStatus: {
            state: 'PENDING_REVIEW',
            distributionChannels: [{ crxVersion: '2.0.0' }],
          },
        },
        '2.1.0'
      )
    ).toThrow('still active (PENDING_REVIEW: 2.0.0)');
  });

  it('blocks an upload while a staged revision is waiting to be published', () => {
    expect(() =>
      assertSafeToUpload(
        { submittedItemRevisionStatus: { state: 'STAGED' } },
        '2.1.0'
      )
    ).toThrow('still active (STAGED)');
  });

  it('requires a version newer than every published and submitted revision', () => {
    const status = {
      publishedItemRevisionStatus: {
        state: 'PUBLISHED',
        distributionChannels: [{ crxVersion: '1.3.0' }],
      },
      submittedItemRevisionStatus: {
        state: 'REJECTED',
        distributionChannels: [{ crxVersion: '2.0.0' }],
      },
    };

    expect(() => assertSafeToUpload(status, '2.0.0')).toThrow(
      'must be newer than the Chrome Web Store revision 2.0.0'
    );
    expect(assertSafeToUpload(status, '2.0.1').publishedVersions).toEqual([
      '1.3.0',
    ]);
  });

  it('blocks when an earlier asynchronous upload is still processing', () => {
    expect(() =>
      assertSafeToUpload({ lastAsyncUploadState: 'IN_PROGRESS' }, '2.1.0')
    ).toThrow('upload is still in progress');
  });

  it('requires a published version baseline before the first automated update', () => {
    expect(() => assertSafeToUpload({}, '2.1.0')).toThrow(
      'did not return a published revision version'
    );
  });

  it('compares Chrome versions numerically and rejects malformed values', () => {
    expect(compareChromeVersions('2.10.0', '2.9.99')).toBeGreaterThan(0);
    expect(compareChromeVersions('2.0', '2.0.0')).toBe(0);
    expect(() => compareChromeVersions('2.x', '2.0.0')).toThrow(
      'Invalid Chrome extension version'
    );
  });

  it('accepts both v1 and v2 terminal success states and rejects failures', () => {
    expect(assertUploadSucceeded({ uploadState: 'SUCCESS' })).toBe('SUCCESS');
    expect(assertUploadSucceeded({ uploadState: 'SUCCEEDED' })).toBe(
      'SUCCEEDED'
    );
    expect(() => assertUploadSucceeded({ uploadState: 'FAILED' })).toThrow(
      'rejected the upload'
    );
  });

  it('polls an asynchronous upload until the API confirms success', async () => {
    const fetchStatus = vi
      .fn()
      .mockResolvedValueOnce({ body: { lastAsyncUploadState: 'IN_PROGRESS' } })
      .mockResolvedValueOnce({ body: { lastAsyncUploadState: 'SUCCEEDED' } });
    const sleep = vi.fn();

    await expect(
      waitForUploadCompletion({
        uploadBody: { uploadState: 'IN_PROGRESS', itemId: 'item-1' },
        fetchStatus,
        statusParams: { extensionId: 'item-1' },
        intervalMs: 0,
        sleep,
      })
    ).resolves.toEqual({
      uploadState: 'SUCCEEDED',
      itemId: 'item-1',
    });

    expect(fetchStatus).toHaveBeenCalledTimes(2);
    expect(sleep).toHaveBeenCalledTimes(2);
  });

  it('never publishes after upload failure or timeout', async () => {
    await expect(
      waitForUploadCompletion({
        uploadBody: { uploadState: 'IN_PROGRESS' },
        fetchStatus: vi.fn().mockResolvedValue({
          body: { lastAsyncUploadState: 'FAILED' },
        }),
        maxAttempts: 1,
        intervalMs: 0,
        sleep: vi.fn(),
      })
    ).rejects.toThrow('upload failed while processing');

    await expect(
      waitForUploadCompletion({
        uploadBody: { uploadState: 'IN_PROGRESS' },
        fetchStatus: vi.fn().mockResolvedValue({ body: {} }),
        maxAttempts: 1,
        intervalMs: 0,
        sleep: vi.fn(),
      })
    ).rejects.toThrow('did not finish after 1 status checks');
  });

  it('checks the uploaded version and produces summaries without public keys', () => {
    expect(() =>
      assertUploadedVersion({ crxVersion: '2.0.0' }, '2.1.0')
    ).toThrow('does not match release');
    expect(() =>
      assertUploadedVersion({}, '2.1.0', { requireVersion: true })
    ).toThrow('without returning crxVersion');
    expect(summarizeItemStatus({ publicKey: 'key', warned: true })).toEqual({
      publishedState: null,
      publishedVersions: [],
      submittedState: null,
      submittedVersions: [],
      lastAsyncUploadState: null,
      takenDown: false,
      warned: true,
    });
    expect(
      summarizeUploadResult({
        publicKey: 'key',
        itemId: 'item-1',
        crxVersion: '2.1.0',
        uploadState: 'SUCCEEDED',
      })
    ).toEqual({
      itemId: 'item-1',
      crxVersion: '2.1.0',
      uploadState: 'SUCCEEDED',
      itemError: undefined,
    });
  });
});
