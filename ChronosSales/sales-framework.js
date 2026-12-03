// Chronos Sales Management Framework (aligned with Mathur, 2008 - Sales Management)
// Handles quota tracking, territory balance, funnel velocity, and sales control metrics.

export function computeSalesControlMetrics(leads = [], reps = [], monthlyQuota = 0) {
  const safeLeads = Array.isArray(leads) ? leads : [];
  const safeReps = Array.isArray(reps) ? reps : [];
  const quota = Math.max(0, Number(monthlyQuota || 0));

  const wonLeads = safeLeads.filter(l => l.stage === 'Won');
  const lostLeads = safeLeads.filter(l => l.stage === 'Lost');
  const openLeads = safeLeads.filter(l => !['Won', 'Lost'].includes(l.stage));

  const wonRevenue = wonLeads.reduce((sum, l) => sum + Number(l.value || 0), 0);
  const openPipeline = openLeads.reduce((sum, l) => sum + Number(l.value || 0), 0);

  const closedCount = wonLeads.length + lostLeads.length;
  const winRatePct = closedCount > 0 ? Math.round((wonLeads.length / closedCount) * 100) : 0;
  const quotaAttainmentPct = quota > 0 ? Math.min(999, Math.round((wonRevenue / quota) * 100)) : 0;
  const quotaGap = Math.max(0, quota - wonRevenue);

  const repBreakdown = safeReps.map(rep => {
    const repLeads = safeLeads.filter(l => l.repId === rep.id);
    const repActive = repLeads.filter(l => !['Won', 'Lost'].includes(l.stage));
    const repWon = repLeads.filter(l => l.stage === 'Won');
    const repPipeline = repActive.reduce((s, l) => s + Number(l.value || 0), 0);
    const repWonVal = repWon.reduce((s, l) => s + Number(l.value || 0), 0);
    const repQuotaShare = safeReps.length > 0 ? Math.round(quota / safeReps.length) : 0;
    const repAttainmentPct = repQuotaShare > 0 ? Math.round((repWonVal / repQuotaShare) * 100) : 0;

    return {
      repId: rep.id,
      name: rep.name,
      zone: rep.zone || 'General Territory',
      activeCount: repActive.length,
      wonCount: repWon.length,
      repPipeline,
      repWonVal,
      repQuotaShare,
      repAttainmentPct
    };
  });

  return {
    quota,
    wonRevenue,
    openPipeline,
    winRatePct,
    quotaAttainmentPct,
    quotaGap,
    activeCount: openLeads.length,
    wonCount: wonLeads.length,
    lostCount: lostLeads.length,
    repBreakdown
  };
}
