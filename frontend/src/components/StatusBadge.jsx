import { statusTone, titleCase } from '../utils/format.js';

export default function StatusBadge({ status, label }) {
  if (!status) return null;
  return <span className={`badge badge-${statusTone(status)}`}>{label || titleCase(status)}</span>;
}
