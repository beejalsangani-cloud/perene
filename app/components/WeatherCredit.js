// Apple requires this credit wherever WeatherKit data is shown.
export default function WeatherCredit({ className = "" }) {
  return (
    <p
      className={`text-[10px] text-[#2A3D2E]/40 ${className}`}
      style={{ fontFamily: "var(--font-inter)" }}
    >
      Weather data:{" "}
      <a
        href="https://weatherkit.apple.com/legal-attribution.html"
        target="_blank"
        rel="noopener noreferrer"
        className="underline underline-offset-2 hover:text-[#2A3D2E]/70"
      >
        Apple Weather
      </a>
    </p>
  );
}
