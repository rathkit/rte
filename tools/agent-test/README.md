# The fresh-agent test

Whether someone's coding agent, knowing nothing about the editor, can use it from the installed packages. Run by hand, only with the
maintainer's approval, never in CI.

```sh
node tools/agent-test/prepare.mjs <empty folder> --version <published version>   # or without --version, after pnpm build
# run the agent in that folder (below)
(cd tools/browser-checks && pnpm install --frozen-lockfile --ignore-scripts)
RTE_PLAYWRIGHT=tools/browser-checks/node_modules node tools/agent-test/judge.mjs <that folder>
```

## Isolation

The agent starts in the prepared folder with one instruction: "Read TASK.md and do it." It gets:

- no repository: the folder is outside it, and its file tools are confined to the folder;
- no memory or instruction files, plugins or tool servers;
- no network: no web tools and no command-running tools, so it cannot try its page in a browser either.

With the Claude Code command line:

```sh
cd <that folder> && claude -p "Read TASK.md and do it." --safe-mode --restricted --strict-mcp-config --no-session-persistence \
  --tools "Read,Write,Edit,Glob,Grep" --permission-mode acceptEdits --permission-prompts none --model <model>
```

## What to record

The editor version, the agent and model, the result of each task, and what failed and why. Pass: all four tasks, with no help.
