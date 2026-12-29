/** Cyan light streaks on black. Each streak is a hot core inside two softer passes. */
const STREAKS = [
  { d: "M-120 640C260 610 620 470 940 250S1420-40 1700-120", w: 1, o: 1 },
  { d: "M-120 720C300 700 700 560 1010 330S1480 40 1720-20", w: 0.6, o: 0.75 },
  { d: "M-120 585C220 560 560 430 860 225S1330-60 1560-150", w: 0.45, o: 0.5 },
  { d: "M240 1010C620 960 960 800 1210 590S1560 330 1720 280", w: 0.8, o: 0.7 },
  { d: "M380 1030C740 985 1060 840 1300 640S1610 420 1740 380", w: 0.4, o: 0.45 },
];

const paths = (width: number) => STREAKS.map((s) => <path key={s.d} d={s.d} strokeWidth={width * s.w} opacity={s.o} />);

/** The glow and the sharp cores are separate layers, so the cores can fade out behind bare text. */
export function Backdrop() {
  return (
    <>
      <svg className="backdrop" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="streak" x1="0" y1="0" x2="1440" y2="0" gradientUnits="userSpaceOnUse">
            <stop stopColor="#22c9ee" stopOpacity="0" /><stop offset=".3" stopColor="#22c9ee" stopOpacity=".28" />
            <stop offset=".62" stopColor="#7deaff" /><stop offset=".8" stopColor="#35cdf0" stopOpacity=".55" /><stop offset="1" stopColor="#22c9ee" stopOpacity="0" />
          </linearGradient>
          <filter id="soft" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="6" /></filter>
          <filter id="wide" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="34" /></filter>
        </defs>
        <g stroke="url(#streak)" strokeLinecap="round" filter="url(#wide)" opacity=".44">{paths(70)}</g>
      </svg>
      <svg className="backdrop cores" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" fill="none" aria-hidden="true">
        <g stroke="url(#streak)" strokeLinecap="round">
          <g filter="url(#soft)" opacity=".6">{paths(9)}</g>
          {paths(2)}
        </g>
      </svg>
    </>
  );
}
