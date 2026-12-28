// The admin dialogs open right now, newest last. They can stack (a menu opening a form), so the
// page behind stays locked until the last one closes, and Back closes the newest one first.
const open = [];

const sync = () => document.documentElement.classList.toggle('adm-sheet-open', open.length > 0);

/** Call when a dialog opens, with the way to close it; returns the call for when it is gone. */
export function holdPage(close) {
  const entry = { close };
  open.push(entry);
  sync();
  return () => {
    open.splice(open.indexOf(entry), 1);
    sync();
  };
}

/** Asks the newest dialog to close, as Esc would. False when none is open. */
export function closeTopDialog() {
  open.at(-1)?.close();
  return open.length > 0;
}
