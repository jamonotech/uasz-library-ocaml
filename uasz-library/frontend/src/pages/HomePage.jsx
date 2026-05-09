import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/axios';
import DocCard from '../components/DocCard';
import { useAuth } from '../context/AuthContext';

function StatCard({ value, label, color, icon }) {
  return (
    <div style={{
      background: 'var(--surface)',
      borderRadius: 'var(--radius-md)',
      border: '1px solid var(--border)',
      padding: '1.25rem',
      display: 'flex', alignItems: 'center', gap: 14,
      boxShadow: 'var(--shadow-sm)',
    }}>
      <div style={{
        width: 46, height: 46, borderRadius: 10,
        background: color + '20', display: 'flex',
        alignItems: 'center', justifyContent: 'center', fontSize: 22, flexShrink: 0,
      }}>{icon}</div>
      <div>
        <div style={{ fontSize: 26, fontWeight: 800, color, lineHeight: 1 }}>{value}</div>
        <div style={{ fontSize: 12, color: 'var(--ink-muted)', marginTop: 3 }}>{label}</div>
      </div>
    </div>
  );
}

function UserStats({ stats }) {
  if (!stats) return null;
  return (
    <div style={{
      background: 'linear-gradient(135deg, var(--accent-bg), #fff)',
      border: '1px solid var(--accent)',
      borderRadius: 'var(--radius-md)',
      padding: '1.25rem 1.5rem',
      marginBottom: '2rem',
      display: 'flex', alignItems: 'center', gap: '2rem', flexWrap: 'wrap',
    }}>
      <div>
        <div style={{ fontSize: 12, color: 'var(--ink-muted)', marginBottom: 2 }}>Mes documents</div>
        <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--accent)' }}>{stats.my_documents}</div>
      </div>
      <div style={{ width: 1, height: 36, background: 'var(--border)' }} />
      <div>
        <div style={{ fontSize: 12, color: 'var(--ink-muted)', marginBottom: 2 }}>Publics</div>
        <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--green)' }}>{stats.my_public_docs}</div>
      </div>
      <div style={{ width: 1, height: 36, background: 'var(--border)' }} />
      <div>
        <div style={{ fontSize: 12, color: 'var(--ink-muted)', marginBottom: 2 }}>Privés</div>
        <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--orange)' }}>{stats.my_private_docs}</div>
      </div>
      {stats.last_document && stats.last_document !== null && (
        <>
          <div style={{ width: 1, height: 36, background: 'var(--border)' }} />
          <div>
            <div style={{ fontSize: 12, color: 'var(--ink-muted)', marginBottom: 2 }}>Dernier ajout</div>
            <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--ink)' }}>
              {stats.last_document.title?.slice(0, 30)}{stats.last_document.title?.length > 30 ? '…' : ''}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export default function HomePage() {
  const { user }  = useAuth();
  const [recent,     setRecent]     = useState([]);
  const [adminStats, setAdminStats] = useState(null);
  const [userStats,  setUserStats]  = useState(null);
  const [loading,    setLoading]    = useState(true);

  useEffect(() => {
    const fetchAll = async () => {
      try {
        const docsRes = await api.get('/documents');
        setRecent((docsRes.data.data || []).slice(0, 6));
        if (user?.role === 'admin') {
          const statsRes = await api.get('/stats');
          setAdminStats(statsRes.data.data);
        } else if (user) {
          const myRes = await api.get('/stats/me');
          setUserStats(myRes.data.data);
        }
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    };
    fetchAll();
  }, [user]);

  return (
    <div>
      {/* Hero */}
      <div style={{
        background: 'linear-gradient(135deg, #0d1117 0%, #0969da 60%, #0550ae 100%)',
        color: '#fff',
        padding: '4rem 2rem',
        textAlign: 'center',
        position: 'relative',
        overflow: 'hidden',
      }}>
        {/* Decorative circles */}
        <div style={{
          position: 'absolute', top: -60, right: -60,
          width: 200, height: 200, borderRadius: '50%',
          background: 'rgba(255,255,255,0.04)',
        }} />
        <div style={{
          position: 'absolute', bottom: -40, left: -40,
          width: 140, height: 140, borderRadius: '50%',
          background: 'rgba(255,255,255,0.04)',
        }} />

        <div style={{ position: 'relative' }}>
          <div style={{
            display: 'inline-flex', alignItems: 'center', gap: 8,
            background: 'rgba(255,255,255,0.1)',
            padding: '5px 14px', borderRadius: 20, marginBottom: '1.25rem',
            fontSize: 12, fontWeight: 600, letterSpacing: '0.08em',
          }}>
            🎓 UNIVERSITÉ ASSANE SECK DE ZIGUINCHOR
          </div>
          <h1 style={{ fontSize: 38, fontWeight: 800, marginBottom: 16, lineHeight: 1.2 }}>
            Bibliothèque Administrative
          </h1>
          <p style={{ fontSize: 16, opacity: 0.85, maxWidth: 520, margin: '0 auto 2rem', lineHeight: 1.7 }}>
            Accédez, gérez et partagez les documents administratifs de l'université en toute sécurité.
          </p>
          <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
            <Link to="/documents" style={{
              background: '#fff', color: 'var(--accent)',
              padding: '11px 24px', borderRadius: 'var(--radius-sm)',
              fontWeight: 700, fontSize: 14, textDecoration: 'none',
              boxShadow: '0 4px 12px rgba(0,0,0,0.2)',
              display: 'flex', alignItems: 'center', gap: 7,
            }}>
              📚 Parcourir les documents
            </Link>
            {!user && (
              <Link to="/register" style={{
                background: 'rgba(255,255,255,0.12)',
                color: '#fff',
                padding: '11px 24px', borderRadius: 'var(--radius-sm)',
                fontWeight: 600, fontSize: 14, textDecoration: 'none',
                border: '1px solid rgba(255,255,255,0.2)',
              }}>
                Créer un compte →
              </Link>
            )}
          </div>
        </div>
      </div>

      <div style={{ maxWidth: 1100, margin: '0 auto', padding: '2.5rem 1.5rem' }}>

        {/* Stats admin */}
        {adminStats && (
          <div style={{ marginBottom: '2.5rem' }}>
            <h2 style={{ fontSize: 16, fontWeight: 700, color: 'var(--ink-muted)', marginBottom: '1rem', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              Vue d'ensemble
            </h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '1rem' }}>
              <StatCard value={adminStats.total_documents}   label="Documents total"   color="#0969da" icon="📄" />
              <StatCard value={adminStats.public_documents}  label="Documents publics"  color="#1a7f37" icon="🌐" />
              <StatCard value={adminStats.private_documents} label="Documents privés"   color="#9a6700" icon="🔒" />
              <StatCard value={adminStats.total_users}       label="Utilisateurs"       color="#6e40c9" icon="👥" />
            </div>
          </div>
        )}

        {/* Stats user connecté */}
        {user && user.role !== 'admin' && <UserStats stats={userStats} />}

        {/* Documents récents */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
          <h2 style={{ fontSize: 20, fontWeight: 700, color: 'var(--ink)' }}>
            Documents récents
          </h2>
          <Link to="/documents" style={{ fontSize: 13, color: 'var(--accent)', fontWeight: 600 }}>
            Voir tout →
          </Link>
        </div>

        {loading ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))', gap: '1rem' }}>
            {[1,2,3,4,5,6].map(i => (
              <div key={i} style={{
                height: 180, background: 'var(--surface)',
                borderRadius: 'var(--radius-md)', border: '1px solid var(--border)',
                animation: 'pulse 1.4s ease-in-out infinite',
              }} />
            ))}
          </div>
        ) : recent.length > 0 ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))', gap: '1rem' }}>
            {recent.map((doc, i) => (
              <div key={doc.id} className="fade-in" style={{ animationDelay: `${i * 0.06}s` }}>
                <DocCard doc={doc} />
              </div>
            ))}
          </div>
        ) : (
          <div style={{
            textAlign: 'center', padding: '4rem 2rem',
            background: 'var(--surface)', borderRadius: 'var(--radius-md)',
            border: '1px dashed var(--border)',
          }}>
            <div style={{ fontSize: 40, marginBottom: 12 }}>📭</div>
            <p style={{ color: 'var(--ink-muted)' }}>Aucun document disponible.</p>
          </div>
        )}
      </div>
    </div>
  );
}