import { assert, assertOnlyValidParams2 } from "@tir.jp/is-dev";
import * as Hob from "@tir.jp/hob";
import { validParamsKeys } from "./params.mjs";


// NB: everything which builds the dom of a dialog. nothing in here touches
//     the global document: buildDialog() returns detached nodes only.


// NB: these ids are the public hooks for e2e tests (and for the host page).
//     every dialog has them, but only one dialog exists at a time because the
//     requests are queued.
const elementIdTable = {
  layerDiv: "saltyalert-layer",
  backdropDiv: "saltyalert-backdrop",
  windowDiv: "saltyalert-window",
  titleDiv: "saltyalert-title",
  contentDiv: "saltyalert-content",
  buttonsDiv: "saltyalert-buttons",
  buttonConfirm: "saltyalert-confirm",
  buttonDeny: "saltyalert-deny",
  buttonCancel: "saltyalert-cancel",
};


const makeStyleDisplay = (isShow) => ({style: {display: (isShow ? 'inline-block' : 'none')}});


const interpose = (arr, sep) => arr.flatMap((item, i) => (i < arr.length - 1 ? [item, sep] : [item]));


// NB: the common shape of the three buttons (confirm / deny / cancel), so that
//     changing it (a css class for the hover and the press, a type, ...) is a
//     one line change. ownStyle is the one of the button, commonStyle the one
//     which all three share.
const makeButton = (spec, commonStyle) => {
  assertOnlyValidParams2(spec, ["id", "ownStyle", "isShow", "text"]);
  const {id, ownStyle, isShow, text} = spec;
  return Hob.build(["BUTTON", {type: "button", id, style: commonStyle}, {style: ownStyle}, makeStyleDisplay(isShow), text]);
};


// NB: the four shapes of params.html, one early return each. the assert above
//     them is dev-only, so an unexpected shape in a prod build simply adds
//     nothing instead of throwing. the caller guarantees html is not null.
// NB: the first item decides which reading applies, see "html arrays" in
//     README.md.
const appendHtml = (parent, html) => {
  assert(
    typeof html === 'string' || html.nodeType != null || Array.isArray(html),
    'params.html must be a string (deprecated), DOM Node, or Hiccup array',
  );
  if (typeof html === 'string') {
    console.warn('[saltyalert] params.html as string is deprecated. Use a DOM Node or Hiccup array instead. String will be treated as plain text (escaped).');
    parent.textContent = html;
    return;
  }
  if (html.nodeType != null) {
    parent.appendChild(html);
    return;
  }
  if (!Array.isArray(html)) { return }
  const first = html[0];
  // NB: a string or function first item is a Hiccup tag or component.
  const isHiccup = typeof first === 'string' || typeof first === 'function';
  if (isHiccup) {
    parent.appendChild(Hob.build(html));
    return;
  }
  for (const n of html) {
    if (n == null) continue;
    if (n.nodeType != null) {
      parent.appendChild(n);
    } else {
      parent.appendChild(parent.ownerDocument.createTextNode(String(n)));
    }
  }
};


// NB: builds the inner box of contentDiv, which holds params.html or
//     params.text (html wins). contentDiv centers it vertically, and this box
//     is the one which really takes the height of the content.
const buildInnerContentDiv = (html, text, style) => {
  const innerContentDiv = Hob.build(["DIV", {style}]);
  if (html != null) {
    appendHtml(innerContentDiv, html);
  } else if (text != null) {
    // NB: the only formatting which text gets is the linefeed. anything richer
    //     is the job of params.html, not of params.text.
    innerContentDiv.appendChild(Hob.build(["SPAN", ... interpose(text.toString().trim().split("\n"), ["BR"])]));
  }
  return innerContentDiv;
};


