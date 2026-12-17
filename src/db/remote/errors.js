export class RemoteError extends Error {
  constructor(kind, code, message) {
    super(message || code || kind)
    this.name = 'RemoteError'
    this.kind = kind
    this.code = String(code || kind)
  }
}

export function remoteError(error, status = error?.status) {
  if (error instanceof RemoteError) return error
  const code = String(error?.code || status || '')
  const message = error?.message || 'Request failed'
  if (status === 429 || status >= 500) return new RemoteError('server', code, message)
  // 401 means the request carried no valid login. It is never a verdict on the data itself.
  if (status === 401) return new RemoteError('auth', code, message)
  if (code === '42501' || /^2[23]/.test(code)) return new RemoteError('rejected', code, message)
  if (['invalid_credentials', 'user_banned', 'refresh_token_not_found', 'refresh_token_already_used', 'session_not_found', 'session_expired'].includes(code)) return new RemoteError('auth', code, message)
  if (status >= 400 && status < 500) return new RemoteError('rejected', code, message)
  if (error instanceof TypeError || /fetch|network|offline/i.test(message)) return new RemoteError('network', code || 'network', message)
  return new RemoteError('server', code, message)
}
