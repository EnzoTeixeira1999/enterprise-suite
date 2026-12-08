const paths = {
  check: "m5 12 4 4L19 6",
  play: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM10 8l6 4-6 4z",
  pause: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM9 8v8m6-8v8",
  warning: "M12 3 2 21h20L12 3Zm0 6v5m0 3h.01",
  grid: "M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h7v7h-7z",
  list: "M8 5h13M8 12h13M8 19h13M3 5h.01M3 12h.01M3 19h.01",
  file: "M5 2h10l4 4v16H5zm9 0v6h5M8 12h8m-8 4h8",
  route: "M6 20a3 3 0 1 1 0-6 3 3 0 0 1 0 6ZM18 10a3 3 0 1 1 0-6 3 3 0 0 1 0 6ZM9 17h5a3 3 0 0 0 0-6h-4a3 3 0 0 1 0-6h4",
  building: "M3 21h18M5 21V8l7-4v17m0-12h7v12M8 10h1m-1 4h1m-1 4h1m6-5h1m-1 4h1",
  partner: "m2 9 4-4 6 2 4-2 6 5-4 5-3 3a2 2 0 0 1-3 0l-5-5M6 5 3 13l3 2m10-10 4 8m-3 2-6-5-2 1-2-1 3-3m0 10 2 2",
  cube: "m12 2 9 5v10l-9 5-9-5V7l9-5ZM3 7l9 5 9-5m-9 5v10m-4-17 9 5",
  stack: "m12 3 9 5-9 5-9-5 9-5ZM3 12l9 5 9-5M3 16l9 5 9-5",
  truck: "M2 5h13v13H2zm13 4h4l3 4v5h-7M7 21a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm11 0a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z",
  search: "M16 10a6 6 0 1 1-12 0 6 6 0 0 1 12 0Zm-2 5 6 6",
  filter: "M3 4h18l-7 8v6l-4 2v-8L3 4Z",
  arrow: "m9 5 7 7-7 7",
  doubleArrow: "m5 6 6 6-6 6m6-12 6 6-6 6",
  info: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM12 11v5m0-8h.01",
  refresh: "M21 11a9 9 0 0 0-15-6L3 8m0-5v5h5M3 13a9 9 0 0 0 15 6l3-3m-5 0h5v5",
  exit: "M10 5H4v14h6m-1-7h12m-4-4 4 4-4 4",
  pin: "M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Zm-8-3a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z",
  link: "m9 15 6-6m-7 8-1 1a4 4 0 0 1-5-5l4-4a4 4 0 0 1 5 0m5-2 1-1a4 4 0 0 1 5 5l-4 4a4 4 0 0 1-5 0",
  plus: "M12 4v16M4 12h16",
  download: "M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5",
  edit: "m4 16-1 5 5-1L21 7l-4-4L4 16Zm11-11 4 4",
  clock: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Zm-10-6v7l4 2",
} as const;

export default function PartyIcon({ name }: { name: keyof typeof paths }) {
  return <svg className="party-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="var(--tracepass-icon-stroke, 1.55)" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>;
}
