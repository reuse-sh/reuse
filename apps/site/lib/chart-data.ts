/** Invented data for the chart examples. The same seed gives the same numbers on the server and in the browser. */
export function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return (state - 1) / 2147483646;
  };
}

export const series = <Value>(count: number, value: (index: number) => Value) =>
  Array.from({ length: count }, (_, index) => value(index));

const dayText = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

/** Day names from a date on, such as "Dec 1". */
export const days = (from: string, count: number) =>
  series(count, (index) =>
    dayText.format(Date.parse(`${from}T00:00:00Z`) + index * 86_400_000),
  );

/** Times of day at a step in minutes, such as "13:30". */
export const times = (from: number, count: number, step = 60) =>
  series(count, (index) => {
    const minutes = from * 60 + index * step;
    return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
  });

export const week = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export const longDays =
  "Monday Tuesday Wednesday Thursday Friday Saturday Sunday".split(" ");
export const weekLetters = week.map((day) => day[0]);
export const months = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(
  " ",
);
export const sum = (values: readonly (number | null)[]) =>
  values.reduce<number>((total, value) => total + (value ?? 0), 0);

/** Where the largest value is. */
export const peakOf = (values: readonly number[]) =>
  values.indexOf(Math.max(...values));

export const amount = (value: number) => value.toLocaleString("en-US");

const dollars = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});
const wholeDollars = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});
export const money = (value: number) => dollars.format(value).replace("-", "−");
export const wholeMoney = (value: number) =>
  wholeDollars.format(value).replace("-", "−");
const shortDollars = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  notation: "compact",
  maximumFractionDigits: 1,
});
/** Money on an axis, such as $1.5k. */
export const shortMoney = (value: number) =>
  shortDollars.format(value).replace("K", "k");
export const percent = (value: number) => `${Math.round(value)}%`;
