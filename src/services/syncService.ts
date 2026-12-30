// Persisted rows are JSON. Reuse references on an unchanged poll so React
// can skip subscribers, including the full workspace persistence effect.
export function sameValue(a: unknown, b: unknown) {
  return a === b || JSON.stringify(a) === JSON.stringify(b);
}

export function stableRows<T>(previous: T[] | undefined, next: T[]) {
  return previous && previous.length === next.length &&
    previous.every((row,i) => sameValue(row,next[i])) ? previous : next;
}

export function changes<T extends {id:string}>(current:T[], next:T[]) {
  const before = new Map(current.map(row => [row.id,row]));
  const after = new Set(next.map(row => row.id));
  return {
    writes: next.filter(row => !sameValue(before.get(row.id),row)),
    deletes: current.filter(row => !after.has(row.id))
  };
}
