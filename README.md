# Session delete

Permanently delete a DeepSeek Harness session from its session menu.

## Use

Open the **…** menu on a session in the sidebar and choose **Delete session**. A confirmation dialog names the session and explains that the action cannot be undone. Choose **Delete permanently** to continue, or **Cancel** / press Escape to keep the session.

The action is also available through the session's shared context menu. It is deliberately not exposed as an agent tool: deleting a session is a user-only, irreversible action, and the UI always asks for confirmation.

## What is removed

- The session's own log directory under the configured JSONL persistence root, including all format generations it contains.
- Its projection-checkpoint record.
- Its rows in the full-text search index. The index is reconciled immediately after the log is removed.
- Its membership in every workspace, plus its pin or archived state.
- Active, paused, or ended schedule tasks whose target is this session (or a reserved `new_once` target for it). This prevents a scheduled delivery from recreating the session after deletion.

If the deleted session is the one currently open, the UI opens a fresh session in the same workspace (or clears the conversation view when no workspace target exists). Other workspaces, projects, folders, and files on disk are untouched. Shared attachments, separate forked sessions, and separate subagent session logs are not part of the target session and remain intact.

## Requirements and limitations

- Built for DeepSeek Harness `0.3.0-rc.4` and the bundled **JSONL** session-persistence backend. Other persistence backends are refused before their files are touched and report an explanatory error.
- If the session has a live Agent, the plugin uses that Agent's own lifecycle teardown to stop its work, unwind its scoped registrations, close the storage handle, and detach it before deleting files. This includes the currently open session.
- A failure removing a scheduled task aborts the deletion before the session is stopped or its files are removed. Secondary cleanup failures after the log is gone are reported as a warning toast and in the Host log.
- The plugin does not rewrite other forked sessions or historical log entries that may point to the deleted session ID.
- No preview image is included; the installed Plugin Manager page uses this README fallback and the bundled original trash-can icon.

## Install locally

Point DeepSeek Harness Plugin Manager at this directory, or install it with the bundle installer. The package name is `@local/session-delete`.

## Files

- `index.js` — Host plugin: owns the delete operation and its authenticated owner-only RPC channel.
- `client.js` — browser plugin: adds the menu action, confirmation dialog, keyboard/focus handling, icons, feedback, and post-delete navigation.
- `cordis.patch.yml` — inserts the single Host row when the bundle is installed.
- `locale/*.json` — Plugin Manager metadata in English, Russian, and Chinese.
- `icon.svg` — original plugin artwork.
