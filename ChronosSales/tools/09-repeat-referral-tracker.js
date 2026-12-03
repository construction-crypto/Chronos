export function flagRepeatAndReferrals(leads = []) {
  const byName = new Map();
  (leads || []).forEach(l => {
    const key = String(l.name || '').trim().toLowerCase();
    if (!key) return;
    byName.set(key, (byName.get(key) || 0) + 1);
  });
  return (leads || []).map(l => {
    const key = String(l.name || '').trim().toLowerCase();
    const isRepeat = (byName.get(key) || 0) > 1;
    const isReferral = /ref|referral|word of mouth/i.test(String(l.contact || '') + ' ' + (l.messages || []).map(m => m.text).join(' '));
    return { leadId: l.id, name: l.name, isRepeat, isReferral, tag: isRepeat ? 'Repeat Customer' : isReferral ? 'Referral' : 'Standard Lead' };
  });
}
