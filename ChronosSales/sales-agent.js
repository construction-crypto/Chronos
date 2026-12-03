export function createDefaultAgentMemory() {
  return {
    playbookRules: [
      'Prioritize overdue and due-today quotes before cold inquiries.',
      'Confirm scope (Interior, Exterior, Cabinet/Trim, Commercial, Prep Heavy) and prep requirements before locking prices.',
      'Balance lead and walkthrough load across active sales reps rather than overloading one rep.',
      'Follow up on sent quotes within 48-72 hours with a clear next step.'
    ],
    learnedExamples: []
  };
}

export function buildAgentActionItems(state = {}) {
  const leads = Array.isArray(state.leads) ? state.leads : [];
  const today = state.selectedDate || new Date().toISOString().slice(0, 10);
  const openLeads = leads.filter(l => !['Won', 'Lost'].includes(l.stage));
  const items = [];

  openLeads
    .filter(l => l.followUpDate && l.followUpDate <= today)
    .slice(0, 4)
    .forEach(l => {
      items.push({
        id: 'act-fu-' + l.id,
        leadId: l.id,
        badge: l.followUpDate < today ? 'Overdue' : 'Due Today',
        tone: l.followUpDate < today ? 'rose' : 'amber',
        title: l.name,
        detail: `${l.stage} · $${Number(l.value || 0).toLocaleString()} · Due ${l.followUpDate}`,
        actionType: 'bump3d'
      });
    });

  openLeads
    .filter(l => !l.repId)
    .slice(0, 3)
    .forEach(l => {
      items.push({
        id: 'act-rep-' + l.id,
        leadId: l.id,
        badge: 'Unassigned',
        tone: 'indigo',
        title: l.name,
        detail: `${l.scope || 'Interior'} · ${l.stage} · $${Number(l.value || 0).toLocaleString()}`,
        actionType: 'assignBestRep'
      });
    });

  return items.slice(0, 6);
}

export function buildDailySalesBriefing(state = {}) {
  const leads = Array.isArray(state.leads) ? state.leads : [];
  const reps = Array.isArray(state.reps) ? state.reps : [];
  const quota = Number(state.monthlyQuota || 0);
  const today = state.selectedDate || new Date().toISOString().slice(0, 10);

  const openLeads = leads.filter(l => !['Won', 'Lost'].includes(l.stage));
  const wonLeads = leads.filter(l => l.stage === 'Won');
  const lostLeads = leads.filter(l => l.stage === 'Lost');

  const openValue = openLeads.reduce((s, l) => s + Number(l.value || 0), 0);
  const wonValue = wonLeads.reduce((s, l) => s + Number(l.value || 0), 0);
  const dueFollowups = openLeads.filter(l => l.followUpDate && l.followUpDate <= today);

  return {
    kpis: [
      { label: 'Open Pipeline', value: `$${openValue.toLocaleString()}`, sub: `${openLeads.length} active leads` },
      { label: 'Won Revenue', value: `$${wonValue.toLocaleString()}`, sub: `${wonLeads.length} won · ${lostLeads.length} lost` },
      { label: 'Follow-Ups Due', value: String(dueFollowups.length), sub: `Through ${today}` },
      { label: 'Sales Reps', value: String(reps.length), sub: quota > 0 ? `Quota $${quota.toLocaleString()}` : 'No quota set' }
    ]
  };
}

