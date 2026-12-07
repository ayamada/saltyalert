import { createKeydownHandler } from "./keydown.mjs";
import { parseParams } from "./params.mjs";
import { buildDialog } from "./dom.mjs";
import { restoreFocus, state } from "./state.mjs";


// NB: the life of one dialog: opening it, closing it, and walking the queue
//     of the requests which fire() has pushed.


// NB: shows a dialog which buildDialog() has built and wires everything which
//     can close it (the backdrop, the three buttons, Esc and Tab). it is also
//     the only place which touches the host document's body and state, so a throw
//     anywhere before it (a bad params, a bad html) leaves nothing behind.
//     resolve is the one of fire(), and it is called when the dialog is closed.
const openDialog = ({params, elements, resolve, rememberFocus}) => {
  const {
    layerDiv, backdropDiv, windowDiv, titleDiv, contentDiv, buttonsDiv,
    buttonConfirm, buttonDeny, buttonCancel,
  } = elements;
  // NB: never read the global window / document. hob built every node in a
  //     document, so that document (and its window) is the only environment a
  //     dialog needs. a plain node test then only has to give hob a
  //     globalThis.document, not a globalThis.window.
  const doc = layerDiv.ownerDocument;
  const view = doc.defaultView;
  // NB: a document made by createHTMLDocument() has no defaultView, but the
  //     keydown capture has to live on a window. reject before anything is
  //     attached or registered, so no overlay is left behind.
  if (!view) { throw new Error('[saltyalert] the document has no defaultView, so keydown capture cannot be registered') }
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
    isDone = true;
    cleanup();
    restoreFocus();
    settleHead(() => resolve(result));
  };
  const setPreventHandler = (dom, handler) => {
    const h = (e) => {
      e.stopPropagation();
      handler?.(e);
    };
    dom.addEventListener("click", h, false);
    dom.addEventListener("touchend", h, false);
  }
  // NB: clicking the backdrop behaves like the cancel button (resolves to
  //     undefined), but only when allowOutsideClick is given. NB:
  //     sweetalert2 defaults this to true, sal defaults to false because an
  //     unexpected outside click should not close the dialog of a game.
  setPreventHandler(backdropDiv, params.allowOutsideClick ? (() => closeDialog(undefined)) : undefined);
  const setButtonHandler = (button, result) => {
    const h = (_e) => closeDialog(result);
    button.addEventListener("click", h, false);
    button.addEventListener("touchend", h, false);
  };
  setButtonHandler(buttonConfirm, true);
  setButtonHandler(buttonDeny, false);
  setButtonHandler(buttonCancel, undefined);

  state.activeEmit = closeDialog;
  // NB: set together with state.activeEmit, so that a throw above can never
  //     leave an emitId of a dialog which was never shown behind.
  state.activeEmitId = params.emitId;
  // NB: only the buttons which are really shown are exposed. this keeps
  //     getConfirmButton() / clickConfirm() honest for e2e tests.
  state.elementTable = {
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
  const onKeydownCapture = createKeydownHandler({layerDiv, windowDiv, allowEscapeKey: params.allowEscapeKey, emitResult: closeDialog});
  // NB: a keydown which started inside the dialog is stopped at layerDiv
  //     (bubble) so that the target element itself still receives it.
  const stopKeydownInside = (e) => { e.stopPropagation() };
  // NB: sweetalert2's focusConfirm, but sal defaults it to false (see the
  //     params above). the focus must move into the dialog in any case:
  //     stopPropagation does not cancel the default action of a key, so a
  //     focus which is left on the host page would still receive the typed
  //     text (and a host button would still be activated by Enter).
  const focusTarget = () => {
    if (!params.focusConfirm) { return windowDiv }
    if (params.showConfirmButton) { return buttonConfirm }
    if (params.showDenyButton) { return buttonDeny }
    if (params.showCancelButton) { return buttonCancel }
    return windowDiv;
  };
  // NB: idempotent, because it runs both when the dialog is closed and when
  //     opening it fails below. without it a throw after the dialog was
  //     attached would leave an overlay which can never be closed, a window
  //     handler which swallows every keydown of the host page forever and a
  //     state which points at a dialog which does not exist.
  const cleanup = () => {
    state.activeEmit = undefined;
    state.activeEmitId = undefined;
    state.elementTable = undefined;
    view.removeEventListener("keydown", onKeydownCapture, true);
    // NB: remove(), not removeChild(): it does not throw when the layer is not
    //     attached (yet).
    layerDiv.remove();
  };
  // NB: everything below attaches to the host document, so a throw from it is
  //     cleaned up here before it goes on to dissolveRequestQueue(), which only
  //     turns it into a reject.
  try {
    // NB: without this, the pending restore of the previous dialog steals the
    //     focus of this one (sweetalert2 clears it in _main too).
    clearTimeout(state.restoreFocusTimeout);
    doc.body.appendChild(layerDiv);
    focusTarget().focus();
    view.addEventListener("keydown", onKeydownCapture, true);
    layerDiv.addEventListener("keydown", stopKeydownInside, false);
  } catch (e) {
    // NB: isDone too, so that the doomed dialog can never be settled anymore.
    isDone = true;
    cleanup();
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
  //     fire() even when the host fires a dialog from inside a dialog.
  if (state.requestQueue.length) { dissolveRequestQueue() }
};


export const dissolveRequestQueue = () => {
  const request = state.requestQueue[0];
  // NB: a queued dialog which already got its result by emitResult(emitId) is
  //     resolved here without being shown at all. the resolve waits for its
  //     turn so that queued dialogs keep resolving in fire() order (a host may
  //     assume that its own dialog is on the screen until it resolves).
  if (request.isReserved) {
    settleHead(({resolve, reservedResult}) => resolve(reservedResult));
    return;
  }
  const { resolve, reject, params: rawParams } = request;
  try {
    // NB: buildDialog() only touches detached nodes and openDialog() is the
    //     only thing which touches document.body and state, so a throw while
    //     the params are parsed or the dom is built leaves nothing behind.
    const params = parseParams(rawParams);
    openDialog({params, elements: buildDialog(params), resolve, rememberFocus: request.rememberFocus});
  } catch (e) {
    settleHead(() => reject(e));
  }
};
