import React, { useEffect, useState } from 'react';
import { Lock, AlertTriangle, FolderOpen, KeyRound, ArrowRight } from 'lucide-react';
import { fetchSharedPass, unlockSharedPassWithPin } from '../api';
import { resolveScriptInProject } from '../lib/router';
import ProjectWorkspace from './ProjectWorkspace';

export default function GuestShareView({
  shareToken,
  initialScriptKey = null,
  initialBlockId = null,
  initialStyleOverride = null,
  onMetaChange,
}) {
  const [loading, setLoading] = useState(true);
  const [errorState, setErrorState] = useState(null); // { type, message }
  const [pinChallenge, setPinChallenge] = useState(null); // { label }
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [submittingPin, setSubmittingPin] = useState(false);

  const [shareData, setShareData] = useState(null); // { pass, project, projects }
  const [activeBankId, setActiveBankId] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setErrorState(null);
    setPinChallenge(null);
    setShareData(null);

    fetchSharedPass(shareToken).then((res) => {
      if (cancelled) return;
      setLoading(false);
      if (res.ok && res.data?.project) {
        setShareData(res.data);
        setActiveBankId(res.data.project.id);
        onMetaChange?.({
          label: res.data.pass?.label,
          projectName: res.data.project.name,
        });
        return;
      }
      if (res.status === 401 && res.data?.pinRequired) {
        setPinChallenge({ label: res.data.label || 'Shared Viewer' });
        return;
      }
      setErrorState({
        type: res.data?.error || 'invalid',
        message:
          res.data?.message ||
          'This script link is invalid, expired, or has been revoked by the owner.',
      });
    });

    return () => {
      cancelled = true;
    };
  }, [shareToken]);

  const handlePinSubmit = async (e) => {
    e.preventDefault();
    if (!pinInput.trim() || submittingPin) return;
    setSubmittingPin(true);
    setPinError('');
    try {
      const res = await unlockSharedPassWithPin(shareToken, pinInput);
      if (res.ok && res.data?.project) {
        setPinChallenge(null);
        setShareData(res.data);
        setActiveBankId(res.data.project.id);
        onMetaChange?.({
          label: res.data.pass?.label,
          projectName: res.data.project.name,
        });
      } else {
        setPinError(res.data?.message || 'Incorrect PIN.');
      }
    } finally {
      setSubmittingPin(false);
    }
  };

  if (loading) {
    return (
      <div style={{ padding: 80, textAlign: 'center', color: 'var(--text-secondary)' }}>
        Verifying script access link...
      </div>
    );
  }

  if (pinChallenge) {
    return (
      <section
        style={{
          minHeight: 'calc(100vh - 68px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '32px 16px',
        }}
      >
        <div className="sh-card" style={{ maxWidth: 420, width: '100%', padding: 28 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: 10,
                background: 'var(--bg-lilac-soft)',
                color: 'var(--bg-wine)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Lock size={18} />
            </div>
            <div>
              <div className="sh-caption" style={{ textTransform: 'uppercase', fontWeight: 700 }}>
                PIN Protected Link
              </div>
              <h1 className="sh-heading-sm" style={{ fontSize: 19, margin: 0 }}>
                Shared with {pinChallenge.label}
              </h1>
            </div>
          </div>

          <p style={{ fontSize: 14, color: 'var(--text-secondary)', lineHeight: 1.55, margin: '0 0 16px' }}>
            Enter the PIN code provided by the studio owner to view this script.
          </p>

          <form onSubmit={handlePinSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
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
                type="password"
                autoFocus
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="Enter PIN code..."
                style={{
                  width: '100%',
                  height: 42,
                  padding: '0 12px 0 36px',
                  borderRadius: 10,
                  border: '1px solid var(--border-strong)',
                  background: 'var(--bg-canvas)',
                  color: 'var(--text-primary)',
                  fontSize: 15,
                  boxSizing: 'border-box',
                }}
              />
            </div>

            {pinError && (
              <div style={{ color: 'var(--bg-wine)', fontSize: 13, fontWeight: 600 }}>
                {pinError}
              </div>
            )}

            <button
              type="submit"
              className="sh-btn-wine"
              disabled={submittingPin || !pinInput.trim()}
              style={{ width: '100%', justifyContent: 'center' }}
            >
              <span>{submittingPin ? 'Checking...' : 'Unlock Script'}</span>
              <ArrowRight size={15} />
            </button>
          </form>
        </div>
      </section>
    );
  }

  if (errorState || !shareData?.project) {
    return (
      <section style={{ padding: '72px 20px', maxWidth: 520, margin: '0 auto', textAlign: 'center' }}>
        <div
          className="sh-card"
          style={{ padding: 32, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}
        >
          <AlertTriangle size={30} style={{ color: 'var(--bg-wine)' }} />
          <h1 className="sh-heading-sm" style={{ fontSize: 21, margin: 0 }}>
            {errorState?.type === 'revoked'
              ? 'Access Link Revoked'
              : errorState?.type === 'expired'
                ? 'Access Link Expired'
                : 'Script Link Unavailable'}
          </h1>
          <p style={{ margin: 0, fontSize: 14.5, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
            {errorState?.message || 'This shared script link is no longer active.'}
          </p>
        </div>
      </section>
    );
  }

  const grantedBanks = shareData.projects || [shareData.project];
  const currentProjectRaw =
    grantedBanks.find((p) => p.id === activeBankId) || shareData.project;
  const matched = resolveScriptInProject(currentProjectRaw, initialScriptKey);
  const currentProject =
    matched && initialStyleOverride
      ? {
          ...currentProjectRaw,
          scripts: (currentProjectRaw.scripts || []).map((s) =>
            s.id === matched.id ? { ...s, activeStyle: initialStyleOverride } : s
          ),
        }
      : currentProjectRaw;

  return (
    <div>
      {/* If owner specifically shared multiple banks to this person, offer a quiet switcher strictly among granted banks */}
      {grantedBanks.length > 1 && (
        <div
          style={{
            padding: '8px 20px',
            background: 'var(--bg-card-alt)',
            borderBottom: '1px solid var(--border-hairline)',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            flexWrap: 'wrap',
          }}
        >
          <span className="sh-caption" style={{ fontWeight: 650, display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <FolderOpen size={13} /> Shared Banks:
          </span>
          {grantedBanks.map((bank) => {
            const isSel = bank.id === currentProject.id;
            return (
              <button
                key={bank.id}
                type="button"
                onClick={() => setActiveBankId(bank.id)}
                className={isSel ? 'sh-btn-lilac' : 'sh-btn-outline'}
                style={{ height: 30, fontSize: 12.5, padding: '0 10px' }}
              >
                {bank.name} ({bank.scripts?.length || 0})
              </button>
            );
          })}
        </div>
      )}

      <ProjectWorkspace
        project={currentProject}
        initialScriptId={matched?.id || currentProject.scripts?.[0]?.id || null}
        initialBlockId={initialBlockId}
        isSharedSnapshot={true}
        isGuestScoped={true}
        guestPass={shareData.pass}
        allowDownload={shareData.pass?.allowDownload !== false}
        onProjectMutated={(updatedProj) =>
          setShareData((prev) =>
            prev
              ? {
                  ...prev,
                  project: prev.project?.id === updatedProj.id ? updatedProj : prev.project,
                  projects: (prev.projects || []).map((p) =>
                    p.id === updatedProj.id ? updatedProj : p
                  ),
                }
              : prev
          )
        }
      />
    </div>
  );
}
