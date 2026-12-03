export function estimateRepCommissions(leads = [], reps = [], baseRatePct = 8, bonusRatePct = 2) {
  const wonLeads = (leads || []).filter(l => l.stage === 'Won');
  return (reps || []).map(rep => {
    const repWon = wonLeads.filter(l => l.repId === rep.id);
    const wonRevenue = repWon.reduce((s, l) => s + Number(l.value || 0), 0);
    const rate = repWon.length >= 3 ? (Number(baseRatePct) + Number(bonusRatePct)) : Number(baseRatePct);
    const commission = Math.round(wonRevenue * (rate / 100));
    return { repId: rep.id, name: rep.name, wonJobs: repWon.length, wonRevenue, effectiveRatePct: rate, estimatedCommission: commission };
  });
}
