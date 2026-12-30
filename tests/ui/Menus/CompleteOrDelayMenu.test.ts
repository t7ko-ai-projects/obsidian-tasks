/**
 * t7 fork feature: ask before completing a milestone. Spec: fork-features/complete-or-delay.md
 */
import { EditorView } from '@codemirror/view';
import moment from 'moment';
import { type Editor, MarkdownView, Menu } from 'obsidian';
import { askBeforeToggling } from 'Commands/CompleteOrDelayCommand';
import { toggleDone, toggleLine } from 'Commands/ToggleDone';
import { resetSettings, updateSettings } from 'Config/Settings';
import { QueryLayoutOptions } from 'Layout/QueryLayoutOptions';
import { TaskLayoutOptions } from 'Layout/TaskLayoutOptions';
import { newLivePreviewExtension } from 'Obsidian/LivePreviewExtension';
import { TaskLineRenderer } from 'Renderer/TaskLineRenderer';
import type { Task } from 'Task/Task';
import { CompleteOrDelayMenu, asksBeforeCompleting } from 'ui/Menus/CompleteOrDelayMenu';
import { mockHTMLRenderer } from '../../Renderer/RenderingTestHelpers';
import { fromLine } from '../../TestingTools/TestHelpers';
import { type MenuItem, mockApp, noticeMessages } from '../../__mocks__/obsidian';
import { TestableTaskSaver, menuToString } from './MenuTestingHelpers';

window.moment = moment;

// The mock Menu has no showAtPosition(), so add one that records the menus that would be shown.
const showAtPosition = vi.fn();

beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-28'));
    Menu.prototype.showAtPosition = showAtPosition;
    showAtPosition.mockClear();
    TestableTaskSaver.reset();
});

afterEach(() => {
    // @ts-expect-error TS2790: The operand of a 'delete' operator must be optional.
    delete Menu.prototype.showAtPosition;
    vi.useRealTimers();
    resetSettings();
});

function shownMenus(): Menu[] {
    return showAtPosition.mock.contexts as Menu[];
}

async function choose(menu: Menu, title: string) {
    const items = (menu as unknown as { items: MenuItem[] }).items;
    const found = items.filter((item) => String(item.title).startsWith(title));
    expect(found.length).toEqual(1);
    await found[0].callback(new MouseEvent('click'));
}

function savedLines() {
    return TestableTaskSaver.tasksBeingSaved?.map((task) => task.toFileLineString());
}

const plain = '- [ ] Ship it #MILESTONE--USE-DELAY 📅 2026-12-28';
const recurring = '- [ ] Ship it #MILESTONE 🆔 abc 🔁 every week 📅 2026-12-28';

describe('asksBeforeCompleting', () => {
    it.each([
        plain,
        recurring,
        '- [ ] Ship it #MILESTONE',
        '- [ ] Ship it #use-delay ⏳ 2026-12-28',
        '- [/] Ship it #MILESTONE',
        '- [ ] #MILESTONE 🪜 ~~one~~ // two',
    ])('is true for "%s"', (line) => {
        expect(asksBeforeCompleting(fromLine({ line }))).toEqual(true);
    });

    it.each([
        ['no tag', '- [ ] Ship it 📅 2026-12-28'],
        ['another tag', '- [ ] Ship it #MILESTONES #MILESTONE/x'],
        ['done', '- [x] Ship it #MILESTONE'],
        ['cancelled', '- [-] Ship it #MILESTONE'],
        ['a step that does not complete the task', '- [ ] #MILESTONE 🪜 one // two'],
        ['an invalid date, which cannot be delayed', '- [ ] Ship it #MILESTONE 📅 2026-02-31'],
    ])('is false for a task with: %s', (_reason, line) => {
        expect(asksBeforeCompleting(fromLine({ line }))).toEqual(false);
    });

    it('is false when the postpone setting excludes the date the task has', () => {
        updateSettings({ postpone: { dateField: 'due' } } as Parameters<typeof updateSettings>[0]);
        expect(asksBeforeCompleting(fromLine({ line: '- [ ] Ship it #MILESTONE 🛫 2026-12-28' }))).toEqual(false);
    });
});

