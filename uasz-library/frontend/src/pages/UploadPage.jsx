import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/axios';

const CATEGORIES = ['Arrêtés', 'Délibérations', 'Circulaires', 'Rapports', 'Autre'];

const ALLOWED_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/plain',
  'image/png', 'image/jpeg', 'image/jpg',
];

const MAX_SIZE = 20 * 1024 * 1024; // 20 Mo

function FileDropZone({ file, setFile, setMsg }) {
  const [dragOver, setDragOver] = useState(false);

  const validate = (f) => {
    if (!ALLOWED_TYPES.includes(f.type)) {
      setMsg({ type: 'error', text: 'Type de fichier non supporté. PDF, Word, Excel, image ou texte uniquement.' });
      return false;
    }
    if (f.size > MAX_SIZE) {
      setMsg({ type: 'error', text: `Fichier trop volumineux (max. 20 Mo). Taille : ${(f.size/1024/1024).toFixed(1)} Mo.` });
      return false;
    }
    return true;
  };

  const handleDrop = (e) => {
    e.preventDefault(); setDragOver(false);
    const f = e.dataTransfer.files[0];
    if (f && validate(f)) { setFile(f); setMsg({ type: '', text: '' }); }
  };

  return (
    <div
      onDragOver={e => { e.preventDefault(); setDragOver(true); }}
      onDragLeave={() => setDragOver(false)}
      onDrop={handleDrop}
      style={{
        border: `2px dashed ${dragOver ? 'var(--accent)' : file ? 'var(--green)' : 'var(--border)'}`,
        borderRadius: 'var(--radius-md)',
        padding: '2rem',
        textAlign: 'center',
        background: dragOver ? 'var(--accent-bg)' : file ? 'var(--green-bg)' : 'var(--surface-2)',
        cursor: 'pointer',
        transition: 'all var(--transition)',
      }}
      onClick={() => document.getElementById('file-input').click()}
    >
      <input
        id="file-input"
        type="file"
        style={{ display: 'none' }}
        accept=".pdf,.doc,.docx,.xls,.xlsx,.txt,.png,.jpg,.jpeg"
        onChange={e => {
          const f = e.target.files[0];
          if (f && validate(f)) { setFile(f); setMsg({ type: '', text: '' }); }
        }}
      />
      {file ? (
        <div>
          <div style={{ fontSize: 32, marginBottom: 8 }}>✅</div>
          <div style={{ fontWeight: 700, color: 'var(--green)', fontSize: 14 }}>{file.name}</div>
          <div style={{ color: 'var(--ink-muted)', fontSize: 12, marginTop: 4 }}>
            {(file.size / 1024).toFixed(0)} Ko — Cliquez pour changer
          </div>
        </div>
      ) : (
        <div>
          <div style={{ fontSize: 36, marginBottom: 8 }}>📤</div>
          <div style={{ fontWeight: 600, color: 'var(--ink)', fontSize: 14, marginBottom: 4 }}>
            Déposez votre fichier ici ou cliquez
          </div>
          <div style={{ color: 'var(--ink-faint)', fontSize: 12 }}>
            PDF, Word, Excel, image — Max. 20 Mo
          </div>
        </div>
      )}
    </div>
  );
}

