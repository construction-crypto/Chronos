export function analyzeLostOpportunities(leads = []) {
  const lost = (leads || []).filter(l => l.stage === 'Lost');
  const reasons = ['Price / Budget', 'Timing / Schedule', 'Competitor', 'Scope Changed', 'No Response'];
  const breakdown = reasons.map(reason => {
    const hits = lost.filter(l => (l.lossReason || '').toLowerCase().includes(reason.split(' ')[0].toLowerCase()));
    return { reason, count: hits.length, lostValue: hits.reduce((s, l) => s + Number(l.value || 0), 0) };
  });
  return { totalLostCount: lost.length, totalLostValue: lost.reduce((s, l) => s + Number(l.value || 0), 0), breakdown };
}
