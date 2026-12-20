/**
 * t7 fork feature: task IDs. Spec: fork-features/task-ids.md
 */
import moment from 'moment';
import type { App, Editor, Menu } from 'obsidian';
import { State } from '../../src/Obsidian/Cache';
import {
    addTaskIdItemsInEditor,
    jumpToTaskById,
    registerTaskIdActions,
    renameId,
    showDependentTasks,
    startRenamingId,
} from '../../src/Obsidian/TaskIdActions';
import { idsAtMouse } from '../../src/Renderer/TaskIdTargets';
import { Task } from '../../src/Task/Task';
import { TaskLocation } from '../../src/Task/TaskLocation';
import { NailMenu } from '../../src/ui/Menus/NailMenu';
import { ChooseTaskModal, DuplicateIdModal, RenameIdModal } from '../../src/ui/TaskIdModals';
import { Menu as MockMenu, Modal, noticeMessages } from '../__mocks__/obsidian';
import { fromLine } from '../TestingTools/TestHelpers';
import { menuToString } from '../ui/Menus/MenuTestingHelpers';

window.moment = moment;

const openTaskAtSourceLocation = vi.fn();
vi.mock('../../src/ui/QuickSearchTasksModal', () => ({
    openTaskAtSourceLocation: (...args: unknown[]) => openTaskAtSourceLocation(...args),
}));

// The tests' createEl() ignores text and attributes.
const originalCreateEl = HTMLElement.prototype.createEl;
beforeAll(() => {
    HTMLElement.prototype.createEl = function (this: HTMLElement, tag: any, o?: any) {
        const el = originalCreateEl.call(this, tag, o);
        if (o?.text) {
            el.textContent = o.text;
        }
        Object.entries(o?.attr ?? {}).forEach(([name, value]) => el.setAttribute(name, String(value)));
        return el;
    } as typeof originalCreateEl;
});
afterAll(() => {
    HTMLElement.prototype.createEl = originalCreateEl;
});

let notes: Record<string, string>;
let opened: any[];
let editorMenuHandler: (menu: Menu, editor: Editor, info: unknown) => void;

/** A task on a given line of a note. */
function taskAt(line: string, path: string, lineNumber: number): Task {
    const task = fromLine({ line, path });
    return new Task({ ...task, taskLocation: new TaskLocation(task.file, lineNumber, 0, 0, null) });
}

function tasksIn(allNotes: Record<string, string>): Task[] {
    return Object.entries(allNotes).flatMap(([path, content]) =>
        content.split('\n').flatMap((line, lineNumber) => {
            return line.startsWith('- [') ? [taskAt(line, path, lineNumber)] : [];
        }),
    );
}

function register(newNotes: Record<string, string>, state = State.Warm) {
    notes = { ...newNotes };
    const cached = tasksIn(notes);
    const app = {
        vault: {
            getFileByPath: (path: string) => (path in notes ? { path } : null),
            read: async ({ path }: { path: string }) => notes[path],
            process: async ({ path }: { path: string }, fn: (content: string) => string) =>
                (notes[path] = fn(notes[path])),
        },
        workspace: {
            on: (_name: string, handler: typeof editorMenuHandler) => (editorMenuHandler = handler),
            getLeavesOfType: () => [],
        },
    } as unknown as App;
    registerTaskIdActions({ app, registerEvent: () => {}, getTasks: () => cached, getState: () => state });
}

beforeEach(() => {
    opened = [];
    openTaskAtSourceLocation.mockReset();
    vi.spyOn(Modal.prototype, 'open').mockImplementation(function (this: Modal) {
        opened.push(this);
        document.body.appendChild(this.contentEl);
        this.onOpen();
    });
});

afterEach(() => {
    registerTaskIdActions(undefined);
    vi.restoreAllMocks();
    document.body.innerHTML = '';
});

const vault = {
    'a.md': '# A\n- [ ] first 🆔 abc\n- [ ] second ⛔ abc',
    'b.md': '- [ ] third ⛔ xyz,abc\n- [ ] fourth 🆔 xyz',
};
const duplicates = {
    'a.md': '- [ ] first 🆔 abc\n- [ ] second ⛔ abc',
    'b.md': '- [x] copy 🆔 abc\n- [ ] third ⛔ abc',
};

function button(modal: Modal, text: string) {
    return [...modal.contentEl.querySelectorAll('button')].find((b) => b.textContent === text)!;
}

