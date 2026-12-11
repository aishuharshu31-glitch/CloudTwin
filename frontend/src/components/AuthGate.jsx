import React, { useEffect, useState } from 'react';
import {
  beginCognitoLogin,
  beginCognitoLogout,
  clearCognitoSession,
  completeCognitoCallback,
  getCognitoConfig,
  hasAccessToken,
} from '../services/auth';

export default function AuthGate({ children }) {
  const [configError, setConfigError] = useState('');
  const [configured, setConfigured] = useState(false);
  const [ready, setReady] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    try {
      const config = getCognitoConfig();
      setConfigured(Boolean(config));
      setConfigError('');
      if (!config) {
        setReady(true);
        return undefined;
      }
    } catch (cause) {
      setConfigError(cause instanceof Error ? cause.message : 'Cognito configuration is invalid.');
      setConfigured(true);
      setReady(true);
      return undefined;
    }

    const handleUnauthorized = () => {
      clearCognitoSession();
      setAuthenticated(false);
      setError('Your session expired or was rejected. Sign in again.');
    };
    window.addEventListener('cloudtwin:auth-required', handleUnauthorized);
    completeCognitoCallback()
      .catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : 'Sign-in failed.'); })
      .finally(() => {
        if (active) {
          setAuthenticated(hasAccessToken());
          setReady(true);
        }
      });
    return () => {
      active = false;
      window.removeEventListener('cloudtwin:auth-required', handleUnauthorized);
    };
  }, []);

  const login = async () => {
    setBusy(true);
    setError('');
    try { await beginCognitoLogin(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not start sign-in.'); setBusy(false); }
  };

  if (!ready) return <main className="auth-gate"><div className="auth-card"><p>Checking sign-in…</p></div></main>;
  if (!configured) return children;
  if (authenticated) {
    return <>
      <button className="auth-session-control" type="button" onClick={beginCognitoLogout}>Sign out</button>
      {children}
    </>;
  }
  return <main className="auth-gate">
    <section className="auth-card" aria-labelledby="auth-title">
      <div className="auth-mark">CT</div>
      <p className="auth-eyebrow">SECURE WORKSPACE</p>
      <h1 id="auth-title">Sign in to CloudTwin</h1>
      <p className="auth-copy">Continue through the configured Cognito sign-in page. Your session token stays in memory in this tab.</p>
      {(configError || error) && <div className="auth-error" role="alert">{configError || error}</div>}
      <button className="auth-primary" type="button" onClick={login} disabled={busy || Boolean(configError)}>
        {busy ? 'Opening sign-in…' : 'Continue to sign in'}
      </button>
      <p className="auth-footnote">CloudTwin never asks for AWS credentials or stores your password.</p>
    </section>
  </main>;
}
