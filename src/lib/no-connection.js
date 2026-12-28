// A request that never reached the server. Browsers word it their own way: Chrome "Failed to
// fetch", Safari "Load failed", Firefox "NetworkError when attempting to fetch resource".
export const noConnection = (error) =>
  /failed to fetch|load failed|networkerror/i.test(error?.message ?? '');
