import { dissolveRequestQueue } from "./dialog.mjs";
import { state } from "./state.mjs";


export const version = typeof __PACKAGE_VERSION__ !== 'undefined' ? __PACKAGE_VERSION__ : '0.0.0-DEV';


// NB: The return value is a Promise that resolves to true when the confirm button is pressed, false when the deny button is pressed, and undefined when the cancel button is pressed.
export const fire = (params) => new Promise((resolve, reject) => {
  const isAlreadyRunning = state.requestQueue.length;
  // NB: sweetalert2's returnFocus remembers the element which had the focus
  //     when the first dialog of the queue was opened, so that a queue of
  //     dialogs gives the focus back to the original element at the end.
  //     fire() has no dom node yet, so it only marks the request: openDialog()
  //     reads activeElement from the document the dialog was built in.
  state.requestQueue.push({ resolve, reject, params, rememberFocus: !isAlreadyRunning });
  if (!isAlreadyRunning) { dissolveRequestQueue() }
});


// Emits a result to a dialog, as if one of the three buttons was pressed.
// This works even if the dialog has zero buttons (can be used for timers, etc.).
// - without emitId: the active dialog is targeted, whichever it is. This is the
//   legacy behaviour and nothing happens when no dialog is open.
// - with emitId (a string): only the dialog which was fired with the same
//   emitId is targeted, and the oldest one is taken when several dialogs share
//   it. When it is still queued, it is never shown and resolves as soon as its
//   turn comes, so that queued dialogs keep resolving in fire() order. Nothing
//   happens when no dialog has that emitId, which means it was already closed
//   or fire() has not been called with it yet.
// Returns true when a dialog really took the result, so that the caller can
// notice an emit which hit nothing (a dialog which is never closed otherwise).
// NB: a dialog without emitId is never targeted by an emitId, which is the whole
//     point of it: several systems can fire dialogs without stepping on each
//     other.
export const emitResult = (result, emitId) => {
  if (emitId !== undefined) {
    if (typeof emitId !== 'string') { throw new TypeError('[saltyalert] emitId must be a string') }
    if (emitId === state.activeEmitId) {
      state.activeEmit(result);
      return true;
    }
    // NB: index 0 is the active dialog, which is already checked above.
    for (let i = 1; i < state.requestQueue.length; i++) {
      const request = state.requestQueue[i];
      if (request.params?.emitId !== emitId) { continue }
      // NB: the result is decided only once, like the isDone guard of a dialog
      if (!request.isReserved) {
        request.isReserved = true;
        request.reservedResult = result;
      }
      return true;
    }
    return false;
  }
  if (state.activeEmit == null) { return false }
  state.activeEmit(result);
  return true;
};
export const emitConfirm = (emitId) => emitResult(true, emitId);
export const emitDeny = (emitId) => emitResult(false, emitId);
export const emitCancel = (emitId) => emitResult(undefined, emitId);


// Returns the dom elements of the currently active dialog. they are undefined
// when no dialog is open, and the buttons are also undefined when they are not
// shown (ex. showConfirmButton: false). the title is undefined without
// params.title, the content without params.html / params.text and the buttons
// when no button is shown (they are omitted from the dom in those cases).
// NB: sweetalert2 names them getContainer/getPopup/getActions instead of
//     getLayer/getWindow/getButtons.
export const getLayer = () => state.elementTable?.layerDiv;
export const getBackdrop = () => state.elementTable?.backdropDiv;
export const getWindow = () => state.elementTable?.windowDiv;
export const getTitle = () => state.elementTable?.titleDiv;
export const getContent = () => state.elementTable?.contentDiv;
export const getButtons = () => state.elementTable?.buttonsDiv;
export const getConfirmButton = () => state.elementTable?.buttonConfirm;
export const getDenyButton = () => state.elementTable?.buttonDeny;
export const getCancelButton = () => state.elementTable?.buttonCancel;


// Presses the real button of the currently active dialog.
// NB: unlike emitConfirm() etc, these throw when the button is not shown, so
//     that an e2e test can never press a button which the user cannot press
//     (sweetalert2's clickConfirm() silently does nothing instead).
const pressButton = (button, buttonName) => {
  if (button == null) { throw new Error (`[saltyalert] the ${buttonName} button is not shown`) }
  button.click();
};
export const clickConfirm = () => pressButton(getConfirmButton(), "confirm");
export const clickDeny = () => pressButton(getDenyButton(), "deny");
export const clickCancel = () => pressButton(getCancelButton(), "cancel");

