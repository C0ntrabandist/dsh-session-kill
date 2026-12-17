/**
 * Host half of the Session Delete bundle.
 *
 * DeepSeek Harness 0.3.0-rc.4 intentionally ships no destructive Session
 * lifecycle: logs, projection checkpoints and search rows accumulate. This
 * plugin owns the missing lifecycle for the bundled JSONL persistence
 * backend. It stops a live Agent through the lifecycle effect that created it,
 * deletes that Session's own log directory, then removes the derived cache,
 * search-index rows, Workspace accounting, and schedules aimed at the Session.
 */
import { promises as fs } from 'node:fs'
import path from 'node:path'

const CHANNEL = '/session-delete'
const ENDPOINT = 'delete'
const EFFECT_META = Symbol.for('cordis.effect')
const CLEANUP_QUERY = 'dsh-session-delete-cleanup-probe-6c56bcdb'

export const inject = ['connection', 'sessions', 'agents', 'sessionPersistence', 'workspaceRegistry']

class DeleteError extends Error {
  /** @param {string} code @param {string} message @param {unknown} [cause] */
  constructor(code, message, cause) {
    super(message, cause === undefined ? undefined : { cause })
    this.name = 'SessionDeleteError'
    this.code = code
  }
}

/** @param {unknown} error */
function errorText(error) {
  return error instanceof Error ? error.message : String(error)
}

/** @param {string} id */
function isSafeSessionId(id) {
  return typeof id === 'string' && id.length > 0 && id.length <= 256 && /^[A-Za-z0-9._:-]+$/.test(id)
}

/** @param {unknown} payload */
function sessionIdFrom(payload) {
  if (payload === null || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new DeleteError('session-delete/invalid-request', 'The delete request must be a JSON object.')
  }
  const id = /** @type {{ sessionId?: unknown }} */ (payload).sessionId
  if (!isSafeSessionId(id)) {
    throw new DeleteError('session-delete/invalid-request', 'The request does not name a valid session.')
  }
  return id
}