export function generateLeadCoaching(lead, reps = [], memory = createDefaultAgentMemory()) {
  if (!lead) {
    return {
      headline: 'No lead selected',
      tag: 'Idle',
      advice: 'Pick a lead from Pipeline or an action card on the left to generate tailored coaching and a ready-to-send message.',
      draftMessage: ''
    };
  }

  const rep = reps.find(r => r.id === lead.repId);
  const val = Number(lead.value || 0);
  const scope = lead.scope || 'Interior';
  const stage = lead.stage || 'New Inquiry';

  let tag = 'Next Step';
  let advice = '';
  let draftMessage = '';

  if (stage === 'New Inquiry') {
    tag = 'Qualify & Book';
    advice = `Confirm ${scope.toLowerCase()} scope, surface prep requirements, and book a walkthrough${rep ? ` with ${rep.name}` : ' (assign a rep first)'}.`;
    draftMessage = `Hi ${lead.name}, thanks for reaching out to Handyman Painting L.L.C about your ${scope.toLowerCase()} project. Are you open to a quick walkthrough so we can put together an accurate quote?`;
  } else if (stage === 'Walk-Through Booked') {
    tag = 'Site Visit';
    advice = `Bring a ${scope.toLowerCase()} prep checklist, clarify finish/sheen expectations on site, and send a clear itemized quote promptly.`;
    draftMessage = `Hi ${lead.name}, confirming our ${scope.toLowerCase()} walkthrough with Handyman Painting L.L.C. Let me know if anything on site has changed beforehand.`;
  } else if (stage === 'Quote Sent') {
    tag = 'Close / Follow-Up';
    advice = `Quote is $${val.toLocaleString()}. Ask a direct question about scope, prep, or timing and lock in the next follow-up date.`;
    draftMessage = `Hi ${lead.name}, following up on your $${val.toLocaleString()} ${scope.toLowerCase()} estimate from Handyman Painting L.L.C. Any questions on prep, paint, or scheduling?`;
  } else if (stage === 'Won') {
    tag = 'Handoff';
    advice = `Won at $${val.toLocaleString()}. Export the Chronos OS bridge payload and confirm handoff details.`;
    draftMessage = `Hi ${lead.name}, we are all set with your ${scope.toLowerCase()} project at Handyman Painting L.L.C. We will keep you posted on scheduling.`;
  } else {
    tag = 'Review';
    advice = `Marked Lost${lead.lossReason ? ` (${lead.lossReason})` : ''}. Capture the reason so future estimates and follow-ups stay sharp.`;
    draftMessage = `Hi ${lead.name}, thanks for giving Handyman Painting L.L.C a look on your ${scope.toLowerCase()} project. Reach out anytime if plans open back up.`;
  }

  const latestRule = Array.isArray(memory?.learnedExamples) && memory.learnedExamples.length
    ? memory.learnedExamples[memory.learnedExamples.length - 1]
    : '';

  return {
    headline: `${lead.name} · ${stage}`,
    tag,
    advice,
    latestRule,
    draftMessage
  };
}

export function answerSalesManagerQuery(question = '', state = {}, memory = createDefaultAgentMemory()) {
  const q = String(question || '').trim().toLowerCase();
  const leads = Array.isArray(state.leads) ? state.leads : [];
  const reps = Array.isArray(state.reps) ? state.reps : [];
  const today = state.selectedDate || new Date().toISOString().slice(0, 10);

  if (q.includes('follow') || q.includes('due') || q.includes('overdue')) {
    const due = leads.filter(l => !['Won', 'Lost'].includes(l.stage) && l.followUpDate && l.followUpDate <= today);
    if (!due.length) return { title: 'Follow-Up Check', bullets: ['No due or overdue follow-ups on the selected date.'] };
    return {
      title: `Due / Overdue Follow-Ups (${due.length})`,
      bullets: due.map(l => `${l.name} — ${l.stage} · $${Number(l.value || 0).toLocaleString()} (Due ${l.followUpDate})`)
    };
  }

  if (q.includes('rep') || q.includes('load') || q.includes('territory') || q.includes('assign')) {
    if (!reps.length) return { title: 'Sales Rep Load', bullets: ['No sales reps added yet. Add reps under Sales Reps.'] };
    return {
      title: 'Sales Rep Workload',
      bullets: reps.map(r => {
        const active = leads.filter(l => l.repId === r.id && !['Won', 'Lost'].includes(l.stage));
        const val = active.reduce((s, l) => s + Number(l.value || 0), 0);
        return `${r.name} (${r.zone || 'General'}): ${active.length} active · $${val.toLocaleString()} open`;
      })
    };
  }

  if (q.includes('quote') || q.includes('bottleneck') || q.includes('sent')) {
    const sent = leads.filter(l => l.stage === 'Quote Sent');
    if (!sent.length) return { title: 'Sent Quotes', bullets: ['No leads currently in Quote Sent.'] };
    return {
      title: `Open Quotes Sent (${sent.length})`,
      bullets: sent.map(l => `${l.name} — $${Number(l.value || 0).toLocaleString()} · Follow-up ${l.followUpDate || 'unset'}`)
    };
  }

  const open = leads.filter(l => !['Won', 'Lost'].includes(l.stage));
  const won = leads.filter(l => l.stage === 'Won');
  const rule = memory?.playbookRules?.[0] || 'Keep follow-ups current and balance rep workload.';
  return {
    title: 'Pipeline Snapshot',
    bullets: [
      `${open.length} active lead(s) worth $${open.reduce((s, l) => s + Number(l.value || 0), 0).toLocaleString()}`,
      `${won.length} won deal(s) worth $${won.reduce((s, l) => s + Number(l.value || 0), 0).toLocaleString()}`,
      `Core Rule: ${rule}`
    ]
  };
}
