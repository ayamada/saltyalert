import { assert, assertOnlyValidParams2 } from "@tir.jp/is-dev";
import { createKeydownHandler } from "./keydown.mjs";
import { parseParams } from "./params.mjs";
import { buildDialog } from "./dom.mjs";
import { restoreFocus, state } from "./state.mjs";


// NB: the life of one dialog: opening it, closing it, and walking the queue
//     of the requests which fire() has pushed.


// NB: pure helpers: they only read the params and the detached nodes which
//     buildDialog() returned, so they can be read (and tested) without a
//     document or the queue state.

// NB: sweetalert2's focusConfirm (defaulted to false here, see src/params.mjs).
// the focus must move into the dialog in any case:
//     stopPropagation does not cancel the default action of a key, so a
//     focus which is left on the host page would still receive the typed
//     text (and a host button would still be activated by Enter).
const pickInitialFocus = (params, elements) => {
  const {windowDiv, buttonConfirm, buttonDeny, buttonCancel} = elements;
  if (!params.focusConfirm) { return windowDiv }
  if (params.showConfirmButton) { return buttonConfirm }
  if (params.showDenyButton) { return buttonDeny }
  if (params.showCancelButton) { return buttonCancel }
  return windowDiv;
};

// NB: only the buttons which are really shown are exposed. this keeps
//     getConfirmButton() / clickConfirm() honest for e2e tests.
const buildElementTable = (params, elements) => {
  const {
    layerDiv, backdropDiv, windowDiv, titleDiv, contentDiv, buttonsDiv,
    buttonConfirm, buttonDeny, buttonCancel,
  } = elements;
  return {
    layerDiv,
    backdropDiv,
    windowDiv,
    titleDiv,
    contentDiv,
    buttonsDiv,
    buttonConfirm: params.showConfirmButton ? buttonConfirm : undefined,
    buttonDeny: params.showDenyButton ? buttonDeny : undefined,
    buttonCancel: params.showCancelButton ? buttonCancel : undefined,
  };
};


