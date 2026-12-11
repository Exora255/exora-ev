import { LOGO_PATHS, LOGO_VIEWBOX } from '@/lib/logoPaths';

/** The client's mark, re-drawn as SVG from the traced logo. variant: brand colours, light (for dark backgrounds) or outline. */
export default function LogoMark({ variant = 'light', className, style }: { variant?: 'brand' | 'light' | 'outline'; className?: string; style?: React.CSSProperties }) {
  const fill = (c: string) => variant === 'outline' ? 'none' : c === 'gold' ? '#d4af37' : variant === 'brand' ? '#182f58' : '#f3efe6';
  return (
    <svg viewBox={LOGO_VIEWBOX} className={className} style={style} aria-hidden>
      {LOGO_PATHS.map((p, i) => (
        <path key={i} d={p.d} fill={fill(p.c)} stroke={variant === 'outline' ? '#d4af37' : 'none'} strokeWidth={variant === 'outline' ? 3 : 0}
          pathLength={1} className={`lp lp-${p.c}`} />
      ))}
    </svg>
  );
}
