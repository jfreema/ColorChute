/** A batting helmet from the side, bill to the left, drawn like the other icons */
export function HelmetIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {/* the shell: crown, back, and the ear flap coming down past the ear */}
      <path d="M6.5 12.5C6.5 7.6 10.2 4 14.6 4 18.8 4 22 7.2 22 11.4V17a2.5 2.5 0 0 1-2.5 2.5h-4.2a2 2 0 0 1-2-2v-2.3a2.7 2.7 0 0 0-2.7-2.7Z" />
      {/* the bill */}
      <path d="M6.5 12.5 2 13.6" />
      {/* the ear hole */}
      <path d="M17.6 14.6h.01" />
    </svg>
  )
}
