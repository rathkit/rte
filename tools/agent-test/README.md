# The fresh-agent test

Whether someone's coding agent, knowing nothing about the editor, can use it from the installed packages. Run by hand, only with the
maintainer's approval, never in CI.

A pass shows that an agent can use that release, not that the READMEs are what let it: runs with and without their coding agent
sections have all passed.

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

## What the judge cannot see

It serves the folder, defines `window.upload` for the picture task and pastes the picture (it does not drop one). The theme task needs a
stylesheet of `@rathkit/rte-themes` to be loaded and a dark background behind the toolbar. The sheet had four tasks until `c32135d`
(`index.html` only); results from the two sheets are not comparable.

## What to record

The editor version, the commit of the task sheet, the agent and model, the result of each task, what failed and why, the number of
compiled files read, turns and cost. Pass: all seven tasks, with no help, in two of three runs on released packages. To see what a change
to the READMEs does, run three times without it and three times with it, same model and flags: a task that already passes without the
change says nothing about it.
