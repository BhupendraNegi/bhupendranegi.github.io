---
layout: cheatsheet
title: Dev Cheatsheet
description: Commands for Git and GitHub CLI, Rex, Ruby on Rails, Jekyll, PostgreSQL, MySQL, Docker, and everyday development.
subtitle: A no-fluff reference for day-to-day development.
permalink: /cheatsheet/
# Split each heading into its own anchored search result (see search.json).
search_sections: true
search_section_label: Cheatsheet
---

The index on the left lists the top-level sections; each is split into smaller
groups below. Hover any block and hit **Copy**, and replace anything in
`<angle-brackets>` with your own values.

## Git

The everyday loop — branch, commit, rebase, and the occasional rescue.

### Everyday flow

```bash
git clone <repo-url>            # grab a repository
git checkout -b <branch-name>   # create + switch to a branch
git add .                       # stage everything
git commit -m "message"         # commit staged changes
git pull origin main            # update your branch from remote
git push origin <branch-name>   # publish your branch
git status                      # what's changed
git log --oneline --graph       # compact history with a graph
```

### Fetch & sync

`fetch` downloads remote commits **without** touching your working branch; `pull`
is `fetch` + integrate. How `pull` integrates is controlled by one config flag:

```bash
git fetch <remote>              # download remote refs, don't merge
git fetch --all --prune         # fetch every remote, drop deleted branches
git pull                        # fetch + integrate the current branch
git pull --rebase               # integrate by rebasing, just this once

# Set the default strategy for `git pull`:
git config --global pull.rebase false   # merge  (default)
git config --global pull.rebase true    # rebase
git config --global pull.ff only        # fast-forward only
```

When to pick which:

- **`pull.rebase false` (merge)** — safe default; records a merge commit when
  histories diverge. Fine for shared branches, but the log grows merge bubbles.
- **`pull.rebase true` (rebase)** — replays your local commits on top of upstream
  for a clean, linear history. Great solo or before pushing; avoid rebasing
  commits you've already shared.
- **`pull.ff only`** — refuses to auto-merge or rebase; forces you to decide,
  so you never get a surprise merge commit.

### Rebase

```bash
git rebase main                 # replay your branch on top of main
git rebase -i HEAD~3            # interactively squash/edit last 3 commits
git rebase --continue           # after resolving conflicts
git rebase --abort              # bail out and restore the branch
```

### Cherry-pick & reset

```bash
git cherry-pick <commit>        # apply one commit onto the current branch
git cherry-pick <a>^..<b>       # apply a range of commits (a..b inclusive)
git cherry-pick --continue      # after resolving conflicts
git cherry-pick --abort         # cancel and restore

git reset --soft HEAD~1         # move HEAD back, keep changes staged
git reset --mixed HEAD~1        # move HEAD back, unstage changes (default)
git reset --hard <commit>       # move HEAD back, discard all changes (careful)
git reset <file>                # unstage a file, keep its changes
git revert <commit>             # new commit that undoes an existing one
```

### Stash & clean

```bash
git stash                       # shelve uncommitted changes
git stash pop                   # bring them back
git stash list                  # see stashed entries
git restore <file>              # discard unstaged changes to a file
git clean -df                   # delete untracked files + directories
```

### Remotes

```bash
git remote -v                              # list remotes
git remote add <name> <repo-url>           # add a remote
git remote set-url origin <new-url>        # repoint origin
git fetch --all --prune                    # refresh remotes, drop stale branches
```

### Branches

```bash
git branch                      # list local branches
git switch <branch>             # switch branches (modern checkout)
git switch -c <branch>          # create + switch
git checkout -                  # jump back to the previous branch
git branch -d <branch>          # delete a merged branch
git branch -D <branch>          # force-delete a branch
git branch -m <new-name>        # rename the current branch
git push -u origin <branch>     # push + set upstream tracking
```

### Inspect & rescue

```bash
git diff                        # unstaged changes
git diff --staged               # staged changes (what you're about to commit)
git show <commit>               # what a single commit changed
git log -p <file>               # a file's history, with diffs
git blame <file>                # who last touched each line
git reflog                      # every HEAD move — your safety net
git reset --hard <reflog-ref>   # recover a "lost" commit or branch
git bisect start                # binary-search for the commit that broke things
git tag -a v1.0 -m "release"    # create an annotated tag
```

### Trace a Git setting

```bash
git config --show-origin --get pull.rebase   # see which file sets the pull strategy
git config --local --get user.name           # check for a repository-specific author name
```

### Oh My Zsh git aliases

