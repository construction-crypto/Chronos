export function balanceTerritoryWorkload(leads = [], reps = [], blocksByDate = {}) {
  const allBlocks = Object.values(blocksByDate || {}).flat();
  return (reps || []).map(rep => {
    const activeLeads = (leads || []).filter(l => l.repId === rep.id && !['Won', 'Lost'].includes(l.stage));
    const activePipeline = activeLeads.reduce((s, l) => s + Number(l.value || 0), 0);
    const scheduledMins = allBlocks.filter(b => b.repId === rep.id).reduce((s, b) => s + Number(b.duration || 0), 0);
    const loadStatus = activeLeads.length >= 8 || scheduledMins >= 360 ? 'Heavy' : activeLeads.length >= 4 ? 'Balanced' : 'Available';
    return { repId: rep.id, name: rep.name, zone: rep.zone || 'Unassigned Zone', activeLeadsCount: activeLeads.length, activePipeline, scheduledHours: Number((scheduledMins / 60).toFixed(1)), loadStatus };
  });
}
