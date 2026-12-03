export function getSeasonalPaintingPlan(monthIndex = new Date().getMonth()) {
  const m = Number(monthIndex);
  if (m >= 2 && m <= 4) return { season: 'Spring Ramp', focus: ['Exterior prep & siding quotes', 'Cabinet & trim bookings'], pacingNote: 'Lock exterior walkthrough slots early before peak summer demand.' };
  if (m >= 5 && m <= 7) return { season: 'Peak Exterior & Summer', focus: ['Exterior & deck/trim execution', 'Fast quote turnaround'], pacingNote: 'Balance weather delays with interior/commercial backup leads.' };
  if (m >= 8 && m <= 10) return { season: 'Fall Closeout & Prep', focus: ['Final exterior weather window', 'Interior & commercial bids'], pacingNote: 'Push pending quotes to close before freezing temperatures arrive.' };
  return { season: 'Winter Interior & Commercial', focus: ['Interior repaints, cabinets & prep-heavy jobs', 'Property management bids'], pacingNote: 'Build spring backlog and keep follow-up cadence steady.' };
}
