# GitHub Copilot

## Set up GitHub Copilot

1. Install the CLI on the server machine: `npm install -g @github/copilot`.
2. Open **Settings → Providers**, select the environment, and enable **GitHub Copilot** (set **Command** if `copilot` is not on `PATH`).
3. Click **Sign in**. If you already use the GitHub CLI (`gh`), Copilot can use that login and you can skip this step.

For Enterprise Cloud choose that sign-in method and enter your `ghe.com` address. On another device open the sign-in link and enter the displayed code.

## Share one Copilot runtime

In **Settings → Providers → GitHub Copilot**, turn on **Share one Copilot runtime**.
RCode starts the installed Copilot CLI when needed and shares one process across that
instance's conversations. It uses a private stdio connection, not a listening port.
Disabling the provider or stopping RCode closes that process. Turn off sharing to return
to separate CLI processes. Per-project process environment overrides require separate processes.

When moving from an external runtime, finish any active turns, stop the old runtime and
remove `daemonPort` first. Keep the same instance and set `COPILOT_HOME` in its environment
to the old runtime's folder. Do not run two writers against that folder. To choose between
accounts in one conversation, configure distinct, account-qualified models in that folder's
`providers.json`. Switching models sends the necessary conversation context to the chosen account.

## Use an existing Copilot runtime

For a separate, locally managed runtime, use a compatible CLI in headless mode
(`copilot --headless --no-auto-update --port 43129`). Set `COPILOT_CONNECTION_TOKEN` in the
runtime's environment to a unique secret. Store the same secret in an owner-readable file and set
`RCODE_COPILOT_DAEMON_TOKEN_FILE_43129` in the RCode server's environment to its absolute path.
Confirm the runtime listens only on loopback before using it.
In the server's `userdata/settings.json`, set `"daemonPort": 43129` in the Copilot instance's
`config` under `providerInstances`. Remove that field to return to the usual CLI launch mode.

The runtime supplies the account and process environment; sign in and update it separately.
RCode workspace environment variables are not supported in this mode. Remote devices still use
RCode pairing and never need the runtime port or secret.

Use **Settings → Providers → GitHub Copilot → Choose a daemon session** to import a saved
conversation for the current project or one of its Git worktrees. Opening it copies recent
text, not a live feed. Disconnect the original client before sending a message from RCode.
If the runtime cannot find the original session, RCode won't start a new one in its place.

## Use a Copilot account through CC Switch

CC Switch's [official Copilot CLI cards](https://github.com/farion1231/cc-switch/blob/v4.0.64/docs/copilot-cli-integration-zh.md)
can launch an interactive CLI with the selected account. This does not switch the account
of a running headless runtime. If you already have separately authenticated headless runtimes,
connect each one directly as described above. The following alternative uses CC Switch's
local HTTP proxy for inference.

In **Settings → Providers → Add provider**, choose **GitHub Copilot** and name the instance
`ccs-copilot`. Keep GitHub sign-in in CC Switch and select a Copilot-qualified route from its
model catalog. Keep CC Switch on loopback; the URL is local to the RCode server, not to a paired
device. A route like `ccs-github-3/copilot-fusion-auto` selects an explicit upstream without
changing CC Switch's default provider. Use the actual route ID from your instance.

For the usual RCode-managed CLI, set these under the instance's **Environment variables**:

| Variable                    | Example value                      |
| --------------------------- | ---------------------------------- |
| `COPILOT_PROVIDER_BASE_URL` | `http://127.0.0.1:15721/v1`        |
| `COPILOT_PROVIDER_TYPE`     | `openai`                           |
| `COPILOT_PROVIDER_WIRE_API` | `responses`                        |
| `COPILOT_MODEL`             | `ccs-github-3/copilot-fusion-auto` |

Refresh the provider and explicitly select the resulting `custom/ccs-github-3/copilot-fusion-auto`
model. Selecting the built-in **Auto** uses Copilot's own login rather than CC Switch.

To keep RCode from starting a CLI, use [an existing Copilot runtime](#use-an-existing-copilot-runtime)
and put the model route in that runtime's `providers.json` under its `COPILOT_HOME`, not in the RCode
instance's environment variables. Merge the following entries into an existing file if needed:

```json
{
  "providers": [
    {
      "name": "cc-switch",
      "type": "openai",
      "baseUrl": "http://127.0.0.1:15721/v1",
      "wireApi": "responses"
    }
  ],
  "models": [
    {
      "provider": "cc-switch",
      "id": "copilot",
      "name": "GitHub Copilot via CC Switch",
      "wireModel": "ccs-github-3/copilot-fusion-auto"
    }
  ]
}
```

Set `daemonPort` to the Copilot SDK TCP port (for example `43129`), **not** the CC Switch HTTP
port. Refresh and select `cc-switch/copilot`. CC Switch handles model authentication without
copying GitHub OAuth credentials into RCode. Paired clients still connect only to RCode.

For multiple accounts **using the HTTP proxy**, add each as a separate provider in
[CC Switch aggregation](https://github.com/farion1231/cc-switch/blob/main/docs/user-manual/zh/4-proxy/4.6-aggregation.md).
Signing in to an account does not publish a model route by itself. In RCode, name each GitHub
Copilot instance for its account if you want separate histories. For shared history, use one
instance with distinct provider names and label each model with its account. Only configure
routes you have verified. Refreshing checks the local gateway's published model catalog,
not permission to run inference. Try a short turn on
each route you plan to use; a model in the catalog may not support the Responses endpoint on
that account.

## Switch accounts safely

- Without a system keychain, approving file storage saves an **unencrypted** login in `~/.copilot/config.json` (or under `COPILOT_HOME`). Remove it there manually to sign out.
- **Sign out** affects the terminal and other providers sharing that login, stops running threads and can fall back to another account. For a `gh` login use **Switch account** to give Copilot its own login.
- **Use GitHub token** overrides the login for one instance. Selecting a [repository account](./source-control.md#several-github-accounts) doesn't switch Copilot itself.

## Models and context window

Select a larger context explicitly if it costs more. For custom models edit `providers.json` on the host and refresh status. `COPILOT_PROVIDER_*` variables override that file. Pick a custom agent from `.github/agents` using **Agent**. The thread's model wins.

## Permission modes

- **Supervised**: Asks before edits and commands. Copilot reads files in the workspace, and runs commands it considers read-only, without asking.
- **Auto-accept edits**: Accepts edits inside the thread's folders and asks for the rest.
- **Auto**: Copilot reviews its own actions and asks about the ones it is unsure of.
- **Full access**: Runs without approval prompts, except for the few actions Copilot still asks about.

Declining an action does not end the turn. Copilot is told you declined and carries on without it. Use **Stop** to end the turn.

Company policies and sandbox escapes can still require approval in Full access. Project hooks, language servers and project MCP servers can run in Full access or after trusting the repository in Copilot CLI. Review them before granting trust.

**Stop** ends background agents. Close a conversation in the Copilot CLI before resuming it here.

**Session details**: Send `/session` or `/session info` for the native ID and working directory. `/session checkpoints`, `/session files`, `/session plan`, `/usage`, `/context`, and `/cwd` also return Copilot's own text without sending a model prompt. Use these without attachments.

## Coming from the ACP Registry

A Copilot agent you added from the ACP Registry keeps working, along with its threads. **Add provider** now offers this dedicated provider instead. The two don't share threads, so start new threads on **GitHub Copilot** to switch.
