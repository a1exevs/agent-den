# Privacy policy

Applies to the agent-den plugin for Claude Code. Last updated: December 23, 2026.

**agent-den sends nothing off your machine.** It has no telemetry, no analytics, no accounts and no server of its own.
The authors receive no data from it.

## What it reads

- **Hook payloads** from Claude Code: session and agent ids, the working directory, prompts, tool names, inputs and
  results, notification texts and transcript paths.
- **Session transcripts** under `~/.claude/projects`: to find sessions that are already running, to notice
  interruptions and finished subagents, and to show a session's transcript when you open its details panel.

It reads them only to draw the den and its details panel. It builds no profile of you.

## What it keeps, where and for how long

| Data                                                                                                                                                                                                                                              | Where                                      | How long                                                              |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ | --------------------------------------------------------------------- |
| State of your agents: ids, session title, project folder, status, current tool, a short detail (up to 160 characters of the last prompt, command, file path or URL; the full text of a notification) and the path of the transcript, not its text | `den-state.json` in the plugin data folder | An agent is dropped from the file about a day after its session ended |
| The last 50 hook payloads, whole, for debugging (`/debug/hooks`)                                                                                                                                                                                  | Memory of the local server                 | Until newer ones replace them or the server stops                     |
| Server log: starts, counts of agents, errors                                                                                                                                                                                                      | `collector.log` in the plugin data folder  | Started over when it is larger than 1 MB                              |
| Pause flag of `/agent-den:stop`                                                                                                                                                                                                                   | `paused` in the plugin data folder         | Until `/agent-den:start`                                              |
| Sound, notification and view settings                                                                                                                                                                                                             | Local storage of your browser              | Until you clear the site data                                         |

Transcripts are read when needed and never copied.

## Who can access it

The local server listens on `127.0.0.1` only and rejects requests whose `Origin` or `Host` header isn't local, so
websites can't read it. Other programs running on your computer can.

## How to delete it

Run `/agent-den:stop`, uninstall the plugin and delete its data folder (`agent-den-…` in `~/.claude/plugins/data`) if
it is still there. Transcripts belong to Claude Code, and the plugin never changes or deletes them.

## Contact

Questions and reports: https://github.com/a1exevs/agent-den/issues. Issues are public: leave out prompts, transcripts
and other private data.