describe('rename ID', () => {
    it('should rename the ID in its task and the tasks depending on it, in all notes', async () => {
        register(vault);
        expect(await renameId('abc', 'new', null)).toBeNull();
        expect(notes).toEqual({
            'a.md': '# A\n- [ ] first 🆔 new\n- [ ] second ⛔ new',
            'b.md': '- [ ] third ⛔ xyz,new\n- [ ] fourth 🆔 xyz',
        });
        expect(noticeMessages).toEqual(['Tasks: renamed the ID abc to new (3 tasks in 2 notes).']);
    });

    it('should change nothing when one of the notes has changed', async () => {
        register(vault);
        notes['b.md'] = '- [ ] third, edited ⛔ xyz,abc';
        const before = { ...notes };
        expect(await renameId('abc', 'new', null)).toContain('"b.md" has changed');
        expect(notes).toEqual(before);
    });

    it('should open the dialog with the old ID and the cursor at its start', () => {
        register(vault);
        startRenamingId('abc', 'a.md');

        expect(opened).toHaveLength(1);
        expect(opened[0]).toBeInstanceOf(RenameIdModal);
        const input = opened[0].contentEl.querySelector('input');
        expect(input.value).toEqual('abc');
        expect([input.selectionStart, input.selectionEnd]).toEqual([0, 0]);
        expect(document.activeElement).toBe(input);
    });

    it('should show the task the ID points to in the dialog', () => {
        register(vault);
        // From the note that only depends on it
        startRenamingId('abc', 'b.md');
        expect(opened[0].contentEl.querySelector('li').textContent).toEqual('[ ] first (a.md, line 2)');
    });

    it('should say in the dialog that no task has the ID', () => {
        register({ 'a.md': '- [ ] a ⛔ gone' });
        startRenamingId('gone', 'a.md');
        expect(opened[0].contentEl.textContent).toContain('No task has this ID');
    });

    it('should ask again when the new ID is taken, then rename on Enter', async () => {
        register(vault);
        startRenamingId('abc', 'a.md');
        const modal = opened[0];
        const close = vi.spyOn(modal, 'close');
        const input = modal.contentEl.querySelector('input');

        input.value = 'xyz';
        button(modal, 'Rename').click();
        await vi.waitFor(() =>
            expect(modal.contentEl.querySelector('[role=alert]').textContent).toContain('already taken'),
        );
        expect(close).not.toHaveBeenCalled();
        expect(notes).toEqual(vault);

        input.value = ' new ';
        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
        await vi.waitFor(() => expect(close).toHaveBeenCalled());
        expect(notes['a.md']).toContain('🆔 new');
    });

    it('should warn about several tasks with the ID, and do nothing on Cancel', () => {
        register(duplicates);
        startRenamingId('abc', 'a.md');

        expect(opened[0]).toBeInstanceOf(DuplicateIdModal);
        expect(opened[0].contentEl.textContent).toContain('2 tasks have the ID abc');
        button(opened[0], 'Cancel').click();
        expect(opened).toHaveLength(1);
    });

    it('should rename only in the current note after Rename locally', async () => {
        register(duplicates);
        startRenamingId('abc', 'a.md');
        button(opened[0], 'Rename locally').click();

        expect(opened[1]).toBeInstanceOf(RenameIdModal);
        expect(opened[1].contentEl.querySelector('ul').textContent).toEqual('[ ] first (a.md, line 1)');
        opened[1].contentEl.querySelector('input').value = 'new';
        button(opened[1], 'Rename').click();
        await vi.waitFor(() => expect(notes['a.md']).toEqual('- [ ] first 🆔 new\n- [ ] second ⛔ new'));
        expect(notes['b.md']).toEqual(duplicates['b.md']);
    });

    it('should not rename in the whole vault if the ID has become ambiguous', async () => {
        register(duplicates);
        expect(await renameId('abc', 'new', null)).toContain('Several tasks');
        expect(notes).toEqual(duplicates);
    });

    it('should wait until the vault has been read', () => {
        register(vault, State.Initializing);
        startRenamingId('abc', 'a.md');
        expect(opened).toEqual([]);
        expect(noticeMessages).toHaveLength(1);
    });
});

describe('jump to task by ID', () => {
    it('should open the only task with the ID', () => {
        register(vault);
        jumpToTaskById('xyz');
        expect(openTaskAtSourceLocation.mock.calls[0][0].description).toEqual('fourth');
        expect(opened).toEqual([]);
    });

    it('should let the user choose between several', () => {
        register(duplicates);
        jumpToTaskById('abc');

        expect(openTaskAtSourceLocation).not.toHaveBeenCalled();
        const modal = opened[0] as ChooseTaskModal;
        expect(modal).toBeInstanceOf(ChooseTaskModal);
        expect(modal.getSuggestions('').map((task) => task.description)).toEqual(['first', 'copy']);
        expect(modal.getSuggestions('b.md COPY').map((task) => task.description)).toEqual(['copy']);

        const el = document.createElement('div');
        const [, copy] = modal.getSuggestions('');
        modal.renderSuggestion(copy, el);
        expect(el.textContent).toContain('[x] copy');
        expect(el.textContent).toContain('b.md, line 1');

        modal.onChooseSuggestion(copy, new MouseEvent('click'));
        expect(openTaskAtSourceLocation.mock.calls[0][0]).toBe(copy);
    });

    it('should say when no task has the ID', () => {
        register(vault);
        jumpToTaskById('gone');
        expect(noticeMessages).toEqual(['Tasks: no task has the ID gone.']);
    });
});

