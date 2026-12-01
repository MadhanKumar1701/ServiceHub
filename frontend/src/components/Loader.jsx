export default function Loader({ label = 'Loading…' }) {
  return (
    <div className="loader-block" role="status" aria-live="polite">
      <div className="spinner" />
      <span>{label}</span>
    </div>
  );
}
