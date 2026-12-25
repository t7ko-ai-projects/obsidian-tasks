/**
 * t7 fork fix: the cache keeps up with changes in a task line's layout. Spec: fork-features/reliable-task-saving.md
 */
import moment from 'moment';
import type { CachedMetadata, EventRef, MetadataCache, TFile, Vault, Workspace } from 'obsidian';
import { Cache } from '../../src/Obsidian/Cache';
import type { TasksEvents } from '../../src/Obsidian/TasksEvents';
import { createTFile } from '../__mocks__/obsidian';
import { MockDataLoader } from '../TestingTools/MockDataLoader';
import type { SimulatedFile } from './SimulatedFile';

window.moment = moment;

async function readThenChange(before: string, after: string) {
    let contents = before;
    let layoutReady: () => Promise<void> = async () => {};
    let changed: (file: TFile) => Promise<void> = async () => {};
    const file = createTFile('note.md');
    const position = (line: number) => ({
        start: { line, col: 0, offset: 0 },
        end: { line, col: 0, offset: 0 },
    });
    const getFileCache = (): CachedMetadata => ({
        sections: [{ type: 'list', position: { ...position(0), end: position(1).end } }],
        listItems: contents.split('\n').map((line, index) => ({
            parent: index === 0 ? -1 : 0,
            task: line.includes('[ ]') ? ' ' : undefined,
            position: position(index),
        })),
    });
    const cache = new Cache({
        metadataCache: {
            getFileCache,
            on: (name: string, callback: typeof changed) => {
                if (name === 'changed') changed = callback;
                return {} as EventRef;
            },
        } as unknown as MetadataCache,
        vault: {
            cachedRead: async () => contents,
            getMarkdownFiles: () => [file],
            on: () => ({}) as EventRef,
        } as unknown as Vault,
        workspace: {
            onLayoutReady: (callback: typeof layoutReady) => (layoutReady = callback),
        } as unknown as Workspace,
        events: {
            onReloadVault: vi.fn(),
            onRequestCacheUpdate: vi.fn(),
            triggerCacheUpdate: vi.fn(),
        } as unknown as TasksEvents,
    });
    await layoutReady();
    expect(cache.getTasks()[0].originalMarkdown).toEqual(before.split('\n')[0]);

    contents = after;
    await changed(file);
    return cache.getTasks()[0];
}

describe('cache after a change in the layout of a task line', () => {
    beforeEach(() => {
        // The metadata is made up here, so the mock of getAllTags() can't find it among the saved files.
        vi.spyOn(MockDataLoader, 'findCachedMetaData').mockReturnValue({ getAllTags: [] } as unknown as SimulatedFile);
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it.each([
        ['order of fields', '- [ ] A 📅 2026-12-01 🔼', '- [ ] A 🔼 📅 2026-12-01'],
        ['spaces between fields', '- [ ] A  📅 2026-12-01', '- [ ] A 📅 2026-12-01'],
        ['trailing space', '- [ ] A ', '- [ ] A'],
        ['spaces in depends on', '- [ ] A ⛔ aa, bb', '- [ ] A ⛔ aa,bb'],
    ])('should hold the new line: %s', async (_name, before, after) => {
        const task = await readThenChange(before, after);
        expect(task.originalMarkdown).toEqual(after);
    });

    it('should hold the new line of a child list item', async () => {
        const task = await readThenChange('- [ ] A\n    - child ', '- [ ] A\n    - child');
        expect(task.children[0].originalMarkdown).toEqual('    - child');
    });
});
