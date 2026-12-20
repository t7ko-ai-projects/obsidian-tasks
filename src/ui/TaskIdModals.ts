import { type App, Modal, SuggestModal } from 'obsidian';
import type { Task } from '../Task/Task';

/**
 * t7 fork feature: the dialogs for renaming task IDs and jumping to tasks by ID. Spec: `fork-features/task-ids.md`.
 */

const MAX_TASKS_LISTED = 10;

function taskText(task: Task): string {
    return `[${task.status.symbol}] ${task.description}`;
}

function taskPlace(task: Task): string {
    const line = `${task.path}, line ${task.taskLocation.lineNumber + 1}`;
    return task.precedingHeader ? `${line} · ${task.precedingHeader}` : line;
}

function listTasks(container: HTMLElement, tasks: Task[]): void {
    const list = container.createEl('ul');
    for (const task of tasks.slice(0, MAX_TASKS_LISTED)) {
        list.createEl('li', { text: `${taskText(task)} (${taskPlace(task)})` });
    }
    if (tasks.length > MAX_TASKS_LISTED) {
        list.createEl('li', { text: `and ${tasks.length - MAX_TASKS_LISTED} more` });
    }
}

/** Warns that several tasks have the ID, and offers to rename it in one note only. */
export class DuplicateIdModal extends Modal {
    constructor(
        app: App,
        private readonly id: string,
        private readonly path: string,
        private readonly tasksWithId: Task[],
        private readonly onRenameLocally: () => void,
    ) {
        super(app);
    }

    public onOpen(): void {
        this.setTitle('Several tasks have this ID');
        const { contentEl, id, path, tasksWithId } = this;

        contentEl.createEl('p', { text: `${tasksWithId.length} tasks have the ID ${id}:` });
        listTasks(contentEl, tasksWithId);
        contentEl.createEl('p', {
            text: `"Rename locally" renames it in all tasks of "${path}", both as an ID and in "depends on". Tasks in other notes keep the old ID.`,
        });

        const buttons = contentEl.createDiv({ cls: 'modal-button-container' });
        const renameButton = buttons.createEl('button', { text: 'Rename locally', cls: 'mod-warning' });
        renameButton.addEventListener('click', () => {
            this.close();
            this.onRenameLocally();
        });
        const cancelButton = buttons.createEl('button', { text: 'Cancel' });
        cancelButton.addEventListener('click', () => this.close());
    }

    public onClose(): void {
        this.contentEl.replaceChildren();
    }
}

/** Asks for the new ID, until {@link rename} accepts one. */
export class RenameIdModal extends Modal {
    private busy = false;

    /**
     * @param app
     * @param id - the current ID.
     * @param localPath - the note to rename it in, or null for the whole vault.
     * @param tasksWithId - the tasks to show as having the ID.
     * @param rename - renames the ID, or returns why it can't.
     */
    constructor(
        app: App,
        private readonly id: string,
        private readonly localPath: string | null,
        private readonly tasksWithId: Task[],
        private readonly rename: (newId: string) => Promise<string | null>,
    ) {
        super(app);
    }

    public onOpen(): void {
        this.setTitle(`Rename ID ${this.id}`);
        const { contentEl } = this;

        if (this.tasksWithId.length === 0) {
            contentEl.createEl('p', { text: 'No task has this ID; other tasks only depend on it.' });
        } else {
            contentEl.createEl('p', { text: this.tasksWithId.length === 1 ? 'Task:' : 'Tasks:' });
            listTasks(contentEl, this.tasksWithId);
        }

        contentEl.createEl('p', {
            text:
                this.localPath === null
                    ? 'Renames it in its task and in all tasks that depend on it.'
                    : `Renames it only in the tasks of "${this.localPath}".`,
        });
        const input = contentEl.createEl('input', {
            type: 'text',
            cls: 'tasks-rename-id-input',
            attr: { 'aria-label': 'New ID' },
        });
        input.value = this.id;
        input.spellcheck = false;
        const error = contentEl.createEl('p', { cls: 'mod-warning', attr: { role: 'alert' } });

        const submit = async () => {
            if (this.busy) {
                return;
            }
            this.busy = true;
            try {
                const message = await this.rename(input.value.trim());
                if (message === null) {
                    this.close();
                    return;
                }
                error.textContent = message;
                input.focus();
            } finally {
                this.busy = false;
            }
        };
        input.addEventListener('input', () => (error.textContent = ''));
        input.addEventListener('keydown', (ev: KeyboardEvent) => {
            if (ev.key === 'Enter' && !ev.isComposing) {
                ev.preventDefault();
                void submit();
            }
        });

        const buttons = contentEl.createDiv({ cls: 'modal-button-container' });
        const renameButton = buttons.createEl('button', { text: 'Rename', cls: 'mod-cta' });
        renameButton.addEventListener('click', () => void submit());
        const cancelButton = buttons.createEl('button', { text: 'Cancel' });
        cancelButton.addEventListener('click', () => this.close());

        input.focus();
        input.setSelectionRange(0, 0);
    }

    public onClose(): void {
        this.contentEl.replaceChildren();
    }
}

/** Lets the user choose one of several tasks with the same ID. */
export class ChooseTaskModal extends SuggestModal<Task> {
    constructor(
        app: App,
        id: string,
        private readonly tasks: Task[],
        private readonly onChoose: (task: Task) => void,
    ) {
        super(app);
        this.setPlaceholder(`${tasks.length} tasks have the ID ${id}: choose one`);
    }

    public getSuggestions(query: string): Task[] {
        const words = query.toLowerCase().split(/\s+/);
        return this.tasks.filter((task) => {
            const text = `${taskText(task)} ${taskPlace(task)}`.toLowerCase();
            return words.every((word) => text.includes(word));
        });
    }

    public renderSuggestion(task: Task, el: HTMLElement): void {
        el.createDiv({ text: taskText(task) });
        el.createEl('small', { text: taskPlace(task) });
    }

    public onChooseSuggestion(task: Task, _evt: MouseEvent | KeyboardEvent): void {
        this.onChoose(task);
    }
}
