/**
 * Perene wordmark — the approved logotype, cut from the master logo file
 * (public/brand/wordmark-mask.png) and drawn as a CSS mask so it takes the
 * surrounding text colour (forest in the nav, cream in the footer, lime in the
 * hero). Sized in em, so it scales with the font size it sits in.
 * Never retype the name in a font where the logo belongs.
 */
const ASPECT = 779 / 181;

export default function Wordmark({ className = "" }) {
  return (
    <span
      role="img"
      aria-label="Perene"
      className={`inline-block align-baseline ${className}`}
      style={{
        height: "1.05em",
        width: `${1.05 * ASPECT}em`,
        verticalAlign: "-0.12em",
        backgroundColor: "currentColor",
        WebkitMaskImage: "url(/brand/wordmark-mask.png)",
        maskImage: "url(/brand/wordmark-mask.png)",
        WebkitMaskSize: "contain",
        maskSize: "contain",
        WebkitMaskRepeat: "no-repeat",
        maskRepeat: "no-repeat",
        WebkitMaskPosition: "left center",
        maskPosition: "left center",
      }}
    />
  );
}
