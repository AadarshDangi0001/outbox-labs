/* "ONB" pixel logo, traced from the Figma file on a 17 × 7 grid. */
const GRID = [
  '.###..#...#..###.',
  '#...#.##..#.#...#',
  '#...#.#.#.#.#...#',
  '#...#.#.#.#.#.##.',
  '#...#.#.#.#.#...#',
  '#...#.#..##.#...#',
  '.###..#...#..###.',
]

const cells = GRID.flatMap((row, y) =>
  [...row].map((c, x) => (c === '#' ? { x, y } : null)).filter((v): v is { x: number; y: number } => v !== null),
)

export function Logo({ className = 'h-[30px] w-auto' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 17 7"
      className={className}
      role="img"
      aria-label="ONB"
      shapeRendering="crispEdges"
    >
      {cells.map(({ x, y }) => (
        <rect key={`${x}-${y}`} x={x} y={y} width="1.02" height="1.02" fill="#000" />
      ))}
    </svg>
  )
}
