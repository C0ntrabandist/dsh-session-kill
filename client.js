window.__ModuleLoader__.load({
  id: '@local/session-delete',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useLayoutEffect, useRef, useSyncExternalStore } = React

    const NS = 'sessionDelete'
    const ICON_KEY = 'sessionDelete.trash'
    const CHANNEL = '/session-delete'
    const ENDPOINT = 'delete'

    const en = {
      'menu.delete': 'Delete session',
      'dialog.title': 'Delete session permanently?',
      'dialog.description': '“{title}” will be permanently deleted, including its conversation history, search entries, and cached data. This cannot be undone.',
      'dialog.cancel': 'Cancel',
      'dialog.confirm': 'Delete permanently',
      'dialog.pending': 'Deleting session…',
      'dialog.error': 'Could not delete the session: {message}',
      'dialog.untitled': 'Untitled session',
      'toast.deleted': 'Session deleted',
      'toast.deletedWithWarnings': 'Session deleted, but some related data could not be cleaned up. Check the Host log for details.',
      'toast.navigateFailed': 'The session was deleted, but a new session could not be opened',
    }

    const zh = {
      'menu.delete': '删除会话',
      'dialog.title': '永久删除会话？',
      'dialog.description': '“{title}”将被永久删除，包括对话历史、搜索索引和缓存数据。此操作无法撤销。',
      'dialog.cancel': '取消',
      'dialog.confirm': '永久删除',
      'dialog.pending': '正在删除会话…',
      'dialog.error': '无法删除会话：{message}',
      'dialog.untitled': '未命名会话',
      'toast.deleted': '会话已删除',
      'toast.deletedWithWarnings': '会话已删除，但部分相关数据未能清理。详情请查看 Host 日志。',
      'toast.navigateFailed': '会话已删除，但无法打开新会话',
    }

    const ru = {
      'menu.delete': 'Удалить сессию',
      'dialog.title': 'Удалить сессию навсегда?',
      'dialog.description': 'Сессия «{title}» будет удалена без возможности восстановления вместе с историей переписки, записями поиска и кешем.',
      'dialog.cancel': 'Отмена',
      'dialog.confirm': 'Удалить навсегда',
      'dialog.pending': 'Удаление сессии…',
      'dialog.error': 'Не удалось удалить сессию: {message}',
      'dialog.untitled': 'Сессия без названия',
      'toast.deleted': 'Сессия удалена',
      'toast.deletedWithWarnings': 'Сессия удалена, но некоторые связанные данные очистить не удалось. Подробности — в журнале Host.',
      'toast.navigateFailed': 'Сессия удалена, но не удалось открыть новую сессию',
    }

    const FOCUSABLE = 'button:not(:disabled), [href], input:not(:disabled), textarea:not(:disabled), select:not(:disabled), [tabindex="0"]'

    const CSS = `
.dsh-session-delete-root {
  position: fixed;
  inset: 0;
  z-index: 1000;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  pointer-events: auto;
  color: var(--dsw-alias-label-primary);
  font-family: inherit;
  font-size: 14px;
}
.dsh-session-delete-mask {
  position: absolute;
  inset: 0;
  background: color-mix(in srgb, var(--dsw-alias-state-idle-primary) 52%, transparent);
  backdrop-filter: blur(4px);
  animation: dsh-session-delete-fade 120ms ease-out;
}
.dsh-session-delete-dialog {
  position: relative;
  z-index: 1;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 20px;
  width: min(400px, 100%);
  max-height: 100%;
  padding: 0 0 24px;
  overflow: auto;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 16px;
  background: var(--dsw-alias-bg-overlay);
  box-shadow: 0 20px 60px color-mix(in srgb, var(--dsw-alias-label-primary) 18%, transparent);
  animation: dsh-session-delete-rise 140ms ease-out;
  outline: none;
}
.dsh-session-delete-dialog:focus { outline: none; }
.dsh-session-delete-content { display: flex; flex-direction: column; width: 100%; }
.dsh-session-delete-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
  padding: 22px 24px 12px;
}
.dsh-session-delete-title {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin: 0;
  color: var(--dsw-alias-label-primary);
  font-size: 16px;
  line-height: 24px;
  font-weight: 600;
  overflow-wrap: anywhere;
}
.dsh-session-delete-title-icon {
  flex: none;
  display: inline-flex;
  margin-top: 3px;
  color: var(--dsw-alias-state-error-primary);
}
.dsh-session-delete-close {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: none;
  border-radius: 7px;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  cursor: pointer;
}
.dsh-session-delete-close:hover:not(:disabled) {
  background: color-mix(in srgb, var(--dsw-alias-label-primary) 8%, transparent);
}
.dsh-session-delete-close:disabled { cursor: not-allowed; opacity: 0.4; }
.dsh-session-delete-description {
  margin: 0;
  padding: 0 24px;
  color: var(--dsw-alias-label-primary);
  font-size: 14px;
  line-height: 22px;
  font-weight: 400;
  overflow-wrap: anywhere;
}
.dsh-session-delete-status {
  padding: 12px 24px 0;
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  line-height: 18px;
}
.dsh-session-delete-error {
  margin: 12px 24px 0;
  padding: 10px 12px;
  border: 1px solid color-mix(in srgb, var(--dsw-alias-state-error-primary) 30%, transparent);
  border-radius: 8px;
  color: var(--dsw-alias-state-error-primary);
  font-size: 12px;
  line-height: 18px;
  overflow-wrap: anywhere;
}
.dsh-session-delete-footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  padding: 0 24px;
}
.dsh-session-delete-button {
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 36px;
  padding: 0 14px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 8px;
  background: transparent;
  color: var(--dsw-alias-label-primary);
  font-family: inherit;
  font-size: 14px;
  line-height: 22px;
  font-weight: 500;
  cursor: pointer;
}
.dsh-session-delete-button:hover:not(:disabled) {
  background: color-mix(in srgb, var(--dsw-alias-label-primary) 7%, transparent);
}
.dsh-session-delete-button:disabled { cursor: not-allowed; opacity: 0.4; }
.dsh-session-delete-button-danger:not(:disabled) {
  border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 40%, var(--dsw-alias-border-l1));
  color: var(--dsw-alias-state-error-primary);
}
.dsh-session-delete-button-danger:hover:not(:disabled) {
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 9%, transparent);
}
.dsh-session-delete-button:focus-visible,
.dsh-session-delete-close:focus-visible {
  outline: 2px solid var(--dsw-alias-brand-primary);
  outline-offset: 2px;
}
@keyframes dsh-session-delete-fade { from { opacity: 0; } to { opacity: 1; } }
@keyframes dsh-session-delete-rise { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: translateY(0); } }
@media (prefers-reduced-motion: reduce) {
  .dsh-session-delete-mask, .dsh-session-delete-dialog { animation: none; }
}
`

    function TrashIcon({ size = 16, className }) {
      return h('svg', {
        width: size, height: size, viewBox: '0 0 20 20', fill: 'none',
        stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round',
        className, 'aria-hidden': true, focusable: 'false', style: { display: 'block' },
      },
        h('path', { d: 'M3.75 5.25h12.5' }),
        h('path', { d: 'M8 5.25V4.1c0-.74.6-1.35 1.35-1.35h1.3c.75 0 1.35.6 1.35 1.35v1.15' }),
        h('path', { d: 'M5.1 5.25l.72 10.2c.06.81.73 1.45 1.55 1.45h5.26c.82 0 1.49-.64 1.55-1.45l.72-10.2' }),
        h('path', { d: 'M8.25 8.6v5' }),
        h('path', { d: 'M11.75 8.6v5' })
      )
    }

    function CloseIcon({ size = 14 }) {
      return h('svg', {
        width: size, height: size, viewBox: '0 0 14 14', fill: 'none',
        stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round',
        'aria-hidden': true, focusable: 'false', style: { display: 'block' },
      },
        h('path', { d: 'M3 3l8 8' }),
        h('path', { d: 'M11 3l-8 8' })
      )
    }

    function errorText(error) {
      return error instanceof Error ? error.message : String(error)
    }

    function apply(ctx) {
      let disposed = false
      let activeCall = null
      let state = { request: null, busy: false, error: null }
      const listeners = new Set()

      const getState = () => state
      const subscribe = (listener) => {
        listeners.add(listener)
        return () => { listeners.delete(listener) }
      }
      const emit = (patch) => {
        state = { ...state, ...patch }
        for (const listener of [...listeners]) listener()
      }
      const tNow = () => ctx.locale.bind(NS)
      const getLocaleSnapshot = () => ctx.locale.getSnapshot()
      const subscribeLocale = (listener) => ctx.locale.subscribe(listener)

      ctx.effect(() => ctx.locale.register(NS, { en, zh, ru }), 'session-delete: dictionaries')

      ctx.effect(() => () => {
        disposed = true
        activeCall?.abort()
        activeCall = null
        listeners.clear()
        state = { request: null, busy: false, error: null }
      }, 'session-delete: dialog state')

      function dismiss() {
        if (state.busy || state.request === null) return
        emit({ request: null, error: null })
      }

      function openNextSession(preferredWorkspaceId) {
        if (disposed) return
        try {
          const items = ctx.workspaces.list.getSnapshot().items
          const workspaceId = preferredWorkspaceId !== undefined && items.some(item => item.workspaceId === preferredWorkspaceId)
            ? preferredWorkspaceId
            : undefined
          ctx.uiWorkspace.startSession(workspaceId)
        } catch (error) {
          console.warn('session-delete: could not open a new session:', error)
          ctx.contextMenus.notify(tNow()('toast.navigateFailed'), false)
        }
      }

      async function confirm() {
        if (disposed || state.request === null || state.busy) return
        const request = state.request
        const call = new AbortController()
        activeCall = call
        emit({ busy: true, error: null })

        let response
        try {
          response = await ctx.connection.rpc.call(CHANNEL, ENDPOINT, { sessionId: request.sessionId }, call.signal)
        } catch (error) {
          if (disposed) return
          activeCall = null
          emit({ busy: false, error: tNow()('dialog.error', { message: errorText(error) }) })
          return
        }
        activeCall = null
        if (disposed) return

        if (response === null || typeof response !== 'object' || response.ok !== true) {
          const message = response?.error?.message || 'Unknown transport error'
          emit({ busy: false, error: tNow()('dialog.error', { message }) })
          return
        }

        const result = response.value !== null && typeof response.value === 'object' ? response.value : {}
        const warnings = Array.isArray(result.warnings) ? result.warnings : []
        emit({ request: null, busy: false, error: null })

        if (warnings.length > 0) {
          for (const warning of warnings) console.warn('session-delete:', warning)
          ctx.contextMenus.notify(tNow()('toast.deletedWithWarnings'), false)
        } else {
          ctx.contextMenus.notify(tNow()('toast.deleted'), true)
        }

        // The Host emits api-session/removed before replying; a refresh covers
        // any delayed or missed stream frame and keeps the sidebar authoritative.
        void ctx.sessions.refresh().catch((error) => { console.warn('session-delete: session list refresh failed:', error) })

        if (request.wasCurrent) {
          setTimeout(() => { openNextSession(request.workspaceId) }, 0)
        }
      }

      function requestDelete(target) {
        if (disposed || state.busy || state.request !== null) return
        const list = ctx.sessions.list.getSnapshot()
        const row = list.byId?.[target.sessionId]
        if (row === undefined) return
        const workspaces = ctx.workspaces.list.getSnapshot()
        const workspaceId = workspaces.items.find(item => item.sessionIds.includes(target.sessionId))?.workspaceId
        const wasCurrent = Object.values(list.byId).some(item => item.sessionId === target.sessionId
          && (item.retainedBy?.mainView ?? 0) > 0)
        emit({
          request: {
            sessionId: target.sessionId,
            displayTitle: typeof target.displayTitle === 'string' ? target.displayTitle : '',
            workspaceId,
            wasCurrent,
          },
          busy: false,
          error: null,
        })
      }

      function DeleteSessionDialog() {
        const snapshot = useSyncExternalStore(subscribe, getState, getState)
        useSyncExternalStore(subscribeLocale, getLocaleSnapshot, getLocaleSnapshot)
        const request = snapshot.request
        const busy = snapshot.busy
        const error = snapshot.error
        const dialogRef = useRef(null)
        const cancelRef = useRef(null)
        const restoreRef = useRef(null)
        const busyRef = useRef(busy)
        busyRef.current = busy

        useLayoutEffect(() => {
          const dialog = dialogRef.current
          if (request === null || dialog === null) return
          const ownerDocument = dialog.ownerDocument
          const view = ownerDocument.defaultView ?? window
          const previous = ownerDocument.activeElement
          restoreRef.current = previous instanceof HTMLElement ? previous : null
          if (!dialog.contains(ownerDocument.activeElement)) {
            ;(cancelRef.current ?? dialog).focus({ preventScroll: true })
          }

          const onKeyDown = (event) => {
            if (event.isComposing || event.ctrlKey || event.altKey || event.metaKey) return
            if (event.key === 'Escape' && !event.shiftKey) {
              event.preventDefault()
              event.stopPropagation()
              if (!event.repeat && !busyRef.current) dismiss()
              return
            }
            if (event.key !== 'Tab') return
            const items = [...dialog.querySelectorAll(FOCUSABLE)]
              .filter(item => !item.closest('[inert], [hidden]'))
            if (items.length === 0) {
              event.preventDefault()
              dialog.focus({ preventScroll: true })
              return
            }
            const first = items[0] ?? dialog
            const last = items.at(-1) ?? dialog
            const active = ownerDocument.activeElement
            if (active === dialog || !dialog.contains(active)
              || (event.shiftKey && active === first) || (!event.shiftKey && active === last)) {
              event.preventDefault()
              ;(event.shiftKey ? last : first).focus()
            }
          }

          // Window capture owns Escape before an exiting context menu's
          // document capture listener can consume it for its focus return.
          view.addEventListener('keydown', onKeyDown, true)
          return () => {
            view.removeEventListener('keydown', onKeyDown, true)
            const target = restoreRef.current
            const active = ownerDocument.activeElement
            if (target?.isConnected && !target.closest('[inert], [hidden]')
              && (active === ownerDocument.body || active === null || dialog.contains(active))) {
              target.focus({ preventScroll: true })
            }
          }
        }, [request])

        if (request === null) return null
        const t = tNow()
        const title = request.displayTitle.trim() === '' ? t('dialog.untitled') : request.displayTitle

        return h(React.Fragment, null,
          h('style', { key: 'style' }, CSS),
          h('div', { className: 'dsh-session-delete-root', role: 'presentation' },
            h('div', {
              className: 'dsh-session-delete-mask',
              'aria-hidden': true,
              onClick: () => { if (!busy) dismiss() },
            }),
            h('div', {
              ref: dialogRef,
              className: 'dsh-session-delete-dialog',
              role: 'dialog',
              'aria-modal': 'true',
              'aria-labelledby': 'session-delete-title',
              'aria-describedby': 'session-delete-description',
              tabIndex: -1,
            },
              h('div', { className: 'dsh-session-delete-content' },
                h('div', { className: 'dsh-session-delete-header' },
                  h('h2', { className: 'dsh-session-delete-title', id: 'session-delete-title' },
                    h('span', { className: 'dsh-session-delete-title-icon' }, h(TrashIcon, { size: 18 })),
                    h('span', null, t('dialog.title'))
                  ),
                  h('button', {
                    type: 'button',
                    className: 'dsh-session-delete-close',
                    'aria-label': t('dialog.cancel'),
                    title: t('dialog.cancel'),
                    disabled: busy,
                    onClick: dismiss,
                  }, h(CloseIcon, { size: 14 }))
                ),
                h('p', { className: 'dsh-session-delete-description', id: 'session-delete-description' },
                  t('dialog.description', { title })
                ),
                error !== null && h('div', { className: 'dsh-session-delete-error', role: 'alert' }, error),
                busy && h('div', { className: 'dsh-session-delete-status', role: 'status' }, t('dialog.pending'))
              ),
              h('div', { className: 'dsh-session-delete-footer' },
                h('button', {
                  ref: cancelRef,
                  type: 'button',
                  className: 'dsh-session-delete-button',
                  disabled: busy,
                  onClick: dismiss,
                }, t('dialog.cancel')),
                h('button', {
                  type: 'button',
                  className: 'dsh-session-delete-button dsh-session-delete-button-danger',
                  disabled: busy,
                  onClick: confirm,
                }, t('dialog.confirm'))
              )
            )
          )
        )
      }

      ctx.slots.inject('contextMenu.icon', () => ctx.slots.register({
        name: 'contextMenu.icon',
        key: ICON_KEY,
      }, TrashIcon))

      ctx.slots.inject('shell.overlay', () => ctx.slots.register({
        name: 'shell.overlay',
        id: 'session-delete.dialog',
        order: 1000,
      }, DeleteSessionDialog))

      ctx.effect(() => ctx.contextMenus.register({
        id: 'session.deletePermanently',
        target: 'session',
        order: 650,
        observe: () => [ctx.locale, ctx.sessions.list],
        resolve: (target) => {
          const row = ctx.sessions.list.getSnapshot().byId?.[target.sessionId]
          if (row === undefined) return []
          return [{
            id: 'deletePermanently',
            label: tNow()('menu.delete'),
            icon: { key: ICON_KEY },
            danger: true,
            separatorBefore: true,
            afterContent: true,
            run: () => { requestDelete(target) },
          }]
        },
      }), 'session-delete: session menu action')
    }

    return {
      inject: ['slots', 'locale', 'contextMenus', 'connection', 'sessions', 'uiWorkspace', 'workspaces'],
      apply,
    }
  },
})