describe('CompleteOrDelayMenu', () => {
    const menuFor = (line: string) =>
        new CompleteOrDelayMenu(fromLine({ line }), TestableTaskSaver.testableTaskSaver as never);

    it('has the items of the delay button and Complete', () => {
        const text = menuToString(menuFor(plain));
        expect(text).toContain('Due tomorrow, on Tue 29th Dec');
        expect(text.endsWith('  ---\n  Complete')).toEqual(true);
    });

    // Today is Monday 2026-12-28.
    it.each([
        ['🔁 every week 🛫 2026-12-28', 'Start at next recurrence, on Mon 4th Jan', '🔁 every week 🛫 2027-01-04'],
        [
            '🔁 every week on Friday 📅 2026-12-28',
            'Due at next recurrence, on Fri 1st Jan',
            '🔁 every week on Friday 📅 2027-01-01',
        ],
        // counts from today
        [
            '🔁 every week when done 🛫 2026-12-20',
            'Start at next recurrence, on Mon 4th Jan',
            '🔁 every week when done 🛫 2027-01-04',
        ],
        // overdue: skips the occurrences that are not after today
        ['🔁 every week 📅 2026-12-07', 'Due at next recurrence, on Mon 4th Jan', '🔁 every week 📅 2027-01-04'],
        // a future date still moves on
        ['🔁 every week 📅 2027-01-05', 'Due at next recurrence, on Tue 12th Jan', '🔁 every week 📅 2027-01-12'],
        // the dates keep their distance
        [
            '🔁 every week 🛫 2026-12-26 📅 2026-12-28',
            'Due at next recurrence, on Mon 4th Jan',
            '🔁 every week 🛫 2027-01-02 📅 2027-01-04',
        ],
        // no dates: a start date is added
        ['🔁 every week', 'Start at next recurrence, on Mon 4th Jan', '🔁 every week 🛫 2027-01-04'],
    ])('first offers the next recurrence for "%s"', async (fields, title, expected) => {
        const menu = menuFor(`- [ ] Ship it #MILESTONE 🆔 abc ⛔ xyz ${fields}`);
        const { items } = menu as unknown as { items: MenuItem[] };
        expect(items[0].title).toEqual(title);

        await choose(menu, title);
        expect(savedLines()).toEqual([`- [ ] Ship it #MILESTONE 🆔 abc ⛔ xyz ${expected}`]);
    });

    it('names a date that is left when the scheduled date is removed on recurrence', async () => {
        updateSettings({ removeScheduledDateOnRecurrence: true });
        const menu = menuFor('- [ ] Ship it #MILESTONE 🔁 every week 🛫 2026-12-28 ⏳ 2026-12-29');
        await choose(menu, 'Start at next recurrence, on Mon 4th Jan');
        expect(savedLines()).toEqual(['- [ ] Ship it #MILESTONE 🔁 every week 🛫 2027-01-04']);
    });

    it('does not offer the next recurrence for a task that does not recur', () => {
        expect(menuToString(menuFor(plain))).not.toContain('recurrence');
    });

    it('delays a task, leaving it open', async () => {
        await choose(menuFor(plain), 'Due in 2 days');
        expect(savedLines()).toEqual(['- [ ] Ship it #MILESTONE--USE-DELAY 📅 2026-12-30']);
    });

    it('delays a task without dates by adding a start date', async () => {
        await choose(menuFor('- [ ] Ship it #MILESTONE'), 'Start tomorrow');
        expect(savedLines()).toEqual(['- [ ] Ship it #MILESTONE 🛫 2026-12-29']);
    });

    it('delays a recurring task without creating an occurrence, and keeps its ID', async () => {
        await choose(menuFor(recurring), 'Due tomorrow');
        expect(savedLines()).toEqual(['- [ ] Ship it #MILESTONE 🆔 abc 🔁 every week 📅 2026-12-29']);
    });

    it.each([plain, recurring, `${plain} 🏁 delete`, '- [ ] #MILESTONE 🪜 ~~one~~ // two'])(
        'completes "%s" as a toggle does',
        async (line) => {
            await choose(menuFor(line), 'Complete');
            expect(savedLines()!.join('\n')).toEqual(toggleLine(line, 'a.md').text);
        },
    );
});

describe('checkbox in query results and Reading mode', () => {
    async function click(task: Task) {
        const li = document.createElement('div').createEl('li');
        await new TaskLineRenderer({
            textRenderer: mockHTMLRenderer,
            obsidianApp: mockApp,
            obsidianComponent: null,
            taskLayoutOptions: new TaskLayoutOptions(),
            queryLayoutOptions: new QueryLayoutOptions(),
        }).renderTaskLine({ li, task, taskIndex: 0, isTaskInQueryFile: true });
        const checkbox = li.querySelector('input') as HTMLInputElement;
        const event = new MouseEvent('click', { bubbles: true, cancelable: true });
        checkbox.dispatchEvent(event);
        return { checkbox, event };
    }

    it('opens the menu, and stays usable if the menu is closed', async () => {
        const { checkbox, event } = await click(fromLine({ line: plain, path: 'a.md' }));

        expect(shownMenus().length).toEqual(1);
        expect(shownMenus()[0]).toBeInstanceOf(CompleteOrDelayMenu);
        expect(event.defaultPrevented).toEqual(true);
        expect(checkbox.disabled).toEqual(false);
        expect(checkbox.checked).toEqual(false);
    });
});

