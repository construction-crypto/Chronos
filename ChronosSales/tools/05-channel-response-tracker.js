export function summarizeChannelActivity(leads = []) {
  const channels = ['SMS', 'Phone', 'Web Form', 'Email'];
  return channels.map(ch => {
    const matching = (leads || []).filter(l => (l.channel || 'SMS') === ch);
    const awaitingReply = matching.filter(l => l.stage === 'New Inquiry' && (!l.messages || l.messages.length <= 1));
    return { channel: ch, totalLeads: matching.length, awaitingReplyCount: awaitingReply.length, pipelineValue: matching.reduce((s, l) => s + Number(l.value || 0), 0) };
  });
}
