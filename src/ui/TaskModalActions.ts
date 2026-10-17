import { EditorSelection } from '@codemirror/state';
import type { SelectionRange } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { getSettings } from '../Config/Settings';
import { MULTI_STEP_MARKER, stepsMarkerInsertion } from '../Task/MultiStepTask';

/**
 * Fork feature: multi-step tasks. Spec: fork-features/multi-step-tasks.md
 *
 * An Actions section in the edit modal, between Priority and the dates, with buttons that change the
 * description: `Insert 🪜` inserts {@link MULTI_STEP_MARKER}. TaskModal adds it to the rendered form, so that
 * EditTask.svelte and its approval files stay upstream's.
 *
 * The description is a CodeMirror editor (upstream 8.8.0), which EditTask.svelte creates inside the
 * `#description` element when it is mounted. That can be after the section is added, so the editor is
 * looked up each time it is needed.
 */

const STEPS_ENABLED_TITLE = `Insert ${MULTI_STEP_MARKER} into the description at the cursor, then type the steps separated by //`;
const STEPS_DISABLED_TITLE = `The description already has ${MULTI_STEP_MARKER}`;

/**
 * Add the Actions section and the line after it just before the first dates section of the edit form
 * in {@link container}. Does nothing if the form has no description field or no dates section.
 */
export function addActionsSection(container: HTMLElement) {
    const description = container.querySelector<HTMLElement>('#description');
    const datesSection = container.querySelector<HTMLElement>('.tasks-modal-dates-section');
    if (description === null || datesSection === null) {
        return;
    }

    const { provideAccessKeys } = getSettings();
    const accessKey = (key: string) => (provideAccessKeys ? key : null);

    const section = createEl('section', { cls: 'tasks-modal-actions-section' });
    section.createEl('label').textContent = 'Actions';
    const buttons = section.createDiv({ cls: 'tasks-modal-actions' });

    const updates: ((text: string) => void)[] = [];
    const refresh = () => {
        const text = descriptionEditor(description)?.state.doc.toString() ?? '';
        updates.forEach((update) => update(text));
    };
    /** Add a button that changes the description with {@link change}, once the description has its editor. */
    const addEditorButton = (id: string, text: string, key: string, change: (view: EditorView) => void) =>
        addButton(buttons, id, text, accessKey(key), () => {
            const view = descriptionEditor(description);
            if (view !== null) {
                change(view);
                refresh();
            }
        });

    const stepsButton = addEditorButton('steps', `Insert ${MULTI_STEP_MARKER}`, 'p', insertStepsMarker);
    // Greyed out while the description has the marker, as auto-suggest stops offering it then.
    updates.push((text) => {
        const hasMarker = text.includes(MULTI_STEP_MARKER);
        stepsButton.disabled = hasMarker;
        stepsButton.title = hasMarker ? STEPS_DISABLED_TITLE : STEPS_ENABLED_TITLE;
    });

    // The editor redraws its text on every change to it, and when it is created.
    new MutationObserver(refresh).observe(description, { childList: true, subtree: true, characterData: true });
    refresh();

    const line = createEl('hr');
    line.id = 'line-after-actions';
    datesSection.before(section, line);
}

/**
 * The CodeMirror editor that EditTask.svelte created in the description {@link field}, or null if it has not yet.
 */
function descriptionEditor(field: HTMLElement): EditorView | null {
    const editorEl = field.querySelector<HTMLElement>('.cm-editor');
    return editorEl === null ? null : EditorView.findFromDOM(editorEl);
}

function addButton(
    parent: HTMLElement,
    id: string,
    text: string,
    accessKey: string | null,
    onClick: () => void,
): HTMLButtonElement {
    const button = parent.createEl('button');
    button.type = 'button';
    button.id = id;
    appendWithAccessKey(button, text, accessKey);
    if (accessKey !== null) {
        button.accessKey = accessKey;
    }
    // Like the modal's Apply and Cancel buttons: keep the focus, and so the selection, where they are.
    button.addEventListener('mousedown', (event) => event.preventDefault());
    button.addEventListener('click', onClick);
    return button;
}

/**
 * Append {@link text} to {@link element} with the {@link accessKey} underlined, as upstream's
 * `labelContentWithAccessKey` does for labels: the key's first letter in the text, or else the key in brackets after it.
 */
function appendWithAccessKey(element: HTMLElement, text: string, accessKey: string | null) {
    if (accessKey === null) {
        element.append(text);
        return;
    }
    const index = text.toLowerCase().indexOf(accessKey);
    if (index === -1) {
        element.append(`${text} (`);
        element.createSpan({ cls: 'accesskey' }).textContent = accessKey;
        element.append(')');
    } else {
        element.append(text.slice(0, index));
        element.createSpan({ cls: 'accesskey' }).textContent = text[index];
        element.append(text.slice(index + 1));
    }
}

/**
 * Insert {@link MULTI_STEP_MARKER} at the description's cursor, unless it has one already,
 * and leave the cursor after it.
 */
function insertStepsMarker(view: EditorView) {
    const value = view.state.doc.toString();
    if (value.includes(MULTI_STEP_MARKER)) {
        return;
    }

    const selection = view.state.selection.main;
    const { from, to, text, cursor } = stepsMarkerInsertion(value, selection.from, selection.to);
    replaceInEditor(view, from, to, text, EditorSelection.cursor(cursor));
}

/**
 * Replace the text between {@link from} and {@link to} in the editor with {@link text}, as one step of its
 * undo history (Ctrl+Z), then set the {@link selection}, given as positions in the new text, and leave the
 * focus in the editor. The change reaches the modal as typed text does, through the editor's onChange.
 */
function replaceInEditor(view: EditorView, from: number, to: number, text: string, selection: SelectionRange) {
    view.dispatch({ changes: { from, to, insert: text }, selection, userEvent: 'input' });
    view.focus();
}
