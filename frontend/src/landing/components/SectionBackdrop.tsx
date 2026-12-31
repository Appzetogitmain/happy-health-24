interface SectionBackdropProps {
  variant: 'hero' | 'left' | 'right';
}

/** Rich brand-tinted architectural ribbons and concentric framing behind key visual stages. */
export function SectionBackdrop({ variant }: SectionBackdropProps) {
  if (variant === 'hero') {
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        {/* Soft curved Aqua + Trust Blue header-inspired ribbon sweeping across the right half */}
        <svg
          className="absolute top-0 right-0 h-full w-full lg:w-[64%]"
          viewBox="0 0 800 700"
          fill="none"
          preserveAspectRatio="none"
        >
          <path
            d="M170 700C280 510 380 220 710 0H800V700H170Z"
            fill="var(--hh-tint)"
            fillOpacity="0.65"
          />
          <path
            d="M360 700C490 540 600 320 800 130V700H360Z"
            fill="var(--hh-aqua)"
            fillOpacity="0.14"
          />
          <path
            d="M170 700C280 510 380 220 710 0"
            stroke="var(--hh-tint-line)"
            strokeOpacity="0.7"
            strokeWidth="1.5"
          />
        </svg>

        {/* Smooth ECG pulse wave visible behind the right stage */}
        <svg
          className="absolute top-1/2 right-0 hidden w-[46%] -translate-y-1/2 text-hh-primary/25 lg:block"
          viewBox="0 0 720 120"
          fill="none"
          preserveAspectRatio="none"
        >
          <path
            d="M0 64h170l18-16 20 34 24-64 22 86 18-40h180l14-12 16 24 18-44 16 54 14-22h190"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    );
  }

  if (variant === 'left') {
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <div className="absolute -top-16 -left-24 h-96 w-96 rounded-full bg-hh-tint/70 dark:bg-hh-tint/20" />
        <div className="absolute bottom-8 left-[28%] h-44 w-44 rounded-full bg-hh-pastel-lavender/80 dark:bg-hh-pastel-lavender/20" />
      </div>
    );
  }

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <div className="absolute top-8 -right-24 h-96 w-96 rounded-full bg-hh-pastel-peach/80 dark:bg-hh-accent-tint/20" />
      <div className="absolute bottom-10 right-[28%] h-44 w-44 rounded-full bg-hh-pastel-butter/85 dark:bg-hh-pastel-butter/20" />
    </div>
  );
}
