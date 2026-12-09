import * as Hob from "@tir.jp/hob";
import * as Sal from "../src/index.mjs";

const makeButton = (label, handle) => ["BUTTON", {onclick: (e) => (e.preventDefault(), handle(e))}, label];

const closeIn3sec = () => setTimeout(() => Sal.emitCancel(), 3000);

const svgIcon = ["SVG", {width: "2em", height: "2em", viewBox: "0 0 100 100"},
  ["circle", {cx: 30, cy: 30, r: 30}],
  ["circle", {cx: 70, cy: 70, r: 30}],
];

const longMessage = "This is a fairly long sentence used to overflow the dialog window. ".repeat(40);

const mainAsync = async () => {
  document.body.appendChild(Hob.build(["DIV", {style: {height: "95vh", textAlign: "center", alignContent: "center"}},
    [makeButton, 'inspect returned value', async () => {
      const result = await Sal.fire({
        title: "Are you ok?",
        text: "(allowOutsideClick=true, allowEscapeKey=true)",
        showConfirmButton: true,
        showDenyButton: true,
        showCancelButton: true,
        allowOutsideClick: true,
        allowEscapeKey: true,
        focusConfirm: true,
      });
      await Sal.fire({
        title: "result value",
        text: (result === undefined) ? "undefined" : JSON.stringify(result),
        allowOutsideClick: true,
        allowEscapeKey: true,
        focusConfirm: true,
      });
    }],
    ["BR"],
    [makeButton, 'display input form', async () => {
      const id = "mock-custom-html-input-text";
      const result = await Sal.fire({
        html: ["DIV",
          ["INPUT", {type: "text", id}],
          [makeButton, "submit", () => Sal.emitResult(document.getElementById(id).value)],
        ],
        showConfirmButton: false,
        allowOutsideClick: true,
      });
      if (result != null) {
        await Sal.fire({text: `your input: ${result}`});
      }
    }],
    ["BR"],
    [makeButton, 'display svg', () => Sal.fire({html: svgIcon})],
    ["BR"],
    [makeButton, 'multi-line messages', () => Sal.fire({text: "縦\n書\nき"})],
    ["BR"],
    ["BR"],
    [makeButton, 'title, message, button', () => Sal.fire({title: "hello", text: "hi!"})],
    [makeButton, '(nothing), message, button', () => Sal.fire({text: "hi!"})],
    [makeButton, 'title, (nothing), button', () => Sal.fire({title: "hello"})],
    [makeButton, '(nothing), (nothing), button', () => Sal.fire({})],
    ["BR"],
    [makeButton, 'title, message, (nothing)', () => (closeIn3sec(), Sal.fire({showConfirmButton: false, title: "hello", text: "hi!"}))],
    [makeButton, '(nothing), message, (nothing)', () => (closeIn3sec(), Sal.fire({showConfirmButton: false, text: "hi!"}))],
    [makeButton, 'title, (nothing), (nothing)', () => (closeIn3sec(), Sal.fire({showConfirmButton: false, title: "hello"}))],
    [makeButton, '(nothing), (nothing), (nothing)', () => (closeIn3sec(), Sal.fire({showConfirmButton: false}))],
    ["BR"],
    ["BR"],
    // NB: the content must scroll inside the window here, so that the title
    //     and the buttons stay on the screen.
    [makeButton, 'title, long-message, button', () => Sal.fire({title: "long message", text: longMessage})],
    [makeButton, '(nothing), long-message, (nothing)', () => (closeIn3sec(), Sal.fire({showConfirmButton: false, text: longMessage}))],
    ["BR"],
    ["BR"],
    // NB: params.preempt suspends the dialog shown now without closing it, and
    //     the suspended one is shown again when the preempting one is closed
    //     (see "Preempting the queue" in README.md). the setTimeout stands in
    //     for an event which must be shown at once.
    [makeButton, 'preempt (suspend the shown dialog)', () => {
      const first = Sal.fire({
        title: "first dialog",
        text: "A preempting dialog cuts in 1 second later. Close that one first.",
      });
      setTimeout(() => Sal.fire({
        title: "preempt: true",
        text: "This dialog suspended the first one, without closing it.\nClose this one to show the first one again.",
        preempt: true,
      }), 1000);
      return first;
    }],
  ]));
};

mainAsync();
