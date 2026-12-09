import { assert, assertOnlyValidParams2 } from "@tir.jp/is-dev";
import { deepMerge } from "./deep-merge.mjs";
import { fallbackStyleTable } from "./default-style.mjs";


// NB: the params of fire(): their defaults, the keys which are not known
//     and the merge of params.styleTable into the fallback styles.


// NB: the keys which fire() accepts. one list for every assertOnlyValidParams2()
//     of the params: fire(), parseParams() and buildDialog(). rolldown drops it
//     from the prod build together with those calls, so it is not copied.
// NB: a downstream esbuild bundle of src/ keeps it in the prod build as dead
//     data (no behaviour change). see FOR_AGENTS.md.
export const validParamsKeys = [
  "html", "text", "title",
  "allowOutsideClick", "allowEscapeKey", "focusConfirm",
  "showConfirmButton", "showDenyButton", "showCancelButton",
  "confirmButtonText", "denyButtonText", "cancelButtonText", "reverseButtons",
  "styleTable", "emitId", "preempt",
];


// NB: turns the params of fire() into a complete object: the defaults are
//     applied, the unknown keys are rejected and params.styleTable is merged
//     into fallbackStyleTable. every key the dom needs exists afterwards, so
//     nothing below has to think about a missing one.
// NB: the keys without a default travel in rest, so adding one needs no second
//     enumeration. rest also carries the control keys (preempt) and, in a prod
//     build, an unknown key: assertOnlyValidParams2() is dev-only. that is
//     accepted because the dev build has already checked the keys before the
//     prod build is made, and buildDialog() only reads the keys it needs.
export const parseParams = (params) => {
  assertOnlyValidParams2(params, validParamsKeys);
  let {
    // compatible swal2
    // NB: sweetalert2 defaults the three below to true, but saltyalert defaults
    //     them to false: an unexpected outside click or Esc should not close a
    //     dialog, and a confirm button which has the focus is pressed by a stray
    //     Enter / Space. focusConfirm is an opt-in for a dialog which is shown
    //     repeatedly (a main loop, a wizard, ...).
    allowOutsideClick=false,
    allowEscapeKey=false,
    focusConfirm=false,
    showConfirmButton=true,
    showDenyButton=false,
    showCancelButton=false,
    confirmButtonText='OK',
    denyButtonText='No',
    cancelButtonText='Cancel',
    reverseButtons=true, // NB: sweetalert2 defaults this to false
    // not compatible swal2
    styleTable={},
    emitId,
    ...rest
  } = params;
  assert(emitId === undefined || typeof emitId === 'string', 'params.emitId must be a string');
  // NB: null and arrays would otherwise fail later, inside deepMerge().
  assert(styleTable?.constructor === Object, 'params.styleTable must be a plain object');
  // NB: params.styleTable wins over fallbackStyleTable, and they are merged
  //     deeply so that a partial style (ex. only backgroundColor of
  //     windowDiv) does not discard the other fallback styles.
  styleTable = deepMerge(fallbackStyleTable, styleTable);
  return {
    ...rest,
    emitId,
    allowOutsideClick, allowEscapeKey, focusConfirm,
    showConfirmButton, showDenyButton, showCancelButton,
    confirmButtonText, denyButtonText, cancelButtonText,
    reverseButtons, styleTable,
  };
};