describe('show dependent tasks', () => {
    it('should list the tasks that depend on the ID, done ones last, and jump to the chosen one', () => {
        register({
            'a.md': '- [ ] first 🆔 abc\n- [x] finished ⛔ abc\n- [ ] second ⛔ abc',
            'b.md': '- [ ] third ⛔ xyz,abc\n- [ ] other ⛔ abcd\n- [ ] other case ⛔ ABC',
        });
        showDependentTasks('abc');

        expect(openTaskAtSourceLocation).not.toHaveBeenCalled();
        const modal = opened[0] as ChooseTaskModal;
        const listed = modal.getSuggestions('');
        expect(listed.map((task) => task.description)).toEqual(['second', 'third', 'finished']);

        modal.onChooseSuggestion(listed[1], new MouseEvent('click'));
        expect(openTaskAtSourceLocation.mock.calls[0][0]).toBe(listed[1]);
    });

    it('should show the list for a single task too', () => {
        register(vault);
        showDependentTasks('xyz');
        expect(openTaskAtSourceLocation).not.toHaveBeenCalled();
        expect(opened[0].getSuggestions('')).toHaveLength(1);
    });

    it('should list tasks that depend on an ID that no task has', () => {
        register({ 'a.md': '- [ ] a ⛔ gone' });
        showDependentTasks('gone');
        expect(opened[0].getSuggestions('')).toHaveLength(1);
    });

    it('should say when no task depends on the ID', () => {
        register({ 'a.md': '- [ ] a 🆔 abc' });
        showDependentTasks('abc');
        expect(opened).toEqual([]);
        expect(noticeMessages).toEqual(['Tasks: no task depends on the ID abc.']);
    });

    it('should wait until the vault has been read', () => {
        register(vault, State.Initializing);
        showDependentTasks('abc');
        expect(opened).toEqual([]);
        expect(noticeMessages).toHaveLength(1);
    });
});

describe('menus', () => {
    it('should add the items to the menu of a rendered task only on an ID', () => {
        register(vault);
        const task = fromLine({ line: '- [ ] a 🆔 abc', path: 'a.md' });
        expect(menuToString(new NailMenu(task))).toEqual('\n  Add nail');
        expect(menuToString(new NailMenu(task, undefined, ['abc']))).toEqual(
            '\n  Jump to task by ID\n  Show dependent tasks\n  Rename ID\n  ---\n  Add nail',
        );
    });

    it('should name the IDs when there are several', () => {
        register(vault);
        const task = fromLine({ line: '- [ ] a ⛔ b,c', path: 'a.md' });
        expect(menuToString(new NailMenu(task, undefined, ['b', 'c']))).toContain(
            'Jump to task by ID: b\n  Show dependent tasks: b\n  Rename ID: b\n' +
                '  Jump to task by ID: c\n  Show dependent tasks: c\n  Rename ID: c',
        );
    });

    it('should add the items to the editor menu when the cursor is on an ID', () => {
        register(vault);
        const line = '- [ ] third ⛔ xyz,abc';
        const editorAt = (ch: number) =>
            ({ getCursor: () => ({ line: 0, ch }), getLine: () => line }) as unknown as Editor;

        const menu = new MockMenu();
        editorMenuHandler(menu as unknown as Menu, editorAt(line.length - 1), { file: { path: 'b.md' } });
        expect(menuToString(menu)).toEqual('\n  Jump to task by ID\n  Show dependent tasks\n  Rename ID');

        const elsewhere = new MockMenu();
        addTaskIdItemsInEditor(elsewhere as unknown as Menu, editorAt(8), 'b.md');
        expect(elsewhere.items).toEqual([]);
    });
});

describe('idsAtMouse', () => {
    const task = fromLine({ line: '- [ ] a 🆔 abc ⛔ de,fg', path: 'a.md' });
    const li = () => {
        const element = document.createElement('li');
        element.innerHTML =
            '<span class="task-description"><span>a</span></span>' +
            '<span class="task-id"><span> 🆔 abc</span></span>' +
            '<span class="task-dependsOn"><span> ⛔ de,fg</span></span>';
        return element;
    };
    const idsAt = (selector: string, clientX = 0) =>
        idsAtMouse({ target: li().querySelector(`${selector} > span`), clientX, clientY: 5 } as any, task);

    afterEach(() => {
        // @ts-expect-error TS2790: jsdom has no Range.getClientRects().
        delete Range.prototype.getClientRects;
    });

    it('should find the IDs of the clicked field', () => {
        expect(idsAt('.task-description')).toEqual([]);
        expect(idsAt('.task-id')).toEqual(['abc']);
        expect(idsAt('.task-dependsOn')).toEqual(['de', 'fg']);
    });

    it('should find the ID under the mouse among several', () => {
        // Each character is 10 wide.
        Range.prototype.getClientRects = function () {
            return [{ left: this.startOffset * 10, right: this.endOffset * 10, top: 0, bottom: 10 }] as any;
        };
        const fg = ' ⛔ de,fg'.indexOf('fg') * 10;
        expect(idsAt('.task-dependsOn', fg + 5)).toEqual(['fg']);
        expect(idsAt('.task-dependsOn', fg - 25)).toEqual(['de']);
        expect(idsAt('.task-dependsOn', 5)).toEqual(['de', 'fg']);
    });
});
