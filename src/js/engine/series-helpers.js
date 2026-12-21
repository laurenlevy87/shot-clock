import { hibProductClass as hibClass } from './history.js';

export function hibProductClass(doses) {
  return hibClass(doses);
}

export function lastDose(history, antigen) {
  const list = history[antigen] || [];
  return list.length ? list[list.length - 1] : null;
}

export function intervalDate() {
  return null;
}

export function rvProducts(doses) {
  return (doses || []).map((d) => d.product || 'Unknown');
}
