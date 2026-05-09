import { useState, useEffect, useCallback } from 'react';
import api from '../api/axios';
import DocCard from '../components/DocCard';
import { useAuth } from '../context/AuthContext';

const CATEGORIES = ['Arrêtés', 'Délibérations', 'Circulaires', 'Rapports', 'Autre'];

const inputStyle = {
  padding: '9px 13px',
  border: '1.5px solid var(--border)',
  borderRadius: 'var(--radius-sm)',
  fontSize: 14, outline: 'none',
  background: 'var(--surface)',
  transition: 'border-color var(--transition)',
  width: '100%',
};

export default function DocumentsPage() {
  const { user }   = useAuth();
  const [docs,     setDocs]     = useState([]);
  const [search,   setSearch]   = useState('');
  const [category, setCategory] = useState('');
  const [visibility, setVisibility] = useState('all'); // all | public | private
  const [loading,  setLoading]  = useState(true);
  const [total,    setTotal]    = useState(0);

  const fetchDocs = useCallback(async () => {
    setLoading(true);
    try {
      // On utilise toujours /search avec les paramètres (même vides) pour cohérence
      const params = {};
      if (search)   params.q        = search;
      if (category) params.category = category;

      const res = await api.get('/documents/search', { params });
      let data = res.data.data || [];

      // Filtre côté client pour public/privé
      if (visibility === 'public')  data = data.filter(d => d.is_public);
      if (visibility === 'private') data = data.filter(d => !d.is_public);

      setDocs(data);
      setTotal(data.length);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [search, category, visibility]);

  useEffect(() => {
    fetchDocs();
  }, [fetchDocs]);

  const handleReset = () => {
    setSearch('');
    setCategory('');
    setVisibility('all');
  };

  const hasFilters = search || category || visibility !== 'all';

  return (
    <div style={{ maxWidth: 1100, margin: '0 auto', padding: '2rem 1.5rem' }}>

      {/* Header */}
      <div style={{ marginBottom: '1.5rem' }}>
        <h1 style={{ fontSize: 26, fontWeight: 800, color: 'var(--ink)', marginBottom: 6 }}>
          Documents administratifs
        </h1>
        <p style={{ color: 'var(--ink-muted)', fontSize: 14 }}>
          {loading ? 'Chargement…' : `${total} document${total > 1 ? 's' : ''} trouvé${total > 1 ? 's' : ''}`}
        </p>
      </div>

      {/* Filtres */}
      <div style={{
        background: 'var(--surface)',
        border: '1px solid var(--border)',
        borderRadius: 'var(--radius-md)',
        padding: '1.25rem',
        marginBottom: '1.5rem',
        display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'flex-end',
      }}>
        {/* Recherche texte */}
        <div style={{ flex: '1 1 220px' }}>
          <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--ink-muted)', marginBottom: 5, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
            Rechercher
          </label>
          <div style={{ position: 'relative' }}>
            <input
              style={{ ...inputStyle, paddingLeft: 35 }}
              placeholder="Titre, description…"
              value={search}
              onChange={e => setSearch(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && fetchDocs()}
              onFocus={e => e.target.style.borderColor = 'var(--accent)'}
              onBlur={e => e.target.style.borderColor = 'var(--border)'}
            />
            <span style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--ink-faint)', fontSize: 14 }}>🔍</span>
          </div>
        </div>

        {/* Catégorie */}
        <div style={{ flex: '0 1 190px' }}>
          <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--ink-muted)', marginBottom: 5, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
            Catégorie
          </label>
          <select
            style={inputStyle}
            value={category}
            onChange={e => setCategory(e.target.value)}
            onFocus={e => e.target.style.borderColor = 'var(--accent)'}
            onBlur={e => e.target.style.borderColor = 'var(--border)'}
          >
            <option value="">Toutes les catégories</option>
            {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>

        {/* Visibilité (seulement si connecté) */}
        {user && (
          <div style={{ flex: '0 1 160px' }}>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--ink-muted)', marginBottom: 5, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              Visibilité
            </label>
            <select
              style={inputStyle}
              value={visibility}
              onChange={e => setVisibility(e.target.value)}
              onFocus={e => e.target.style.borderColor = 'var(--accent)'}
              onBlur={e => e.target.style.borderColor = 'var(--border)'}
            >
              <option value="all">Tous</option>
              <option value="public">Publics</option>
              <option value="private">Privés</option>
            </select>
          </div>
        )}

        {/* Actions */}
        <div style={{ display: 'flex', gap: 8, alignSelf: 'flex-end' }}>
          {hasFilters && (
            <button onClick={handleReset} style={{
              padding: '9px 14px', borderRadius: 'var(--radius-sm)',
              border: '1.5px solid var(--border)', background: 'transparent',
              fontSize: 13, fontWeight: 600, color: 'var(--ink-muted)', cursor: 'pointer',
            }}>
              Réinitialiser
            </button>
          )}
        </div>
      </div>

      {/* Filtres actifs (tags) */}
      {hasFilters && (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: '1rem' }}>
          {search && (
            <span style={{
              padding: '3px 10px', borderRadius: 20, fontSize: 12,
              background: 'var(--accent-bg)', color: 'var(--accent)',
              fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6,
            }}>
              "{search}"
              <button onClick={() => setSearch('')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--accent)', fontSize: 14, padding: 0 }}>×</button>
            </span>
          )}
          {category && (
            <span style={{
              padding: '3px 10px', borderRadius: 20, fontSize: 12,
              background: 'var(--purple-bg)', color: 'var(--purple)',
              fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6,
            }}>
              {category}
              <button onClick={() => setCategory('')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--purple)', fontSize: 14, padding: 0 }}>×</button>
            </span>
          )}
          {visibility !== 'all' && (
            <span style={{
              padding: '3px 10px', borderRadius: 20, fontSize: 12,
              background: 'var(--green-bg)', color: 'var(--green)',
              fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6,
            }}>
              {visibility === 'public' ? 'Publics' : 'Privés'}
              <button onClick={() => setVisibility('all')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--green)', fontSize: 14, padding: 0 }}>×</button>
            </span>
          )}
        </div>
      )}

      {/* Résultats */}
      {loading ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))', gap: '1rem' }}>
          {[1,2,3,4,5,6].map(i => (
            <div key={i} style={{
              height: 180, background: 'var(--surface)',
              borderRadius: 'var(--radius-md)', border: '1px solid var(--border)',
              animation: 'pulse 1.4s ease-in-out infinite',
              animationDelay: `${i * 0.1}s`,
            }} />
          ))}
        </div>
      ) : docs.length > 0 ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))', gap: '1rem' }}>
          {docs.map((doc, i) => (
            <div key={doc.id} className="fade-in" style={{ animationDelay: `${i * 0.04}s` }}>
              <DocCard doc={doc} />
            </div>
          ))}
        </div>
      ) : (
        <div style={{
          textAlign: 'center', padding: '5rem 2rem',
          background: 'var(--surface)',
          borderRadius: 'var(--radius-md)',
          border: '1px dashed var(--border)',
        }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>🔍</div>
          <h3 style={{ fontSize: 17, fontWeight: 700, color: 'var(--ink)', marginBottom: 8 }}>
            Aucun document trouvé
          </h3>
          <p style={{ color: 'var(--ink-muted)', fontSize: 14 }}>
            Essayez de modifier vos critères de recherche.
          </p>
          {hasFilters && (
            <button onClick={handleReset} style={{
              marginTop: '1rem', padding: '8px 18px',
              background: 'var(--accent)', color: '#fff',
              border: 'none', borderRadius: 'var(--radius-sm)',
              fontSize: 13, fontWeight: 600, cursor: 'pointer',
            }}>
              Réinitialiser les filtres
            </button>
          )}
        </div>
      )}
    </div>
  );
}