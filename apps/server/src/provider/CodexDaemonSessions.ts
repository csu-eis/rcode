import { AcpRegistryOperationError } from "@t3tools/contracts/acpRegistry";
import type {
  NativeDaemonSession,
  NativeDaemonSessionMessage,
  NativeDaemonSessions,
} from "@t3tools/provider-core/server/driver";
import type * as CodexSchema from "effect-codex-app-server/schema";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";

import { withCodexAppServerClient } from "./CodexProvider.ts";

const toSession = (thread: CodexSchema.V2Thread): NativeDaemonSession => ({
  sessionId: thread.id,
  cwd: thread.cwd,
  title: (thread.name?.trim() || thread.preview.trim()).slice(0, 1024) || null,
  additionalDirectories: [],
  updatedAt: DateTime.formatIso(DateTime.makeUnsafe(thread.updatedAt * 1000)),
  ...(thread.model ? { model: thread.model } : {}),
});

export const makeCodexDaemonSessions = Effect.fn("CodexDaemonSessions.make")(function* (
  daemonSocketPath: string,
) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
  type Client = Effect.Success<ReturnType<typeof withCodexAppServerClient>>["client"];
  const run = <A, E>(
    operation: "list" | "read",
    request: (client: Client) => Effect.Effect<A, E>,
  ) =>
    withCodexAppServerClient({ binaryPath: "codex", daemonSocketPath, cwd: "/" }).pipe(
      Effect.flatMap(({ client }) => request(client)),
      Effect.scoped,
      Effect.timeout("15 seconds"),
      Effect.provideService(FileSystem.FileSystem, fs),
      Effect.provideService(Path.Path, path),
      Effect.provideService(ChildProcessSpawner.ChildProcessSpawner, spawner),
      Effect.mapError(
        (cause) =>
          new AcpRegistryOperationError({
            reason: operation === "list" ? "session_list_failed" : "session_import_failed",
            message:
              operation === "list"
                ? "Could not list sessions in the Codex daemon."
                : "Could not read this session in the Codex daemon.",
            cause,
          }),
      ),
    );
  return {
    list: ({ cwds, cursor }) =>
      run("list", (client) =>
        client
          .request("thread/list", {
            cwd: cwds,
            limit: 50,
            sourceKinds: ["cli", "vscode", "exec", "appServer", "unknown"],
            ...(cursor === undefined ? {} : { cursor }),
          })
          .pipe(
            Effect.map(({ data, nextCursor }) => ({
              sessions: data.filter((thread) => !thread.ephemeral).map(toSession),
              nextCursor: nextCursor ?? null,
            })),
          ),
      ),
    get: (sessionId) =>
      run("read", (client) =>
        client
          .request("thread/read", { threadId: sessionId, includeTurns: false })
          .pipe(Effect.map(({ thread }) => (thread.ephemeral ? null : toSession(thread)))),
      ),
    readHistory: (sessionId) =>
      run("read", (client) =>
        client.request("thread/read", { threadId: sessionId, includeTurns: true }).pipe(
          Effect.map(({ thread }) =>
            thread.turns.flatMap((turn) => {
              if (turn.status === "inProgress") return [];
              const createdAt = DateTime.formatIso(
                DateTime.makeUnsafe((turn.startedAt ?? thread.createdAt) * 1000),
              );
              return turn.items.flatMap((item): ReadonlyArray<NativeDaemonSessionMessage> => {
                if (item.type === "agentMessage") {
                  return [{ role: "assistant", text: item.text, createdAt }];
                }
                if (item.type !== "userMessage") return [];
                const text = item.content
                  .flatMap((content) => (content.type === "text" ? [content.text] : []))
                  .join("\n");
                return [{ role: "user", text, createdAt }];
              });
            }),
          ),
        ),
      ),
  } satisfies NativeDaemonSessions;
});
