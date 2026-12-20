/**
 * t7 fork feature: task IDs. Spec: fork-features/task-ids.md
 */
import moment from 'moment';
import { resetSettings, updateSettings } from '../../src/Config/Settings';
import { GlobalFilter } from '../../src/Config/GlobalFilter';
import { idsAtColumn, newIdError, renameIdInContent, renameIdInLine } from '../../src/Task/TaskIds';
import { Task } from '../../src/Task/Task';
import { TaskLocation } from '../../src/Task/TaskLocation';
import { fromLine } from '../TestingTools/TestHelpers';

window.moment = moment;

/** A task on a given line of a note. */
function taskAt(line: string, path: string, lineNumber: number): Task {
    const task = fromLine({ line, path });
    return new Task({ ...task, taskLocation: new TaskLocation(task.file, lineNumber, 0, 0, null) });
}

afterEach(() => {
    resetSettings();
    GlobalFilter.getInstance().reset();
});

describe('idsAtColumn', () => {
    const line = '- [ ] Call 🆔 abc ⛔ def,ghi 📅 2026-12-20';
    const at = (text: string, offset = 0) => idsAtColumn(line, line.indexOf(text) + offset);

    it('should find the ID under the cursor', () => {
        expect(at('abc', 1)).toEqual(['abc']);
        expect(at('🆔')).toEqual(['abc']);
        expect(at('def', 1)).toEqual(['def']);
        expect(at('ghi', 3)).toEqual(['ghi']);
    });

    it('should give all IDs of the field on its symbol', () => {
        expect(at('⛔')).toEqual(['def', 'ghi']);
    });

    it('should find nothing elsewhere', () => {
        expect(at('Call')).toEqual([]);
        expect(at('2026')).toEqual([]);
        expect(idsAtColumn('- [ ] see 🆔 abc for this', 14)).toEqual([]);
        expect(idsAtColumn('text 🆔 abc', 9)).toEqual([]);
    });

    it('should leave lines without the global filter alone', () => {
        GlobalFilter.getInstance().set('#task');
        expect(at('abc', 1)).toEqual([]);
    });
});

describe('renameIdInLine', () => {
    it.each([
        ['- [ ] a 🆔 abc', '- [ ] a 🆔 new'],
        ['- [ ] a ⛔ abc', '- [ ] a ⛔ new'],
        // Only whole IDs, and everything else, such as spacing and order, stays.
        [
            '  * [x]  a  📅 2026-12-20 ⛔ abcd, abc , x-abc 🆔 abc ✅ 2026-12-21 ^abc',
            '  * [x]  a  📅 2026-12-20 ⛔ abcd, new , x-abc 🆔 new ✅ 2026-12-21 ^abc',
        ],
        ['- [ ] about abc and 🆔 abc here 🆔 abc', '- [ ] about abc and 🆔 abc here 🆔 new'],
        ['> - [ ] a 🆔 abc', '> - [ ] a 🆔 new'],
    ])('should change "%s" to "%s"', (line: string, expected: string) => {
        expect(renameIdInLine(line, 'abc', 'new')).toEqual(expected);
    });

    it.each(['- [ ] a 🆔 other', '- [ ] abc', 'a 🆔 abc'])('should refuse "%s"', (line: string) => {
        expect(renameIdInLine(line, 'abc', 'new')).toBeNull();
    });

    it('should work in the Dataview format, also for an ID named like the field', () => {
        updateSettings({ taskFormat: 'dataview' });
        expect(renameIdInLine('- [ ] a [id:: id] (dependsOn:: abc, id)', 'id', 'new')).toEqual(
            '- [ ] a [id:: new] (dependsOn:: abc, new)',
        );
    });
});

describe('newIdError', () => {
    const tasks = [fromLine({ line: '- [ ] a 🆔 taken ⛔ gone', path: 'a.md' })];

    it('should accept a free ID', () => {
        expect(newIdError('a_B-9', 'old', tasks)).toBeNull();
        expect(newIdError('Taken', 'old', tasks)).toBeNull();
    });

    it.each([
        ['', 'Enter an ID.'],
        ['a b', 'An ID can only have'],
        ['a,b', 'An ID can only have'],
        ['old', 'This is the current ID'],
        ['taken', 'already taken by a task in "a.md"'],
        ['gone', 'already depends on the ID gone'],
    ])('should refuse "%s"', (newId: string, message: string) => {
        expect(newIdError(newId, 'old', tasks)).toContain(message);
    });
});

describe('renameIdInContent', () => {
    const line = '- [ ] a 🆔 abc';
    const task = (lineNumber: number) => taskAt(line, 'a.md', lineNumber);

    it('should change only the lines of the tasks', () => {
        const content = ['```', line, '```', line, 'end', ''].join('\n');
        expect(renameIdInContent(content, [task(3)], 'abc', 'new')).toEqual(
            ['```', line, '```', '- [ ] a 🆔 new', 'end', ''].join('\n'),
        );
    });

    it('should find lines that moved', () => {
        expect(renameIdInContent(`new\n${line}\n${line}`, [task(0), task(1)], 'abc', 'new')).toEqual(
            'new\n- [ ] a 🆔 new\n- [ ] a 🆔 new',
        );
    });

    it('should refuse when the line is gone or ambiguous', () => {
        expect(renameIdInContent('- [ ] changed 🆔 abc', [task(0)], 'abc', 'new')).toBeNull();
        expect(renameIdInContent(`x\n${line}\n${line}`, [task(0)], 'abc', 'new')).toBeNull();
    });
});
