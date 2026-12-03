export function calculatePipelineForecast(leads = [], monthlyQuota = 0) {
  const stageProb = { 'New Inquiry': 0.15, 'Walk-Through Booked': 0.35, 'Quote Sent': 0.6, 'Won': 1.0, 'Lost': 0.0 };
  const stages = ['New Inquiry', 'Walk-Through Booked', 'Quote Sent', 'Won', 'Lost'];
  const funnel = stages.map(st => {
    const matching = (leads || []).filter(l => l.stage === st);
    const rawValue = matching.reduce((s, l) => s + Number(l.value || 0), 0);
    const weightedValue = Math.round(rawValue * (stageProb[st] ?? 0));
    return { stage: st, count: matching.length, rawValue, weightedValue, probabilityPct: Math.round((stageProb[st] ?? 0) * 100) };
  });
  const weightedPipeline = funnel.filter(f => f.stage !== 'Won' && f.stage !== 'Lost').reduce((s, f) => s + f.weightedValue, 0);
  const wonValue = funnel.find(f => f.stage === 'Won')?.rawValue || 0;
  const projectedTotal = wonValue + weightedPipeline;
  const quotaGapAfterForecast = Math.max(0, Number(monthlyQuota || 0) - projectedTotal);
  return { funnel, weightedPipeline, wonValue, projectedTotal, quotaGapAfterForecast };
}
