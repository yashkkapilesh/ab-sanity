/** Preserve significance levels supplied by imported experiments. */
export function setAlphaOption(select, alpha) {
  const level = Number(alpha);
  if (!Number.isFinite(level) || level <= 0 || level >= 1) throw new Error('Alpha must be between 0 and 1');
  const value = String(level);
  if (![...select.options].some(option => option.value === value)) {
    const option = select.ownerDocument.createElement('option');
    option.value = value;
    option.textContent = `${Number((level * 100).toFixed(6))}% (from file)`;
    select.append(option);
  }
  select.value = value;
}
