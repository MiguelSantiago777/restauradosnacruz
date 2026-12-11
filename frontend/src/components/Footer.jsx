import { urlDo } from '../lib/sites'
import { contatos } from '../content'
import { IconeInsta } from './Header'

export default function Footer() {
  return (
    <footer className="rodape">
      <div className="rodape__inner">
        <div className="rodape__marca">
          <img src="/brand/logo.png" alt="Restaurados na Cruz" />
          <p className="rodape__verso">“Já não sou eu que vivo, é Cristo que vive em mim.”<span>Gl 2,20</span></p>
        </div>
        <nav className="rodape__col" aria-label="Sites">
          <h4>Navegue</h4>
          <a href={urlDo('home')}>Comunidade</a>
          <a href={urlDo('store')}>Store</a>
          <a href={urlDo('galeria')}>Galeria de eventos</a>
        </nav>
        <div className="rodape__col">
          <h4>Contato</h4>
          <a href={contatos.instagram} target="_blank" rel="noreferrer"><IconeInsta /> {contatos.instagramUser}</a>
          {contatos.email && <a href={`mailto:${contatos.email}`}>{contatos.email}</a>}
        </div>
      </div>
      <div className="rodape__base">
        <span>© {new Date().getFullYear()} Restaurados na Cruz</span>
        <span>Santa Elena Guerra · São Padre Pio · São João Paulo II — rogai por nós</span>
      </div>
    </footer>
  )
}
