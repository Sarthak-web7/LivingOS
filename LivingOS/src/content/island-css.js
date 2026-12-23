// The island's styles, from the approved mockups (pill-look-v2 option A, island-moments), in the new
// tab's frosted glass rather than black: smoked enough that grey text holds on a white page, see-through
// enough to take the page's colours. They go into a constructed stylesheet, which a page's CSP can't block.
export const ISLAND_CSS = `
  :host { all: initial; }
  .spot {
    --f: Inter, system-ui, -apple-system, 'Segoe UI', sans-serif;
    --paper: #ededed; --ash: #b9b9c1; --day: #9dbdff; --amber: #e9b44c;
    --glass: rgba(18, 18, 22, .72);
    --sheen: linear-gradient(to bottom, rgba(255,255,255,.07), rgba(255,255,255,0) 60%);
    --frost: blur(22px) saturate(1.7);
    --rim: inset 0 1px 0 rgba(255,255,255,.18), inset 0 0 0 1px rgba(255,255,255,.1);
    --drop: 0 10px 30px rgba(0,0,0,.24);
    --well: rgba(255,255,255,.1);
    position: fixed; z-index: 2147483647;
    display: flex; flex-direction: column;
    font: 500 13px/1 var(--f); color: var(--paper);
    -webkit-font-smoothing: antialiased; text-align: left;
  }
  .spot.r { right: 16px; align-items: flex-end; --ox: 100%; }
  .spot.l { left: 16px; align-items: flex-start; --ox: 0%; }
  .spot.t { top: 16px; --oy: 0%; }
  .spot.b { --oy: 100%; }
  .spot[hidden] { display: none; }

  /* The glass: one shape that stays on screen and springs to the size of what it shows (the script
     sets its size and animates it). What it shows sits in a face pinned to the island's corner, so a
     new shape grows out of that corner; a face on its way out fades over the new one. */
  .shell {
    position: relative; flex: none; overflow: hidden;
    border-radius: 19px;
    background-image: var(--sheen); background-color: var(--glass);
    -webkit-backdrop-filter: var(--frost); backdrop-filter: var(--frost);
    box-shadow: var(--rim), var(--drop);
    transition: background-color .2s ease, box-shadow .35s ease;
  }
  .shell.wide { --drop: 0 14px 36px rgba(0,0,0,.28); }
  /* Where nothing counts: a grey number and an empty ring keep it quiet, and the glass keeps it in
     sight on a dark page. */
  .shell:has(> .face:not(.out) > .isl:hover) { background-color: rgba(28, 28, 33, .74); }
  /* The capsule fills the glass, which clips: its focus ring goes on the glass. */
  .shell:has(> .face:not(.out) > .isl:focus-visible) { outline: 2px solid var(--day); outline-offset: 2px; }
  .isl:focus-visible { outline: none; }
  .face { position: absolute; display: grid; width: max-content; transform-origin: var(--ox) var(--oy); }
  .spot.r .face { right: 0; }
  .spot.l .face { left: 0; }
  .spot.t .face { top: 0; }
  .spot.b .face { bottom: 0; }
  .face.out { pointer-events: none; }
  /* A minute rolling over: the new character rises in, the old one rises out over it. */
  .roll { position: relative; display: inline-block; white-space: pre; }
  .roll .in { display: inline-block; white-space: pre; }
  .roll .was { position: absolute; left: 0; top: 0; white-space: pre; }
  button {
    all: unset; box-sizing: border-box; cursor: pointer;
    font: inherit; color: inherit;
  }
  button:focus-visible { outline: 2px solid var(--day); outline-offset: 2px; }
  .num { font-variant-numeric: tabular-nums; }
  svg { display: block; flex: none; }

  /* A thin ring cut out of a disc with a mask, so the glass shows through its middle. */
  .ring {
    --rw: 2.5px;
    position: relative; flex: none; display: grid; place-items: center;
    width: 24px; height: 24px; border-radius: 50%;
    color: var(--c);
  }
  .ring::before {
    content: ''; position: absolute; inset: 0; border-radius: 50%;
    background: conic-gradient(var(--c) calc(var(--p) * 1%), rgba(255,255,255,.16) 0);
    -webkit-mask: radial-gradient(farthest-side, transparent calc(100% - var(--rw) - .5px), #000 calc(100% - var(--rw)));
    mask: radial-gradient(farthest-side, transparent calc(100% - var(--rw) - .5px), #000 calc(100% - var(--rw)));
  }
  .ring .core { position: relative; width: 17px; height: 17px; border-radius: 50%; display: grid; place-items: center; }
  .ring .core::after { content: ''; width: 7px; height: 7px; border-radius: 50%; background: var(--c); }
  .ring.off { --c: rgba(255,255,255,.4); }
  .ring.off .core::after { background: none; box-shadow: inset 0 0 0 1.5px rgba(255,255,255,.45); }
  .ring.icon .core::after { display: none; }
  .dim { color: var(--ash); }

  .isl {
    display: inline-flex; align-items: center; gap: 26px;
    height: 38px; padding: 0 15px 0 8px; border-radius: 19px;
    font: 600 14px/1 var(--f);
    touch-action: none; user-select: none; -webkit-user-select: none;
  }
  .isl.dragging { cursor: grabbing; }

  .isx {
    box-sizing: border-box; width: 286px; max-width: calc(100vw - 32px);
    border-radius: 26px; padding: 16px 16px 14px;
  }
  .top { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
  .lab { display: flex; align-items: center; gap: 7px; font: 500 11.5px/1 var(--f); color: var(--ash); }
  .lab .ring { --rw: 2px; width: 18px; height: 18px; }
  .lab .ring .core { width: 13px; height: 13px; }
  .lab .ring .core::after { width: 5px; height: 5px; }
  .xbtn { width: 22px; height: 22px; border-radius: 50%; background: var(--well); display: grid; place-items: center; color: var(--ash); flex: none; }
  .xbtn:hover { color: var(--paper); }
  .ttl { font: 600 15px/1.25 var(--f); margin: 12px 0 2px; overflow-wrap: anywhere; }
  .big { display: flex; align-items: baseline; gap: 8px; margin-top: 6px; }
  .big .n { font: 600 30px/1 var(--f); letter-spacing: -.5px; }
  .big .of { font: 400 12.5px/1 var(--f); color: var(--ash); }
  .prog { height: 4px; border-radius: 2px; background: rgba(255,255,255,.14); margin: 12px 0 14px; overflow: hidden; }
  .prog span { display: block; height: 100%; width: calc(var(--p) * 1%); background: var(--c); border-radius: 2px; }
  .acts { display: flex; align-items: center; gap: 8px; }
  .big + .acts { margin-top: 14px; }
  .btn {
    display: inline-flex; align-items: center; gap: 6px; white-space: nowrap;
    height: 30px; padding: 0 13px; border-radius: 15px;
    background: var(--well); color: var(--paper); font: 500 12.5px/30px var(--f);
  }
  .btn:hover { background: rgba(255,255,255,.16); }
  .btn.light { background: var(--paper); color: #0b0b0c; }
  .btn.light:hover { background: #fff; }
  .btn.quiet { margin-left: auto; padding: 0 4px; background: none; color: var(--ash); }
  .btn.quiet:hover { color: var(--paper); }

  .list { margin-top: 8px; max-height: 50vh; overflow: auto; display: flex; flex-direction: column; }
  .opt { display: flex; align-items: center; gap: 10px; padding: 9px 8px; border-radius: 10px; font: 500 13px/1.2 var(--f); }
  .opt:hover, .opt.on { background: rgba(255,255,255,.08); }
  .opt .sw { width: 8px; height: 8px; border-radius: 50%; flex: none; background: var(--c); }
  .opt .t { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .opt .m { margin-left: auto; color: var(--ash); }
  .opt .tick { color: var(--c); }
  .sub { font: 500 11px/1 var(--f); color: var(--ash); padding: 12px 8px 6px; }
  /* The quiet card's tasks to start the timer for, under the day's number. */
  .pick { margin: 10px -6px 0; }
  .pick .sub { padding-top: 4px; }
  .starts { margin-top: 0; max-height: 190px; }

  /* After ×: Hidden, with Undo, for a few seconds; then the island shrinks away. */
  .undo {
    display: inline-flex; align-items: center; gap: 14px;
    height: 38px; padding: 0 4px 0 15px; border-radius: 19px;
  }
  .undo .t { color: var(--ash); }

  .ask {
    box-sizing: border-box; display: inline-flex; align-items: center; gap: 10px;
    min-height: 44px; max-width: min(330px, calc(100vw - 32px)); padding: 7px 7px 7px 10px; border-radius: 22px;
  }
  .ask .q { font: 500 12.5px/1.3 var(--f); margin-right: 2px; }
  .ask .q b { font-weight: 600; }

  /* A heads-up: the wide capsule with one action and a ×. */
  .note { padding-right: 6px; }
  .note .q b { font-weight: 600; }
  .note .xbtn { width: 24px; height: 24px; }

  /* The drift check and the review's card: the open card's glass, narrower. */
  .isx.drift { width: 260px; }
  .isx.review { width: 300px; }
  .lab b { font-weight: 600; color: var(--paper); }
  .prompt { font: 600 15px/1.25 var(--f); margin: 12px 0 4px; }
  .drift .list { margin: 10px 0 0; gap: 6px; }
  .opt.plain { padding: 11px 12px; border-radius: 12px; background: rgba(255,255,255,.08); }
  .opt.plain:hover { background: rgba(255,255,255,.14); }
  .more { margin-top: 6px; display: flex; }
  .more .btn.quiet { margin-left: 0; }
  .nums { font: 400 12px/1.3 var(--f); color: var(--ash); margin: 10px 0 2px; }
  .rows { margin: 6px -8px 12px; }
  /* A task: its colour, title and minutes, with Done and Tomorrow under the title. */
  .row { display: grid; grid-template-columns: 8px 1fr auto; column-gap: 10px; row-gap: 8px; align-items: center; padding: 9px 8px; font: 500 13px/1.2 var(--f); }
  .row + .row { border-top: 1px solid rgba(255,255,255,.07); }
  .row .sw { width: 8px; height: 8px; border-radius: 50%; background: var(--c); }
  .row .t { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .row .m { color: var(--ash); font-size: 12px; }
  .row .btns { grid-column: 2 / 4; display: flex; gap: 6px; }
  .btn.sm { height: 24px; padding: 0 9px; border-radius: 12px; font: 500 11.5px/24px var(--f); }

  /* The way into the chat, at the end of every card: a field you press. */
  .tell {
    display: block; width: 100%; height: 34px; margin-top: 14px; padding: 0 13px; border-radius: 17px;
    background: rgba(255,255,255,.06); box-shadow: inset 0 0 0 1px rgba(255,255,255,.09);
    color: var(--ash); font: 500 12.5px/34px var(--f);
  }
  .tell:hover { background: rgba(255,255,255,.12); color: var(--paper); }

  /* The chat: what you said on the right, what changed on the left, and the box to type in. */
  .isx.chat { width: 300px; padding-bottom: 12px; }
  .talk { display: flex; flex-direction: column; gap: 8px; max-height: min(260px, 45vh); overflow: auto; overscroll-behavior: contain; scrollbar-width: none; }
  .talk:not(:empty) { margin-top: 14px; }
  .me, .it { font: 500 13px/1.4 var(--f); white-space: pre-line; overflow-wrap: anywhere; user-select: text; -webkit-user-select: text; }
  .me { align-self: flex-end; max-width: 85%; padding: 7px 11px; border-radius: 14px; background: rgba(255,255,255,.14); }
  .it { align-self: flex-start; max-width: 95%; padding: 2px 2px 4px; }
  .it .btn { display: flex; width: max-content; margin-top: 8px; }
  .undone { display: block; margin-top: 4px; color: var(--ash); font-size: 12px; }
  .dots { display: flex; gap: 4px; padding: 8px 2px; }
  .dots i { width: 5px; height: 5px; border-radius: 50%; background: var(--ash); animation: dot 1.1s ease-in-out infinite; }
  .dots i:nth-child(2) { animation-delay: .15s; }
  .dots i:nth-child(3) { animation-delay: .3s; }
  @keyframes dot { 0%, 60%, 100% { opacity: .35; } 30% { opacity: 1; } }
  .field {
    display: flex; align-items: flex-end; gap: 6px; margin-top: 12px; padding: 4px 4px 4px 13px; border-radius: 19px;
    background: rgba(255,255,255,.08); box-shadow: inset 0 0 0 1px rgba(255,255,255,.1);
  }
  .field:focus-within { box-shadow: inset 0 0 0 1px rgba(157,189,255,.6); }
  .say {
    all: unset; box-sizing: border-box; flex: 1; min-width: 0; min-height: 30px; max-height: 84px; padding: 6px 0;
    field-sizing: content; overflow-y: auto; scrollbar-width: none; cursor: text;
    font: 500 13px/18px var(--f); color: var(--paper); caret-color: var(--day);
    white-space: pre-wrap; overflow-wrap: anywhere; user-select: text; -webkit-user-select: text;
  }
  .say::placeholder { color: var(--ash); opacity: .8; }
  .send { width: 30px; height: 30px; border-radius: 50%; display: grid; place-items: center; flex: none; background: var(--paper); color: #0b0b0c; }
  .send:hover { background: #fff; }
  .say:placeholder-shown + .send { background: var(--well); color: var(--ash); }

  /* Once, on the glass, when a question or heads-up arrives (after the shape settles) or the timer fills. */
  .shell.glow { animation: glow 2.4s ease-in-out .6s 1; }
  .shell.full { animation: full 2.4s ease-in-out .3s 1; }
  @keyframes glow {
    0%, 100% { box-shadow: var(--rim), var(--drop), 0 0 0 0 rgba(157,189,255,0); }
    45% { box-shadow: var(--rim), var(--drop), 0 0 0 6px rgba(157,189,255,.35); }
  }
  @keyframes full {
    0%, 100% { box-shadow: var(--rim), var(--drop), 0 0 0 0 rgba(233,180,76,0); }
    45% { box-shadow: var(--rim), var(--drop), 0 0 0 6px rgba(233,180,76,.35); }
  }
  @media (prefers-reduced-motion: reduce) { .shell.glow, .shell.full, .dots i { animation: none; } }
`
