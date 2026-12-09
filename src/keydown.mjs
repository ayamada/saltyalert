import { assertOnlyValidParams2 } from "@tir.jp/is-dev";


// NB: the keydown handling of a dialog: Esc closes it, Tab keeps the focus
//     inside it, and nothing of it must reach the host page.


// NB: sweetalert2's stopKeydownPropagation + allowEscapeKey + handleTab.
//     A keydown which started outside the dialog is stopped at window
//     (capture), because the focus easily falls back to document.body (ex.
//     after the content or the backdrop is clicked) and then a keydown
//     never goes through the dialog. Esc and Tab are handled here for the
//     same reason: they must work wherever the focus is, and the dialog
//     itself never sees a keydown whose target is document.body.
export const createKeydownHandler = (options) => {
  assertOnlyValidParams2(options, ["layerDiv", "windowDiv", "allowEscapeKey", "close"]);
  const {layerDiv, windowDiv, allowEscapeKey, close} = options;
  const focusableList = () => [...windowDiv.querySelectorAll(
    "button, input, select, textarea, a[href], [tabindex]:not([tabindex='-1'])"
  )].filter((el) => el.getClientRects().length); // NB: a hidden button is out
  return (e) => {
    if (!layerDiv.contains(e.target)) { e.stopPropagation() }
    // NB: sweetalert2 ignores a keydown during an IME composition (its
    //     issues/720, issues/2406). it is checked after stopPropagation
    //     because saltyalert never lets a keydown reach the host page anyway.
    if (e.isComposing || e.keyCode === 229) { return }
    if (e.key === "Escape") {
      if (!allowEscapeKey) { return }
      // NB: sweetalert2 prevents it even when it does not close the dialog,
      //     but saltyalert only prevents what it really consumes.
      e.preventDefault();
      // NB: exactly like the cancel button. sweetalert2 returns a dismiss
      //     reason instead, which saltyalert does not have.
      close(undefined);
      return;
    }
    if (e.key === "Tab") {
      // NB: without this, Tab moves the focus out of the dialog to the host
      //     page, where Enter / Space still activates the element
      //     (stopPropagation does not cancel the default action of a key), so
      //     a host button could be pressed while the dialog is open.
      const list = focusableList();
      if (!list.length) { windowDiv.focus() }
      else {
        // NB: the document is the one the dialog was built in, not a global.
        const i = list.indexOf(windowDiv.ownerDocument.activeElement);
        const delta = e.shiftKey ? -1 : 1;
        // NB: i < 0 means the focus is on windowDiv or has escaped outside
        const next = (i < 0) ? (e.shiftKey ? list.length - 1 : 0)
          : (i + delta + list.length) % list.length;
        list[next].focus();
      }
      e.preventDefault();
    }
  };
};
