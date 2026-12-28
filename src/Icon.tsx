const paths = {
  camera:
    "M4 7h3l2-3h6l2 3h3a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2ZM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0Z",
  crown: "M3 18 1.5 6l6 4.4L12 3l4.5 7.4 6-4.4-1.5 12ZM5 21h14",
  star: "M12 2 15.1 8.4 22.2 9.4 17 14.4 18.2 21.5 12 18.1 5.8 21.5 7 14.4 1.8 9.4 8.9 8.4Z",
  sparkle: "M10 3c1 6 2 8 8 9-6 1-7 3-8 9-1-6-2-8-8-9 6-1 7-3 8-9ZM19 2v6m-3-3h6m-2 12v4m-2-2h4",
  hanger: "M9 6a3 3 0 1 1 4.6 2.5L12 9.5V11l9.5 6a1.1 1.1 0 0 1-.6 2H3.1a1.1 1.1 0 0 1-.6-2l9.5-6",
  book: "M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5Q17 3 12 6ZM12 6v14",
  heart: "M12 21 3 12A5.5 5.5 0 0 1 12 5a5.5 5.5 0 0 1 9 7Z",
  mic: "M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0ZM5 10v1a7 7 0 0 0 14 0v-1M12 18v4m-4 0h8",
  sound: "M3 9h4l5-5v16l-5-5H3ZM16 8q4 4 0 8M19 5q7 7 0 14",
  mute: "M3 9h4l5-5v16l-5-5H3ZM16 9l6 6m0-6-6 6",
  close: "m6 6 12 12M6 18 18 6",
  check: "m4 12 5 5L20 6",
  next: "M4 12h16m-7-7 7 7-7 7",
  prev: "M20 12H4m7-7-7 7 7 7",
  repeat: "M3 11a9 9 0 1 1 2 7M3 4v7h7",
  play: "M6 4v16l14-8Z",
  stop: "M6 6h12v12H6Z",
  parent: "M15 6a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM4 20v-2a8 6 0 0 1 16 0v2Z",
  lock: "M5 10h14v11H5ZM8 10V7a4 4 0 0 1 8 0v3M12 14v3",
  wand: "m5 22-3-3L15 6l3 3ZM12 9l3 3M6 2v5M3.5 4.5h5M20 13v6m-3-3h6M20 1v4m-2-2h4",
};
export type SymbolName = keyof typeof paths;

export function Icon({ name, size = 24 }: { name: SymbolName; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={"icon i-" + name}
      fill="none"
      stroke="currentColor"
      strokeWidth={2.1}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}

export function Star({ count }: { count: number }) {
  return (
    <span className="coin">
      <Icon name="star" size={22} />
      {count}
    </span>
  );
}
