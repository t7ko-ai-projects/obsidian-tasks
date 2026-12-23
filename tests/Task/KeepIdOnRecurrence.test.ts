/**
 * t7 fork feature: recurring tasks with certain tags keep their ID. Spec: fork-features/keep-id-on-recurrence.md
 */
import moment from 'moment';
import { resetSettings, updateSettings } from '../../src/Config/Settings';
import { keepsIdOnRecurrence } from '../../src/Task/KeepIdOnRecurrence';
import { fromLine } from '../TestingTools/TestHelpers';

window.moment = moment;

beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-23'));
    updateSettings({ setDoneDate: false });
});

afterEach(() => {
    vi.useRealTimers();
    resetSettings();
});

function toggledLines(line: string): string[] {
    return fromLine({ line })
        .toggle()
        .map((task) => task.toFileLineString());
}

describe('keepsIdOnRecurrence', () => {
    it.each(['#MILESTONE', '#USE-DELAY', '#MILESTONE--USE-DELAY', '#milestone'])(
        'is true for a task with an ID and %s',
        (tag) => {
            expect(keepsIdOnRecurrence(fromLine({ line: `- [ ] Plan ${tag} 🆔 abc 🔁 every week` }))).toEqual(true);
        },
    );

    it.each([
        '- [ ] Plan #MILESTONE 🔁 every week',
        '- [ ] Plan #MILESTONES 🆔 abc 🔁 every week',
        '- [ ] Plan #MILESTONE/x 🆔 abc 🔁 every week',
        '- [ ] Plan #work 🆔 abc 🔁 every week',
    ])('is false for "%s"', (line) => {
        expect(keepsIdOnRecurrence(fromLine({ line }))).toEqual(false);
    });
});

describe('completing a recurring task with a keep-ID tag', () => {
    it('moves the ID to the next occurrence and keeps what it depends on', () => {
        expect(toggledLines('- [ ] Plan #MILESTONE--USE-DELAY 🆔 P1 ⛔ X1 🔁 every week 📅 2026-12-23')).toEqual([
            '- [ ] Plan #MILESTONE--USE-DELAY 🆔 P1 ⛔ X1 🔁 every week 📅 2026-12-30',
            '- [x] Plan #MILESTONE--USE-DELAY ⛔ X1 🔁 every week 📅 2026-12-23',
        ]);
    });

    it('works with "when done" too', () => {
        expect(toggledLines('- [ ] Plan #MILESTONE 🆔 P1 🔁 every week when done 🛫 2026-12-20')).toEqual([
            '- [ ] Plan #MILESTONE 🆔 P1 🔁 every week when done 🛫 2026-12-30',
            '- [x] Plan #MILESTONE 🔁 every week when done 🛫 2026-12-20',
        ]);
    });

    it('leaves a task without such a tag as upstream does', () => {
        expect(toggledLines('- [ ] Plan #work 🆔 P1 🔁 every week 📅 2026-12-23')).toEqual([
            '- [ ] Plan #work 🔁 every week 📅 2026-12-30',
            '- [x] Plan #work 🆔 P1 🔁 every week 📅 2026-12-23',
        ]);
    });

    it('keeps the ID on a task that does not recur', () => {
        expect(toggledLines('- [ ] Plan #MILESTONE 🆔 P1 📅 2026-12-23')).toEqual([
            '- [x] Plan #MILESTONE 🆔 P1 📅 2026-12-23',
        ]);
    });

    it('keeps the ID when un-completing', () => {
        expect(toggledLines('- [x] Plan #MILESTONE 🆔 P1 🔁 every week 📅 2026-12-23')).toEqual([
            '- [ ] Plan #MILESTONE 🆔 P1 🔁 every week 📅 2026-12-23',
        ]);
    });
});