export default function UploadPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    title: '', description: '', category: 'Autre', is_public: true,
  });
  const [file, setFile]       = useState(null);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [msg, setMsg]         = useState({ type: '', text: '' });

  const handleSubmit = async () => {
    if (!form.title.trim()) {
      setMsg({ type: 'error', text: 'Le titre est requis.' });
      return;
    }
    if (!file) {
      setMsg({ type: 'error', text: 'Veuillez sélectionner un fichier.' });
      return;
    }
    setLoading(true); setProgress(0); setMsg({ type: '', text: '' });
    try {
      const reader = new FileReader();
      reader.onprogress = (e) => {
        if (e.lengthComputable) setProgress(Math.round(e.loaded / e.total * 50));
      };
      reader.onload = async () => {
        const base64 = reader.result.split(',')[1];
        setProgress(60);
        await api.post('/documents', {
          ...form,
          filename: file.name,
          content:  base64,
        });
        setProgress(100);
        setMsg({ type: 'success', text: 'Document publié avec succès !' });
        setTimeout(() => navigate('/documents'), 1400);
      };
      reader.onerror = () => {
        setMsg({ type: 'error', text: 'Erreur lors de la lecture du fichier.' });
        setLoading(false);
      };
      reader.readAsDataURL(file);
    } catch (e) {
      setMsg({ type: 'error', text: e.response?.data?.message || 'Erreur lors de l\'upload.' });
      setLoading(false);
    }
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
    <div style={{ maxWidth: 680, margin: '0 auto', padding: '2rem 1.5rem' }}>
      <div style={{ marginBottom: '1.5rem' }}>
        <h1 style={{ fontSize: 24, fontWeight: 800, color: 'var(--ink)', marginBottom: 6 }}>
          Ajouter un document
        </h1>
        <p style={{ color: 'var(--ink-muted)', fontSize: 14 }}>
          Partagez un document administratif avec la communauté UASZ.
        </p>
      </div>

      <div style={{
        background: 'var(--surface)',
        borderRadius: 'var(--radius-lg)',
        border: '1px solid var(--border)',
        boxShadow: 'var(--shadow-md)',
        overflow: 'hidden',
      }}>
        {/* Progress bar */}
        {loading && (
          <div style={{ height: 3, background: 'var(--border)' }}>
            <div style={{
              height: '100%', background: 'var(--accent)',
              width: `${progress}%`, transition: 'width 0.3s ease',
            }} />
          </div>
        )}

        <div style={{ padding: '2rem' }}>
          {msg.text && (
            <div style={{
              padding: '11px 15px', borderRadius: 'var(--radius-sm)',
              marginBottom: '1.5rem',
              background: msg.type === 'error' ? 'var(--red-bg)'   : 'var(--green-bg)',
              color:      msg.type === 'error' ? 'var(--red)'      : 'var(--green)',
              border: `1px solid ${msg.type === 'error' ? '#ffcdd2' : '#a8f0c6'}`,
              fontSize: 13, fontWeight: 500,
              display: 'flex', alignItems: 'center', gap: 8,
            }}>
              {msg.type === 'error' ? '⚠️' : '✅'} {msg.text}
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            {/* Fichier en premier — plus naturel */}
            <div>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: 'var(--ink-soft)', marginBottom: 6 }}>
                Fichier <span style={{ color: 'var(--red)' }}>*</span>
              </label>
              <FileDropZone file={file} setFile={setFile} setMsg={setMsg} />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: 'var(--ink-soft)', marginBottom: 6 }}>
                Titre <span style={{ color: 'var(--red)' }}>*</span>
              </label>
              <input
                style={inputStyle} value={form.title}
                onChange={e => setForm({ ...form, title: e.target.value })}
                placeholder="Titre du document"
                maxLength={200}
                onFocus={e => e.target.style.borderColor = 'var(--accent)'}
                onBlur={e => e.target.style.borderColor = 'var(--border)'}
              />
              <div style={{ textAlign: 'right', fontSize: 11, color: 'var(--ink-faint)', marginTop: 3 }}>
                {form.title.length}/200
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: 'var(--ink-soft)', marginBottom: 6 }}>
                Description
              </label>
              <textarea
                style={{ ...inputStyle, minHeight: 90, resize: 'vertical' }}
                value={form.description}
                onChange={e => setForm({ ...form, description: e.target.value })}
                placeholder="Description facultative…"
                onFocus={e => e.target.style.borderColor = 'var(--accent)'}
                onBlur={e => e.target.style.borderColor = 'var(--border)'}
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: 'var(--ink-soft)', marginBottom: 6 }}>
                  Catégorie
                </label>
                <select
                  style={inputStyle} value={form.category}
                  onChange={e => setForm({ ...form, category: e.target.value })}
                  onFocus={e => e.target.style.borderColor = 'var(--accent)'}
                  onBlur={e => e.target.style.borderColor = 'var(--border)'}
                >
                  {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: 'var(--ink-soft)', marginBottom: 6 }}>
                  Visibilité
                </label>
                <select
                  style={inputStyle}
                  value={form.is_public ? 'true' : 'false'}
                  onChange={e => setForm({ ...form, is_public: e.target.value === 'true' })}
                  onFocus={e => e.target.style.borderColor = 'var(--accent)'}
                  onBlur={e => e.target.style.borderColor = 'var(--border)'}
                >
                  <option value="true">🌐 Public</option>
                  <option value="false">🔒 Privé</option>
                </select>
              </div>
            </div>

            {/* Récap visibilité */}
            <div style={{
              padding: '10px 13px', borderRadius: 'var(--radius-sm)',
              background: form.is_public ? 'var(--green-bg)' : 'var(--orange-bg)',
              border: `1px solid ${form.is_public ? '#a8f0c6' : '#f9e4a7'}`,
              fontSize: 12, color: form.is_public ? 'var(--green)' : 'var(--orange)',
            }}>
              {form.is_public
                ? '🌐 Ce document sera visible par tous les visiteurs.'
                : '🔒 Ce document ne sera visible que par vous et les administrateurs.'}
            </div>

            <button
              onClick={handleSubmit}
              disabled={loading}
              style={{
                width: '100%', padding: '12px',
                background: loading ? 'var(--ink-faint)' : 'var(--accent)',
                color: '#fff', border: 'none',
                borderRadius: 'var(--radius-sm)',
                fontSize: 14, fontWeight: 700,
                cursor: loading ? 'not-allowed' : 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
              }}
            >
              {loading
                ? <><div className="spinner" style={{ width: 16, height: 16, borderWidth: 2, borderTopColor: '#fff' }} /> Envoi en cours…</>
                : '📤 Publier le document'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}