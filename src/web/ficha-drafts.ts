/** Compare only submitted content, never cursor position, clocks or display labels. */
export function fichaDraftSnapshot(d: any): string {
  const value = {
    value: d.value, state: d.state, nature: d.nature, certainty: d.certainty,
    time: d.time, occasionId: d.occasionId ?? null, occasion: d.occasion ?? null,
    parentId: d.parentId ?? null, predecessorId: d.predecessorId ?? null,
    variant: d.subject?.variant ?? null,
    links: (d.links ?? []).map((l: any) => ({id:l.id,referenceId:l.referenceId,role:l.role,direction:l.direction,expression:l.expression,time:l.time,anchor:l.anchor??null})),
    removed: d.removed ?? [], references: d.references ?? [],
  };
  const stable = (v: any): any => Array.isArray(v) ? v.map(stable) : v && typeof v === 'object'
    ? Object.fromEntries(Object.keys(v).sort().filter(k=>v[k]!==undefined).map(k=>[k,stable(v[k])])) : v;
  return JSON.stringify(stable(value));
}

export function fichaDraftChanged(d: any): boolean {
  // Old drafts without a baseline remain recoverable; uncertainty never deletes work.
  return !!d.pending || !!d.conflict || d.baseline === undefined || fichaDraftSnapshot(d) !== d.baseline;
}
