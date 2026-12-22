import type { App } from 'obsidian';
import type { Task } from '../Task/Task';
import { DateFallback } from '../DateTime/DateFallback';
import { replaceTaskWithTasks } from './File';
import { TaskModal } from './TaskModal';

/**
 * t7 fork feature: edit a rendered task from its context menu. Spec: `fork-features/edit-from-menu.md`.
 *
 * `Edit` in the context menu of a rendered task (query results and Reading mode) opens the same edit dialog as the
 * pencil button of query results, and saves it the same way. Register the plugin once from its `onload()`.
 */

interface EditTaskPluginApi {
    app: App;
    getTasks: () => Task[];
    saveSettings: () => Promise<void>;
}

let plugin: EditTaskPluginApi | undefined;

export function registerEditTaskFromMenu(newPlugin: EditTaskPluginApi | undefined): void {
    plugin = newPlugin;
}

/**
 * Whether {@link editTaskFromMenu} can work: it needs the plugin, which registers itself when it loads.
 */
export function editTaskFromMenuAvailable(): boolean {
    return plugin !== undefined;
}

/**
 * Open the edit dialog for {@link task}. Saving it replaces the task's line, as the pencil button does.
 */
export function editTaskFromMenu(task: Task): void {
    if (plugin === undefined) {
        return;
    }
    const { app } = plugin;
    const onSubmit = async (updatedTasks: Task[]): Promise<void> => {
        await replaceTaskWithTasks({
            originalTask: task,
            newTasks: DateFallback.removeInferredStatusIfNeeded(task, updatedTasks),
        });
    };
    new TaskModal({
        app,
        task,
        onSaveSettings: () => plugin?.saveSettings() ?? Promise.resolve(),
        onSubmit,
        allTasks: plugin.getTasks(),
    }).open();
}
