import type { Task } from '../../Task/Task';
import { nailInstructions, nailInstructionsAfterSeparator } from '../EditInstructions/NailInstructions';
import { splitTaskInstructionsAfterSeparator } from '../EditInstructions/SplitTaskInstruction';
import { completePermanentlyInstructionsAfterSeparator } from '../EditInstructions/CompletePermanentlyInstruction';
import { completeAllStepsInstructionsAfterSeparator } from '../EditInstructions/CompleteAllStepsInstruction';
import { jumpToTask, jumpToTaskAvailable } from '../../Obsidian/JumpToTask';
import { editTaskFromMenu, editTaskFromMenuAvailable } from '../../Obsidian/EditTaskFromMenu';
import { addTaskIdItems } from '../../Obsidian/TaskIdActions';
import { PriorityMenu } from './PriorityMenu';
import { TaskEditingMenu, type TaskSaver, defaultTaskSaver } from './TaskEditingMenu';

// Lucide's left-to-right arrow, which Obsidian has.
const JUMP_TO_ICON = 'arrow-right';
// Lucide's pencil, as on the edit button of query results.
const EDIT_ICON = 'pencil';

/**
 * t7 fork feature: a Menu for adding or removing a Task's nails. Spec: `fork-features/nails.md`.
 *
 * It is the menu of a right-click on a rendered task's text, so it also ends with `Split task` when the task can be
 * split (t7 fork feature: split tasks, spec: `fork-features/split-tasks.md`), and with `Complete permanently` when
 * it recurs (t7 fork feature: complete permanently, spec: `fork-features/complete-permanently.md`). It starts with
 * `Jump to`, which opens the task's note at its line (t7 fork feature: jump to task, spec:
 * `fork-features/jump-to-task.md`). It ends with `Complete all steps` for an open task with two or more open steps
 * (t7 fork feature: multi-step tasks, spec: `fork-features/multi-step-tasks.md`). On an ID, `Jump to task by ID` and
 * `Rename ID` come after `Jump to` (t7 fork feature: task IDs, spec: `fork-features/task-ids.md`). `Edit`, right after
 * `Jump to`, opens the edit dialog (t7 fork feature: edit from the menu, spec: `fork-features/edit-from-menu.md`).
 */
export class NailMenu extends TaskEditingMenu {
    /**
     * Constructor, which sets up the menu items.
     * @param task - the Task to be edited.
     * @param taskSaver - an optional {@link TaskSaver} function. For details, see {@link TaskEditingMenu}.
     * @param ids - the task IDs that were right-clicked, if any.
     */
    constructor(task: Task, taskSaver: TaskSaver = defaultTaskSaver, ids: string[] = []) {
        super(taskSaver);

        if (jumpToTaskAvailable()) {
            this.addItem((item) =>
                item
                    .setTitle('Jump to')
                    .setIcon(JUMP_TO_ICON)
                    .onClick(() => jumpToTask(task)),
            );
        }
        if (editTaskFromMenuAvailable()) {
            this.addItem((item) =>
                item
                    .setTitle('Edit')
                    .setIcon(EDIT_ICON)
                    .onClick(() => editTaskFromMenu(task)),
            );
        }
        if (jumpToTaskAvailable() || editTaskFromMenuAvailable()) {
            this.addSeparator();
        }
        if (addTaskIdItems(this, ids, task.path)) {
            this.addSeparator();
        }
        this.addItemsForInstructions(nailInstructions(task), task);
        this.addItemsForInstructions(splitTaskInstructionsAfterSeparator(task), task);
        this.addItemsForInstructions(completePermanentlyInstructionsAfterSeparator(task), task);
        this.addItemsForInstructions(completeAllStepsInstructionsAfterSeparator(task), task);
    }
}

/**
 * t7 fork feature: upstream's {@link PriorityMenu}, ending with a separator and the nail items.
 * Spec: `fork-features/nails.md`.
 */
export class PriorityMenuWithNails extends PriorityMenu {
    constructor(task: Task, taskSaver: TaskSaver = defaultTaskSaver) {
        super(task, taskSaver);

        this.addItemsForInstructions(nailInstructionsAfterSeparator(task), task);
    }
}
