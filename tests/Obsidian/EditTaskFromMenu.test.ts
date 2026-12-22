/**
 * t7 fork feature: edit from the menu. Spec: fork-features/edit-from-menu.md
 */
import type { App } from 'obsidian';
import type { MenuItem } from '../__mocks__/obsidian';
import type { Task } from '../../src/Task/Task';
import {
    editTaskFromMenu,
    editTaskFromMenuAvailable,
    registerEditTaskFromMenu,
} from '../../src/Obsidian/EditTaskFromMenu';
import { registerJumpToTask } from '../../src/Obsidian/JumpToTask';
import { NailMenu } from '../../src/ui/Menus/NailMenu';
import { fromLine } from '../TestingTools/TestHelpers';
import { TestableTaskSaver, menuToString } from '../ui/Menus/MenuTestingHelpers';

interface ModalParams {
    task: Task;
    allTasks: Task[];
    onSubmit: (tasks: Task[]) => Promise<void>;
    onSaveSettings: () => Promise<void>;
}

const modals: ModalParams[] = [];
const open = vi.fn();
vi.mock('../../src/Obsidian/TaskModal', () => ({
    TaskModal: class {
        constructor(params: ModalParams) {
            modals.push(params);
        }
        open() {
            open();
        }
    },
}));

const replaceTaskWithTasks = vi.fn();
vi.mock('../../src/Obsidian/File', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../../src/Obsidian/File')>()),
    replaceTaskWithTasks: (...args: unknown[]) => replaceTaskWithTasks(...args),
}));

afterEach(() => {
    registerEditTaskFromMenu(undefined);
    registerJumpToTask(undefined);
    modals.length = 0;
    open.mockReset();
    replaceTaskWithTasks.mockReset();
});

function fakePlugin(allTasks: Task[] = []) {
    const saveSettings = vi.fn(() => Promise.resolve());
    return { app: {} as App, getTasks: () => allTasks, saveSettings };
}

describe('edit task from the menu', () => {
    it('is unavailable until the plugin is registered', () => {
        expect(editTaskFromMenuAvailable()).toEqual(false);
        editTaskFromMenu(fromLine({ line: '- [ ] Call Bob' }));
        expect(open).not.toHaveBeenCalled();
    });

    it('opens the edit dialog with the task and all tasks', () => {
        const other = fromLine({ line: '- [ ] Other' });
        const plugin = fakePlugin([other]);
        registerEditTaskFromMenu(plugin);
        const task = fromLine({ line: '- [ ] Call Bob' });

        editTaskFromMenu(task);

        expect(open).toHaveBeenCalledTimes(1);
        expect(modals[0].task).toBe(task);
        expect(modals[0].allTasks).toEqual([other]);
    });

    it('saves the edited task in place of the original', async () => {
        const plugin = fakePlugin();
        registerEditTaskFromMenu(plugin);
        const task = fromLine({ line: '- [ ] Call Bob' });
        const edited = fromLine({ line: '- [ ] Call Bob ⏫' });

        editTaskFromMenu(task);
        await modals[0].onSubmit([edited]);
        await modals[0].onSaveSettings();

        expect(replaceTaskWithTasks).toHaveBeenCalledWith({ originalTask: task, newTasks: [edited] });
        expect(plugin.saveSettings).toHaveBeenCalled();
    });
});

describe('Edit in the nail menu', () => {
    const menuOf = () => new NailMenu(fromLine({ line: '- [ ] Call Bob' }), TestableTaskSaver.testableTaskSaver);

    it('comes right after Jump to, before the separator', () => {
        registerJumpToTask({} as App);
        registerEditTaskFromMenu(fakePlugin());
        const lines = menuToString(menuOf()).trim().split('\n');
        expect(lines.slice(0, 3).map((line) => line.trim())).toEqual(['Jump to', 'Edit', '---']);
    });

    it('starts the menu when Jump to is not there', () => {
        registerEditTaskFromMenu(fakePlugin());
        const lines = menuToString(menuOf()).trim().split('\n');
        expect(lines.slice(0, 2).map((line) => line.trim())).toEqual(['Edit', '---']);
    });

    it('is not in the menu before the plugin is registered', () => {
        expect(menuToString(menuOf())).not.toContain('Edit');
    });

    it('has a pencil icon', () => {
        registerEditTaskFromMenu(fakePlugin());
        const items = (menuOf() as unknown as { items: MenuItem[] }).items;
        const edit = items.find((item) => item.title === 'Edit');
        expect(edit?.icon).toEqual('pencil');
    });
});
