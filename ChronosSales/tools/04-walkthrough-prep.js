export function getWalkthroughChecklist(scope = 'Interior') {
  const base = ['Confirm property access & surface condition', 'Measure areas/linear trim & note prep labor', 'Verify color sheen & paint product line', 'Document substrate repairs before pricing'];
  const byScope = {
    'Exterior': ['Check siding/trim rot, peeling, and chalking', 'Note ladder/lift reach & power-wash needs', 'Confirm weather/temperature window'],
    'Cabinet/Trim': ['Inspect door/drawer count, wood species & grease/wear', 'Note spray vs. brush finish & curing space'],
    'Commercial': ['Confirm after-hours/weekend access & COI rules', 'Note multi-room staging & safety signage'],
    'Prep Heavy': ['Estimate scraping, patching, priming & spot-sanding hours', 'Clarify allowance vs. firm prep pricing']
  };
  return [...base, ...(byScope[scope] || ['Note patching, caulking & ceiling/wall separation'])];
}
