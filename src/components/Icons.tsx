type IconProps = { size?: number };
const base = (size: number) =>
  ({ width: size, height: size, viewBox: "0 0 20 20", fill: "none", stroke: "currentColor", strokeWidth: 1.75, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true }) as const;

export const XLogo = ({ size = 18 }: IconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M18.24 2.25h3.31l-7.23 8.26 8.5 11.24h-6.66l-5.21-6.82-5.97 6.82H1.67l7.73-8.84L1.25 2.25h6.83l4.71 6.23 5.45-6.23Zm-1.16 17.52h1.83L7.08 4.13H5.12l11.96 15.64Z" />
  </svg>
);
export const CloseIcon = ({ size = 18 }: IconProps) => <svg {...base(size)}><path d="m5 5 10 10M15 5 5 15" /></svg>;
export const UploadIcon = ({ size = 18 }: IconProps) => <svg {...base(size)}><path d="M10 13V3.5M6.5 7 10 3.5 13.5 7M3.5 12.5v2.75c0 .7.55 1.25 1.25 1.25h10.5c.7 0 1.25-.55 1.25-1.25V12.5" /></svg>;
export const IntactIcon = ({ size = 18 }: IconProps) => <svg {...base(size)}><path d="m4 10.5 4 4 8-9" /></svg>;
export const ChangedIcon = ({ size = 18 }: IconProps) => <svg {...base(size)}><path d="M4 7.5h12M4 12.5h12M12.5 4l-5 12" /></svg>;
