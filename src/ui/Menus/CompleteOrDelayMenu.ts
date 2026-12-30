import { Notice } from 'obsidian';
import { delayByRecurrence, delayByRecurrenceTitle } from 'DateTime/DelayByRecurrence';
import { postponementSuccessMessage, shouldShowPostponeButton } from 'DateTime/Postponer';
import { hasKeepIdTag } from 'Task/KeepIdOnRecurrence';
import type { Task } from 'Task/Task';
import { PostponeMenu } from 'ui/Menus/PostponeMenu';
import { TaskEditingMenu, type TaskSaver, defaultTaskSaver } from 'ui/Menus/TaskEditingMenu';

/**
 * t7 fork feature: ask before completing a milestone. Spec: `fork-features/complete-or-delay.md`.
 *
 * Whether checking {@link task} should open {@link CompleteOrDelayMenu} instead of toggling it: the task has one of
 * the milestone tags, can be delayed, and the toggle would complete it (not just finish a step or start it).
 */
export function asksBeforeCompleting(task: Task): boolean {
    if (!hasKeepIdTag(task) || !shouldShowPostponeButton(task)) {
        return false;
    }
    // The toggled task is the last one: a recurring task's next occurrence comes before it.
    const toggled = task.toggle();
    return toggled[toggled.length - 1].status.isCompleted();
}

/**
 * For a recurring task, a delay to its next occurrence; then the delay button's menu, and `Complete`, which does what a click on the checkbox does without this feature.
 */
export class CompleteOrDelayMenu extends TaskEditingMenu {
    constructor(task: Task, taskSaver: TaskSaver = defaultTaskSaver) {
        super(taskSaver);

        const byRecurrence = delayByRecurrence(task);
        if (byRecurrence !== null) {
            this.addItem((item) =>
                item
                    .setTitle(delayByRecurrenceTitle(byRecurrence))
                    .setIcon('repeat')
                    .onClick(async () => {
                        await taskSaver(task, byRecurrence.delayedTask);
                        new Notice(postponementSuccessMessage(byRecurrence.date, byRecurrence.field), 2000);
                    }),
            );
            this.addSeparator();
        }

        PostponeMenu.addItems(this, undefined, task, taskSaver);
        this.addSeparator();
        this.addItem((item) =>
            item
                .setTitle('Complete')
                .setIcon('check')
                .onClick(async () => {
                    await taskSaver(task, task.toggleWithRecurrenceInUsersOrder());
                }),
        );
    }
}

/**
 * Open the menu just below the clicked checkbox, so that a double click does not choose an item.
 */
export function showCompleteOrDelayMenu(checkbox: HTMLElement, task: Task, taskSaver: TaskSaver = defaultTaskSaver) {
    const { left, bottom } = checkbox.getBoundingClientRect();
    new CompleteOrDelayMenu(task, taskSaver).showAtPosition({ x: left, y: bottom }, checkbox.ownerDocument);
}
