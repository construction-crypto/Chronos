export function recordQuoteRevision(lead, newValue, note = '') {
  if (!lead) return null;
  const prevValue = Number(lead.value || 0);
  const nextValue = Math.max(0, Number(newValue || 0));
  lead.revisions = Array.isArray(lead.revisions) ? lead.revisions : [];
  const rev = { version: lead.revisions.length + 1, date: new Date().toISOString().slice(0, 10), previousValue: prevValue, newValue: nextValue, delta: nextValue - prevValue, note: note || 'Quote revision logged' };
  lead.revisions.push(rev);
  lead.value = nextValue;
  return rev;
}
