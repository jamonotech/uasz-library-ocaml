import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api, { getFileUrl } from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { Badge } from '../components/DocCard';

const CATEGORY_ICONS = {
  'Arrêtés': '⚖️', 'Délibérations': '🏛️',
  'Circulaires': '📢', 'Rapports': '📊', 'Autre': '📄',
};

function PDFViewer({ docId, filename }) {
  const [loading, setLoading] = useState(true);
  const isPDF = filename?.toLowerCase().endsWith('.pdf');
  const isImage = /\.(png|jpg|jpeg|gif|webp)$/i.test(filename || '');
  const viewUrl = getFileUrl(docId, 'view');
  const token = localStorage.getItem('token');

  if (!isPDF && !isImage) {
    return (
      <div style={{
        background: 'var(--surface-2)', borderRadius: 'var(--radius-sm)',
        padding: '3rem', textAlign: 'center',
        border: '1px dashed var(--border)',
      }}>
        <div style={{ fontSize: 40, marginBottom: 12 }}>📎</div>
        <p style={{ color: 'var(--ink-muted)', fontSize: 14 }}>
          Aperçu non disponible pour ce type de fichier.
        </p>
        <p style={{ color: 'var(--ink-faint)', fontSize: 12, marginTop: 6 }}>
          Téléchargez le fichier pour le consulter.
        </p>
      </div>
    );
  }

  return (
    <div style={{ borderRadius: 'var(--radius-sm)', overflow: 'hidden', border: '1px solid var(--border)' }}>
      {loading && (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '2rem', background: 'var(--surface-2)' }}>
          <div className="spinner" style={{ width: 28, height: 28, borderWidth: 3 }} />
        </div>
      )}
      {isImage ? (
        <img
          src={viewUrl}
          alt={filename}
          onLoad={() => setLoading(false)}
          style={{ width: '100%', display: loading ? 'none' : 'block' }}
        />
      ) : (
        <iframe
          src={`${viewUrl}${token ? `?token=${token}` : ''}`}
          title={filename}
          onLoad={() => setLoading(false)}
          style={{
            width: '100%', height: '70vh', border: 'none',
            display: loading ? 'none' : 'block',
          }}
        />
      )}
    </div>
  );
}

