/** @type {import('./index.js').Charge} */
export default {
  id: 'duration',
  title: 'Shorter than a weekly cycle',
  run({ exp }) {
    const d = exp.days;
    if (d === null) return { status: 'dismissed', evidence: 'No dates given', data: {}, detail: 'Add start and end dates (or days) to check the duration.', fix: '' };
    const data = { days: d, plannedDays: exp.plannedDays };
    const evidence = `${d} day${d === 1 ? '' : 's'}${exp.plannedDays ? ` of ${exp.plannedDays} planned` : ''}`;
    if (d < 7) return { status: 'guilty', evidence, data, detail: `${d} days do not cover a full week, so weekday and weekend users are not both represented.`, fix: 'Run for at least one full week, ideally two.' };
    if (exp.plannedDays && d < exp.plannedDays) return { status: 'not-proven', evidence, data, detail: `Ended ${exp.plannedDays - d} days before the planned ${exp.plannedDays}.`, fix: `Run the planned ${exp.plannedDays} days.` };
    if (d < 14 && d % 7 !== 0) return { status: 'not-proven', evidence, data, detail: `${d} days is not a whole number of weeks, so some weekdays count twice.`, fix: 'Run in whole weeks (14 or 21 days).' };
    return { status: 'not-guilty', evidence, data, detail: 'Covers full weekly cycles.', fix: '' };
  },
};
