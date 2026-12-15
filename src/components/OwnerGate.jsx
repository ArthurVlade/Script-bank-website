import React, { useState } from 'react';
import { Lock, Eye, EyeOff, ArrowRight, ShieldAlert, KeyRound } from 'lucide-react';
import { loginOwner } from '../api';

export default function OwnerGate({ configured = true, onAuthenticated }) {
  const [passcode, setPasscode] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!passcode.trim() || submitting) return;
    setSubmitting(true);
    setError('');
    try {
      const res = await loginOwner(passcode);
      if (res.ok && res.data?.authenticated) {
        setPasscode('');
        onAuthenticated(res.data);
      } else {
        setError(res.data?.message || 'Incorrect studio passcode.');
      }
    } catch {
      setError('Could not reach authentication service.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      style={{
        minHeight: 'calc(100vh - 68px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '32px 16px 64px',
      }}
    >
      <div
        className="sh-card"
        style={{
          width: '100%',
          maxWidth: 460,
          padding: '34px 30px',
          display: 'flex',
          flexDirection: 'column',
          gap: 20,
          boxShadow: '0 22px 54px rgba(20, 36, 62, 0.08)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: 12,
              background: 'var(--bg-lilac-soft)',
              color: 'var(--bg-wine)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <Lock size={20} />
          </div>
          <div>
            <div
              style={{
                fontSize: 11.5,
                fontWeight: 700,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
                color: 'var(--text-secondary)',
              }}
            >
              Private Script Studio
            </div>
            <h1 className="sh-heading-sm" style={{ fontSize: 22, margin: '2px 0 0' }}>
              Protected Script Bank
            </h1>
          </div>
        </div>

        <p style={{ margin: 0, fontSize: 14.5, lineHeight: 1.6, color: 'var(--text-secondary)' }}>
          All script banks and manuscripts on this studio are private. If you were sent a direct{' '}
          <code>/s/...</code> script link, open that exact link to view your assigned script. Studio owners can sign in below.
        </p>

        {!configured && (
          <div
            style={{
              padding: '12px 14px',
              borderRadius: 10,
              background: 'rgba(139, 30, 36, 0.08)',
              border: '1px solid rgba(139, 30, 36, 0.25)',
              display: 'flex',
              alignItems: 'flex-start',
              gap: 10,
              fontSize: 13,
              lineHeight: 1.5,
              color: 'var(--text-primary)',
            }}
          >
            <ShieldAlert size={16} style={{ color: 'var(--bg-wine)', flexShrink: 0, marginTop: 2 }} />
            <div>
              <strong>Owner setup needed:</strong> Add <code>ADMIN_PASSCODE</code> in Vercel Project
              Settings &rarr; Environment Variables and redeploy to unlock sign-in.
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-secondary)' }}>
              Owner Passcode
            </span>
            <div style={{ position: 'relative' }}>
              <KeyRound
                size={15}
                style={{
                  position: 'absolute',
                  left: 12,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--text-muted)',
                }}
              />
              <input
                type={showPass ? 'text' : 'password'}
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="Enter studio passcode..."
                autoComplete="current-password"
                autoFocus
                style={{
                  width: '100%',
                  height: 44,
                  padding: '0 42px 0 36px',
                  borderRadius: 10,
                  border: '1px solid var(--border-strong)',
                  background: 'var(--bg-canvas)',
                  color: 'var(--text-primary)',
                  fontSize: 15,
                  fontFamily: 'inherit',
                  boxSizing: 'border-box',
                }}
              />
              <button
                type="button"
                aria-label={showPass ? 'Hide passcode' : 'Show passcode'}
                onClick={() => setShowPass((v) => !v)}
                style={{
                  position: 'absolute',
                  right: 8,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'none',
                  border: 'none',
                  padding: 6,
                  cursor: 'pointer',
                  color: 'var(--text-secondary)',
                }}
              >
                {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </label>

          {error && (
            <div
              role="alert"
              style={{
                padding: '9px 12px',
                borderRadius: 8,
                background: 'rgba(139, 30, 36, 0.1)',
                color: 'var(--bg-wine)',
                fontSize: 13,
                fontWeight: 550,
              }}
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            className="sh-btn-wine"
            disabled={submitting || !passcode.trim()}
            style={{ width: '100%', height: 44, justifyContent: 'center' }}
          >
            <span>{submitting ? 'Unlocking...' : 'Unlock Studio'}</span>
            <ArrowRight size={16} />
          </button>
        </form>
      </div>
    </section>
  );
}