describe('checkbox in Live Preview', () => {
    function clickCheckbox(line: string) {
        const view = new EditorView({
            doc: `# Plan\n${line}\nafter`,
            extensions: [newLivePreviewExtension({ saveSettings: async () => {} } as never)],
        });
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        view.dom.appendChild(checkbox);
        vi.spyOn(view, 'posAtDOM').mockReturnValue('# Plan\n'.length);
        checkbox.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
        return { view, checkbox, text: () => view.state.doc.toString() };
    }

    it('asks, changing nothing until an item is chosen', async () => {
        const { text, checkbox } = clickCheckbox(plain);
        expect(text()).toEqual(`# Plan\n${plain}\nafter`);
        expect(checkbox.checked).toEqual(false);

        await choose(shownMenus()[0], 'Due tomorrow');
        expect(text()).toEqual('# Plan\n- [ ] Ship it #MILESTONE--USE-DELAY 📅 2026-12-29\nafter');
    });

    it('completes a recurring task from the menu', async () => {
        const { text } = clickCheckbox(recurring);
        await choose(shownMenus()[0], 'Complete');
        expect(text()).toEqual(`# Plan\n${toggleLine(recurring, 'a.md').text}\nafter`);
    });

    it('does not write over a line that has changed', async () => {
        const { view, text } = clickCheckbox(plain);
        view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: 'other' } });
        await choose(shownMenus()[0], 'Complete');
        expect(text()).toEqual('other');
        expect(noticeMessages).toEqual(['Tasks: the task line has changed, so the task was not changed.']);
    });

    it('toggles a task without the tags at once', () => {
        const { text } = clickCheckbox('- [ ] Buy milk');
        expect(shownMenus()).toEqual([]);
        expect(text()).toContain('- [x] Buy milk');
    });
});

describe('the Toggle task done command', () => {
    function run(line: string, wrap = true) {
        const lines = [line, 'after'];
        const setCursor = vi.fn();
        const editor = {
            getCursor: () => ({ line: 0, ch: 8 }),
            getLine: (n: number) => lines[n],
            lineCount: () => lines.length,
            replaceRange: (text: string, from: { line: number }, to: { line: number }) => {
                lines.splice(from.line, Math.max(to.line - from.line, 1), ...(text === '' ? [] : text.split('\n')));
            },
            setCursor,
            cm: {
                coordsAtPos: () => ({ left: 30, bottom: 40 }),
                state: { selection: { main: { head: 8 } } },
                dom: document.body,
            },
        } as unknown as Editor;
        // @ts-expect-error TS2554: the mock's constructor has no parameters.
        const view = Object.assign(new MarkdownView(), { file: { path: 'a.md' } }) as MarkdownView;
        const callback = wrap ? askBeforeToggling(toggleDone) : toggleDone;
        callback(false, editor, view);
        return { lines, setCursor };
    }

    it('opens the menu at the cursor for a tagged task', async () => {
        const { lines } = run(plain);
        expect(lines[0]).toEqual(plain);
        expect(showAtPosition).toHaveBeenCalledWith({ x: 30, y: 40 }, document);

        await choose(shownMenus()[0], 'Due tomorrow');
        expect(lines).toEqual(['- [ ] Ship it #MILESTONE--USE-DELAY 📅 2026-12-29', 'after']);
    });

    it.each([plain, recurring, `${plain} 🏁 delete`])('completes "%s" as before, cursor included', async (line) => {
        const asked = run(line);
        await choose(shownMenus()[0], 'Complete');
        const direct = run(line, false);

        expect(asked.lines).toEqual(direct.lines);
        expect(asked.setCursor.mock.calls).toEqual(direct.setCursor.mock.calls);
    });

    it.each(['- [ ] Buy milk', '- [x] Ship it #MILESTONE', 'text'])('toggles "%s" at once', (line) => {
        expect(run(line).lines).toEqual(run(line, false).lines);
        expect(shownMenus()).toEqual([]);
    });
});
