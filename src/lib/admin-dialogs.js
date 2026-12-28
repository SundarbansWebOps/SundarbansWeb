// The admin dialogs open right now, newest last. They can stack (a menu opening a form), so the
// page behind stays locked until the last one closes, and Back closes the newest one first.
const open = [];

const sync = () => document.documentElement.classList.toggle('adm-sheet-open', open.length > 0);

/** Call when a dialog opens: how to close it, and whether it holds something typed but not saved.
 *  Returns the call for when it is gone. */
export function holdPage(close, unsaved = () => false) {
  const entry = { close, unsaved };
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

// Leaving the site altogether (reload, closing the tab, Back to another site): the browser asks.
window.addEventListener('beforeunload', (event) => {
  if (open.some((dialog) => dialog.unsaved())) event.preventDefault();
});
