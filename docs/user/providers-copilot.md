# GitHub Copilot

Run the [GitHub Copilot CLI](https://docs.github.com/en/copilot/how-tos/copilot-cli) on your T3 Code server with your Copilot plan. GitHub Copilot is disabled by default.

## Set up GitHub Copilot

1. Install the CLI on the server machine: `npm install -g @github/copilot`.
2. Open **Settings → Providers**, select the environment, and enable **GitHub Copilot** (set **Command** if `copilot` is not on `PATH`).
3. Click **Sign in**. If you already use the GitHub CLI (`gh`), Copilot can use that login and you can skip this step.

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

## Sign in and out

- **Same computer**: GitHub's sign-in page opens in your browser. Approve Copilot and T3 Code updates.
- **Another device**: T3 Code shows a code. Open the link, enter the code, and approve Copilot.
- **GitHub Enterprise Cloud**: If your company signs in on its own `ghe.com` address, pick **GitHub Enterprise Cloud** as the sign-in method and enter the address.
- **No system keychain**: Copilot keeps your login in the server's keychain. On a server without one, such as many headless Linux machines, T3 Code asks before Copilot saves it unencrypted in `config.json` in Copilot's folder: `~/.copilot`, or your `COPILOT_HOME`. Copilot cannot remove a login saved this way, so delete it from that file to sign out.
- **Switch account** switches Copilot to the account you sign in with next.
- **Sign out** also signs out Copilot in the terminal and other GitHub Copilot providers that use the same login, and stops their running threads. If Copilot has another saved account, or `gh` is signed in, Copilot uses that login next.
- **GitHub CLI login**: **Sign out** is unavailable while Copilot uses the `gh` login. Use **Switch account** to give Copilot its own login. Running `gh auth logout` also stops Copilot using it, but signs you out of `gh` everywhere on that computer.
- **Token**: To use another account for one instance, choose **Use GitHub token** on that instance and paste the token. It overrides the saved login, so that instance has no sign-in or sign-out. T3 Code ignores GitHub tokens inherited from the server process.
- **Repository accounts**: The [GitHub account you choose for a repository](./source-control.md) never changes the account Copilot runs on. An instance with its own `COPILOT_GITHUB_TOKEN` also gives the repository's account to `gh`; other instances leave `gh` on its own login.

## Models and context window

- **Models**: Listed from your Copilot account. **Copilot Fusion** lets Copilot choose models for each task, at the **Effort Level** you pick from those in your plan. Accounts without Fusion see **Auto** instead. Models your organization has turned off are hidden. What GitHub says about a model, such as how long its maker keeps your data or when it retires, shows under its name.
- **Your own models**: Models you add to the Copilot CLI's `providers.json` on the server machine appear too, as `provider/model`. Refresh the provider's status after you edit the file. A model you set with the CLI's `COPILOT_PROVIDER_*` variables appears as `custom/model`, and replaces the ones in `providers.json` as it does in the CLI. Add them in the instance's **Environment variables**, or set them for the server. Your own models work without signing in to GitHub.
- **Context window**: Models use their larger window when it costs the same per token as the standard one. Where it costs more, T3 Code uses it only when you pick it.
- **Custom agents**: Your own Copilot agents and those in the project's `.github/agents` appear under **Agent** in the model picker. The thread keeps the model you picked, even if the agent names another one.
- **Usage** shows your allowances under **Limits**. Turn on **Show in Usage** for GitHub Copilot to see **Tokens** and **Cost** from local Copilot sessions, including CLI sessions and subagents. Forked conversations count shared calls once. Cost estimates use API prices and can differ from the credits or premium requests charged to your plan.
- T3 Code reads individual model calls from `~/.copilot/session-state` on the server, or from `session-state` under `COPILOT_HOME`. Sessions without those records and deleted sessions that were never scanned cannot be counted.

## Permission modes

- **Supervised**: Asks before edits and commands. Copilot reads files in the workspace, and runs commands it considers read-only, without asking.
- **Auto-accept edits**: Accepts edits inside the thread's folders and asks for the rest.
- **Auto**: Copilot reviews its own actions and asks about the ones it is unsure of.
- **Full access**: Runs without approval prompts, except for the few actions Copilot still asks about.

Declining an action does not end the turn. Copilot is told you declined and carries on without it. Use **Stop** to end the turn.

### Your Copilot settings

T3 Code follows the Copilot CLI's own `settings.json` on the server machine: its sandbox, allowed and blocked URLs, disabled skills, extra skill folders, memory, image generation, and co-author line. Changes apply on the first message you send after the current turn and any background commands and agents finish. Use **Stop** to end that work sooner.

- **Sandbox**: When Copilot needs to run a command outside its sandbox, it asks first, even in **Full access**.
- **A project's own commands**: Hooks in `.github/hooks`, language servers in `.github/lsp.json`, and MCP servers in the project's agent files run in **Full access**, or in any mode if you have trusted the repository's root folder in the Copilot CLI. Otherwise the project's agents still work, without those servers.

### Company policies

If your company manages Copilot, its [managed settings](https://docs.github.com/en/copilot/how-tos/administer-copilot/manage-for-enterprise/use-managed-settings/deploy-managed-settings) apply in every permission mode, as they do in the Copilot CLI. Commands your company blocks do not run. When it sets command rules or turns off automatic approval, **Full access** can still ask before running commands.

## Work with threads

- **Steering**: A follow-up joins the running turn. If a command is running, Copilot moves it to the background and keeps it going.
- **Background agents**: When an agent Copilot left running finishes, its result arrives as a new turn. **Stop** also ends those agents.
- **Fork, rewind, and `/compact`** are supported. Add instructions after `/compact` to say what the summary should keep.
- **Background commands**: A command Copilot leaves running keeps updating its output in the thread after the turn ends.
- **Stop and resume**: **Resume** continues a stopped turn where it left off. Interrupting with a new message leaves background commands and agents running.
- **Skills and commands**: Copilot's own skills appear in the composer's `$` menu. `/review`, `/security-review`, `/research`, `/rubber-duck`, and `/init` work as they do in the Copilot CLI.
- **Session details**: Send `/session` or `/session info` for the native ID and working directory. `/session checkpoints`, `/session files`, `/session plan`, `/usage`, `/context`, and `/cwd` also return Copilot's own text without sending a model prompt. Use these without attachments.
- **`/init suppress`**: Turn off `/init` suggestions in the current folder. The command itself sends no prompt to the model. If you press **Stop** before Copilot replies, the change may still take effect. It's safe to send the command again to confirm.
- **MCP servers**: Copilot loads the servers from its own config. If one needs you to sign in, T3 Code shows a sign-in link.
- **Copilot in the terminal**: If you continue the same conversation in the Copilot CLI, close it there before you send another message in T3 Code.
- **Images**: Images Copilot generates appear in its reply.
- **Text generation**: Copilot can write thread titles, commit messages, and PR descriptions. Each one counts against your Copilot plan.

## Coming from the ACP Registry

A Copilot agent you added from the ACP Registry keeps working, along with its threads. **Add provider** now offers this dedicated provider instead. The two don't share threads, so start new threads on **GitHub Copilot** to switch.
