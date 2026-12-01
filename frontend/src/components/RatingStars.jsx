export default function RatingStars({ value = 0, count, onChange, size = 'md' }) {
  const rounded = Math.round(Number(value) || 0);
  const interactive = typeof onChange === 'function';

  return (
    <span className={`rating rating-${size}`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          className={`star ${star <= rounded ? 'star-filled' : ''} ${interactive ? 'star-button' : ''}`}
          onClick={interactive ? () => onChange(star) : undefined}
          disabled={!interactive}
          aria-label={interactive ? `Rate ${star} out of 5` : undefined}
        >
          ★
        </button>
      ))}
      {count !== undefined && count !== null ? (
        <span className="rating-count">
          {Number(value || 0).toFixed(1)} · {count} review{count === 1 ? '' : 's'}
        </span>
      ) : null}
    </span>
  );
}
