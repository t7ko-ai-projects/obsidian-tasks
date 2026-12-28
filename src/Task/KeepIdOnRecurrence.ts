/**
 * t7 fork feature: recurring tasks with certain tags keep their ID. Spec: `fork-features/keep-id-on-recurrence.md`.
 *
 * Upstream gives a new occurrence of a recurring task no ID, so that two tasks never share one. A task that other
 * tasks depend on and that recurs (a milestone met every week, say) would then lose its dependants at each
 * completion. With one of these tags, the ID moves to the new occurrence instead, and the completed copy has none.
 */

/** The tags that keep a recurring task's ID, compared without case. */
export const KEEP_ID_TAGS: readonly string[] = ['#MILESTONE', '#USE-DELAY', '#MILESTONE--USE-DELAY'];

const keepIdTags = new Set(KEEP_ID_TAGS.map((tag) => tag.toLowerCase()));

/** Whether the task has one of {@link KEEP_ID_TAGS}. Checking such a task also asks first (`CompleteOrDelayMenu`). */
export function hasKeepIdTag(task: { tags: readonly string[] }): boolean {
    return task.tags.some((tag) => keepIdTags.has(tag.toLowerCase()));
}

/** Whether a recurring task with these tags and this ID passes the ID on to its next occurrence. */
export function keepsIdOnRecurrence(task: { id: string; tags: readonly string[] }): boolean {
    return task.id !== '' && hasKeepIdTag(task);
}
