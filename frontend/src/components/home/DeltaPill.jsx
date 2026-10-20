const DELTA_SHAPE = {
  up: "M8 1.4 15.2 14H.8Z",
  down: "M8 14.6.8 2h14.4Z",
  flat: "M1.6 6h12.8v4H1.6Z",
};

export function DeltaPill({ direction, children }) {
  const tone =
    direction === "up" ? "up" : direction === "down" ? "down" : "flat";
  return (
    <span className={`delta delta-${tone}`}>
      <svg
        className="delta-glyph"
        viewBox="0 0 16 16"
        aria-hidden="true"
        focusable="false"
      >
        <path d={DELTA_SHAPE[tone]} />
      </svg>
      {children}
    </span>
  );
}
