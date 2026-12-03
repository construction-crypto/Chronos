export function scoreLead(lead, allLeads = [], reps = []) {
  let score = 35;
  const val = Number(lead.value || 0);
  if (val >= 5000) score += 20;
  else if (val >= 2500) score += 14;
  else if (val >= 1000) score += 8;

  const stageWeights = {
    'New Inquiry': 5,
    'Walk-Through Booked': 18,
    'Quote Sent': 24,
    'Won': 30,
    'Lost': -25
  };
  score += stageWeights[lead.stage] ?? 0;

  if (lead.repId) score += 6;
  const msgCount = Array.isArray(lead.messages) ? lead.messages.length : 0;
  score += Math.min(12, msgCount * 3);

  const clamped = Math.max(5, Math.min(99, score));
  const tier = clamped >= 75 ? 'Hot' : clamped >= 50 ? 'Warm' : 'Cold';

  const rep = reps.find(r => r.id === lead.repId);
  const openCount = allLeads.filter(l => l.repId === lead.repId && !['Won', 'Lost'].includes(l.stage)).length;

  let nextAction = 'Log initial scope and customer contact details';
  if (lead.stage === 'New Inquiry') {
    nextAction = lead.repId ? 'Book walk-through slot on rep timeline' : 'Assign sales rep and send initial response';
  } else if (lead.stage === 'Walk-Through Booked') {
    nextAction = 'Complete walk-through and deliver itemized painting quote';
  } else if (lead.stage === 'Quote Sent') {
    nextAction = 'Follow up on estimate and schedule next check-in';
  } else if (lead.stage === 'Won') {
    nextAction = 'Export Chronos OS bridge payload for job handoff';
  }

  return {
    score: clamped,
    tier,
    nextAction,
    repName: rep ? rep.name : 'Unassigned',
    repLoad: openCount
  };
}

export function recommendRepForLead(lead, reps = [], allLeads = []) {
  if (!Array.isArray(reps) || reps.length === 0) return null;
  const scopeLower = String(lead.scope || '').toLowerCase();

  const ranked = reps.map(rep => {
    let points = 50;
    const zoneLower = String(rep.zone || '').toLowerCase();
    if (
      zoneLower &&
      (
        zoneLower.includes(scopeLower) ||
        (scopeLower.includes('ext') && zoneLower.includes('ext')) ||
        (scopeLower.includes('com') && zoneLower.includes('com')) ||
        (scopeLower.includes('cab') && (zoneLower.includes('cab') || zoneLower.includes('trim')))
      )
    ) {
      points += 25;
    }
    const activeLoad = allLeads.filter(l => l.repId === rep.id && !['Won', 'Lost'].includes(l.stage)).length;
    points -= activeLoad * 6;
    return { rep, points, activeLoad };
  }).sort((a, b) => b.points - a.points);

  return ranked[0] || null;
}

export function estimateQuoteBreakdown(quoteValue, materialPct = 22, laborPct = 43) {
  const total = Math.max(0, Number(quoteValue || 0));
  const matRatio = Math.max(0, Math.min(80, Number(materialPct || 0))) / 100;
  const labRatio = Math.max(0, Math.min(80, Number(laborPct || 0))) / 100;
  const materials = Math.round(total * matRatio);
  const labor = Math.round(total * labRatio);
  const grossMargin = total - materials - labor;
  const marginPct = total > 0 ? Math.round((grossMargin / total) * 100) : 0;
  return { total, materials, labor, grossMargin, marginPct };
}
