import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/axios';

const CATEGORY_ICONS = {
  'Arrêtés': '⚖️', 'Délibérations': '🏛️',
  'Circulaires': '📢', 'Rapports': '📊', 'Autre': '📄',
};

function StatCard({ value, label, color, icon, sub }) {
  return (
    <div style={{
      background: 'var(--surface)',
      borderRadius: 'var(--radius-md)',
      border: '1px solid var(--border)',
      padding: '1.25rem',
      display: 'flex', alignItems: 'center', gap: 14,
    }}>
      <div style={{
        width: 46, height: 46, borderRadius: 10,
        background: color + '20',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: 22, flexShrink: 0,
      }}>{icon}</div>
      <div>
        <div style={{ fontSize: 26, fontWeight: 800, color, lineHeight: 1 }}>{value}</div>
        <div style={{ fontSize: 12, color: 'var(--ink-muted)', marginTop: 3 }}>{label}</div>
        {sub && <div style={{ fontSize: 11, color: 'var(--ink-faint)', marginTop: 2 }}>{sub}</div>}
      </div>
    </div>
  );
}

export default function AdminPage() {
  const navigate         = useNavigate();
  const [stats, setStats] = useState(null);
  const [docs,  setDocs]  = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState(null);

  useEffect(() => {
    Promise.all([
      api.get('/stats'),
      api.get('/documents'),
    ]).then(([statsRes, docsRes]) => {
      setStats(statsRes.data.data);
      setDocs(docsRes.data.data || []);
    }).catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const handleDelete = async (id) => {
    if (!window.confirm('Supprimer définitivement ce document ?')) return;
    setDeletingId(id);
    try {
      await api.delete(`/documents/${id}`);
      setDocs(docs.filter(d => d.id !== id));
    } catch { }
    finally { setDeletingId(null); }
  };

  const filteredDocs = docs.filter(d =>
    !search ||
    d.title.toLowerCase().includes(search.toLowerCase()) ||
    d.owner.toLowerCase().includes(search.toLowerCase()) ||
    d.category.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div style={{ maxWidth: 1200, margin: '0 auto', padding: '2rem 1.5rem' }}>
      {/* Header */}
      <div style={{ marginBottom: '2rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
          <div style={{
            padding: '4px 10px', borderRadius: 20, fontSize: 11,
            background: 'var(--purple-bg)', color: 'var(--purple)',
            fontWeight: 700, letterSpacing: '0.06em',
          }}>ADMIN</div>
          <h1 style={{ fontSize: 24, fontWeight: 800, color: 'var(--ink)' }}>
            Panneau d'administration
          </h1>
        </div>
        <p style={{ color: 'var(--ink-muted)', fontSize: 14 }}>
          Vue complète de la bibliothèque — documents et utilisateurs.
        </p>
      </div>

      {/* Stats */}
      {stats && (
        <div style={{ marginBottom: '2rem' }}>
          <h2 style={{ fontSize: 13, fontWeight: 700, color: 'var(--ink-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '1rem' }}>
            Vue d'ensemble
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '1rem', marginBottom: '1rem' }}>
            <StatCard value={stats.total_documents}   label="Documents"    color="#0969da" icon="📄" />
            <StatCard value={stats.public_documents}  label="Publics"      color="#1a7f37" icon="🌐" />
            <StatCard value={stats.private_documents} label="Privés"       color="#9a6700" icon="🔒" />
            <StatCard value={stats.total_users}       label="Utilisateurs" color="#6e40c9" icon="👥" />
          </div>

          {/* Stats par catégorie */}
          {stats.by_category?.length > 0 && (
            <div style={{
              background: 'var(--surface)', border: '1px solid var(--border)',
              borderRadius: 'var(--radius-md)', padding: '1.25rem',
            }}>
              <h3 style={{ fontSize: 13, fontWeight: 600, color: 'var(--ink-muted)', marginBottom: '1rem' }}>
                Répartition par catégorie
              </h3>
              <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap' }}>
                {stats.by_category.map(c => (
                  <div key={c.category} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: 16 }}>{CATEGORY_ICONS[c.category] || '📄'}</span>
                    <span style={{ fontSize: 13, color: 'var(--ink-soft)' }}>{c.category}</span>
                    <span style={{
                      fontSize: 12, padding: '2px 8px', borderRadius: 20,
                      background: 'var(--surface-2)', color: 'var(--ink)', fontWeight: 700,
                    }}>{c.count}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Table des documents */}
      <div style={{
        background: 'var(--surface)',
        border: '1px solid var(--border)',
        borderRadius: 'var(--radius-md)',
        overflow: 'hidden',
      }}>
        {/* Table header */}
        <div style={{
          padding: '1rem 1.5rem',
          borderBottom: '1px solid var(--border)',
          display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem',
          flexWrap: 'wrap',
        }}>
          <h2 style={{ fontSize: 16, fontWeight: 700, color: 'var(--ink)' }}>
            Tous les documents
            <span style={{ marginLeft: 8, fontSize: 12, color: 'var(--ink-faint)', fontWeight: 500 }}>
              ({filteredDocs.length} / {docs.length})
            </span>
          </h2>
          <input
            placeholder="🔍 Filtrer par titre, auteur, catégorie…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            style={{
              padding: '7px 12px', borderRadius: 'var(--radius-sm)',
              border: '1.5px solid var(--border)', fontSize: 13, outline: 'none',
              minWidth: 260,
            }}
            onFocus={e => e.target.style.borderColor = 'var(--accent)'}
            onBlur={e => e.target.style.borderColor = 'var(--border)'}
          />
        </div>

        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '3rem' }}>
            <div className="spinner" style={{ width: 32, height: 32, borderWidth: 3 }} />
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ background: 'var(--surface-2)' }}>
                  {['#', 'Titre', 'Catégorie', 'Auteur', 'Visibilité', 'Date', 'Actions'].map(h => (
                    <th key={h} style={{
                      padding: '10px 14px', textAlign: 'left',
                      color: 'var(--ink-muted)', fontWeight: 600,
                      borderBottom: '1px solid var(--border)',
                      fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.06em',
                    }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredDocs.map((doc, i) => (
                  <tr
                    key={doc.id}
                    style={{ borderBottom: '1px solid var(--border-2)' }}
                    onMouseEnter={e => e.currentTarget.style.background = 'var(--surface-2)'}
                    onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                  >
                    <td style={{ padding: '10px 14px', color: 'var(--ink-faint)', fontFamily: 'var(--mono)', fontSize: 11 }}>
                      #{doc.id}
                    </td>
                    <td style={{ padding: '10px 14px', fontWeight: 600, color: 'var(--ink)', maxWidth: 260 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ fontSize: 16 }}>{CATEGORY_ICONS[doc.category] || '📄'}</span>
                        <span style={{
                          overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                        }}>{doc.title}</span>
                      </div>
                    </td>
                    <td style={{ padding: '10px 14px', color: 'var(--ink-soft)' }}>{doc.category}</td>
                    <td style={{ padding: '10px 14px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <div style={{
                          width: 18, height: 18, borderRadius: '50%',
                          background: 'linear-gradient(135deg, var(--accent), var(--purple))',
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          fontSize: 8, color: '#fff', fontWeight: 800, flexShrink: 0,
                        }}>
                          {doc.owner?.[0]?.toUpperCase()}
                        </div>
                        <span style={{ color: 'var(--ink-soft)' }}>{doc.owner}</span>
                      </div>
                    </td>
                    <td style={{ padding: '10px 14px' }}>
                      <span style={{
                        padding: '2px 8px', borderRadius: 20, fontSize: 11, fontWeight: 600,
                        background: doc.is_public ? 'var(--green-bg)' : 'var(--orange-bg)',
                        color: doc.is_public ? 'var(--green)' : 'var(--orange)',
                      }}>
                        {doc.is_public ? '🌐 Public' : '🔒 Privé'}
                      </span>
                    </td>
                    <td style={{ padding: '10px 14px', color: 'var(--ink-faint)', fontFamily: 'var(--mono)', fontSize: 11 }}>
                      {doc.created_at?.slice(0, 10)}
                    </td>
                    <td style={{ padding: '10px 14px' }}>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          onClick={() => navigate(`/documents/${doc.id}`)}
                          title="Voir le document"
                          style={{
                            padding: '5px 10px', borderRadius: 'var(--radius-sm)',
                            border: '1px solid var(--border)', background: 'transparent',
                            color: 'var(--accent)', fontSize: 12, cursor: 'pointer',
                          }}>
                          👁
                        </button>
                        <button
                          onClick={() => handleDelete(doc.id)}
                          disabled={deletingId === doc.id}
                          title="Supprimer"
                          style={{
                            padding: '5px 10px', borderRadius: 'var(--radius-sm)',
                            border: '1px solid var(--red)',
                            background: 'var(--red-bg)',
                            color: 'var(--red)', fontSize: 12,
                            cursor: deletingId === doc.id ? 'not-allowed' : 'pointer',
                          }}>
                          {deletingId === doc.id ? '⏳' : '🗑'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filteredDocs.length === 0 && (
              <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--ink-faint)' }}>
                {search ? `Aucun résultat pour "${search}"` : 'Aucun document.'}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}