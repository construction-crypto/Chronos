// Chronos Sales Management Agent (Mathur, 2008 operational framework + live pipeline diagnostics)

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
  const unassignedOpen = openLeads.filter(l => !l.repId);
  const dueFollowups = openLeads.filter(l => l.followUpDate && l.followUpDate <= today);
  const quotesSent = openLeads.filter(l => l.stage === 'Quote Sent');

  const priorities = [];
  if (dueFollowups.length > 0) {
    priorities.push(`Follow up on ${dueFollowups.length} due/overdue lead(s) (${dueFollowups.slice(0, 3).map(l => l.name).join(', ')}).`);
  }
  if (unassignedOpen.length > 0) {
    priorities.push(`Assign sales reps to ${unassignedOpen.length} unassigned active lead(s) to prevent stall.`);
  }
  if (quotesSent.length > 0) {
    priorities.push(`Review ${quotesSent.length} sent quote(s) worth $${quotesSent.reduce((s, l) => s + Number(l.value || 0), 0).toLocaleString()} and confirm decision timelines.`);
  }
  if (reps.length === 0 && leads.length > 0) {
    priorities.push('Add your sales reps under Sales Reps so territories and quotas can be balanced.');
  }
  if (priorities.length === 0) {
    priorities.push('Pipeline has no urgent bottlenecks right now. Focus on prospecting, walkthrough prep, or importing new leads.');
  }

  return {
    summary: `Active Pipeline: ${openLeads.length} leads ($${openValue.toLocaleString()}) · Won: ${wonLeads.length} ($${wonValue.toLocaleString()}) · Lost: ${lostLeads.length}${quota > 0 ? ` · Quota: $${quota.toLocaleString()}` : ''}`,
    priorities,
    stats: {
      openCount: openLeads.length,
      openValue,
      wonCount: wonLeads.length,
      wonValue,
      lostCount: lostLeads.length,
      unassignedCount: unassignedOpen.length,
      dueFollowupCount: dueFollowups.length
    }
  };
}

export function generateLeadCoaching(lead, allLeads = [], reps = [], memory = createDefaultAgentMemory()) {
  if (!lead) {
    return {
      headline: 'No lead selected',
      advice: 'Select a lead in Pipeline or import leads to get tailored sales coaching, objection handling, and follow-up drafts.',
      draftMessage: ''
    };
  }

  const rep = reps.find(r => r.id === lead.repId);
  const val = Number(lead.value || 0);
  const scope = lead.scope || 'Interior';
  const stage = lead.stage || 'New Inquiry';

  let headline = `${lead.name} — ${stage} (${scope})`;
  let advice = '';
  let draftMessage = '';

  if (stage === 'New Inquiry') {
    advice = `Confirm ${scope.toLowerCase()} scope, surface prep needs, and book a walkthrough slot${rep ? ` with ${rep.name}` : ' and assign a sales rep'}.`;
    draftMessage = `Hi ${lead.name}, thanks for reaching out to Handyman Painting L.L.C regarding your ${scope.toLowerCase()} painting project. Are you available for a quick walkthrough so we can give you an accurate estimate?`;
  } else if (stage === 'Walk-Through Booked') {
    advice = `Walk into the site visit with a scope checklist for ${scope.toLowerCase()}, clarify prep vs. finish expectations, and send a clear quote promptly afterward.`;
    draftMessage = `Hi ${lead.name}, looking forward to our ${scope.toLowerCase()} walkthrough with Handyman Painting L.L.C. Let me know if any access or prep details have changed ahead of our visit.`;
  } else if (stage === 'Quote Sent') {
    advice = `Quote is at $${val.toLocaleString()}. Ask a low-friction closing question, address price/timing/prep concerns directly, and set the next follow-up date.`;
    draftMessage = `Hi ${lead.name}, checking in on the ${scope.toLowerCase()} estimate we sent for Handyman Painting L.L.C. Do you have any questions on prep, paint options, or scheduling?`;
  } else if (stage === 'Won') {
    advice = `Deal won at $${val.toLocaleString()}. Export the Chronos OS bridge payload and confirm handoff details for scheduling.`;
    draftMessage = `Hi ${lead.name}, we are excited to get your ${scope.toLowerCase()} project started with Handyman Painting L.L.C. We will share scheduling updates shortly.`;
  } else {
    advice = `Deal marked Lost${lead.lossReason ? ` (${lead.lossReason})` : ''}. Log the root cause so future estimates and follow-ups improve.`;
    draftMessage = `Hi ${lead.name}, thanks again for considering Handyman Painting L.L.C for your ${scope.toLowerCase()} project. If plans shift down the road, we are here to help.`;
  }

  if (Array.isArray(memory?.learnedExamples) && memory.learnedExamples.length > 0) {
    const latest = memory.learnedExamples[memory.learnedExamples.length - 1];
    advice += ` [Trained Note: ${latest}]`;
  }

  return { headline, advice, draftMessage };
}

export function answerSalesManagerQuery(question = '', state = {}, memory = createDefaultAgentMemory()) {
  const q = String(question || '').trim().toLowerCase();
  const briefing = buildDailySalesBriefing(state);
  const leads = Array.isArray(state.leads) ? state.leads : [];
  const reps = Array.isArray(state.reps) ? state.reps : [];

  if (!q) {
    return `${briefing.summary}\nTop Priorities:\n- ${briefing.priorities.join('\n- ')}`;
  }

  if (q.includes('follow') || q.includes('overdue') || q.includes('due')) {
    const today = state.selectedDate || new Date().toISOString().slice(0, 10);
    const due = leads.filter(l => !['Won', 'Lost'].includes(l.stage) && l.followUpDate && l.followUpDate <= today);
    if (!due.length) return 'No active leads have overdue or due-today follow-up dates right now.';
    return `Due/Overdue Follow-Ups (${due.length}):\n` + due.map(l => `- ${l.name} (${l.stage}, $${Number(l.value || 0).toLocaleString()}, due ${l.followUpDate})`).join('\n');
  }

  if (q.includes('rep') || q.includes('assign') || q.includes('workload') || q.includes('territory')) {
    if (!reps.length) return 'No sales reps are configured yet. Add reps in the Sales Reps tab first.';
    return reps.map(r => {
      const count = leads.filter(l => l.repId === r.id && !['Won', 'Lost'].includes(l.stage)).length;
      const val = leads.filter(l => l.repId === r.id && !['Won', 'Lost'].includes(l.stage)).reduce((s, l) => s + Number(l.value || 0), 0);
      return `- ${r.name} (${r.zone || 'General'}): ${count} active lead(s), $${val.toLocaleString()} open pipeline`;
    }).join('\n');
  }

  if (q.includes('quota') || q.includes('forecast') || q.includes('revenue') || q.includes('won')) {
    return `${briefing.summary}\nGuidance: Track Quote Sent -> Won conversion weekly and keep follow-up dates current on every open estimate.`;
  }

  const ruleHint = memory?.playbookRules?.[0] ? `\nPlaybook Principle: ${memory.playbookRules[0]}` : '';
  return `${briefing.summary}\nRecommended Focus: ${briefing.priorities[0]}${ruleHint}`;
}
