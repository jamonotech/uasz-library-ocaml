import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

function PasswordStrength({ password }) {
  const checks = [
    { label: '8 caractères min.', ok: password.length >= 8 },
    { label: 'Majuscule',         ok: /[A-Z]/.test(password) },
    { label: 'Chiffre',           ok: /[0-9]/.test(password) },
  ];
  const score = checks.filter(c => c.ok).length;
  const colors = ['var(--red)', 'var(--orange)', 'var(--green)'];
  const labels = ['Faible', 'Moyen', 'Fort'];

  if (!password) return null;
  return (
    <div style={{ marginTop: 8 }}>
      <div style={{ display: 'flex', gap: 4, marginBottom: 6 }}>
        {[0,1,2].map(i => (
          <div key={i} style={{
            flex: 1, height: 3, borderRadius: 2,
            background: i < score ? colors[score - 1] : 'var(--border)',
            transition: 'background var(--transition)',
          }} />
        ))}
      </div>
      <div style={{ display: 'flex', gap: 12 }}>
        {checks.map(c => (
          <span key={c.label} style={{
            fontSize: 11, color: c.ok ? 'var(--green)' : 'var(--ink-faint)',
          }}>
            {c.ok ? '✓' : '○'} {c.label}
          </span>
        ))}
      </div>
    </div>
  );
}

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate     = useNavigate();
  const [form,    setForm]    = useState({ username: '', password: '', confirm: '' });
  const [error,   setError]   = useState('');
  const [loading, setLoading] = useState(false);
  const [showPw,  setShowPw]  = useState(false);

  const handleSubmit = async () => {
    if (!form.username || !form.password) { setError('Tous les champs sont requis.'); return; }
    if (form.password !== form.confirm)   { setError('Les mots de passe ne correspondent pas.'); return; }
    if (form.password.length < 8)         { setError('Mot de passe trop court (min. 8 caractères).'); return; }
    setLoading(true); setError('');
    try {
      await register(form.username, form.password);
      navigate('/');
    } catch (e) {
      setError(e.response?.data?.message || "Erreur lors de l'inscription.");
    } finally { setLoading(false); }
  };

  const inputStyle = {
    width: '100%', padding: '10px 13px',
    border: '1.5px solid var(--border)',
    borderRadius: 'var(--radius-sm)',
    fontSize: 14, outline: 'none',
    transition: 'border-color var(--transition)',
    background: 'var(--surface)',
  };

  return (
    <div style={{
      minHeight: 'calc(100vh - var(--nav-h))',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: '2rem 1rem',
      background: 'linear-gradient(160deg, var(--surface-2) 0%, var(--green-bg) 100%)',
    }}>
      <div className="fade-in" style={{
        background: 'var(--surface)',
        borderRadius: 'var(--radius-lg)',
        border: '1px solid var(--border)',
        boxShadow: 'var(--shadow-xl)',
        padding: '2.5rem',
        width: '100%', maxWidth: 440,
      }}>
        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <div style={{
            width: 52, height: 52, margin: '0 auto 1rem',
            borderRadius: 'var(--radius-md)',
            background: 'linear-gradient(135deg, var(--green), #276749)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 22, boxShadow: '0 4px 12px rgba(26,127,55,0.3)',
          }}>✨</div>
          <h1 style={{ fontSize: 22, fontWeight: 800, color: 'var(--ink)', marginBottom: 6 }}>
            Créer un compte
          </h1>
          <p style={{ color: 'var(--ink-muted)', fontSize: 14 }}>
            Rejoignez la bibliothèque UASZ
          </p>
        </div>

        {error && (
          <div style={{
            padding: '10px 14px', borderRadius: 'var(--radius-sm)',
            marginBottom: '1.25rem',
            background: 'var(--red-bg)', color: 'var(--red)',
            border: '1px solid #ffcdd2',
            fontSize: 13, fontWeight: 500,
            display: 'flex', alignItems: 'center', gap: 8,
          }}>
            <span>⚠️</span> {error}
          </div>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div>
            <label style={{ display: 'block', marginBottom: 6, fontSize: 13, fontWeight: 600, color: 'var(--ink-soft)' }}>
              Nom d'utilisateur
            </label>
            <input
              type="text" style={inputStyle}
              value={form.username}
              onChange={e => setForm({ ...form, username: e.target.value })}
              placeholder="ex: jean.dupont"
              onFocus={e => e.target.style.borderColor = 'var(--accent)'}
              onBlur={e => e.target.style.borderColor = 'var(--border)'}
            />
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: 6, fontSize: 13, fontWeight: 600, color: 'var(--ink-soft)' }}>
              Mot de passe
            </label>
            <div style={{ position: 'relative' }}>
              <input
                type={showPw ? 'text' : 'password'}
                style={{ ...inputStyle, paddingRight: 40 }}
                value={form.password}
                onChange={e => setForm({ ...form, password: e.target.value })}
                placeholder="Min. 8 caractères"
                onFocus={e => e.target.style.borderColor = 'var(--accent)'}
                onBlur={e => e.target.style.borderColor = 'var(--border)'}
              />
              <button type="button" onClick={() => setShowPw(!showPw)}
                style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'var(--ink-faint)', fontSize: 14, cursor: 'pointer' }}>
                {showPw ? '🙈' : '👁'}
              </button>
            </div>
            <PasswordStrength password={form.password} />
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: 6, fontSize: 13, fontWeight: 600, color: 'var(--ink-soft)' }}>
              Confirmer le mot de passe
            </label>
            <input
              type="password" style={{
                ...inputStyle,
                borderColor: form.confirm && form.confirm !== form.password ? 'var(--red)' : undefined,
              }}
              value={form.confirm}
              onChange={e => setForm({ ...form, confirm: e.target.value })}
              onKeyDown={e => e.key === 'Enter' && handleSubmit()}
              placeholder="••••••••"
              onFocus={e => e.target.style.borderColor = 'var(--accent)'}
              onBlur={e => {
                if (form.confirm && form.confirm !== form.password) {
                  e.target.style.borderColor = 'var(--red)';
                } else {
                  e.target.style.borderColor = 'var(--border)';
                }
              }}
            />
          </div>

          <button onClick={handleSubmit} disabled={loading} style={{
            width: '100%', padding: '11px',
            background: loading ? 'var(--ink-faint)' : 'var(--green)',
            color: '#fff', border: 'none',
            borderRadius: 'var(--radius-sm)',
            fontSize: 14, fontWeight: 700,
            cursor: loading ? 'not-allowed' : 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
            marginTop: 4,
          }}>
            {loading
              ? <><div className="spinner" style={{ width: 16, height: 16, borderWidth: 2, borderTopColor: '#fff' }} /> Création…</>
              : 'Créer mon compte'}
          </button>

          <p style={{ textAlign: 'center', color: 'var(--ink-muted)', fontSize: 13 }}>
            Déjà un compte ?{' '}
            <Link to="/login" style={{ color: 'var(--accent)', fontWeight: 600 }}>
              Se connecter
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}