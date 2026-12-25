# Task IDs

A right-click on a task ID offers to rename it everywhere, to jump to the task that has it, and to list the tasks that depend on it.

## User-facing behaviour

```text
- [ ] Get the form 🆔 form1
- [ ] Send the form ⛔ form1
```

- **Where:** on the ID after 🆔 and on any ID after ⛔, in query results, Reading mode and the editor (Live Preview and Source mode). The usual context menu gets three more items: `Jump to task by ID`, `Show dependent tasks` and `Rename ID`.
- On a ⛔ with several IDs, the items are for the ID that was clicked. A click on the ⛔ itself, or in short mode, where the IDs are not shown, gives the three items for each ID, with the ID in the title.

**Rename ID** opens a dialog with the current ID in a text box and the cursor at its start. Above it is the task that has the ID: its status, text, note and line (after `Rename locally`, the tasks of the current note that have it). If no task has it, the dialog says so. Enter or `Rename` renames it in the task that has it and in all tasks of the vault that depend on it. If the new ID is taken, the dialog says so and stays open for another one. A notice tells how many tasks and notes were changed.

If several tasks have the ID, a warning comes first. It lists them and offers `Cancel` and `Rename locally`. `Rename locally` goes on to the same dialog, but changes only the tasks in the current note: the note of the task that was right-clicked.

**Jump to task by ID** opens the note of the task that has the ID, at the task's line, in the current tab, as `Jump to` does. If several tasks have it, a list comes up to choose from; typing filters it. If none has it, a notice says so.

**Show dependent tasks** lists the tasks that depend on the ID, with their status, text, note and line. Tasks not done come first. Choosing one opens its note at the task's line, as `Jump to` does; typing filters the list. The list comes up for a single task too. If no task depends on the ID, a notice says so.

## Requirements

1. Tasks are counted in the whole vault, done ones included, as Tasks sees them (so not lines outside the global filter). Only 🆔 counts as having an ID.
2. A new ID has only letters, digits, `-` and `_`. It is refused if any task has it, if any task depends on it, or if it is the current ID. This applies to `Rename locally` too, and is checked against the whole vault.
3. Whole IDs are renamed, upper and lower case being different. Both 🆔 and ⛔ are changed; the rest of the line stays as it is, character by character. IDs mentioned in descriptions, code blocks, queries and other text are not changed.
4. Nothing is changed unless the lines of all the tasks are found first. If a note has just changed, the dialog says so.
5. If another task gets the ID while the dialog is open, a rename in the whole vault is refused.
6. While Tasks is still reading the vault after a start, all the items only show a notice.
7. The items work in both task formats (emoji and Dataview).
8. An ID that tasks depend on but none has can be renamed as well.

## Decisions

- **Rename the dependencies too.** Renaming only the 🆔 would silently unblock the tasks that wait for it.
- **Current note = the clicked task's note.** In query results the note with the query usually has no tasks of its own.
- **`Rename locally` changes every task of the note with that ID.** If two of them are in the same note, both get the new ID; make them different by hand.
- **Refuse an ID that others only depend on.** Taking it would link those tasks to the renamed one, and no later rename could tell them apart.
- **Change the text, not the task.** Writing the task anew would also put its fields in order and tidy spaces, in notes the user is not looking at.
- **Always a list of dependent tasks**, even of one: the item answers "what waits for this?", and jumping away at once would not show it. Done tasks are listed too, since they still depend on the ID.
- **On ⛔, the dependents of the clicked ID**, like the other items, not those of the task on that line.
- **In the existing menus.** On an ID in the editor, Copy and the other items stay available.
- **No setting.** They are menu items that do nothing until chosen.

Undo does not cover a rename in other notes; rename the ID back instead.

Vanilla Tasks (for example on a phone syncing the same notes) reads the result as usual: the fields are the standard ones.
