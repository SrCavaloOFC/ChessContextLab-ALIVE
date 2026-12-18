// Peças e ícones vetoriais da interface. Todos os traços são locais.
const paths = {
  home: "M3 10L12 3 21 10V21H15V14H9V21H3Z",
  menu: "M3 5H21M3 12H21M3 19H21",
  bot: "M4 7H20V20H4ZM8 12V14M16 12V14M12 7V3M10 3H14M1 12V16M23 12V16M9 17H15",
  puzzle: "M3 4H9A3 3 0 1 1 15 4H20V10A3 3 0 1 1 20 16V21H14A3 3 0 1 0 8 21H3V15A3 3 0 1 0 3 9Z",
  calendar: "M3 5H21V21H3ZM7 3V7M17 3V7M3 10H21M9 16L11 18L16 13",
  study: "M3 3V21H21M6 16L10 10L14 13L21 5M16 5H21V10",
  stats: "M4 20V12H8V20ZM10 20V5H14V20ZM16 20V9H20V20Z",
  audio: "M4 9H8L13 4V20L8 15H4ZM16 8Q20 12 16 16M19 5Q26 12 19 19",
  muted: "M4 9H8L13 4V20L8 15H4ZM17 10L21 14M17 14L21 10",
  clock: "M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12M12 6V12L16 15",
  award: "M5 3H19V9A7 7 0 0 1 5 9ZM5 5H2V8Q2 12 6 12M19 5H22V8Q22 12 18 12M12 16V21M7 21H17",
  star: "M12 2L15 9L22 10L17 15L18 22L12 18L6 22L7 15L2 10L9 9Z",
  bolt: "M14 2L4 14H11L10 22L20 9H13Z",

  board: "M3 3h18v18H3zM3 12h18M12 3v18M5 5h5v5H5zm9 9h5v5h-5z",
  books: "M3 4h4v16H3zM10 4v16M13 5l4-1 4 15-4 1z",
  history: "M3 11a9 9 0 1 1 2 7M3 5v6h6M12 7v5l4 2",
  settings:
    "M9 4l1-2h4l1 2 2 1 2-.3 2 3.5-1.5 2v3.6l1.5 2-2 3.5-2-.3-2 1-1 2h-4l-1-2-2-1-2 .3-2-3.5 1.5-2v-3.6L3 8.2l2-3.5L7 5z M15.5 12a3.5 3.5 0 1 0-7 0 3.5 3.5 0 0 0 7 0",
  flip: "M4 8h16l-4-4M20 16H4l4 4",
  shuffle:
    "M3 6h2c6 0 7 12 13 12h3m-3-3 3 3-3 3M3 18h2c2 0 3.5-1.5 5-3.5m4-5C15.5 7 16.5 6 18 6h3l-3-3m3 3-3 3",
  down: "M6 9l6 6 6-6",
  play: "M6 3.8v16.4L20 12z",
  eye: "M3 3l18 18M9 5a11 11 0 0 1 13 7l-3 4M5 7l-3 5q5 10 15 6M10 10a3 3 0 0 0 4 4",
  first: "M6 5v14M18 5l-7 7 7 7",
  prev: "M15 5l-7 7 7 7",
  next: "M9 5l7 7-7 7",
  last: "M18 5v14M6 5l7 7-7 7",
  close: "M5 5l14 14M19 5 5 19",
  plus: "M4 12h16M12 4v16",
  undo: "M9 5l-6 6 6 6M3 11h11q7 0 7 8",
  reload: "M4 10a8 8 0 1 1 1 7M4 4v6h6",
  flag: "M5 22V4c5-5 9 5 15 0v10c-7 4-10-5-15 0",
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0m-2 5 6 6",
  upload: "M12 16V3M6 9l6-6 6 6M3 15v5h18v-5",
  check: "M4 12l5 5L20 6",
  user: "M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0",
};
function icon(name) {
  return (
    '<svg class="glyph" aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" fill="' +
    (name === "play" ? "currentColor" : "none") +
    '"><path d="' +
    paths[name] +
    '"/></svg>'
  );
}
const base = '<path d="M13 49Q9 51 8 56H56Q55 51 51 49Z"/><path class="line" d="M14 49H50"/>';
const drawings = {
  p: '<path d="M14 49C15 41 24 40 24 33H22Q18 31 22 28L26 27A10 10 0 1 1 38 27L42 28Q46 31 42 33H40C40 40 49 41 50 49Z"/><path class="line" d="M24 33H40M26 27H38"/>',
  r: '<path d="M13 49V44L18 40V25L12 20V9H21V15H27V9H37V15H43V9H52V20L46 25V40L51 44V49Z"/><path class="line" d="M14 20H50M18 25H46M18 40H46M14 44H50"/>',
  n: '<path d="M13 49C15 39 29 36 31 24L22 31L16 32L12 36L5 31L17 13L18 5L25 10L29 5L31 10C49 12 55 31 51 49Z"/><path class="line" d="M31 16Q47 24 43 47M9 31L12 29M18 20L22 18L21 21Z"/>',
  b: '<circle cx="32" cy="8" r="4"/><path d="M13 49Q17 44 27 41V37C9 30 22 18 32 12C42 18 55 30 37 37V41Q47 44 51 49Z"/><path class="line" d="M24 37H40M25 41H39M39 18L30 28"/>',
  q:
    '<path d="M14 49L17 42L8 19L22 31L20 14L29 29L32 10L35 29L44 14L42 31L56 19L47 42L50 49Z"/><path class="line" d="M17 42Q32 37 47 42M16 45Q32 41 48 45"/>' +
    [
      [8, 18],
      [20, 13],
      [32, 9],
      [44, 13],
      [56, 18],
    ]
      .map(([x, y]) => '<circle cx="' + x + '" cy="' + y + '" r="3.5"/>')
      .join(""),
  k: '<path fill="none" stroke-width="3.6" d="M32 4V16M26 9H38"/><path d="M14 49L16 41C-1 23 16 15 26 23Q26 16 32 15Q38 16 38 23C48 15 65 23 48 41L50 49Z"/><path class="line" d="M26 23Q32 28 32 36Q32 28 38 23M16 41Q32 34 48 41M16 45Q32 39 48 45"/>',
};
function piece(p) {
  const type = p.toLowerCase();
  return (
    '<svg aria-hidden="true" class="piece ' +
    (type === p ? "black" : "white") +
    '" viewBox="0 0 64 64" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round">' +
    drawings[type] +
    base +
    "</svg>"
  );
}
document.querySelectorAll("[data-icon]").forEach((el) => (el.outerHTML = icon(el.dataset.icon)));
document.querySelectorAll("[data-piece]").forEach((el) => (el.outerHTML = piece(el.dataset.piece)));
