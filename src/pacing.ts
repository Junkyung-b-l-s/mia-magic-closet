import { read } from "./saves";

export const speechReadyMs = 160;

export const speeds = [
  { title: "더 천천히", value: 0.65 },
  { title: "천천히", value: 0.75 },
  { title: "보통", value: 1 },
];

export function voiceRate() {
  const speed = read<unknown>("speed", 0.75);
  return speeds.find((row) => row.value === speed)?.value ?? 0.75;
}

export function patient() {
  return read<unknown>("longWait", false) === true;
}

export function listeningTimes(long: boolean) {
  return long
    ? { start: 32000, incomplete: 15000, short: 8500, sentence: 4200, limit: 90000 }
    : { start: 22000, incomplete: 10000, short: 5200, sentence: 2400, limit: 65000 };
}
