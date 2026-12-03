export function analyzeFollowUpCadence(leads = [], referenceDateKey = '') {
  const refMs = referenceDateKey ? new Date(referenceDateKey + 'T00:00:00').getTime() : Date.now();
  return (leads || []).filter(l => l.stage !== 'Lost').map(lead => {
    const dueMs = lead.followUpDate ? new Date(lead.followUpDate + 'T00:00:00').getTime() : null;
    const daysDiff = dueMs !== null && !Number.isNaN(dueMs) ? Math.round((refMs - dueMs) / 86400000) : 0;
    const urgency = daysDiff > 0 ? 'Overdue' : daysDiff === 0 ? 'Due Today' : 'Scheduled';
    const suggestedNextDate = new Date(refMs + 3 * 86400000).toISOString().slice(0, 10);
    return { leadId: lead.id, name: lead.name, stage: lead.stage, value: Number(lead.value || 0), followUpDate: lead.followUpDate || '', daysDiff, urgency, suggestedNextDate };
  });
}