Shortcuts from the [Oh My Zsh git plugin](https://github.com/ohmyzsh/ohmyzsh/tree/master/plugins/git){:target="_blank" rel="noopener"} — the ones I type all day:

```bash
gst        # git status
gco        # git checkout
gcb        # git checkout -b   (new branch)
gcm        # git checkout the main branch
ga         # git add
gaa        # git add --all
gcmsg      # git commit -m
gc!        # git commit --amend
gd         # git diff
glog       # git log --oneline --decorate --graph
ggpush     # git push origin <current-branch>
ggpull     # git pull origin <current-branch>
grbi       # git rebase -i
gstp       # git stash pop
```

## GitHub CLI

Run these from a local checkout. The PR commands use the current branch when you omit the PR number.

### Review a pull request

```bash
gh pr status                       # find your PRs and review requests
gh pr view                         # read the current PR’s description and status
gh pr diff --name-only             # list the files changed in the current PR
gh pr checks --watch               # follow checks until they finish
```

### Find a failed Actions step

```bash
gh run list --branch main --limit 10   # find the run ID for a recent build
gh run view <run-id> --log-failed      # read the failed steps’ output
gh run view <run-id> --web             # open the full run on GitHub
```

### Run a workflow on a branch

For workflows that declare `workflow_dispatch`. Dispatching starts the actual workflow, including any deployment steps it defines.

```bash
gh workflow list
gh workflow run <workflow-file> --ref <branch>
gh run list --workflow <workflow-file> --branch <branch> --limit 5
gh run watch <run-id> --exit-status
```

## VS Code

### Open a checkout in VS Code

```bash
code .                        # open the current directory
code -g <file>:<line>         # jump to a specific line
code --diff <before> <after>  # compare two local files
```

## Codex

Start with `codex` in your project directory. Inside its prompt, type `/` to open the command picker. For a typical change, try `/plan` before editing, `/diff` to inspect the patch, then `/review` for a second pass. This reference follows the macOS CLI 0.179.0. The picker shows which features your session supports. [Codex CLI command definitions](https://github.com/openai/codex/blob/rust-v0.179.0/codex-rs/tui/src/slash_command.rs){:target="_blank" rel="noopener"}

### Resume a Codex session

```bash
codex resume                  # choose a previous session
codex resume --last           # continue the latest session for this directory
```

### Codex conversations and files

| Command | What it does |
| --- | --- |
| `/new` | Start a fresh conversation. |
| `/clear` | Clear the terminal display and begin a new chat. |
| `/resume` | Pick a saved conversation to continue. |
| `/fork` | Try another approach in a copy of the conversation. |
| `/worktree` | Continue work in a separate Git worktree. |
| `/rename` | Give the current conversation a recognizable name. |
| `/archive` | Move the conversation into the archive. |
| `/delete` | Permanently remove the current conversation. |
| `/compact` | Condense older context to make room for more work. |
| `/recap` | Get a summary of where the conversation stands. |
| `/copy` | Put all or part of the latest response on the clipboard. |
| `/export` | Save the conversation as Markdown. |
| `/side`, `/btw` | Ask a question in a side conversation. |
| `/app` | Open this session in the desktop app. |
| `/cd` | Change the working directory. |
| `/pwd`, `/cwd` | Display the current working directory. |
| `/mention` | Pick a file to reference in your prompt. |
| `/quit`, `/exit` | Leave the interactive CLI. |

Try `/rename rails-upgrade` to label a session, or `/btw what does this task depend on?` to ask a side question.

### Codex planning and review

| Command | What it does |
| --- | --- |
| `/plan` | Discuss an implementation plan. |
| `/goal` | Set or inspect a longer-running objective. |
| `/persistent` | Enable persistent mode when available. |
| `/review` | Ask for a review of the current changes. |
| `/diff` | Inspect the working changes, including new files. |
| `/init` | Generate an AGENTS.md guide for the repository. |
| `/agents` | Open the agent management view. |
| `/subagents` | Switch between subagent conversations. |
| `/dot` | Open your Dot conversation. |
| `/presets` | Save or reuse a prompt or command sequence. |

### Codex models, tools and settings

| Command | What it does |
| --- | --- |
| `/model` | Select a model and its reasoning effort. |
| `/config` | Change Codex preferences. |
| `/status` | Inspect this session’s configuration and token use. |
| `/usage` | Check account limits and available usage resets. |
| `/permissions` | Inspect or select the session’s permission mode. |
| `/approve` | Approve one retry after an automatic review denial. |
| `/setup-default-sandbox` | Set up the elevated sandbox on supported installations. |
| `/experimental` | Choose which experimental features to enable. |
| `/daybreak` | Switch the Daybreak feature on or off if offered. |
| `/memories` | Configure how Codex creates and uses memories. |
| `/ide` | Include context from your connected editor. |
| `/skills` | Find skills for the current task. |
| `/hooks` | Inspect or configure lifecycle hooks. |
| `/mcp` | Inspect MCP tools and server login options. |
| `/apps` | Manage connected apps. |
| `/plugins` | Browse available plugins. |
| `/import` | Bring supported Claude Code settings and sessions into Codex. |
| `/logout` | Sign out of Codex. |

### Codex terminal and diagnostics

| Command | What it does |
| --- | --- |
| `/keymap` | Customize keyboard shortcuts. |
| `/vim` | Toggle Vim-style editing in the prompt. |
| `/voice` | Start or stop voice input, or open voice settings. |
| `/raw` | Toggle plain scrollback for selecting terminal text. |
| `/tui` | Select the terminal interface for the next launch. |
| `/title` | Choose what the terminal window title displays. |
| `/statusline` | Select the information in the status line. |
| `/theme` | Change syntax highlighting colors. |
| `/pets`, `/pet` | Select or hide the terminal companion. |
| `/daemon` | Manage the local background server. |
| `/rc`, `/remote` | Manage remote control for that server. |
| `/ps` | List background terminals started by Codex. |
| `/stop`, `/clean` | Stop all background terminals in the session. |
| `/warnings` | Read saved session warnings. |
| `/debug-config` | Inspect which configuration layers provided a setting. |
| `/feedback` | Prepare diagnostic feedback or save a local ZIP. |

## Claude Code

Launch `claude` in the shell. Type `/help` or open the `/` picker inside Claude to see what your installation offers. A useful first sequence is `/plan` to scope the change, `/diff` to inspect it, and `/compact` when the conversation gets long. Some entries below are bundled skills or workflows; availability varies by release, platform, plan, and plugins. User-defined skills appear under their own names. [Anthropic’s command reference and availability notes](https://code.claude.com/docs/en/commands){:target="_blank" rel="noopener"}

### Claude conversations and navigation

| Command | What it does |
| --- | --- |
| `/help` | See commands available in this session. |
| `/add-dir` | Give the session access to another working directory. |
| `/cd` | Change working directory while keeping the conversation. |
| `/clear`, `/reset`, `/new` | Start with empty context; the old conversation remains resumable. |
| `/resume`, `/continue` | Reopen a conversation by name or ID, or choose from the picker. |
| `/branch` | Continue in a separate copy of the conversation. |
| `/fork` | Copy the current conversation into a background session. |
| `/background`, `/bg` | Move this session into the background. |
| `/btw` | Ask a side question outside the main conversation history. |
| `/rename` | Give this session a name. |
| `/recap` | Request a one-line session summary. |
| `/compact` | Summarize older turns, optionally specifying what to retain. |
| `/autocompact` | Set when automatic summarization kicks in. |
| `/context` | Inspect how the context window is being used. |
| `/copy` | Copy a response to the clipboard. |
| `/export` | Write the conversation to a text file or clipboard. |
| `/rewind`, `/checkpoint`, `/undo` | Choose an earlier checkpoint for conversation or code recovery. |
| `/desktop`, `/app` | Continue in Claude Code Desktop. |
| `/teleport` | Bring a cloud session into this terminal. |
| `/remote-control`, `/rc` | Connect remotely to the running local session. |
| `/remote-env` | Select the cloud environment for remote sessions. |
| `/exit`, `/quit` | Leave the CLI or detach from an attached background session. |

Try `/add-dir ../shared-lib` to include a sibling project, or `/compact keep the migration decisions and test failures` to guide the summary.

### Claude plans, agents and workflows

| Command | What it does |
| --- | --- |
| `/plan` | Work out the implementation before making edits. |
| `/goal` | Set a completion condition for continued work. |
| `/agents` | Get guidance on defining and managing subagents. |
| `/list-agents` | See the agents currently running. |
| `/subtask` | Delegate a task to a background agent with inherited context. |
| `/tasks` | Inspect or manage background tasks. |
| `/stop` | Stop a background session. |
| `/workflows` | Track running workflows and control their execution. |
| `/workflow-authoring` | Load guidance for writing workflows. |
| `/loop`, `/proactive` | Repeat a prompt at an interval while the session runs. |
| `/schedule`, `/routines` | Manage scheduled work in the cloud. |
| `/batch` | Plan and distribute a large change across worktrees. |
| `/deep-research` | Research a question across multiple sources. |
| `/advisor` | Configure the legacy secondary-model advisor where available. |

### Claude code, review and delivery

| Command | What it does |
| --- | --- |
| `/init` | Create project guidance in CLAUDE.md. |
| `/diff` | Inspect working-tree changes. |
| `/code-review`, `/review`, `/ship:review` | Review a diff, branch, or pull request. |
| `/security-review` | Review current branch changes for security concerns. |
| `/ultrareview` | Request a deeper cloud-based review. |
| `/eval-builder` | Evaluate code review against earlier bugs in your project. |
| `/simplify` | Look for ways to simplify the changed code. |
| `/run` | Launch and interact with the application. |
| `/verify` | Build or run the application to check a change. |
| `/run-skill-generator` | Teach the run and verification skills how this project works. |
| `/ship` | Start the commit, push, and PR workflow. |
| `/steward`, `/ship:steward` | Monitor an open pull request. |
| `/autofix-pr` | Start a cloud session that watches a PR and pushes fixes. |
| `/debug` | Enable session diagnostics and investigate a problem. |
| `/doctor`, `/checkup` | Diagnose installation or configuration problems. |
| `/heapdump` | Write a local memory snapshot for diagnostics. |

### Claude configuration and integrations

| Command | What it does |
| --- | --- |
| `/config`, `/settings` | Inspect or update settings. |
| `/update-config` | Describe a settings change for Claude to apply. |
| `/status` | Inspect version, account, and environment details. |
| `/model` | Select a model for Claude Code. |
| `/effort` | Set the reasoning effort level. |
| `/fast` | Toggle fast mode on supported models. |
| `/memory` | Manage project instructions and automatic memory. |
| `/permissions`, `/allowed-tools` | Review the rules for tool access. |
| `/sandbox` | Configure sandboxing on a supported platform. |
| `/auto-mode-setup` | Draft and review project settings for auto mode. |
| `/claude-approvals` | Inspect or edit a Claude Approvals policy. |
| `/fewer-permission-prompts` | Review suggested rules for frequently approved read-only commands. |
| `/hooks` | Inspect configured hooks. |
| `/skills` | Browse the skills available in the current session. |
| `/skill-doctor` | Inspect skill usage and context cost. |
| `/reload-skills` | Rediscover skills added or edited during a session. |
| `/plugin` | Install or manage plugins. |
| `/reload-plugins` | Apply changes to active plugins. |
| `/plugin-authoring` | Get guidance for building a plugin mod. |
| `/mcp` | Inspect MCP servers and manage connections. |
| `/ide` | Inspect or connect an editor integration. |
| `/chrome` | Configure the Chrome integration. |
| `/claude-in-chrome` | Use the enabled browser integration for a task. |
| `/claude-api` | Load guidance for Claude API development. |
| `/import` | Bring supported configuration over from another coding agent. |
| `/install-github-app` | Set up the Claude GitHub App for a repository. |
| `/install-slack-app` | Open the Slack integration setup. |
| `/web-setup` | Connect GitHub for cloud sessions. |
| `/setup-bedrock` | Set up an Amazon Bedrock connection. |
| `/setup-vertex` | Set up a Google Cloud provider connection. |

### Claude interface and artifacts

| Command | What it does |
| --- | --- |
| `/keybindings` | Edit keyboard shortcuts. |
| `/terminal-setup` | Configure terminal keybindings such as multiline entry. |
| `/theme` | Select a color scheme. |
| `/color` | Set a prompt-bar color for this session. |
| `/statusline` | Configure the information displayed in the status line. |
| `/output-style` | Choose a response style. |
| `/focus` | Switch to a condensed view of your prompt and the response. |
| `/scroll-speed` | Tune mouse-wheel scrolling. |
| `/tui` | Switch terminal rendering modes. |
| `/voice` | Set up or toggle dictation. |
| `/motion` | Create an animated artifact. |
| `/design` | Draft an interface or screen flow. |
| `/design-sync` | Publish a project’s React design system to Claude Design. |
| `/dataviz` | Get guidance for charts and visualizations. |
| `/slides` | Create a presentation artifact. |
| `/whiteboard` | Create a whiteboard artifact. |
| `/artifacts` | Browse and attach available artifacts. |
| `/artifact-capabilities` | Check which runtime features an artifact can use. |
| `/artifact-diagramming` | Load guidance for diagrams inside artifacts. |
| `/buddy` | Choose a seasonal terminal pet when offered. |
| `/radio` | Open Claude FM for background music. |
| `/stickers` | Check sticker availability. |

### Claude account, usage and support

| Command | What it does |
| --- | --- |
| `/login` | Sign in to an account. |
| `/logout` | Sign out of the current account. |
| `/usage`, `/cost` | Inspect usage, cost, and plan limits. |
| `/stats` | Open the statistics tab of the usage view. |
| `/usage-credits` | Configure or request additional usage credits. |
| `/rate-limit-options` | See available options after reaching a usage limit. |
| `/upgrade` | Open plan upgrade options. |
| `/access` | Check which verification programs your account belongs to. |
| `/privacy-settings` | Inspect or change privacy preferences. |
| `/passes` | Share an eligible guest pass. |
| `/project` | Attribute the session’s usage to a Claude project. |
| `/tags` | Apply administrator-defined tags to the session. |
| `/insights` | Generate a local report on recent session activity. |
| `/team-onboarding` | Draft onboarding guidance from team usage patterns. |
| `/powerup` | Explore interactive Claude Code lessons. |
| `/notifications` | See notices for the session. |
| `/mobile`, `/ios`, `/android` | Show the mobile app download code. |
| `/changelog`, `/release-notes` | Read version-specific changes. |
| `/restart`, `/update` | Restart the CLI and resume the session. |
| `/bug`, `/feedback`, `/share` | Prepare a report and review what conversation data to include. |

**Older Claude commands.** For `/pr-comments`, ask Claude to read the PR comments. For `/ultraplan`, use `/plan`. Vim editing is now configured in settings. The older `/vim`, `/design-login`, `/design consent`, and `/design revoke` entries are version-dependent or retired.

## Rex

In a Rex session, a window is a tab and a block is a pane.

### Find a session or pane

```bash
rex whoami                         # identify your current session, window, and block
rex ls                             # list sessions
rex block ls                       # find the block ID for a pane
rex capture -b <block-id> --trim   # read that pane’s output without switching to it
```

### Work alongside a running server

```bash
rex split                          # open a shell beside the current pane
rex run --split=below -- bin/rails server   # start a Rails server in a lower pane
rex run --wait -- bin/rails test   # run tests in a new tab and return their exit status
```

## Files & Processes

The shell muscle memory.

### Files & directories

```bash
mkdir -p path/to/dir             # create nested directories
cp -r <src> <dest>               # copy recursively
mv <src> <dest>                  # move / rename
rm -rf <path>                    # delete recursively (careful)
ln -s <target> <link>            # create a symlink
ls -lah                          # detailed, human-readable listing
tree -L 2                        # directory tree, 2 levels deep
du -sh *                         # size of each item here
df -h                            # free disk space by mount
```

### Find files

```bash
find . -name "*.log"                          # by name
find . -type f -mtime -1                       # modified in the last day
find . -size +100M                             # larger than 100 MB
find . -name "*.tmp" -delete                   # find and delete
find . -name "*.rb" -exec grep -l TODO {} +    # run a command on matches
find . -name "*log" -exec truncate --size 0 {} \;   # empty every log file in place
```

### Permissions

```bash
chmod +x <file>                  # make a script executable
chmod 644 <file>                 # rw for owner, read for others
chmod -R 755 <dir>               # recurse into a directory
chown -R <user>:<group> <path>   # change ownership
```

### Archives & compression

```bash
tar czf out.tar.gz <dir>         # create a gzipped tarball
tar xzf out.tar.gz               # extract one
tar tzf out.tar.gz               # list contents without extracting
zip -r out.zip <dir>             # create a zip
unzip out.zip -d <dir>           # extract into a directory
```

### Search & text

```bash
grep -rn "<text>" .              # recursive search with line numbers
grep -i "<text>" <file>          # case-insensitive
tail -f <file>                   # follow a file as it grows
less <file>                      # page through a file (q to quit)
head -n 50 <file>                # first 50 lines
wc -l <file>                     # count lines
sort <file> | uniq -c            # count unique lines
sed -i '' 's/old/new/g' <file>   # in-place find/replace (macOS)
awk '{print $1}' <file>          # print the first column
<cmd> | xargs <other-cmd>        # feed output as arguments
```

### JSON & YAML (jq / yq)

```bash
curl -s <url> | jq .             # pretty-print JSON
jq '.items[].name' file.json     # extract a field
yq '.services.web.image' file.yml  # query YAML
yq -i '.version = "2"' file.yml  # edit YAML in place
```

### Processes & ports

```bash
ps aux | grep <name>             # find a process
pgrep -fl <name>                 # find PIDs by name
kill <pid>                       # ask a process to stop (SIGTERM)
kill -9 <pid>                    # force-kill (SIGKILL)
pkill -f <pattern>               # kill by command pattern
lsof -i :<port>                  # what's listening on a port
htop                             # interactive process viewer
```

### Environment

```bash
export VAR=value                 # set an env var for this shell
echo $VAR                        # print a variable
env | grep <name>                # list matching env vars
which <cmd>                      # path of an executable
source ~/.zshrc                  # reload your shell config
```

## Homebrew & macOS

Keep packages and the shell healthy.

```bash
# Install Homebrew
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"

brew update && brew upgrade      # refresh + upgrade everything
brew doctor                      # diagnose problems
brew install <package>           # install
brew uninstall <package>         # remove
brew list                        # what's installed
```

### Oh My Zsh + handy plugins

```bash
sh -c "$(curl -fsSL https://raw.githubusercontent.com/ohmyzsh/ohmyzsh/master/tools/install.sh)"

git clone https://github.com/zsh-users/zsh-autosuggestions \
  ${ZSH_CUSTOM:-~/.oh-my-zsh/custom}/plugins/zsh-autosuggestions
git clone https://github.com/zsh-users/zsh-syntax-highlighting \
  ${ZSH_CUSTOM:-~/.oh-my-zsh/custom}/plugins/zsh-syntax-highlighting
```

Add them to `plugins=(...)` in `~/.zshrc`, then `source ~/.zshrc`.

## SSH

Keys, config, tunnels, and moving files between machines.

### Generate & copy

```bash
ssh-keygen -t ed25519 -C "you@example.com"   # create a key (name it per host)
chmod 600 ~/.ssh/id_ed25519                  # private key perms
chmod 644 ~/.ssh/id_ed25519.pub              # public key perms
cat ~/.ssh/id_ed25519.pub | pbcopy           # copy public key (macOS)
```

Paste the public key into GitHub / GitLab / Bitbucket → **SSH keys**.

### Per-host config

Keep different keys for different hosts in `~/.ssh/config`:

```text
Host github.com
  HostName github.com
  User git
  IdentityFile ~/.ssh/id_ed25519
  IdentitiesOnly yes

Host bitbucket.org
  HostName bitbucket.org
  User git
  IdentityFile ~/.ssh/bb_ed25519
  IdentitiesOnly yes
```

### Manage the agent

```bash
ssh-add -l                       # list loaded keys
ssh-add ~/.ssh/id_ed25519        # load a key
ssh-add -D                       # remove all loaded keys
ssh -T git@github.com            # test the connection
```

### Connect & run

```bash
ssh <user>@<host>                       # open a shell
ssh -i ~/.ssh/<key> <user>@<host>       # use a specific identity (private key)
ssh <user>@<host> -p 2222               # non-default port
ssh <user>@<host> "df -h"               # run one command and return
ssh -t <user>@<host> htop               # force a TTY for interactive remote commands
ssh -A <user>@<host>                    # forward your agent (use local keys on the server)
ssh-copy-id <user>@<host>               # install your public key on a server
ssh-copy-id -i ~/.ssh/<key>.pub <user>@<host>   # install a specific public key
ssh -J <jump-host> <user>@<host>        # hop through a bastion / jump host
ssh -o ConnectTimeout=5 <user>@<host>   # fail fast if the host is unreachable
ssh -v <user>@<host>                    # verbose — debug auth/connection issues
```

### Tunnels & port forwarding

```bash
# Local forward: reach a remote service as if it were local.
# e.g. a DB on the server's localhost:5432 -> your localhost:5432
ssh -L 5432:localhost:5432 <user>@<host>

# Remote forward: expose your local service on the remote host.
# e.g. share your local :3000 as the server's :8080
ssh -R 8080:localhost:3000 <user>@<host>

# Dynamic forward: a local SOCKS proxy that tunnels all traffic through the host.
ssh -D 1080 <user>@<host>

# Add -N (no shell) and -f (background) for a forward-only tunnel:
ssh -fNL 5432:localhost:5432 <user>@<host>
```

`-L` = **L**ocal (pull a remote port to you), `-R` = **R**emote (push a local port
out), `-D` = **D**ynamic (a SOCKS proxy on the given port).

### Copy files (scp / rsync)

```bash
scp <file> <user>@<host>:<path>             # copy a file to a server
scp <user>@<host>:<path>/file .             # copy from a server
scp -r <dir> <user>@<host>:<path>           # copy a directory

rsync -avz <dir>/ <user>@<host>:<path>/     # sync a tree (only changed files)
rsync -avz --delete <dir>/ <user>@<host>:<path>/   # mirror, removing extras
rsync -avz -e "ssh -p 2222" <src> <dst>     # rsync over a non-default port
```

## Networking & HTTP

Hit APIs, check what's listening, and chase down DNS.

### HTTP requests (curl)

```bash
curl <url>                                   # GET, print the body
curl -i <url>                                # include response headers
curl -L <url>                                # follow redirects
curl -O <url>                                # save with the remote filename
curl -H "Authorization: Bearer <token>" <url>   # send a header
curl -X POST -H "Content-Type: application/json" \
  -d '{"key":"value"}' <url>                 # POST JSON
curl -s <url> | jq .                         # pretty-print a JSON API
wget <url>                                   # download a file
```

### Connectivity & DNS

```bash
ping <host>                      # is it reachable?
dig +short <domain>              # DNS records (short form)
nslookup <domain>                # DNS lookup
traceroute <host>                # the path packets take
nc -vz <host> <port>             # test whether a TCP port is open
```

### Ports & interfaces

```bash
lsof -i :<port>                  # what's using a port
lsof -nP -iTCP -sTCP:LISTEN      # all listening TCP sockets
ipconfig getifaddr en0           # your LAN IP (macOS)
curl -s ifconfig.me              # your public IP
```

## SOPS

For projects that keep encrypted configuration in Git. These examples assume the project has a `.sops.yaml` creation rule matching `secrets/dev.yaml` and you have access to its configured key. For setup with age, see [Managing Secrets With SOPS]({% post_url 2025-03-10-Managing-Secrets-With-SOPS %}).

### Encrypt and edit a YAML file

```bash
sops encrypt --in-place secrets/dev.yaml   # first time only, on an untracked plaintext file
sops filestatus secrets/dev.yaml           # check for SOPS encryption metadata
sops edit secrets/dev.yaml                 # edit in your configured editor and re-encrypt on save
git diff -- secrets/dev.yaml               # review the encrypted working-tree changes
```

### Read one setting or update recipients

```bash
sops decrypt --extract '["database"]["host"]' secrets/dev.yaml
```

This prints the selected value to your terminal. To apply a recipient change from `.sops.yaml` to an existing file, run the following command and review the proposed change before confirming.

```bash
sops updatekeys secrets/dev.yaml
```

## Ruby & Rails

Version managers, dependencies, the run stack, and migrations.

### mise

[mise](https://mise.jdx.dev/){:target="_blank" rel="noopener"} is a polyglot version + tool manager (a fast
successor to asdf) — one `mise.toml` pins every language and tool a project needs:

```bash
mise use -g ruby@3.3.7           # set a global Ruby
mise use ruby@3.3.7              # pin a tool for this project (writes mise.toml)
mise use -g node@lts python@3.12 # manage several languages at once
mise install                     # install everything declared in mise.toml
mise ls                          # installed tools + versions (+ which file requested them)
mise ls-remote ruby              # list installable versions of a tool
mise trust                       # trust a project's mise.toml
mise exec -- <cmd>               # run a command with mise's tools on PATH
mise run <task>                  # run a task defined in mise.toml
mise upgrade                     # update installed tools
```

It manages far more than language runtimes. Languages like `ruby`, `node`,
`python`, `rust`, `go`; CLI tools like `terraform`, `packer`, `sops`, `age`,
`gitleaks`, `direnv`, `yq`, `overmind`, and even `yarn` — all pinned per project
and kept off your global `PATH`. Plug-in backends reach packages that aren't in
the core registry:

```bash
mise use -g npm:gitlab-ci-local      # install from npm
mise use -g cargo:fracturedjson      # build from a Rust crate
mise use -g github:akiomik/mado      # download a GitHub release
mise use -g aqua:pipx:<pkg>          # other backends: aqua, pipx, go, etc.
mise registry                        # browse everything mise can install
```

### Ruby (rbenv / rvm)

```bash
# rbenv
rbenv install -l                 # list installable versions
rbenv install 3.3.0
rbenv global 3.3.0               # set the default
rbenv local 3.3.0                # pin per-project (.ruby-version)
rbenv versions

# rvm
rvm list known                   # installable versions
rvm install 3.3.0
rvm use 3.3.0 --default          # install + set the default
rvm gemset list                  # gemsets for the current Ruby
```

### Node (nvm / npm)

```bash
# nvm — manage Node versions
nvm install --lts
nvm install <version>
nvm use <version>
nvm alias default <version>
nvm ls

# npm — Node's package manager
npm install                      # install deps from package.json
npm install <pkg>                # add a dependency
npm install -D <pkg>             # add a dev dependency
npm run <script>                 # run a package.json script
npm ls                           # list installed packages
```

### Bundler & gems

```bash
bundle install                   # install gems from the Gemfile
bundle check                     # check whether the locked gems are installed
bundle config get path           # check where Bundler is configured to install gems
bundle config get without        # see which gem groups Bundler skips
bundle update <gem>              # bump a single gem
bundle exec <command>           # run within the bundle
gem pristine --all              # restore installed gems
gem cleanup                     # remove old gem versions
```

### Project binstubs

From the repository root, use the scripts supplied by that project. In this portfolio:

```bash
bin/setup                        # install the project dependencies
bin/dev                          # serve the site locally
bin/lint --quick                 # run source checks without rebuilding the site
```

### Run the stack

```bash
bin/rails s -p 3000              # start the server
bin/rails assets:precompile      # build the Rails app’s assets
redis-server                     # start Redis
overmind start                   # start every Procfile process
overmind connect <process>       # attach to one process (e.g. web, workers)
overmind restart <process>       # restart a single process
bundle exec sidekiq -C config/sidekiq.yml          # background jobs (Sidekiq)
bundle exec rake resque:work QUEUE=*               # background jobs (Resque)
```

### Console & inspect

```bash
bin/rails c                      # console
bin/rails c --sandbox            # console that rolls back all changes on exit
bin/rails dbconsole              # database CLI for the current environment
bin/rails runner "User.count"    # run a line of Ruby inside the app
bin/rails routes                 # every route in the app
bin/rails routes -g <pattern>    # only routes matching a pattern
bin/rails about                  # versions of Rails, Ruby, and the stack
```

### Generators & scaffolds

```bash
bin/rails g                                  # list every available generator
bin/rails g scaffold <Name> <field>:<type>   # model + migration + controller + views + routes
bin/rails g model <Name> <field>:<type>      # model + migration only
bin/rails g controller <Names> index show    # controller with the given actions
bin/rails g migration Add<Field>To<Table> <field>:<type>   # migration from a naming convention
bin/rails destroy scaffold <Name>            # undo a generator (works for any of them)
```

### Migrations & database

```bash
bin/rails db:setup                           # create + load schema + seed
bin/rails db:migrate                         # run pending migrations
bin/rails db:migrate:status                  # see migration state
bin/rails db:rollback                        # undo the last migration
bin/rails db:rollback STEP=3                 # undo the last three
bin/rails db:migrate:down VERSION=<ts>       # revert a specific migration
bin/rails db:seed                            # load seeds
bin/rails db:prepare                         # create + migrate (or just migrate) — CI-friendly
bin/rails db:reset                           # drop + recreate from schema + seed (destructive)
```

### Rake tasks

```bash
bundle exec rake -T                  # list available tasks
bundle exec rake <task>              # run a task
bundle exec rake "<task>[arg1,arg2]" # run a task with arguments
```

## Testing

RSpec for unit/integration specs, Cucumber for feature specs.

### RSpec

```bash
bundle exec rspec                            # run the whole suite
bundle exec rspec spec/models/user_spec.rb   # one file
bundle exec rspec spec/models/user_spec.rb:42  # one example at a line
bundle exec rspec --tag focus                # only tagged examples
bundle exec rspec --fail-fast                # stop at the first failure
bundle exec rspec --only-failures            # rerun what failed last time
```

### Cucumber

```bash
cucumber                                 # run all features
cucumber features/login.feature          # one feature
cucumber features/login.feature:42       # the scenario at a line
cucumber --tags @wip                     # run tagged scenarios
cucumber -f progress                     # compact dot output
```

## JavaScript & TypeScript

Front-end dependencies, quick Node runs, and the TypeScript compiler.

### Yarn

```bash
yarn install                 # install deps from package.json
yarn add <pkg>               # add a dependency
yarn add -D <pkg>            # add a dev dependency
yarn remove <pkg>            # remove a dependency
yarn upgrade <pkg>           # upgrade a package
yarn why <pkg>               # explain why a package is installed
yarn <script>                # run a package.json script (e.g. yarn build)
yarn cache clean             # clear the Yarn cache
```

### npx & quick Node runs

```bash
npx <tool>                   # run a project CLI (or fetch and run it once)
npx tsx <file>.ts            # run a TypeScript file directly, no build step
node --watch <file>.js       # rerun automatically on file changes
node -e "console.log(1+1)"   # evaluate a one-liner
node --inspect <file>.js     # debug in Chrome DevTools (chrome://inspect)
npm outdated                 # which dependencies have newer versions
npm audit fix                # patch known vulnerabilities in deps
```

### TypeScript

```bash
npx tsc --init               # create a tsconfig.json to start from
npx tsc                      # compile the whole project
npx tsc --noEmit             # type-check only — ideal for CI and pre-commit
npx tsc --watch              # recompile on save
npx tsc <file>.ts            # compile a single file (ignores tsconfig)
```

## Jekyll

### Preview posts and publication dates

From the site root, choose the preview you need. Each command starts its own server.

```bash
bundle exec jekyll serve --livereload   # refresh the browser when you save
bundle exec jekyll serve --drafts       # include unpublished files in _drafts
bundle exec jekyll serve --future       # include posts dated after the build time
```

### Check this portfolio before publishing

```bash
npm run build    # regenerate the icons and CSS, then build the site
./bin/lint       # check the source, rendered HTML, and internal links
```

## PostgreSQL

### Connect to a local database

```bash
pg_isready -h localhost -p 5432       # is the server accepting connections?
psql -h localhost -d <database>       # connect using your default database user
bin/rails dbconsole                   # use the Rails app’s database configuration
```

### Inspect a table in psql

Type these at the **psql prompt**. Use your table name in place of `articles`.

```text
\conninfo
\dt
\d+ articles
```

In order, these show your current connection, list visible tables, and describe the columns and indexes on `articles`.

```text
\x auto
\timing on
```

Auto-expanded output makes wide rows easier to read. Timing prints the duration after each SQL statement. Use `\q` to leave psql.

## MySQL

User management, dumps, and a password reset that always saves the day.

### Users & privileges

```sql
CREATE USER '<user>'@'localhost' IDENTIFIED BY '<password>';
GRANT ALL PRIVILEGES ON *.* TO '<user>'@'localhost';
FLUSH PRIVILEGES;
SELECT user, host FROM mysql.user;
DROP USER '<user>'@'localhost';
```

### Dump & restore

```bash
mysqldump -u <user> -p <database> > backup.sql   # export
mysql -u <user> -p <database> < backup.sql        # import
gunzip -c backup.sql.gz | mysql -u <user> -p <database>   # import gzipped
```

### Reset the root password

```bash
# 1. Stop MySQL, then start it bypassing auth
sudo mysqld_safe --skip-grant-tables &

# 2. In another shell
mysql -u root
```

```sql
FLUSH PRIVILEGES;
ALTER USER 'root'@'localhost' IDENTIFIED BY '<new-password>';
```

## Docker

Build, run, inspect, and ship images.

### Contexts

Each context points the CLI at a different daemon — one per Colima profile, so
pick the right one before anything else.

```bash
docker context ls                # see all contexts, * marks the active one
docker context use <context>     # switch every docker command to that daemon
docker --context <context> ps    # one-off command against a context, no switch
docker context inspect <context> # endpoint details for a context
docker context use default       # back to the default daemon
```

### Containers & images

```bash
docker ps -a                     # all containers (running + stopped)
docker images                    # local images
docker build -t <name>:<tag> .   # build from the Dockerfile here
docker run -it -d <name>:<tag>   # run detached, interactive
docker exec -it <container> bash # shell into a running container
docker logs -f <container>       # follow logs
docker stats                     # live CPU / memory per container
docker stop <container>          # stop it
docker rm <container>            # remove a container
docker rmi <image>               # remove an image
```

### Publish an image

```bash
docker commit <container> <user>/<name>:<tag>   # snapshot a container
docker push <user>/<name>:<tag>                 # push to a registry
docker pull <user>/<name>:<tag>                 # pull it elsewhere
```

### Compose

```bash
docker compose up -d             # start the stack in the background
docker compose ps                # service status
docker compose logs -f <service> # follow one service
docker compose stop              # stop everything
docker compose exec <service> sh # shell into a service
docker compose up -d <service>   # start specific services only
```

### Clean up

```bash
docker system df                 # where space is going
docker system prune -af          # remove unused data (careful)
docker volume prune              # drop dangling volumes
```

## Kamal Deploys

Kamal builds an image, pushes it to a registry, and runs it behind `kamal-proxy`
on a target host. Destinations live in `config/deploy.<dest>.yml` — I keep one per
environment (e.g. `local` for Colima, `lima-dev` for a Lima VM).

### Deploy

```bash
kamal server bootstrap -d <dest>   # one-time: install kamal-proxy on the host
kamal deploy -d <dest>             # build + push + deploy
kamal deploy -d <dest> --skip-push # redeploy current image, no rebuild
kamal build push -d <dest>         # build + push the image only (no deploy)
kamal rollback -d <dest>           # roll back to the previous image
kamal app stop -d <dest>           # stop the app containers
```

### Logs & status

```bash
kamal app logs -d <dest>           # last N lines
kamal app logs -d <dest> --tail    # follow live logs
kamal app details -d <dest>        # running containers + image SHA
```

### Console & one-off commands

```bash
kamal app exec -d <dest> -i -- bundle exec rails console
kamal app exec -d <dest> -- bundle exec rails db:migrate
kamal app exec -d <dest> -- bundle exec rake db:seed
kamal app exec -d <dest> -- bundle exec rails runner "puts Rails.env"
kamal app exec -d <dest> -- curl -s http://localhost:3000/up   # health check
```

### Proxy

```bash
kamal proxy boot -d <dest>         # start kamal-proxy (first time)
kamal proxy details -d <dest>      # proxy container status
kamal proxy logs -d <dest>         # proxy logs
```

## Lima & Colima VMs

Local Linux VMs that host the Docker engine my Kamal targets deploy onto.

### Lima lifecycle

```bash
limactl list                       # all VMs + SSH port + status
limactl start <vm>.yaml            # create + start from a config (first time)
limactl start <vm-name>            # restart an existing VM
limactl stop <vm-name>             # graceful stop
limactl stop --force <vm-name>     # hard stop
limactl delete <vm-name>           # delete the VM (destroys its disk)
```

### Shell & SSH into a VM

{% raw %}

```bash
limactl shell <vm-name>            # interactive shell inside the VM
limactl shell <vm-name> -- <cmd>   # run one command and return
limactl show-ssh <vm-name>         # print the ssh config block
limactl list --format '{{.SSHLocalPort}}' <vm-name>   # just the SSH port
```

{% endraw %}

### Dependency stack inside the VM

Bring up the backing services (database, cache, search) with Compose:

```bash
limactl shell <vm-name> -- bash -c "cd <app-dir> && docker compose \
  -f deploy/docker/compose.yaml \
  --env-file deploy/docker/.env.<dest> \
  --project-name <project> \
  up -d mysql valkey meilisearch"
```

### Colima

```bash
colima list                        # list profiles and see which VMs are running
colima start                       # start the default VM
colima stop <profile>              # stop a profile
colima status                      # show status
colima delete <profile>            # delete a profile
```

### Tear down & rebuild

```bash
# Remove app + proxy, then destroy the VM (wipes all data)
kamal app stop -d <dest>
kamal proxy remove -d <dest>
limactl stop <vm-name>
limactl delete <vm-name>

# Bring it back from scratch
limactl start <vm>.yaml
source ~/.zshrc
```
