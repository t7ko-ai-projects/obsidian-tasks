# Reliable saving of task edits

Tasks saves an edit by finding the task's line by its text as Tasks last read it. When that text was out of date, the edit was lost and a notice said `Tasks: Could not find the correct task line to update`. This feature fixes two causes.

## User-facing behaviour

- **Reversing a dependency in the edit dialog works.** Take two tasks where B depends on A. Edit A, remove B from **After this**, add B to **Before this** and apply: now A depends on B, and B no longer depends on A. Before, if B had no ID yet, the notice appeared and B kept its old dependency, so that each task depended on the other.
- **A task stays editable after a change in its line's layout only**, such as a removed double space, a trailing space or fields in another order. Before, its checkbox and menus in query results kept failing with the same notice, until something else in the task changed or Obsidian was reloaded.

## Requirements

- Applying the edit dialog writes each other task at most once, with all its changes, and doesn't write a task whose line doesn't change.
- A task (or one of its child list items) whose line differs in any character counts as changed: Tasks' cache takes the new version and query results are redrawn.

## Decisions

- **Why reversing a dependency failed**: the dialog wrote B twice, first to give it an ID, then to remove its dependency. The second write looked for B's line as it was before the first. The changes are now collected and written together.
- **Why layout changes went unnoticed**: after a file changed, the cache compared tasks by their fields, and kept the old tasks if all fields were equal. Their text, which saving relies on, was then out of date.
- **Compare the whole line** rather than loosen the search for the line when saving: a looser search could change the wrong task. The cost is a redraw of query results after a layout-only change, as after any other change to a task.
- **A fork fix rather than an upstream contribution** for now, because the fork needed it at once. Both causes are in upstream too, so it could be offered there.

## Compatibility with vanilla Tasks

Safe: the lines written are in the standard format.
