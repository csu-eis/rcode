import { AcpRegistryOperationError } from "@t3tools/contracts/acpRegistry";
import type {
  NativeDaemonSession,
  NativeDaemonSessionMessage,
  NativeDaemonSessions,
} from "@t3tools/provider-core/server/driver";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";

import {
  CopilotSdk,
  copilotCall,
  type CopilotClientHandle,
  type CopilotClientInput,
} from "./sdk.ts";

type Metadata = NonNullable<Awaited<ReturnType<CopilotClientHandle["getSessionMetadata"]>>>;

function toSession(session: Metadata): NativeDaemonSession | null {
  const cwd = session.context?.workingDirectory;
  if (!cwd || session.isRemote) return null;
  return {
    sessionId: session.sessionId,
    cwd,
    title: session.summary?.trim().slice(0, 1024) || null,
    updatedAt: Number.isFinite(session.modifiedTime.getTime())
      ? session.modifiedTime.toISOString()
      : null,
    additionalDirectories: [],
  };
}

export const makeCopilotDaemonSessions = Effect.fn("CopilotDaemonSessions.make")(function* (
  input: Pick<CopilotClientInput, "binaryPath"> & {
    daemon: NonNullable<CopilotClientInput["daemon"]>;
  },
) {
  const sdk = yield* CopilotSdk;
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
  const run = <A>(
    cwd: string,
    operation: "list" | "read",
    request: (client: CopilotClientHandle) => Promise<A>,
  ) =>
    sdk.open({ ...input, cwd, environment: {} }).pipe(
      Effect.flatMap((client) => copilotCall(`nativeSessions.${operation}`, () => request(client))),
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
                ? "Could not list sessions in the Copilot daemon."
                : "Could not read this session in the Copilot daemon.",
            cause,
          }),
      ),
    );
  return {
    list: ({ root, cwds, cursor }) =>
      run(root, "list", async (client) => {
        const offset = cursor === undefined ? 0 : Number(cursor);
        if (!Number.isSafeInteger(offset) || offset < 0 || offset.toString() !== (cursor ?? "0")) {
          throw new Error("Invalid native session cursor.");
        }
        const directories = new Set(cwds.map((cwd) => path.normalize(cwd)));
        const sessions = (await client.listSessions()).flatMap((metadata) => {
          const session = toSession(metadata);
          return session && directories.has(path.normalize(session.cwd)) ? [session] : [];
        });
        const pageSize = 50;
        const end = offset + pageSize;
        return {
          sessions: sessions.slice(offset, end),
          nextCursor: end < sessions.length ? String(end) : null,
        };
      }),
    get: (sessionId) =>
      run("/", "read", async (client) => {
        const session = await client.getSessionMetadata(sessionId);
        return session?.sessionId === sessionId ? toSession(session) : null;
      }),
    readHistory: (sessionId) =>
      run("/", "read", async (client) => {
        const messages: NativeDaemonSessionMessage[][] = [];
        let cursor: string | undefined;
        // Each persisted page is bounded by the runtime. Keep a recent window, never binary data.
        for (let page = 0; page < 5; page++) {
          const result = await client.readPersistedEvents({
            sessionId,
            ...(cursor === undefined ? {} : { cursor }),
            direction: "backward",
            max: 200,
            binaryReferences: "keep",
          });
          if (result.cursorStatus !== "ok") throw new Error("The session history changed.");
          messages.unshift(
            result.events.flatMap((event): NativeDaemonSessionMessage[] => {
              if (
                event.agentId !== undefined ||
                (event.type !== "user.message" && event.type !== "assistant.message") ||
                !Number.isFinite(Date.parse(event.timestamp))
              )
                return [];
              return [
                {
                  role: event.type === "user.message" ? "user" : "assistant",
                  text: event.data.content,
                  createdAt: event.timestamp,
                },
              ];
            }),
          );
          if (!result.hasMore) break;
          cursor = result.cursor;
        }
        return messages.flat();
      }),
  } satisfies NativeDaemonSessions;
});
