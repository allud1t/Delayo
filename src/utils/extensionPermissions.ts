export async function requestOptionalTabGroupsPermission(
  chromeApi: typeof chrome | undefined = typeof chrome !== 'undefined'
    ? chrome
    : undefined
): Promise<boolean> {
  if (!chromeApi?.permissions?.contains || !chromeApi.permissions.request) {
    return false;
  }

  try {
    const hasPermission = await chromeApi.permissions.contains({
      permissions: ['tabGroups'],
    });
    if (hasPermission) {
      return true;
    }

    return await chromeApi.permissions.request({
      permissions: ['tabGroups'],
    });
  } catch {
    return false;
  }
}
