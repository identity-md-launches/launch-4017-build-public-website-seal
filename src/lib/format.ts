export const short = (value: string) => `${value.slice(0, 6)}…${value.slice(-4)}`;

const dateTime = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "UTC",
});

export const sealedDate = (seconds: number) => `${dateTime.format(new Date(seconds * 1000))} UTC`;

export const byteCount = (size: number) => `${size.toLocaleString("en-US")} ${size === 1 ? "byte" : "bytes"}`;