export function apply(ctx) {
  /** @type {Map<string, Promise<object>>} */
  const jobs = new Map()
  let disposed = false

  ctx.effect(() => () => {
    disposed = true
  }, 'session-delete: request state')

  function warn(message, error) {
    const text = `session-delete: ${message}: ${errorText(error)}`
    if (typeof ctx.logger?.warn === 'function') ctx.logger.warn(text)
    else console.warn(text)
  }

  async function stat(sessionId) {
    try {
      return await ctx.sessionPersistence.stat(sessionId)
    } catch (error) {
      throw new DeleteError('session-delete/storage-unavailable', `Could not read session storage: ${errorText(error)}`, error)
    }
  }

  /**
   * Find the lifecycle effect registered for exactly this Agent by the Agent
   * Loop factory. The factory keeps the AgentHandle capability private; the
   * labeled effect is the same teardown the handle would invoke, without
   * stopping unrelated sessions owned by the same fiber.
   */
  function lifecycleEffectFor(sessionId) {
    const label = `agentLoop.lifecycle(${sessionId})`
    for (const runtime of ctx.registry.values()) {
      const fibers = runtime?.fibers
      if (fibers === undefined || fibers === null) continue
      for (const fiber of fibers) {
        const disposables = fiber?._disposables
        if (disposables === undefined || disposables === null) continue
        for (const disposer of disposables) {
          const meta = disposer?.[EFFECT_META]
          if (meta?.label === label) return disposer
        }
      }
    }
    return undefined
  }

  /**
   * Stop exactly one live Agent. The effect cleanup drains the active turn,
   * unwinds its scoped registrations, closes the write handle, then detaches
   * the Agent and Session from their live registries.
   */
  async function disposeLiveAgent(sessionId) {
    const agent = ctx.agents.get(sessionId)
    if (agent === undefined) {
      if (ctx.sessions.get(sessionId) !== undefined) {
        throw new DeleteError('session-delete/live-session', 'This session is active but is not owned by a removable Agent, so it cannot be stopped safely.')
      }
      return false
    }

    const disposer = lifecycleEffectFor(sessionId)
    if (disposer === undefined) {
      throw new DeleteError('session-delete/live-agent', 'This session is still active and its lifecycle could not be found. Reload DeepSeek Harness and try again.')
    }

    try {
      await disposer()
    } catch (error) {
      throw new DeleteError('session-delete/live-agent', `Could not stop the running session: ${errorText(error)}`, error)
    }

    if (ctx.agents.get(sessionId) !== undefined || ctx.sessions.get(sessionId) !== undefined) {
      throw new DeleteError('session-delete/live-agent', 'This session is still active after the stop request, so its files were not deleted.')
    }
    return true
  }

  /**
   * A schedule aimed at this Session (including a reserved new_once target)
   * would wake or recreate it after deletion. Remove those tasks before the
   * log; a failure aborts the delete while the Session is still intact.
   */
  async function removeTargetSchedules(sessionId) {
    const schedule = ctx.get('schedule')
    if (schedule === undefined || typeof schedule.catalog !== 'function') return 0
    let tasks
    try {
      tasks = await schedule.catalog()
    } catch (error) {
      throw new DeleteError('session-delete/schedule-failed', `Could not inspect schedules for this session: ${errorText(error)}`, error)
    }
    let removed = 0
    for (const task of tasks ?? []) {
      const target = task?.target
      if (target === undefined || target === null || target.sessionId !== sessionId) continue
      if (target.kind !== 'session' && target.kind !== 'new_once') continue
      let result
      try {
        result = await schedule.edit({ id: task.id, action: 'delete' })
      } catch (error) {
        throw new DeleteError('session-delete/schedule-failed', `Could not remove a scheduled task aimed at this session: ${errorText(error)}`, error)
      }
      if (result !== null && typeof result === 'object' && result.deleted === false && result.code !== 'schedule_not_found') {
        throw new DeleteError('session-delete/schedule-failed', `Could not remove scheduled task \"${task.id}\" (${String(result.code ?? 'delete was not confirmed')}).`)
      }
      if (result?.deleted === true) removed += 1
    }
    return removed
  }

  /**
   * Let the projection cache drain its final live write before disposal. Its
   * session/disposed listener performs the same write asynchronously; the
   * post-disposal checkpoint below joins that queue before deleting the row.
   */
  async function checkpointBeforeStop(session) {
    const cache = ctx.get('sessionProjectionCache')
    if (cache === undefined || typeof cache.write !== 'function') return
    try {
      await cache.write(session)
    } catch (error) {
      // The row is derived data and is deleted below regardless.
      warn('pre-delete projection cache checkpoint failed', error)
    }
  }

  /** Remove the projection checkpoint through the live storage domain write chain. */
  async function deleteProjectionCheckpoint(sessionId, previousSession) {
    const cache = ctx.get('sessionProjectionCache')
    const domains = ctx.get('storageDomain')
    const domain = domains !== undefined && typeof domains.get === 'function'
      ? domains.get('session_projcache')
      : undefined
    const table = domain !== undefined && typeof domain.table === 'function'
      ? domain.table('sessions')
      : undefined
    if (table === undefined) return false

    // After detachment cache.write() queues after every earlier checkpoint
    // write and after the session/disposed listener's final write. Awaiting it
    // therefore gives table.delete() a last-writer ordering.
    if (previousSession !== undefined && cache !== undefined && typeof cache.write === 'function') {
      try {
        await cache.write(previousSession)
      } catch (error) {
        warn('post-delete projection cache checkpoint join failed', error)
      }
    }
    const deleted = await table.delete(sessionId)
    if (table.get(sessionId) !== undefined) {
      await table.delete(sessionId)
      if (table.get(sessionId) !== undefined) {
        throw new Error('the projection checkpoint is still present after deletion')
      }
    }
    return deleted
  }

  async function cleanupWorkspace(sessionId, warnings) {
    const registry = ctx.workspaceRegistry
    const attempt = async (label, operation) => {
      try {
        await operation()
      } catch (error) {
        warnings.push(`${label}: ${errorText(error)}`)
        warn(label, error)
      }
    }

    for (const workspace of registry.list()) {
      if (!workspace.sessionIds.includes(sessionId)) continue
      await attempt(`could not detach the session from workspace \"${workspace.id}\"`, () => workspace.detachSession(sessionId))
    }
    if (registry.pinnedSessionIds.includes(sessionId)) {
      await attempt('could not remove the session pin', () => registry.unpinSession(sessionId))
    }
    if (registry.archivedSessionIds.includes(sessionId)) {
      await attempt('could not remove the session from the archive', () => registry.unarchiveSession(sessionId))
    }
  }

  /**
   * Full-text index rows are derived from the live/persisted corpus. A search
   * reconciles its stored corpus under the backend's serialized write chain
   * and removes rows for both the disposed live copy and the deleted log.
   */
  async function pruneSearchIndex(warnings) {
    const query = ctx.get('sessionQuery')
    if (query === undefined || typeof query.searchSessions !== 'function') return
    try {
      await query.searchSessions({ query: CLEANUP_QUERY, limit: 1 })
    } catch (error) {
      if (error?.code === 'SESSION_QUERY_SEARCH_DISABLED') return
      warnings.push(`could not update the search index: ${errorText(error)}`)
      warn('could not reconcile the search index after deletion', error)
    }
  }

  async function runDelete(sessionId) {
    const liveBefore = ctx.sessions.get(sessionId)
    const initialSnapshot = await stat(sessionId)
    if (disposed) throw new DeleteError('session-delete/unavailable', 'The session deletion plugin is shutting down.')

    // A truly absent id stays an idempotent no-op.
    if (liveBefore === undefined && initialSnapshot === undefined) {
      return { sessionId, alreadyAbsent: true, deleted: false, hadLiveAgent: false, removedSchedules: 0, warnings: [] }
    }

    const removedSchedules = await removeTargetSchedules(sessionId)

    if (liveBefore !== undefined) await checkpointBeforeStop(liveBefore)
    const hadLiveAgent = await disposeLiveAgent(sessionId)

    // Read after close so a pending, never-materialized log is not mistaken
    // for a missing file; the pre-close snapshot also has the path if needed.
    let snapshot = await stat(sessionId)
    let deletedLog = false
    if (snapshot === undefined && initialSnapshot !== undefined && ctx.agents.get(sessionId) === undefined) {
      // A concurrent remover may already have removed the log. Treat it as
      // deleted; every remaining cleanup below is idempotent.
      snapshot = undefined
    }
    if (snapshot !== undefined) {
      const location = snapshot.location ?? initialSnapshot?.location
      if (location === undefined) {
        throw new DeleteError('session-delete/unsupported-storage', 'The stored session has no removable JSONL location; no files were deleted.')
      }
      if (location.kind !== 'jsonl') {
        throw new DeleteError('session-delete/unsupported-storage', `This version can only delete sessions stored by the bundled JSONL persistence backend (found \"${String(location.kind)}\"). No files were deleted.`)
      }
      const sessionDirectory = path.dirname(location.path)
      if (path.dirname(sessionDirectory) === sessionDirectory) {
        throw new DeleteError('session-delete/storage-unavailable', 'Refusing to delete an unexpected session storage path.')
      }
      try {
        await fs.rm(sessionDirectory, { recursive: true, force: true, maxRetries: 6, retryDelay: 100 })
      } catch (error) {
        throw new DeleteError('session-delete/storage-unavailable', `Could not delete the session files: ${errorText(error)}`, error)
      }
      const stillThere = await stat(sessionId)
      if (stillThere !== undefined) {
        throw new DeleteError('session-delete/storage-unavailable', 'The session log is still present after deletion.')
      }
      deletedLog = true
    }

    /** @type {string[]} */
    const warnings = []
    await cleanupWorkspace(sessionId, warnings)

    try {
      await deleteProjectionCheckpoint(sessionId, liveBefore)
    } catch (error) {
      warnings.push(`could not remove the projection cache record: ${errorText(error)}`)
      warn('could not remove the projection cache record', error)
    }
    await pruneSearchIndex(warnings)

    return {
      sessionId,
      alreadyAbsent: false,
      deleted: true,
      deletedLog,
      hadLiveAgent,
      removedSchedules,
      warnings,
    }
  }

  function deleteSession(sessionId) {
    const pending = jobs.get(sessionId)
    if (pending !== undefined) return pending
    const job = runDelete(sessionId).finally(() => {
      if (jobs.get(sessionId) === job) jobs.delete(sessionId)
    })
    jobs.set(sessionId, job)
    return job
  }

  // The operation is owned here once; the RPC below, any future Host caller,
  // and diagnostics use this same implementation.
  ctx.provide('sessionDelete', Object.freeze({
    deleteSession(sessionId) {
      return Promise.resolve().then(() => {
        if (!isSafeSessionId(sessionId)) {
          throw new DeleteError('session-delete/invalid-request', 'The request does not name a valid session.')
        }
        return deleteSession(sessionId)
      })
    },
  }))

  async function handle(endpoint, payload, _signal, peer) {
    if (peer?.principal?.kind !== 'owner') {
      return { ok: false, error: { code: 'session-delete/forbidden', message: 'Only the Harness owner can delete sessions.', details: {} } }
    }
    if (endpoint !== ENDPOINT) {
      return { ok: false, error: { code: 'session-delete/not-found', message: `Unknown session-delete endpoint \"${endpoint}\".`, details: {} } }
    }
    let sessionId
    try {
      sessionId = sessionIdFrom(payload)
      const value = await deleteSession(sessionId)
      return { ok: true, value }
    } catch (error) {
      const code = typeof error?.code === 'string' && error.code.startsWith('session-delete/')
        ? error.code
        : 'session-delete/failed'
      const message = errorText(error)
      if (typeof ctx.logger?.warn === 'function') ctx.logger.warn(`session-delete: failed for \"${sessionId ?? 'invalid request'}\": ${message}`)
      return { ok: false, error: { code, message, details: sessionId === undefined ? {} : { sessionId } } }
    }
  }

  ctx.effect(() => ctx.connection.rpc.handle(CHANNEL, handle), 'session-delete: delete RPC')
}
