/**
 * t7 fork fix: reversing a dependency in the edit dialog. Spec: fork-features/reliable-task-saving.md
 */
import moment from 'moment';
import type { MetadataCache, TFile, Vault, Workspace } from 'obsidian';
import { initializeFile, replaceTaskWithTasks } from '../../src/Obsidian/File';
import { Task } from '../../src/Task/Task';
import { TaskLocation } from '../../src/Task/TaskLocation';
import { EditableTask } from '../../src/ui/EditableTask';
import { createTFile } from '../__mocks__/obsidian';
import { createTestTasksFile } from '../TestingTools/TasksFileHelpers';

window.moment = moment;

/** Simulate a vault with one task per file. */
function simulateVault(contents: Record<string, string>) {
    const process = vi.fn((file: TFile, update: (content: string) => string) => {
        contents[file.path] = update(contents[file.path]);
        return Promise.resolve(contents[file.path]);
    });
    initializeFile({
        vault: { getFileByPath: (path: string) => createTFile(path), process } as unknown as Vault,
        metadataCache: {
            getFileCache: () => ({ listItems: [{ parent: -1, task: ' ', position: { start: { line: 0 } } }] }),
        } as unknown as MetadataCache,
        workspace: {} as Workspace,
    });

    /** What the cache holds once it has read the files again. */
    const readTasks = () =>
        Object.entries(contents).map(([path, line]) =>
            Task.fromLine({
                line,
                taskLocation: new TaskLocation(createTestTasksFile(path), 0, 0, 0, null),
                fallbackDate: null,
            })!,
        );
    return { process, readTasks };
}

async function editFirstTask(allTasks: Task[], edit: (editableTask: EditableTask, other: Task) => void) {
    const [task, other] = allTasks;
    const editableTask = EditableTask.fromTask(task, allTasks);
    edit(editableTask, other);
    const newTasks = await editableTask.applyEdits(task, allTasks);
    await replaceTaskWithTasks({ originalTask: task, newTasks });
}

function dependsOn(contents: string) {
    return contents.match(/⛔ (\S+)/)?.[1];
}

function id(contents: string) {
    return contents.match(/🆔 (\S+)/)?.[1];
}

describe('reversing a dependency between tasks in different files', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.spyOn(console, 'error').mockImplementation(() => {});
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.restoreAllMocks();
    });

    it('should save both tasks when "after this" is moved to "before this"', async () => {
        const contents = { 'a.md': '- [ ] A', 'b.md': '- [ ] B' };
        const { process, readTasks } = simulateVault(contents);

        // First edit: B depends on A
        await editFirstTask(readTasks(), (editableTask, other) => {
            editableTask.blocking = [other];
        });
        await vi.runAllTimersAsync();
        expect(id(contents['a.md'])).toBeDefined();
        expect(dependsOn(contents['b.md'])).toEqual(id(contents['a.md']));

        // Second edit: the other way round
        process.mockClear();
        await editFirstTask(readTasks(), (editableTask, other) => {
            editableTask.blocking = [];
            editableTask.blockedBy = [other];
        });
        await vi.runAllTimersAsync();

        expect(console.error).not.toHaveBeenCalled();
        expect(dependsOn(contents['b.md'])).toBeUndefined();
        expect(id(contents['b.md'])).toBeDefined();
        expect(dependsOn(contents['a.md'])).toEqual(id(contents['b.md']));
        // One write per file, so that nothing can come between two writes to the same line
        expect(process.mock.calls.map(([file]) => file.path)).toEqual(['b.md', 'a.md']);
    });

    it('should save both tasks when "before this" is moved to "after this"', async () => {
        const contents = { 'a.md': '- [ ] A ⛔ bbbbbb', 'b.md': '- [ ] B 🆔 bbbbbb' };
        const { readTasks } = simulateVault(contents);

        await editFirstTask(readTasks(), (editableTask, other) => {
            editableTask.blockedBy = [];
            editableTask.blocking = [other];
        });
        await vi.runAllTimersAsync();

        expect(console.error).not.toHaveBeenCalled();
        expect(dependsOn(contents['a.md'])).toBeUndefined();
        expect(contents['b.md']).toEqual(`- [ ] B 🆔 bbbbbb ⛔ ${id(contents['a.md'])}`);
    });

    it('should not write a task whose line does not change', async () => {
        const contents = { 'a.md': '- [ ] A', 'b.md': '- [ ] B 🆔 bbbbbb' };
        const { process, readTasks } = simulateVault(contents);

        await editFirstTask(readTasks(), (editableTask, other) => {
            editableTask.blockedBy = [other];
        });

        expect(process.mock.calls.map(([file]) => file.path)).toEqual(['a.md']);
        expect(contents['a.md']).toEqual('- [ ] A ⛔ bbbbbb');
    });
});
