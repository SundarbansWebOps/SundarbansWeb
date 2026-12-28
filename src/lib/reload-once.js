// Code loaded inside a page (not by the router, which has its own guard in router/index.js). After a
// deploy an open tab asks for files that are gone; one reload picks up the new build.
export async function reloadOnce(name, load) {
  const key = `sundarbans_reload_${name}`;
  try {
    const loaded = await load();
    sessionStorage.removeItem(key);
    return loaded;
  } catch (error) {
    if (navigator.onLine && !sessionStorage.getItem(key)) {
      sessionStorage.setItem(key, '1');
      window.location.reload();
      return new Promise(() => {}); // the page is on its way out
    }
    throw error;
  }
}