export default function DocumentDetailPage() {
  const { id }   = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [doc,     setDoc]     = useState(null);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState('');
  const [deleting, setDeleting] = useState(false);
  const [showViewer, setShowViewer] = useState(false);

  useEffect(() => {
    api.get(`/documents/${id}`)
      .then(r => setDoc(r.data.data))
      .catch(() => setError('Document introuvable ou accès refusé.'))
      .finally(() => setLoading(false));
  }, [id]);

  const handleDelete = async () => {
    if (!window.confirm('Supprimer ce document définitivement ?')) return;
    setDeleting(true);
    try {
      await api.delete(`/documents/${id}`);
      navigate('/documents');
    } catch {
      setDeleting(false);
    }
  };

  const handleDownload = () => {
    const token = localStorage.getItem('token');
    const url = getFileUrl(id, 'download');
    const link = document.createElement('a');
    link.href = token ? `${url}?token=${token}` : url;
    link.download = doc.filename;
    link.click();
  };

  if (loading) return (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '6rem' }}>
      <div className="spinner" style={{ width: 36, height: 36, borderWidth: 3 }} />
    </div>
  );

  if (error) return (
    <div style={{ maxWidth: 600, margin: '4rem auto', textAlign: 'center', padding: '2rem' }}>
      <div style={{ fontSize: 48, marginBottom: 16 }}>🚫</div>
      <h2 style={{ fontSize: 20, fontWeight: 700, color: 'var(--ink)', marginBottom: 8 }}>Accès refusé</h2>
      <p style={{ color: 'var(--ink-muted)', marginBottom: '1.5rem' }}>{error}</p>
      <button onClick={() => navigate('/documents')} style={{
        padding: '9px 20px', background: 'var(--accent)', color: '#fff',
        border: 'none', borderRadius: 'var(--radius-sm)', fontWeight: 600, cursor: 'pointer',
      }}>
        ← Retour aux documents
      </button>
    </div>
  );

  if (!doc) return null;

  const canDelete = user && (user.id === doc.owner_id || user.role === 'admin');
  const catIcon   = CATEGORY_ICONS[doc.category] || '📄';
  const isPDF     = doc.filename?.toLowerCase().endsWith('.pdf');
  const isImage   = /\.(png|jpg|jpeg|gif|webp)$/i.test(doc.filename || '');
  const canPreview = isPDF || isImage;

  return (
    <div style={{ maxWidth: 900, margin: '0 auto', padding: '2rem 1.5rem' }}>
      {/* Breadcrumb */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: '1.5rem', fontSize: 13, color: 'var(--ink-muted)' }}>
        <button onClick={() => navigate('/documents')} style={{
          background: 'none', border: 'none', color: 'var(--accent)',
          fontWeight: 600, cursor: 'pointer', fontSize: 13, padding: 0,
        }}>
          ← Documents
        </button>
        <span>/</span>
        <span style={{ color: 'var(--ink)', fontWeight: 500 }}>{doc.title}</span>
      </div>

      {/* Main card */}
      <div style={{
        background: 'var(--surface)',
        borderRadius: 'var(--radius-lg)',
        border: '1px solid var(--border)',
        overflow: 'hidden',
        boxShadow: 'var(--shadow-md)',
      }}>
        {/* Header */}
        <div style={{
          padding: '1.75rem 2rem',
          borderBottom: '1px solid var(--border)',
          background: 'var(--surface-2)',
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14 }}>
              <div style={{
                width: 52, height: 52, borderRadius: 10, flexShrink: 0,
                background: '#f0f4f8',
                display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 26,
              }}>
                {catIcon}
              </div>
              <div>
                <h1 style={{ fontSize: 22, fontWeight: 800, color: 'var(--ink)', marginBottom: 8, lineHeight: 1.3 }}>
                  {doc.title}
                </h1>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <Badge type="blue">{doc.category}</Badge>
                  <Badge type={doc.is_public ? 'green' : 'orange'}>
                    {doc.is_public ? '🌐 Public' : '🔒 Privé'}
                  </Badge>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start', flexWrap: 'wrap' }}>
              {canPreview && (
                <button
                  onClick={() => setShowViewer(!showViewer)}
                  style={{
                    padding: '8px 16px', borderRadius: 'var(--radius-sm)',
                    border: '1.5px solid var(--accent)', background: 'var(--accent-bg)',
                    color: 'var(--accent)', fontSize: 13, fontWeight: 600, cursor: 'pointer',
                    display: 'flex', alignItems: 'center', gap: 6,
                  }}>
                  {showViewer ? '✕ Fermer' : '👁 Aperçu'}
                </button>
              )}
              <button
                onClick={handleDownload}
                style={{
                  padding: '8px 16px', borderRadius: 'var(--radius-sm)',
                  background: 'var(--accent)', color: '#fff',
                  border: 'none', fontSize: 13, fontWeight: 600, cursor: 'pointer',
                  display: 'flex', alignItems: 'center', gap: 6,
                }}>
                ⬇ Télécharger
              </button>
              {canDelete && (
                <button
                  onClick={handleDelete}
                  disabled={deleting}
                  style={{
                    padding: '8px 16px', borderRadius: 'var(--radius-sm)',
                    background: deleting ? 'var(--ink-faint)' : 'var(--red-bg)',
                    color: 'var(--red)', border: '1.5px solid var(--red)',
                    fontSize: 13, fontWeight: 600, cursor: deleting ? 'not-allowed' : 'pointer',
                    display: 'flex', alignItems: 'center', gap: 6,
                  }}>
                  {deleting ? '⏳' : '🗑'} Supprimer
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Visionneuse */}
        {showViewer && (
          <div style={{ padding: '1.5rem 2rem', borderBottom: '1px solid var(--border)' }}>
            <PDFViewer docId={doc.id} filename={doc.filename} />
          </div>
        )}

        {/* Contenu */}
        <div style={{ padding: '1.75rem 2rem' }}>
          {doc.description && (
            <div style={{ marginBottom: '1.5rem' }}>
              <h3 style={{ fontSize: 13, fontWeight: 700, color: 'var(--ink-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 8 }}>
                Description
              </h3>
              <p style={{ color: 'var(--ink-soft)', lineHeight: 1.8, fontSize: 15 }}>
                {doc.description}
              </p>
            </div>
          )}

          {/* Métadonnées */}
          <div style={{
            display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))',
            gap: '1rem',
            background: 'var(--surface-2)',
            borderRadius: 'var(--radius-sm)',
            padding: '1.25rem',
            border: '1px solid var(--border)',
          }}>
            {[
              { icon: '📎', label: 'Fichier',    value: doc.filename },
              { icon: '👤', label: 'Auteur',     value: doc.owner },
              { icon: '📅', label: 'Ajouté le',  value: doc.created_at?.slice(0, 10) },
              { icon: '🏷️', label: 'Catégorie', value: doc.category || 'Non classé' },
            ].map(({ icon, label, value }) => (
              <div key={label}>
                <div style={{ fontSize: 11, color: 'var(--ink-faint)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 4 }}>
                  {icon} {label}
                </div>
                <div style={{ color: 'var(--ink)', fontWeight: 500, fontSize: 14, wordBreak: 'break-all' }}>
                  {value}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}