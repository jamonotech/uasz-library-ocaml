import { useNavigate } from 'react-router-dom';

const CATEGORY_CONFIG = {
  'Arrêtés':       { color: '#0969da', bg: '#ddf4ff', icon: '⚖️' },
  'Délibérations': { color: '#6e40c9', bg: '#fbefff', icon: '🏛️' },
  'Circulaires':   { color: '#1a7f37', bg: '#dafbe1', icon: '📢' },
  'Rapports':      { color: '#9a6700', bg: '#fff8c5', icon: '📊' },
  'Autre':         { color: '#57606a', bg: '#eaeef2', icon: '📄' },
};

export function Badge({ type = 'blue', children, small = false }) {
  const configs = {
    blue:   { color: '#0969da', bg: '#ddf4ff' },
    green:  { color: '#1a7f37', bg: '#dafbe1' },
    orange: { color: '#9a6700', bg: '#fff8c5' },
    red:    { color: '#cf222e', bg: '#ffebe9' },
    purple: { color: '#6e40c9', bg: '#fbefff' },
    gray:   { color: '#57606a', bg: '#eaeef2' },
  };
  const c = configs[type] || configs.blue;
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 4,
      padding: small ? '2px 7px' : '3px 10px',
      borderRadius: 20,
      fontSize: small ? 11 : 12,
      fontWeight: 600,
      background: c.bg,
      color: c.color,
      letterSpacing: '0.01em',
    }}>
      {children}
    </span>
  );
}

export default function DocCard({ doc }) {
  const navigate = useNavigate();
  const catConfig = CATEGORY_CONFIG[doc.category] || CATEGORY_CONFIG['Autre'];

  return (
    <div
      onClick={() => navigate(`/documents/${doc.id}`)}
      role="button"
      tabIndex={0}
      onKeyDown={e => e.key === 'Enter' && navigate(`/documents/${doc.id}`)}
      style={{
        background: 'var(--surface)',
        borderRadius: 'var(--radius-md)',
        border: '1px solid var(--border)',
        padding: '1.25rem',
        cursor: 'pointer',
        display: 'flex', flexDirection: 'column', gap: 12,
        transition: 'all var(--transition)',
        position: 'relative',
        overflow: 'hidden',
      }}
      onMouseEnter={e => {
        e.currentTarget.style.borderColor = 'var(--accent)';
        e.currentTarget.style.boxShadow = 'var(--shadow-md)';
        e.currentTarget.style.transform = 'translateY(-2px)';
      }}
      onMouseLeave={e => {
        e.currentTarget.style.borderColor = 'var(--border)';
        e.currentTarget.style.boxShadow = 'none';
        e.currentTarget.style.transform = 'none';
      }}
    >
      {/* Accent stripe */}
      <div style={{
        position: 'absolute', top: 0, left: 0, right: 0, height: 3,
        background: catConfig.color,
        borderRadius: 'var(--radius-md) var(--radius-md) 0 0',
      }} />

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', paddingTop: 6 }}>
        <div style={{
          width: 40, height: 40, borderRadius: 8,
          background: catConfig.bg,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 20,
        }}>
          {catConfig.icon}
        </div>
        <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
          <Badge type={doc.is_public ? 'green' : 'orange'} small>
            {doc.is_public ? '● Public' : '● Privé'}
          </Badge>
        </div>
      </div>

      <div>
        <h3 style={{
          fontSize: 14, fontWeight: 700, color: 'var(--ink)',
          lineHeight: 1.4, marginBottom: 6,
          display: '-webkit-box', WebkitLineClamp: 2,
          WebkitBoxOrient: 'vertical', overflow: 'hidden',
        }}>
          {doc.title}
        </h3>
        {doc.description && (
          <p style={{
            fontSize: 12, color: 'var(--ink-muted)', lineHeight: 1.5,
            display: '-webkit-box', WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical', overflow: 'hidden',
          }}>
            {doc.description}
          </p>
        )}
      </div>

      <div style={{
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        borderTop: '1px solid var(--border-2)', paddingTop: 10, marginTop: 'auto',
      }}>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <div style={{
            width: 18, height: 18, borderRadius: '50%',
            background: 'linear-gradient(135deg, var(--accent), var(--purple))',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 8, color: '#fff', fontWeight: 800,
          }}>
            {doc.owner?.[0]?.toUpperCase() || '?'}
          </div>
          <span style={{ fontSize: 11, color: 'var(--ink-muted)', fontWeight: 500 }}>
            {doc.owner}
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{
            fontSize: 10, padding: '2px 7px', borderRadius: 20,
            background: catConfig.bg, color: catConfig.color, fontWeight: 600,
          }}>
            {doc.category}
          </span>
          <span style={{ fontSize: 10, color: 'var(--ink-faint)' }}>
            {doc.created_at?.slice(0, 10)}
          </span>
        </div>
      </div>
    </div>
  );
}