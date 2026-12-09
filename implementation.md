# Linux AI terminal assistant

## Product and scope

Attach to an existing interactive Linux shell. A configurable shortcut opens a Hinglish or English request, returns an editable command, or previews a supported action. Local history supplies project-aware completions even when the model is offline. Ship Bash first on Arch/Omarchy, Ubuntu and Debian. Add Zsh and Fish adapters after the Bash interface and protocol are tested.

## Final stack

| Component | Decision |
| --- | --- |
| CLI and core | Node.js 24.x, TypeScript with strict checking, compiled ESM, npm package with a term-ai executable |
| Shell UI | Bash Readline widget via bind -x, native editing, separate configurable history-completion binding |
| Local storage | Built-in node:sqlite, DatabaseSync, versioned SQL migrations, WAL and a bounded busy timeout |
| Model access | LangChain JS chat-model adapters for Groq and OpenRouter, user-selected model and API key |
| Workflow | LangGraph JS StateGraph for planning, clarification, command drafting and confirmed actions |
| System operations | Node child_process.spawn with argument arrays, streams, timeouts and shell disabled for supported actions |
| Verification and release | node:test, Bash integration checks in a PTY, GitHub Actions, npm pack artifact attached to GitHub Releases |

## Provider configuration

Run `term-ai configure` to choose Groq or OpenRouter, enter a model ID and supply the provider key through a masked prompt or the corresponding environment variable (`GROQ_API_KEY` or `OPENROUTER_API_KEY`). Validate the selection with a minimal model request before activating it. Keep one profile per provider under the XDG config directory. Store pasted keys in a separate owner-only credentials file (0600, parent directory 0700). Resolve environment overrides for the selected provider at runtime. Keep credentials out of command history, graph state, SQLite and logs. Rerun configuration to switch profiles.

Send the request and only relevant redacted context to the selected provider. A provider registry constructs the LangChain chat model from the active profile. Each request stays with that provider. Report authentication, model-access and rate-limit failures at the prompt. Local completions work before configuration and during outages.

## Components and request flow

1. The user sources the Bash adapter in their interactive shell. The adapter registers shortcuts, preserves existing prompt hooks and leaves normal Tab completion available. Provide a setup command that prints the source line and detects shortcut conflicts.
2. On the AI shortcut, save the current buffer and cursor. Read a request through the controlling terminal. Send the request and working directory to the CLI over stdin. Keep terminal interaction separate from stdout, which carries the reply. Cancel or provider failure restores the original buffer.
3. The CLI resolves the project root (Git root or current directory), installed executables, and relevant local history. Read os-release for distro-specific tasks such as package installation. Probe tool availability before proposing commands.
4. LangGraph routes the LangChain planner result after schema validation. A clarification node collects missing input and returns to planning. Drafts return to the shell. Registered actions follow inspect → preview → confirm → recheck → execute → verify, with cancellation ending the request. The planner returns a validated command draft, a clarification, or a supported action with typed arguments. The adapter inserts drafts through READLINE_LINE and READLINE_POINT. For “port pe process dikhao”, insert the available listener query with a PORT placeholder and place the cursor there. If a port was supplied, validate it and insert its value. Enter remains the user's execution step.
5. Local completion uses the typed prefix and workspace to query SQLite on demand. Rank matching commands by project, verified correction, successful use count and recency. Cache recent candidates per session if measurements show noticeable startup latency. Keep model requests off the completion path.

## Memory and command outcomes

Store the database under XDG_DATA_HOME/term-ai, defaulting to ~/.local/share/term-ai. Create a private directory (0700) and database (0600). Each installation initializes its own file on first use.

| Table | Fields and purpose |
| --- | --- |
| command_event | Integer ID, session ID, history sequence, timestamp, project, working directory, redacted command, source, exit status and optional error summary. Unique session/sequence for idempotent shell writes |
| correction | Failed event ID, successful event ID and normalized intent. Record a link after a confirmed retry of the same task |
| Schema version | Use SQLite user_version and apply each migration transactionally |

Capture manual command outcomes at the prompt boundary. Save the previous exit status before hook work, track Bash history sequence per session, and associate each event with the directory at the preceding prompt. Skip ambiguous or history-excluded entries. Test coexistence with existing PROMPT_COMMAND handlers and preserve their exit-status semantics. A failed memory write must leave the prompt usable.

Assistant-run actions can retain a bounded, redacted output summary. For manually run commands, offer explicit capture for a diagnostic run. Treat captured output as data. Exclude secret-bearing commands and credentials before persistence or model input. Provide history inspection, deletion and a per-session memory-off switch. Distinguish missing tools, permission errors and a listener query with no matches when learning corrections.

## First supported action

For “port 3000 wala Docker container band karo”, validate the host port (1–65535), resolve the Docker context, inspect running containers and match published host bindings. Display the context, container name, host binding and mapped container port. Ask the user to select if multiple containers match. On confirmation, recheck the binding and identity, run docker stop on the resolved ID in the same context and inspect the resulting state. Report cancellation, no match, unavailable daemon, changed target or failed stop explicitly. Only registered action handlers execute on the user's behalf. Open-ended shell suggestions go into the editor.

## Delivery milestones and acceptance

1. **Shell integration.** Implement the CLI, Bash adapter, configurable shortcut, provider setup and graph-backed drafts. Test first-run setup and switching across both provider profiles, invalid keys, unavailable models, rate limits and local completion without credentials. In a PTY, verify insertion at the intended cursor, cancellation, offline errors and compatibility with a preconfigured prompt.
2. **Local memory.** Add migrations, outcome hooks and prefix completion. Verify history survives restart, two simultaneous shells record distinct events, secret-bearing inputs are excluded and project-specific successful commands rank first.
3. **Failure recovery.** Add explicit output capture and confirmed correction links. Verify that a missing lsof followed by a successful ss retry improves the next listener suggestion while an unrelated successful command creates no link.
4. **Docker action.** Implement preview, selection, confirmation and verification. Exercise no match, host 3000 mapped to container 8080, ambiguous bindings, cancellation and a container replaced between preview and confirmation.
5. **Public release.** Build and install the packed artifact in clean Arch, Ubuntu and Debian environments with supported Node installed. Verify first-run database creation without a sqlite3 executable, shell setup, offline completion and upgrade from an older schema. Include install, model configuration and uninstall instructions. Keep user history separate from package files.

MVP completion requires the packed CLI to pass these flows from an ordinary Bash terminal. Zsh/Fish adapters and cross-device sync are follow-up work.
