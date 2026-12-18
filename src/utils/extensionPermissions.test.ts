import { describe, expect, it, vi } from 'vitest';

import { requestOptionalTabGroupsPermission } from './extensionPermissions';

describe('requestOptionalTabGroupsPermission', () => {
  it('returns true immediately when tabGroups permission is already granted', async () => {
    const contains = vi.fn(async () => true);
    const request = vi.fn(async () => true);
    const fakeChrome = { permissions: { contains, request } } as unknown as typeof chrome;

    await expect(requestOptionalTabGroupsPermission(fakeChrome)).resolves.toBe(true);
    expect(contains).toHaveBeenCalledWith({ permissions: ['tabGroups'] });
    expect(request).not.toHaveBeenCalled();
  });

  it('requests optional tabGroups permission when not yet granted', async () => {
    const contains = vi.fn(async () => false);
    const request = vi.fn(async () => true);
    const fakeChrome = { permissions: { contains, request } } as unknown as typeof chrome;

    await expect(requestOptionalTabGroupsPermission(fakeChrome)).resolves.toBe(true);
    expect(request).toHaveBeenCalledWith({ permissions: ['tabGroups'] });
  });

  it('returns false safely when permissions API declines or is unavailable', async () => {
    const fakeChrome = {
      permissions: {
        contains: vi.fn(async () => false),
        request: vi.fn(async () => false),
      },
    } as unknown as typeof chrome;

    await expect(requestOptionalTabGroupsPermission(fakeChrome)).resolves.toBe(false);
    await expect(requestOptionalTabGroupsPermission(undefined)).resolves.toBe(false);
  });
});
