import type { Task } from '../Task/Task';
import { idTokens, uniqueIds } from '../Task/TaskIds';

/**
 * t7 fork feature: rename task IDs and jump to tasks by ID. Spec: `fork-features/task-ids.md`.
 *
 * The IDs a right-click on a rendered task is about: the task's own when it is on its ID, and, when it is on its
 * depends on, the ID under the mouse, or all of them if it is between IDs or on the symbol (all that short mode shows).
 */
export function idsAtMouse(ev: MouseEvent, task: Task): string[] {
    const target = ev.target as Element;
    if (target.closest('.task-id')) {
        return [task.id];
    }
    const clause = target.closest('.task-dependsOn');
    if (clause === null) {
        return [];
    }
    const text = clause.ownerDocument.createTreeWalker(clause, NodeFilter.SHOW_TEXT).nextNode() as Text | null;
    const token = idTokens(text?.data ?? '').find(({ from, to }) => isMouseOver(ev, text!, from, to));
    return token ? [token.id] : uniqueIds(idTokens(task.dependsOn.join()));
}

function isMouseOver(ev: MouseEvent, text: Text, from: number, to: number): boolean {
    const range = text.ownerDocument.createRange();
    range.setStart(text, from);
    range.setEnd(text, to);
    const { clientX: x, clientY: y } = ev;
    return Array.from(range.getClientRects?.() ?? []).some(
        (rect) => x >= rect.left && x <= rect.right && y >= rect.top - 3 && y <= rect.bottom + 3,
    );
}
