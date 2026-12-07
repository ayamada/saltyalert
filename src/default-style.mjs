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
    background: "rgba(0,0,0,0.5)",
  },
  windowDiv: {
    zIndex: 99999999,
    position: "fixed",
    minWidth: "min(32rem, 100%)",
    width: "50%",
    maxWidth: "100%",
    minHeight: "25%",
    maxHeight: "100%",
    border: "0.1rem solid #438",
    overflowX: "hidden",
    overflowY: "auto", // NB: workaround for smartphone os
    top: "50%",
    left: "50%",
    transform: "translate(-50%,-50%)",
    // NB: a flex column, not a grid: a grid distributes its free space (the one
    //     left by minHeight) equally to every row, and that put a gap between
    //     the content and the buttons. the blocks are centered as a group by
    //     auto margins instead (see the blocks below), not by
    //     justify-content: center, because a centered overflow can never be
    //     scrolled back to its top (an auto margin becomes 0 instead).
    display: "flex",
    flexDirection: "column",
    padding: "1rem",
    gap: "0.5rem",
    boxSizing: "border-box",
    borderRadius: "0.5rem",
    background: "#fff",
    color: "#555",
    boxShadow: "0 0 0.5rem rgba(0,0,0,0.5)",
    // NB: sweetalert2 hides it too (.swal2-popup:focus {outline: none}). the
    //     window is only the last resort of the initial focus and it is not
    //     reachable with Tab (tabIndex: -1), so the ring is just noise.
    outline: "none",
    fontFamily: 'Montserrat, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Oxygen-Sans, Ubuntu, Cantarell, "Helvetica Neue", Helvetica, Arial, sans-serif',
    fontSize: "1.2em",
    fontWeight: 400,
    // NB: this is the main axis (vertical) of the flex column above. it must
    //     stay flex-start: center would make the top of an overflowing content
    //     unreachable, which is what the auto margins below avoid.
    justifyContent: "flex-start",
    lineHeight: "normal",
  },
  titleDiv: {
    // NB: without this the h2 keeps the margin of the UA stylesheet (0.83em),
    //     which was added inside the padding of the content and made every
    //     layout with a title looser than the same layout without one.
    margin: 0,
    textAlign: "center",
    overflowWrap: "break-word",
    wordBreak: "break-word",
  },
  contentDiv: {
    // NB: a flex only to center innerContentDiv vertically. that box is not a
    //     flex container itself, so the content inside it is not affected.
    display: "flex",
    zIndex: 1,
    justifyContent: "center",
    margin: 0,
    // NB: a message of one line must still have some height
    minHeight: "3em",
    alignContent: "safe center",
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
    borderRadius: "0.2rem",
    fontSize: "1em",
    fontWeight: 600,
    // NB: no hover / press styles yet. they need a css class, which this
    //     inline-style design does not have. see DEV.md.
  },
  buttonConfirm: {
    backgroundColor: "#46f",
    color: "#fff",
  },
  buttonDeny: {
    backgroundColor: "#d56",
    color: "#fff",
  },
  buttonCancel: {
    backgroundColor: "#678",
    color: "#fff",
  },
};
