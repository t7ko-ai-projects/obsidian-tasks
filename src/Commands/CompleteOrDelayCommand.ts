import { type Editor, type MarkdownFileInfo, MarkdownView, Notice } from 'obsidian';
import type { EditorView } from '@codemirror/view';
import { getNewCursorPosition, replaceLineChange } from 'Commands/CreateEditorCallback';
import { TasksFile } from 'Scripting/TasksFile';
import { Task } from 'Task/Task';
import { TaskLocation } from 'Task/TaskLocation';
import { CompleteOrDelayMenu, asksBeforeCompleting } from 'ui/Menus/CompleteOrDelayMenu';
import type { TaskSaver } from 'ui/Menus/TaskEditingMenu';

type EditorCheckCallback = (
    checking: boolean,
    editor: Editor,
    view: MarkdownView | MarkdownFileInfo,
) => boolean | undefined;

/**
 * t7 fork feature: ask before completing a milestone. Spec: `fork-features/complete-or-delay.md`.
 *
 * Wraps the callback of `Toggle task done`: on a task that {@link asksBeforeCompleting}, it opens
 * {@link CompleteOrDelayMenu} at the cursor. Anywhere else it runs {@link toggleDone}.
 */
export function askBeforeToggling(toggleDone: EditorCheckCallback): EditorCheckCallback {
    return (checking, editor, view) => {
        if (checking || !(view instanceof MarkdownView)) {
            return toggleDone(checking, editor, view);
        }

        const lineNumber = editor.getCursor().line;
        const task = Task.fromLine({
            line: editor.getLine(lineNumber),
            taskLocation: TaskLocation.fromUnknownPosition(new TasksFile(view.file?.path ?? '')),
            fallbackDate: null,
        });
        if (task === null || !asksBeforeCompleting(task)) {
            return toggleDone(checking, editor, view);
        }

        // Obsidian's typings do not have the CodeMirror view of an editor.
        const { cm } = editor as unknown as { cm: EditorView };
        const cursor = cm.coordsAtPos(cm.state.selection.main.head) ?? cm.dom.getBoundingClientRect();
        new CompleteOrDelayMenu(task, cursorLineSaver(editor)).showAtPosition(
            { x: cursor.left, y: cursor.bottom },
            cm.dom.ownerDocument,
        );
        return undefined;
    };
}

/**
 * Saves to the cursor's line, and moves the cursor as `Toggle task done` does.
 */
function cursorLineSaver(editor: Editor): TaskSaver {
    const cursor = editor.getCursor();
    const line = editor.getLine(cursor.line);
    return async (_originalTask, newTasks) => {
        // Only change the line the menu was opened for.
        if (editor.getLine(cursor.line) !== line) {
            new Notice('Tasks: the task line has changed, so the task was not changed.');
            return;
        }
        const lines = (Array.isArray(newTasks) ? newTasks : [newTasks]).map((task) => task.toFileLineString());
        const text = lines.join('\n');
        const change = replaceLineChange(editor, cursor.line, text);
        editor.replaceRange(change.text, change.from, change.to);
        editor.setCursor(getNewCursorPosition(cursor, { text, moveTo: { line: Math.max(lines.length - 1, 0) } }));
    };
}
