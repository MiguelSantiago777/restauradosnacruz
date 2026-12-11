// Um único build React atende os três endereços:
//   restauradosnacruz.com          → site de apresentação
//   store.restauradosnacruz.com    → store
//   galeria.restauradosnacruz.com  → galeria com busca por rosto
//   painel.restauradosnacruz.com   → painel da equipe (store, pedidos, eventos, fotos, formações)
//   formacoes.restauradosnacruz.com → área de membros (formações em vídeo e materiais)
// Localmente funciona por subdomínio (store.localhost:5173) ou por caminho (localhost:5173/store).

export const DOMINIO = import.meta.env.VITE_DOMINIO || 'restauradosnacruz.com'
const SUBSITES = ['store', 'galeria', 'painel', 'formacoes']

function subdominioAtual() {
  const partes = window.location.hostname.split('.')
  if (partes.length < 2) return null
  return SUBSITES.includes(partes[0]) ? partes[0] : null
}

export function detectarSite() {
  const sub = subdominioAtual()
  if (sub) return { site: sub, basename: '/' }
  const m = window.location.pathname.match(/^\/(store|galeria|painel|formacoes)(\/|$)/)
  if (m) return { site: m[1], basename: `/${m[1]}` }
  return { site: 'home', basename: '/' }
}

/** Link absoluto para qualquer um dos três sites, respeitando o ambiente atual. */
export function urlDo(site, caminho = '/') {
  const { hostname, port, protocol } = window.location
  const usaSubdominios = hostname.endsWith(DOMINIO) || (hostname.endsWith('localhost') && subdominioAtual())
  if (hostname.endsWith(DOMINIO)) {
    return `https://${site === 'home' ? '' : site + '.'}${DOMINIO}${caminho}`
  }
  if (usaSubdominios) {
    const p = port ? `:${port}` : ''
    return `${protocol}//${site === 'home' ? '' : site + '.'}localhost${p}${caminho}`
  }
  return `${site === 'home' ? '' : '/' + site}${caminho}`
}
