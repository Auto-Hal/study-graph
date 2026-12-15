/** Independent exercises overlap; each exercise keeps its archive/issue/resolve order.
 * Stop queuing after a failure and wait for in-flight work before returning it.
 */
export async function prepareReviewExercises<Input, Output>(
  entries: readonly Input[], prepare: (entry: Input) => Promise<Output>,
  maxSuccessful?: number,
): Promise<Output[]> {
  if (maxSuccessful !== undefined) {
    if (!Number.isSafeInteger(maxSuccessful) || maxSuccessful < 0) throw new Error("invalid review session cap");
    const prepared: Output[] = [];
    let successful = 0;
    let offset = 0;
    while (offset < entries.length && successful < maxSuccessful) {
      // Bound each wave by the number of cards that can still be shown. A
      // null/not-due result leaves room for the next candidate.
      const width = Math.min(3, maxSuccessful - successful);
      const wave = await prepareReviewExercises(entries.slice(offset, offset + width), prepare);
      offset += wave.length;
      prepared.push(...wave);
      successful += wave.filter((card) => card !== null).length;
    }
    return prepared;
  }
  const results = new Array<Output>(entries.length);
  let next = 0;
  let failed = false;
  let failure: unknown;
  async function worker() {
    while (!failed && next < entries.length) {
      const index = next++;
      try { results[index] = await prepare(entries[index]); }
      catch (error) { if (!failed) { failed = true; failure = error; } }
    }
  }
  await Promise.all(Array.from({ length: Math.min(3, entries.length) }, worker));
  if (failed) throw failure;
  return results;
}