// NB: shows a dialog which buildDialog() has built and wires everything which
//     can close it (the backdrop, the three buttons, Esc and Tab). it is also
//     the only place which touches the host document's body and state, so a
//     failure anywhere before it (a bad params, a bad html) leaves nothing behind.
//     resolve is the one of fire(), and it is called when the dialog is closed.
const openDialog = (options) => {
  assertOnlyValidParams2(options, ["params", "elements", "resolve", "rememberFocus"]);
  const {params, elements, resolve, rememberFocus} = options;
  const {layerDiv, backdropDiv, windowDiv, buttonConfirm, buttonDeny, buttonCancel} = elements;
  // NB: never read the global window / document. hob built every node in a
  //     document, so that document (and its window) is the only environment a
  //     dialog needs. a plain node test then only has to give hob a
  //     globalThis.document, not a globalThis.window.
  const doc = layerDiv.ownerDocument;
  const view = doc.defaultView;
  // NB: a document made by createHTMLDocument() has no defaultView, but the
  //     keydown capture has to live on a window. the dev build rejects here,
  //     before anything is attached or registered; in the prod build there is
  //     no assert and cleanup() removes the overlay instead. both leave nothing
  //     behind.
  assert(view, '[saltyalert] the document has no defaultView, so keydown capture cannot be registered');
  // NB: sweetalert2's returnFocus. only the first dialog of a queue records
  //     the element which had the focus (see fire() in index.mjs).
  if (rememberFocus) { state.previousActiveElement = doc.activeElement }
  let isDone = false;
  // NB: closeDialog() is created before the keydown handler because the handler
  //     needs it (Esc closes the dialog), while closeDialog() has to
  //     unregister the handler. it only reads it once the dialog is closed, so
  //     the reference is already there by then.
  const closeDialog = (result) => {
    if (isDone) { return }
    markDone();
    restoreFocus();
    settleHead(() => resolve(result));
  };
  // NB: the only place which registers a click/tap. a touch device fires both
  //     touchend and click, and the isDone guard of closeDialog() makes the
  //     second one harmless. stop is for the backdrop: it stops the propagation
  //     even when allowOutsideClick is false, so an outside click never reaches
  //     the host page.
  const setPressHandler = (dom, handler, stop = false) => {
    const h = (e) => {
      if (stop) { e.stopPropagation() }
      handler?.(e);
    };
    dom.addEventListener("click", h, false);
    dom.addEventListener("touchend", h, false);
  };
  // NB: clicking the backdrop behaves like the cancel button (resolves to
  //     undefined), but only when allowOutsideClick is given.
  setPressHandler(backdropDiv, params.allowOutsideClick ? (() => closeDialog(undefined)) : undefined, true);
  // NB: the three wirings stay explicit (see FOR_AGENTS.md: no dynamic keys).
  setPressHandler(buttonConfirm, () => closeDialog(true));
  setPressHandler(buttonDeny, () => closeDialog(false));
  setPressHandler(buttonCancel, () => closeDialog(undefined));

  state.activeClose = closeDialog;
  // NB: set together with state.activeClose, so that a failure above can never
  //     leave an emitId of a dialog which was never shown behind.
  state.activeEmitId = params.emitId;
  // NB: the way out which does NOT close a dialog: a preempting fire() calls it
  //     to drop the dom of the shown dialog while its request stays in the
  //     queue. isDone disables the old closeDialog, so a node which the host
  //     still holds (ex. from getConfirmButton()) cannot clean up the state of
  //     the new dialog later. no restoreFocus() and no settleHead() here.
  state.suspendActive = () => {
    if (isDone) { return }
    markDone();
  };
  state.elementTable = buildElementTable(params, elements);
  const onKeydownCapture = createKeydownHandler({layerDiv, windowDiv, allowEscapeKey: params.allowEscapeKey, close: closeDialog});
  // NB: a keydown which started inside the dialog is stopped at layerDiv
  //     (bubble) so that the target element itself still receives it.
  const stopKeydownInside = (e) => { e.stopPropagation() };
  // NB: idempotent, because it runs both when the dialog is closed and when
  //     opening it fails below. without it a throw after the dialog was
  //     attached would leave an overlay which can never be closed, a window
  //     handler which swallows every keydown of the host page forever and a
  //     state which points at a dialog which does not exist.
  const cleanup = () => {
    state.activeClose = undefined;
    state.activeEmitId = undefined;
    state.suspendActive = undefined;
    state.elementTable = undefined;
    // NB: remove(), not removeChild(): it does not throw when the layer is not
    //     attached (yet). it comes first so that a missing view (a prod build
    //     with a document made by createHTMLDocument()) cannot leave the overlay
    //     behind: the catch below would otherwise lose the real failure too.
    layerDiv.remove();
    // NB: no view means no keydown listener was ever registered.
    view?.removeEventListener("keydown", onKeydownCapture, true);
  };
  // NB: isDone and cleanup() belong together: a dialog which was cleaned up
  //     must never be settled nor clean up the state of a newer dialog.
  const markDone = () => {
    isDone = true;
    cleanup();
  };
  // NB: everything below attaches to the host document, so a throw from it is
  //     cleaned up here before it goes on to dissolveRequestQueue(), which only
  //     turns it into a reject.
  try {
    // NB: without this, the pending restore of the previous dialog steals the
    //     focus of this one (sweetalert2 clears it in _main too).
    clearTimeout(state.restoreFocusTimeout);
    doc.body.appendChild(layerDiv);
    pickInitialFocus(params, elements).focus();
    view.addEventListener("keydown", onKeydownCapture, true);
    layerDiv.addEventListener("keydown", stopKeydownInside, false);
  } catch (e) {
    // NB: markDone() (which also runs cleanup()) so that the doomed dialog can
    //     never be settled anymore. this throw is the one which must survive a
    //     prod build: it carries the real failure of the host document out to
    //     dissolveRequestQueue().
    markDone();
    throw e;
  }
};


// NB: the only way out of the queue: the head (the request which is shown now,
//     or the one which is about to be shown) is dropped, its promise is settled
//     and the next request is shown. every path goes through it, so a request
//     can never stay in the queue once it is settled, nor be settled twice.
const settleHead = (settle) => {
  const request = state.requestQueue.shift();
  settle(request);
  // NB: the next dialog is shown recursively, which keeps the resolve order of
  //     the queue even when the host fires a dialog from inside a dialog.
  if (state.requestQueue.length) { dissolveRequestQueue() }
};


export const dissolveRequestQueue = () => {
  // NB: only one dialog is shown at a time. settleHead() cleans up before it
  //     recurses, and a preempting fire() suspends before it calls this, so a
  //     second call while a dialog is alive can never open the same head twice.
  if (state.activeClose != null) { return }
  const request = state.requestQueue[0];
  // NB: a queued dialog which already got its result by emitResult(emitId) is
  //     resolved here without being shown at all. the resolve waits for its
  //     turn so that queued dialogs keep resolving in queue order (a host may
  //     assume that its own dialog is on the screen until it resolves).
  if (request.isReserved) {
    settleHead(({resolve, reservedResult}) => resolve(reservedResult));
    return;
  }
  const { resolve, reject, params: rawParams, rememberFocus } = request;
  // NB: one-shot. a dialog which was suspended and is rebuilt at its turn must
  //     not record doc.activeElement again, or it would overwrite the original
  //     host element which restoreFocus() has to give the focus back to.
  request.rememberFocus = false;
  try {
    // NB: buildDialog() only touches detached nodes and openDialog() is the
    //     only thing which touches document.body and state, so an assertion
    //     while the params are parsed or the dom is built leaves nothing behind.
    const params = parseParams(rawParams);
    openDialog({params, elements: buildDialog(params), resolve, rememberFocus});
  } catch (e) {
    settleHead(() => reject(e));
  }
};
