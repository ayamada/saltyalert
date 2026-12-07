import { deepMerge } from "./deep-merge.mjs";
import { fallbackStyleTable } from "./default-style.mjs";


// NB: the params of fire(): their defaults, the keys which are not known
//     and the merge of params.styleTable into the fallback styles.


// NB: turns the params of fire() into a complete object: the defaults are
//     applied, the unknown keys are rejected and params.styleTable is merged
//     into fallbackStyleTable. every key exists afterwards, so nothing below
//     has to think about a missing one.
export const parseParams = (params) => {
  let {
    // compatible swal2
    html,
    text,
    title,
    allowOutsideClick=false,
    // NB: sweetalert2 defaults this to true, but sal defaults to false
    //     because an unexpected Esc should not close the dialog of a game
    //     (exactly like allowOutsideClick above).
    allowEscapeKey=false,
    // NB: sweetalert2 defaults this to true, but sal defaults to false
    //     because a confirm button which has the focus is pressed by a
    //     stray Enter / Space. it is an opt-in for a dialog which is shown
    //     repeatedly (a main loop, a wizard, ...).
    focusConfirm=false,
    showConfirmButton=true,
    showDenyButton=false,
    showCancelButton=false,
    confirmButtonText='OK',
    denyButtonText='No',
    cancelButtonText='Cancel',
    reverseButtons=true, // NB: sweetalert2 defaults this to false, sal to true
    // not compatible swal2
    styleTable={},
    emitId,
    ... invalids
  } = params;
  if (Object.keys(invalids).length) {
    throw new Error (`found unknown keys: ${Object.keys(invalids).join(', ')}`);
  }
  if (emitId !== undefined && typeof emitId !== 'string') {
    throw new TypeError('params.emitId must be a string');
  }
  // NB: params.styleTable wins over fallbackStyleTable, and they are merged
  //     deeply so that a partial style (ex. only backgroundColor of
  //     windowDiv) does not discard the other fallback styles.
  styleTable = deepMerge(fallbackStyleTable, styleTable);
  return {html, text, title, allowOutsideClick, allowEscapeKey, focusConfirm, showConfirmButton, showDenyButton, showCancelButton, confirmButtonText, denyButtonText, cancelButtonText, reverseButtons, styleTable, emitId};
};
