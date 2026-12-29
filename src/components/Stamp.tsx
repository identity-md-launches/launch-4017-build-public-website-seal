import { useId } from "react";

const CHECK = "M39 61.5 53.5 76 82 44.5";

/** The mark: a milled rounded-square seal stamp. Without `struck` the face is blank. */
export function Stamp({ size, struck = true, title, className }: { size: number; struck?: boolean; title?: string; className?: string }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const ref = (name: string) => `url(#${id}${name})`;
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" fill="none" className={className} {...(title ? { role: "img", "aria-label": title } : { "aria-hidden": true })}>
      <defs>
        <linearGradient id={`${id}rim`} x1="14" y1="4" x2="104" y2="118" gradientUnits="userSpaceOnUse">
          <stop stopColor="#fbfdfe" /><stop offset=".2" stopColor="#a9b4ba" /><stop offset=".36" stopColor="#eef3f5" />
          <stop offset=".58" stopColor="#68747b" /><stop offset=".76" stopColor="#cbd4d8" /><stop offset="1" stopColor="#424d54" />
        </linearGradient>
        <linearGradient id={`${id}face`} x1="24" y1="20" x2="98" y2="102" gradientUnits="userSpaceOnUse">
          <stop stopColor="#05080a" /><stop offset=".55" stopColor="#11181c" /><stop offset="1" stopColor="#2b363c" />
        </linearGradient>
        <linearGradient id={`${id}check`} x1="42" y1="42" x2="72" y2="80" gradientUnits="userSpaceOnUse">
          <stop stopColor="#ffffff" /><stop offset=".45" stopColor="#c2ccd1" /><stop offset=".62" stopColor="#f4f8f9" /><stop offset="1" stopColor="#87939a" />
        </linearGradient>
        <linearGradient id={`${id}glint`} x1="18" y1="102" x2="70" y2="60" gradientUnits="userSpaceOnUse">
          <stop stopColor="#5fe6ff" /><stop offset="1" stopColor="#5fe6ff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect x="3" y="3" width="114" height="114" rx="31" fill={ref("rim")} />
      <rect x="4" y="4" width="112" height="112" rx="30" stroke="#fff" strokeOpacity=".5" strokeWidth="1" />
      <rect x="10.5" y="10.5" width="99" height="99" rx="24" stroke="#0a0f12" strokeOpacity=".62" strokeWidth="6" strokeDasharray="1.7 2.3" />
      <rect x="17" y="17" width="86" height="86" rx="18" fill={ref("face")} />
      <rect x="17" y="17" width="86" height="86" rx="18" stroke="#000" strokeOpacity=".7" strokeWidth="1.5" />
      <rect x="23" y="23" width="74" height="74" rx="13" stroke={ref("rim")} strokeOpacity=".55" strokeWidth="1.2" />
      <path d="M23 66v18a13 13 0 0 0 13 13h26" stroke={ref("glint")} strokeWidth="1.8" strokeLinecap="round" />
      {struck && (
        <g className="stamp-check" strokeLinecap="round" strokeLinejoin="round">
          <path d={CHECK} transform="translate(0 2.6)" stroke="#000" strokeWidth="13" />
          <path d={CHECK} stroke={ref("check")} strokeWidth="11.5" />
          <path d={CHECK} transform="translate(-.8 -2.6)" stroke="#fff" strokeOpacity=".8" strokeWidth="1.4" />
        </g>
      )}
    </svg>
  );
}
