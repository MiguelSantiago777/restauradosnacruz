import { StrictMode, lazy, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { detectarSite } from './lib/sites'
import './styles/base.css'

const apps = {
  home: lazy(() => import('./sites/home/Home')),
  store: lazy(() => import('./sites/store/Store')),
  galeria: lazy(() => import('./sites/galeria/Galeria')),
  painel: lazy(() => import('./sites/painel/Painel')),
  formacoes: lazy(() => import('./sites/formacoes/Formacoes')),
}

const { site, basename } = detectarSite()
const App = apps[site]
document.documentElement.dataset.site = site

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter basename={basename}>
      <Suspense fallback={<div className="carregando" />}>
        <App />
      </Suspense>
    </BrowserRouter>
  </StrictMode>,
)