// NB: builds the whole dom tree of one dialog. nothing is registered to the
//     document yet, so a failure in here leaves nothing behind.
// NB: the blocks are built one by one and not as one big Hob.build tree,
//     because almost every one of them needs a reference afterwards: the
//     event handlers, the focus trap, the auto margins and the public
//     accessors (getWindow() etc).
export const buildDialog = (params) => {
  assertOnlyValidParams2(params, validParamsKeys);
  const {
    title, html, text, styleTable,
    showConfirmButton, showDenyButton, showCancelButton,
    confirmButtonText, denyButtonText, cancelButtonText, reverseButtons,
  } = params;
  const innerContentDiv = buildInnerContentDiv(html, text, styleTable.innerContentDiv);
  let titleDiv;
  if (title != null) { titleDiv = Hob.build(["H2", {id: elementIdTable.titleDiv, style: styleTable.titleDiv}, title]) }
  // NB: contentDiv is omitted when there is nothing to show, exactly like
  //     buttonsDiv below: an empty block would only add its own gap to the
  //     window, and it would make the padding depend on params.
  const hasContent = (html != null || text != null);
  const contentDiv = hasContent ? Hob.build(["DIV", {id: elementIdTable.contentDiv, style: styleTable.contentDiv}, innerContentDiv]) : undefined;
  // NB: the three buttons, in the order they are put in the dom (reversed just
  //     below when params.reverseButtons is given).
  const [buttonConfirm, buttonDeny, buttonCancel] = [
    {id: elementIdTable.buttonConfirm, ownStyle: styleTable.buttonConfirm, isShow: showConfirmButton, text: confirmButtonText},
    {id: elementIdTable.buttonDeny, ownStyle: styleTable.buttonDeny, isShow: showDenyButton, text: denyButtonText},
    {id: elementIdTable.buttonCancel, ownStyle: styleTable.buttonCancel, isShow: showCancelButton, text: cancelButtonText},
  ].map((spec) => makeButton(spec, styleTable.commonButton));
  const buttons = [buttonConfirm, buttonDeny, buttonCancel];
  if (reverseButtons) { buttons.reverse() }
  // NB: buttonsDiv is omitted when no button is visible. It would become an
  //     empty block of windowDiv and take a part of the free space of it,
  //     which breaks the centering of the blocks.
  const hasAnyButton = (showConfirmButton || showDenyButton || showCancelButton);
  const buttonsDiv = hasAnyButton ? Hob.build(["DIV", {id: elementIdTable.buttonsDiv, style: styleTable.buttonsDiv}, ... buttons]) : undefined;
  // NB: the free space left by minHeight goes above the first block and below
  //     the last one, so the blocks are centered as a group and the gap
  //     between them stays the one of `gap`. auto margins are used instead of
  //     justify-content: center because they become 0 when there is no free
  //     space at all (an overflow), which keeps the top of the content
  //     reachable while a centered overflow is clipped and unscrollable.
  const blocks = [titleDiv, contentDiv, buttonsDiv].filter(Boolean);
  if (blocks.length) {
    blocks[0].style.marginTop = "auto";
    blocks[blocks.length - 1].style.marginBottom = "auto";
  }
  // NB: tabIndex (not tabindex) is needed because hob assigns unknown keys as
  //     a property. it makes the window focusable as the last resort of the
  //     initial focus, exactly like the popup of sweetalert2.
  const windowDiv = Hob.build(["DIV", {id: elementIdTable.windowDiv, style: styleTable.windowDiv, tabIndex: -1}, titleDiv, contentDiv, buttonsDiv]);
  const backdropDiv = Hob.build(["DIV", {id: elementIdTable.backdropDiv, style: styleTable.backdropDiv}]);
  const layerDiv = Hob.build(["DIV", {id: elementIdTable.layerDiv, style: styleTable.layerDiv}, backdropDiv, windowDiv]);
  return {layerDiv, backdropDiv, windowDiv, titleDiv, contentDiv, buttonsDiv, buttonConfirm, buttonDeny, buttonCancel};
};
