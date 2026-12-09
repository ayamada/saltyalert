import { assert, assertOnlyValidParams2 } from "@tir.jp/is-dev";
import { dissolveRequestQueue } from "./dialog.mjs";
import { state } from "./state.mjs";
import { validParamsKeys } from "./params.mjs";
import packageJson from "../package.json" with { type: "json" };


// NB: the attribute is mandatory for a native JSON module. Node accepts it from
//     20.10 (experimental until 20.18.3 / 22.12, see engines in package.json).
//     rolldown tree-shakes it down to this string in dist/, so the prebuilt
//     files do not embed the rest of package.json.
export const version = packageJson.version;

// NB: the built-in styles (frozen). see "Replacing all styles" in README.md.
export { fallbackStyleTable } from "./default-style.mjs";


export const fire = (params) => new Promise((resolve, reject) => {
  // NB: inside the executor, so a bad params rejects instead of throwing
  //     synchronously. parseParams() checks it again when the turn comes.
  assertOnlyValidParams2(params, validParamsKeys);
  const isAlreadyRunning = state.requestQueue.length > 0;
  // NB: a control param which fire() consumes itself, so parseParams() and the
  //     dom never see it. === true (not truthiness) keeps the prod build, where
  //     no assertion runs, from preempting on a stray string like "false".
  const isPreempt = params?.preempt === true;
  // NB: sweetalert2's returnFocus remembers the element which had the focus
  //     when the first dialog of the queue was opened, so that a queue of
  //     dialogs gives the focus back to the original element at the end.
  //     fire() has no dom node yet, so it only marks the request: openDialog()
  //     reads activeElement from the document the dialog was built in.
  const request = { resolve, reject, params, rememberFocus: !isAlreadyRunning };
  if (isPreempt && isAlreadyRunning) {
    // NB: index 0 is the dialog shown now. suspending it clears activeClose but
    //     does not settle its request, so it becomes index 1 and is shown next.
    //     dissolveRequestQueue() returns early while activeClose is set, so the
    //     suspend has to come first.
    assert(state.suspendActive != null, '[saltyalert] no active dialog to preempt');
    state.suspendActive?.();
    state.requestQueue.unshift(request);
    dissolveRequestQueue();
  } else {
    state.requestQueue.push(request);
    if (!isAlreadyRunning) { dissolveRequestQueue() }
  }
});


// NB: index 0 is the active dialog, which emitResult() checks before this.
//     the oldest match wins, so several dialogs sharing an emitId are settled
//     in queue order.
const findQueuedRequest = (emitId) => {
  for (let i = 1; i < state.requestQueue.length; i++) {
    const request = state.requestQueue[i];
    if (request.params?.emitId === emitId) { return request }
  }
  return undefined;
};

// NB: the result is decided only once, like the isDone guard of a dialog.
//     returns whether this call decided it, so an emit for a reserved request
//     can report a miss instead of pretending the dialog took the result.
const reserveResult = (request, result) => {
  if (request.isReserved) { return false }
  request.isReserved = true;
  request.reservedResult = result;
  return true;
};


// Emits a result to a dialog, as if one of the three buttons was pressed.
// This works even if the dialog has zero buttons (can be used for timers, etc.).
// - without emitId: the active dialog is targeted, whichever it is. This is the
//   legacy behaviour and nothing happens when no dialog is open.
// - with emitId (a string): only the dialog which was fired with the same
//   emitId is targeted, and the oldest one is taken when several dialogs share
//   it. When it is still queued, it is never shown and resolves as soon as its
//   turn comes, so that queued dialogs keep resolving in fire() order. Nothing
//   happens when no dialog has that emitId, which means it was already closed
//   or fire() has not been called with it yet. a further emit for a still
//   queued dialog is ignored (its result is decided only once) and misses too.
// Returns true when a dialog took the result, and false when nothing matched
// (no dialog is open, none has that emitId, or its result is already decided).
// NB: a dialog without emitId is never targeted by an emitId, which is the whole
//     point of it: several systems can fire dialogs without stepping on each
//     other.
export const emitResult = (result, emitId) => {
  // NB: params.emitId is checked once, in parseParams(). a non-string emitId
  //     here simply cannot match it and falls through to the queue search.
  if (emitId !== undefined) {
    if (emitId === state.activeEmitId) {
      state.activeClose(result);
      return true;
    }
    const request = findQueuedRequest(emitId);
    if (request == null) { return false }
    return reserveResult(request, result);
  }
  if (state.activeClose == null) { return false }
  state.activeClose(result);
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
  assert(button != null, `[saltyalert] the ${buttonName} button is not shown`);
  button.click();
};
export const clickConfirm = () => pressButton(getConfirmButton(), "confirm");
export const clickDeny = () => pressButton(getDenyButton(), "deny");
export const clickCancel = () => pressButton(getCancelButton(), "cancel");

