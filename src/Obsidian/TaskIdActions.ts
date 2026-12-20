import { type App, type Editor, type MarkdownFileInfo, MarkdownView, type Menu, Notice, type Plugin } from 'obsidian';
import type { Task } from '../Task/Task';
import { hasId, idsAtColumn, mentionsId, newIdError, renameIdInContent } from '../Task/TaskIds';
import { openTaskAtSourceLocation } from '../ui/QuickSearchTasksModal';
import { ChooseTaskModal, DuplicateIdModal, RenameIdModal } from '../ui/TaskIdModals';
import { State } from './Cache';

/**
 * t7 fork feature: rename task IDs and jump to tasks by ID. Spec: `fork-features/task-ids.md`.
 *
 * `Jump to task by ID`, `Show dependent tasks` and `Rename ID` are in the context menu of a task's ID, and of the IDs it depends on, in
 * query results, Reading mode and the editor. Register the plugin once from its `onload()`.
 */

type TasksPluginApi = Pick<Plugin, 'app' | 'registerEvent'> & { getTasks: () => Task[]; getState: () => State };

const JUMP_ICON = 'locate';
const DEPENDENT_ICON = 'list-tree';
const RENAME_ICON = 'pencil';

let plugin: TasksPluginApi | undefined;

export function registerTaskIdActions(newPlugin: TasksPluginApi | undefined): void {
    plugin = newPlugin;
    plugin?.registerEvent(
        plugin.app.workspace.on('editor-menu', (menu: Menu, editor: Editor, info: MarkdownView | MarkdownFileInfo) =>
            addTaskIdItemsInEditor(menu, editor, info.file?.path),
        ),
    );
}

/**
 * Add the items for {@link ids} to a menu. With several, each item's title says which ID it is for.
 * @param menu
 * @param ids
 * @param path - the note of the task that was clicked.
 * @returns whether there are any.
 */
export function addTaskIdItems(menu: Menu, ids: string[], path: string): boolean {
    if (plugin === undefined || ids.length === 0) {
        return false;
    }
    for (const id of ids) {
        const suffix = ids.length > 1 ? `: ${id}` : '';
        menu.addItem((item) =>
            item
                .setTitle(`Jump to task by ID${suffix}`)
                .setIcon(JUMP_ICON)
                .onClick(() => jumpToTaskById(id)),
        );
        menu.addItem((item) =>
            item
                .setTitle(`Show dependent tasks${suffix}`)
                .setIcon(DEPENDENT_ICON)
                .onClick(() => showDependentTasks(id)),
        );
        menu.addItem((item) =>
            item
                .setTitle(`Rename ID${suffix}`)
                .setIcon(RENAME_ICON)
                .onClick(() => startRenamingId(id, path)),
        );
    }
    return true;
}

/**
 * Add the items to an editor's context menu, when the cursor is on an ID. A right-click puts the cursor where it
 * clicks, unless it clicks inside the selection.
 */
export function addTaskIdItemsInEditor(menu: Menu, editor: Editor, path: string | undefined): void {
    if (path === undefined) {
        return;
    }
    const { line, ch } = editor.getCursor();
    addTaskIdItems(menu, idsAtColumn(editor.getLine(line), ch), path);
}

/** The app and all tasks, or null, with a notice, while Tasks is still reading the vault. */
function appAndTasks(): { app: App; tasks: Task[] } | null {
    if (plugin === undefined) {
        return null;
    }
    if (plugin.getState() !== State.Warm) {
        new Notice('Tasks is still reading the vault. Try again in a moment.');
        return null;
    }
    return { app: plugin.app, tasks: plugin.getTasks() };
}

export function jumpToTaskById(id: string): void {
    const found = appAndTasks();
    if (found === null) {
        return;
    }
    const { app } = found;
    const tasks = found.tasks.filter((task) => hasId(task, id));
    if (tasks.length === 0) {
        new Notice(`Tasks: no task has the ID ${id}.`);
    } else if (tasks.length === 1) {
        void openTaskAtSourceLocation(tasks[0], app);
    } else {
        letUserJumpToOneOf(app, tasks, `${tasks.length} tasks have the ID ${id}: choose one`);
    }
}

/** List the tasks that depend on {@link id}, those not done first, and jump to the one the user chooses. */
export function showDependentTasks(id: string): void {
    const found = appAndTasks();
    if (found === null) {
        return;
    }
    const tasks = found.tasks.filter((task) => task.dependsOn.includes(id));
    if (tasks.length === 0) {
        new Notice(`Tasks: no task depends on the ID ${id}.`);
        return;
    }
    const doneLast = [...tasks.filter((task) => !task.isDone), ...tasks.filter((task) => task.isDone)];
    const count = tasks.length === 1 ? '1 task depends' : `${tasks.length} tasks depend`;
    letUserJumpToOneOf(found.app, doneLast, `${count} on the ID ${id}: choose one to jump to it`);
}

