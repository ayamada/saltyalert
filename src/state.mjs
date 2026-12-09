// NB: the state which the queue of the dialogs shares (sweetalert2 has it in
//     its globalState too), and the delayed give back of the focus.


// NB: the delay before the focus is given back to the element which had it
//     before the dialog was opened. sweetalert2 delays it too (its
//     RESTORE_FOCUS_TIMEOUT) because returning the focus synchronously lets the
//     keyup of the key which closed the dialog reach that element and re-trigger
//     it (sweetalert2/issues/900).
const restoreFocusDelay = 100;


export const state = {
  requestQueue: [],
  elementTable: undefined,
  // NB: the close of the dialog which is shown now (undefined when no dialog is
  //     shown). it is what the public emitResult() calls, and it is not the
  //     public one: it never looks for a dialog by its emitId.
  activeClose: undefined,
  // NB: params.emitId of the dialog which is shown now (undefined when it has
  //     no emitId, or when no dialog is shown). it lets emitResult() target a
  //     dialog instead of blindly hitting the active one.
  activeEmitId: undefined,
  // NB: the suspend of the dialog which is shown now. it discards the dom and
  //     disables its closeDialog without settling its request, so a preempting
  //     fire() can put it back into the queue to be rebuilt and shown again.
  suspendActive: undefined,
  // NB: previousActiveElement and restoreFocusTimeout are in sweetalert2's
  //     globalState too.
  previousActiveElement: undefined,
  restoreFocusTimeout: undefined,
};


// NB: sweetalert2's returnFocus. The focus goes back to the element which had
//     it when the first dialog of the queue was opened.
export const restoreFocus = () => {
  clearTimeout(state.restoreFocusTimeout);
  state.restoreFocusTimeout = setTimeout(() => {
    const previous = state.previousActiveElement;
    state.previousActiveElement = undefined;
    // NB: focusing a removed element (or document.body) does nothing, and the
    //     focus is on document.body anyway once the dialog is removed.
    previous?.focus();
  }, restoreFocusDelay);
};
