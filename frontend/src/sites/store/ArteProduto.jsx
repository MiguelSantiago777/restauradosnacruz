import './arte.css'

// Mostra a foto do produto; enquanto a equipe não sobe fotos no admin, desenha uma prévia
// com a cor da peça e a marca da comunidade.

function claro(hex) {
  const n = parseInt((hex || '#111111').slice(1), 16)
  const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255]
  return (r * 299 + g * 587 + b * 114) / 1000 > 150
}

export default function ArteProduto({ produto: p, grande = false }) {
  if (p.imagem) return <img className="arte arte--foto" src={p.imagem} alt={p.nome} loading="lazy" />

  const corClara = claro(p.cor)
  const logo = corClara ? '/brand/logo-escuro.png' : '/brand/logo.png'
  const marca = corClara ? '/brand/marca-escuro.png' : '/brand/marca.png'
  const fundo = corClara ? '#d9d1c3' : '#e9e3d8'

  if (p.categoria === 'camisas') {
    return (
      <svg className="arte" viewBox="0 0 400 480" role="img" aria-label={p.nome} style={{ background: fundo }}>
        <defs>
          <linearGradient id={`sombra-${p.id}`} x1="0" x2="1">
            <stop offset="0" stopColor="#000" stopOpacity=".18" /><stop offset=".25" stopColor="#000" stopOpacity="0" />
            <stop offset=".75" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".18" />
          </linearGradient>
        </defs>
        <g transform="translate(0 20)">
          <path d="M140 40 L105 52 L40 96 L68 170 L104 156 L104 420 L296 420 L296 156 L332 170 L360 96 L295 52 L260 40 C252 66 230 80 200 80 C170 80 148 66 140 40 Z"
            fill={p.cor} stroke="rgba(0,0,0,.12)" strokeWidth="1.5" />
          <path d="M104 156 L104 420 L296 420 L296 156" fill={`url(#sombra-${p.id})`} />
          <path d="M140 40 C148 66 170 80 200 80 C230 80 252 66 260 40" fill="none" stroke="rgba(0,0,0,.18)" strokeWidth="5" />
          <image href={logo} x="148" y="140" width="104" height="35" preserveAspectRatio="xMidYMid meet" />
        </g>
      </svg>
    )
  }

  return (
    <div className="arte arte--item" style={{ background: p.cor, color: corClara ? '#111' : '#f3eee5' }}>
      <img src={marca} alt="" />
      {grande && <span>{p.nome}</span>}
    </div>
  )
}