function letUserJumpToOneOf(app: App, tasks: Task[], placeholder: string): void {
    new ChooseTaskModal(app, placeholder, tasks, (task) => void openTaskAtSourceLocation(task, app)).open();
}

/**
 * Ask for a new ID and rename {@link id}, in the whole vault, or, if several tasks have it and the user agrees, in the
 * note {@link path} only.
 */
export function startRenamingId(id: string, path: string): void {
    const found = appAndTasks();
    if (found === null) {
        return;
    }
    const { app } = found;
    const tasksWithId = found.tasks.filter((task) => hasId(task, id));
    const askForNewId = (localPath: string | null) => {
        // For a local rename, the tasks it renames; if the note only depends on the ID, all that have it.
        const localTasks = tasksWithId.filter((task) => task.path === localPath);
        const shownTasks = localTasks.length > 0 ? localTasks : tasksWithId;
        new RenameIdModal(app, id, localPath, shownTasks, (newId) => renameId(id, newId, localPath)).open();
    };

    if (tasksWithId.length > 1) {
        new DuplicateIdModal(app, id, path, tasksWithId, () => askForNewId(path)).open();
    } else {
        askForNewId(null);
    }
}

/**
 * Rename an ID in the tasks that have it or depend on it. Nothing is changed unless all of their lines are found.
 * @param oldId
 * @param newId
 * @param localPath - the note to rename it in, or null for the whole vault.
 * @returns null when done, or why it was not renamed.
 */
export async function renameId(oldId: string, newId: string, localPath: string | null): Promise<string | null> {
    const found = appAndTasks();
    if (found === null) {
        return 'Tasks is still reading the vault. Try again in a moment.';
    }
    const { app, tasks } = found;
    const error = newIdError(newId, oldId, tasks);
    if (error !== null) {
        return error;
    }
    if (localPath === null && tasks.filter((task) => hasId(task, oldId)).length > 1) {
        return `Several tasks have the ID ${oldId} now. Cancel and start again.`;
    }

    const tasksByPath = new Map<string, Task[]>();
    for (const task of tasks) {
        if (mentionsId(task, oldId) && (localPath === null || task.path === localPath)) {
            tasksByPath.set(task.path, [...(tasksByPath.get(task.path) ?? []), task]);
        }
    }
    if (tasksByPath.size === 0) {
        return `No task with the ID ${oldId} was found. Its note may have just changed: try again in a moment.`;
    }

    await saveOpenNotes(app, [...tasksByPath.keys()]);

    // First check every note, so that a rename is not left half done.
    for (const [path, noteTasks] of tasksByPath) {
        const file = app.vault.getFileByPath(path);
        if (file === null || renameIdInContent(await app.vault.read(file), noteTasks, oldId, newId) === null) {
            return `"${path}" has changed, so nothing was renamed. Try again in a moment.`;
        }
    }

    const failed: string[] = [];
    let renamedTasks = 0;
    for (const [path, noteTasks] of tasksByPath) {
        try {
            let renamed = false;
            await app.vault.process(app.vault.getFileByPath(path)!, (content) => {
                const newContent = renameIdInContent(content, noteTasks, oldId, newId);
                renamed = newContent !== null;
                return newContent ?? content;
            });
            if (renamed) {
                renamedTasks += noteTasks.length;
            } else {
                failed.push(path);
            }
        } catch (e) {
            console.error(`Tasks: could not rename an ID in ${path}`, e);
            failed.push(path);
        }
    }
    if (failed.length > 0) {
        new Notice(`Tasks: the ID ${oldId} could not be renamed to ${newId} in: ${failed.join(', ')}`, 15000);
    } else {
        const taskCount = `${renamedTasks} ${renamedTasks === 1 ? 'task' : 'tasks'}`;
        const noteCount = `${tasksByPath.size} ${tasksByPath.size === 1 ? 'note' : 'notes'}`;
        new Notice(`Tasks: renamed the ID ${oldId} to ${newId} (${taskCount} in ${noteCount}).`);
    }
    return null;
}

/** Obsidian saves an edited note after a moment; save now, so that the rename works on the text the user sees. */
async function saveOpenNotes(app: App, paths: string[]): Promise<void> {
    for (const leaf of app.workspace.getLeavesOfType('markdown')) {
        const { view } = leaf;
        if (view instanceof MarkdownView && view.file !== null && paths.includes(view.file.path)) {
            await view.save();
        }
    }
}
