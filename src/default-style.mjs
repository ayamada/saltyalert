// NB: the styles of a dialog when the host gives none. params.styleTable
//     wins over them, and they are merged deeply (see params.mjs).

export const fallbackStyleTable = {
  layerDiv: {
    zIndex: 99999997,
    position: "relative",
  },
  backdropDiv: {
    zIndex: 99999998,
    position: "fixed",
    overflowX: "hidden",
    overflowY: "auto", // NB: workaround for smartphone os
    margin: "auto",
    padding: 0,
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    width: "100%",
    height: "100%",
    background: "rgba(15,23,42,0.45)",
    backdropFilter: "blur(2px)",
  },
  windowDiv: {
    zIndex: 99999999,
    position: "fixed",
    minWidth: "min(32rem, 100%)",
    width: "50%",
    maxWidth: "100%",
    minHeight: "25%",
    maxHeight: "100%",
    border: "0.1rem solid rgba(15,23,42,0.08)",
    overflowX: "hidden",
    overflowY: "auto",
    top: "50%",
    left: "50%",
    transform: "translate(-50%,-50%)",
    // NB: a flex column, not a grid: a grid spreads the free space left by
    //     minHeight over every row. the blocks are centered as a group by auto
    //     margins instead of justify-content: center (see dom.mjs).
    display: "flex",
    flexDirection: "column",
    padding: "1rem",
    gap: "0.5rem",
    boxSizing: "border-box",
    borderRadius: "0.75rem",
    background: "linear-gradient(#fff, #eef)",
    color: "#334155",
    // NB: the decorative frame: an inset shadow (a mat which follows the rounded
    //     corners) and an outline inside it, because an inline style cannot draw
    //     a ring at a distance. both are translucent, and the outline replaces
    //     the UA focus ring (sweetalert2 hides it too).
    outline: "0.0625rem solid rgba(79,70,229,0.55)",
    outlineOffset: "-0.4375rem",
    boxShadow: "inset 0 0 0 0.4375rem rgba(79,70,229,0.10), 0 1.5rem 3rem -1rem rgba(15,23,42,0.35), 0 0.25rem 0.75rem -0.25rem rgba(15,23,42,0.2)",
    fontFamily: 'Montserrat, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Oxygen-Sans, Ubuntu, Cantarell, "Helvetica Neue", Helvetica, Arial, sans-serif',
    fontSize: "1.2em",
    fontWeight: 400,
    // NB: the main axis (vertical) of the flex column above. it stays flex-start
    //     (see dom.mjs).
    justifyContent: "flex-start",
    lineHeight: "normal",
  },
  titleDiv: {
    color: "#0f172a",
    fontSize: "1.4em",
    fontWeight: 700,
    letterSpacing: "-0.01em",
    lineHeight: 1.3,
    // NB: without this the h2 keeps the margin of the UA stylesheet (0.83em),
    //     which was added inside the padding of the content and made every
    //     layout with a title looser than the same layout without one.
    margin: 0,
    textAlign: "center",
    overflowWrap: "break-word",
    wordBreak: "break-word",
  },
  contentDiv: {
    // NB: a flex only to center innerContentDiv vertically (by its auto margins).
    //     that box is not a flex container itself, so the content inside it is
    //     not affected.
    display: "flex",
    zIndex: 1,
    margin: 0,
    // NB: a message of one line must still have some height
    minHeight: "3em",
    lineHeight: 1.6,
    overflow: "auto",
    textAlign: "center",
    overflowWrap: "break-word",
    wordBreak: "break-word",
    cursor: "initial",
  },
  innerContentDiv: {
    // NB: this is what centers the box inside contentDiv
    margin: "auto",
  },
  buttonsDiv: {
    display: "flex",
    justifyContent: "center",
    width: "auto",
    height: "auto",
    margin: "0 auto",
    padding: 0,
    zIndex: 1,
    boxSizing: "border-box",
    flexWrap: "wrap",
    alignItems: "center",
  },
  commonButton: {
    display: "inline-block",
    minWidth: "6em",
    cursor: "pointer",
    margin: "0.5rem",
    padding: "1rem",
    border: "none",
    background: "initial",
    borderRadius: "0.5rem",
    fontSize: "1em",
    fontWeight: 600,
    letterSpacing: "0.01em",
    boxShadow: "0 0.25rem 0.75rem -0.25rem rgba(15,23,42,0.4)",
    // NB: no hover / press styles yet. they need a css class, which this
    //     inline-style design does not have.
  },
  buttonConfirm: {
    backgroundColor: "#4f46e5",
    boxShadow: "0 0.25rem 0.75rem -0.25rem rgba(79,70,229,0.7)",
    color: "#fff",
  },
  buttonDeny: {
    backgroundColor: "#be123c",
    boxShadow: "0 0.25rem 0.75rem -0.25rem rgba(190,18,60,0.65)",
    color: "#fff",
  },
  buttonCancel: {
    backgroundColor: "#64748b",
    boxShadow: "0 0.25rem 0.75rem -0.25rem rgba(100,116,139,0.6)",
    color: "#fff",
  },
};

// NB: fallbackStyleTable is exported (see index.mjs), so it is frozen two
//     levels deep. changing it would change the default styles of every dialog.
Object.values(fallbackStyleTable).forEach((style) => Object.freeze(style));
Object.freeze(fallbackStyleTable);
