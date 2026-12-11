import { useEffect, useState } from 'react'
import { dataHora, req } from './painelApi'
import { Cabecalho, Carregando, Confirmar, Gaveta, useAviso } from './Painel'
import { urlDo } from '../../lib/sites'

export default function Membros() {
  const [dados, setDados] = useState(null)
  const [busca, setBusca] = useState('')
  const [criando, setCriando] = useState(false)
  const [editando, setEditando] = useState(null)
  const [acesso, setAcesso] = useState(null) // { membro, senha } para mostrar/enviar
  const [novaSenha, setNovaSenha] = useState(null)
  const [linkSenha, setLinkSenha] = useState(null) // { membro, uid, token }
  const avisar = useAviso()

  const carregar = (q = busca) => req(`/membros/${q ? `?q=${encodeURIComponent(q)}` : ''}`).then(setDados).catch((e) => avisar(e.message, 'erro'))
  useEffect(() => { const t = setTimeout(() => carregar(busca), 250); return () => clearTimeout(t) }, [busca]) // eslint-disable-line

  const alternarAtivo = async (m) => {
    try {
      await req(`/membros/${m.id}/`, { metodo: 'POST', json: { ativo: !m.ativo } })
      avisar(m.ativo ? `Acesso de ${m.nome || m.usuario} desativado.` : `Acesso de ${m.nome || m.usuario} reativado.`)
      carregar()
    } catch (e) { avisar(e.message, 'erro') }
  }

  const gerarLink = async (m) => {
    try { setLinkSenha(await req(`/membros/${m.id}/`, { metodo: 'POST', json: { acao: 'link_senha' } })) }
    catch (e) { avisar(e.message, 'erro') }
  }

  const gerarSenha = async () => {
    try {
      const d = await req(`/membros/${novaSenha.id}/`, { metodo: 'POST', json: { acao: 'nova_senha' } })
      setNovaSenha(null); setAcesso(d); carregar()
    } catch (e) { avisar(e.message, 'erro') }
  }

  return (
    <>
      <Cabecalho titulo="Membros" sub="Quem pode entrar na área de formações. Crie o acesso e envie usuário e senha pelo WhatsApp.">
        <button className="p-btn p-btn--claro" onClick={() => setCriando(true)}>+ Novo membro</button>
      </Cabecalho>
      <div className="p-filtros">
        <input className="p-busca" type="search" placeholder="Buscar por nome, usuário ou e-mail" value={busca} onChange={(e) => setBusca(e.target.value)} />
        {dados && <span className="p-mudo">{dados.membros.length} pessoa(s)</span>}
      </div>
      {!dados ? <Carregando /> : dados.membros.length === 0 ? <p className="p-vazio">Ninguém encontrado.</p> : (
        <div className="p-tabela p-membros">
          <div className="p-tabela__cab"><span>Nome</span><span>Usuário</span><span>Progresso</span><span>Último acesso</span><span /></div>
          {dados.membros.map((m) => (
            <div key={m.id} className={`p-tabela__linha ${!m.ativo ? 'p-membros--inativo' : ''}`}>
              <span><strong>{m.nome || '—'}</strong><small className="p-mudo">{m.email}</small></span>
              <span className="p-mono">{m.usuario}{m.equipe && <em className="p-selo p-selo--ouro">Equipe</em>}{!m.ativo && <em className="p-selo">Inativo</em>}{m.ativo && m.senha_provisoria && <em className="p-selo" title="Ainda não criou a própria senha">1º acesso pendente</em>}</span>
              <span>{m.aulas_concluidas}/{dados.total_aulas} aulas</span>
              <span className="p-mudo">{m.ultimo_acesso ? dataHora(m.ultimo_acesso) : 'nunca entrou'}</span>
              <span className="p-membros__acoes">
                <button className="p-link" onClick={() => setEditando(m)}>Editar</button>
                <button className="p-link" onClick={() => gerarLink(m)} disabled={!m.ativo}>Link de nova senha</button>
                <button className="p-link" onClick={() => setNovaSenha(m)}>Senha provisória</button>
                <button className="p-link" onClick={() => alternarAtivo(m)}>{m.ativo ? 'Desativar' : 'Reativar'}</button>
              </span>
            </div>
          ))}
        </div>
      )}

      {(criando || editando) && (
        <GavetaMembro inicial={editando} onFechar={() => { setCriando(false); setEditando(null) }}
          onSalvo={(d) => { setCriando(false); setEditando(null); carregar(); if (d.senha) setAcesso(d) }} />
      )}
      {novaSenha && (
        <Confirmar texto={`Voltar ${novaSenha.nome || novaSenha.usuario} para a senha provisória?`}
          detalhe="A senha atual deixa de funcionar na hora, a pessoa sai dos aparelhos em que estava logada e vai criar uma nova no próximo acesso. Para quem esqueceu a senha, prefira o link."
          botao="Gerar senha" onSim={gerarSenha} onNao={() => setNovaSenha(null)} />
      )}
      {acesso && <Acesso dados={acesso} onFechar={() => setAcesso(null)} />}
      {linkSenha && <LinkSenha dados={linkSenha} onFechar={() => setLinkSenha(null)} />}
    </>
  )
}

function GavetaMembro({ inicial, onFechar, onSalvo }) {
  const [f, setF] = useState({ nome: inicial?.nome || '', email: inicial?.email || '', usuario: '' })
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const avisar = useAviso()

  const salvar = async (e) => {
    e.preventDefault()
    setSalvando(true); setErro('')
    try {
      const d = inicial
        ? await req(`/membros/${inicial.id}/`, { metodo: 'POST', json: { nome: f.nome, email: f.email } })
        : await req('/membros/', { metodo: 'POST', json: f })
      if (inicial) avisar('Dados atualizados.')
      onSalvo(d)
    } catch (err) { setErro(err.message) } finally { setSalvando(false) }
  }

  return (
    <Gaveta titulo={inicial ? 'Editar membro' : 'Novo membro'} onFechar={onFechar} rodape={<>
      <button className="p-btn" type="button" onClick={onFechar}>Cancelar</button>
      <button className="p-btn p-btn--claro" form="form-membro" disabled={salvando}>{salvando ? 'Salvando…' : inicial ? 'Salvar' : 'Criar acesso'}</button>
    </>}>
      <form id="form-membro" className="p-form" onSubmit={salvar}>
        <label className="p-campo">Nome completo<input required autoFocus maxLength={300} value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} /></label>
        <label className="p-campo">E-mail <small>(opcional, também serve para entrar)</small><input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
        {!inicial && <label className="p-campo">Usuário <small>(opcional: se ficar vazio, criamos a partir do e-mail ou nome)</small><input maxLength={150} value={f.usuario} onChange={(e) => setF({ ...f, usuario: e.target.value.replace(/\s/g, '').toLowerCase() })} /></label>}
        {!inicial && <p className="p-obs">Uma senha provisória é gerada automaticamente. A pessoa pode trocar depois em “Minha conta”.</p>}
        {inicial && <p className="p-obs">Usuário: {inicial.usuario}</p>}
        {erro && <p className="p-erro">{erro}</p>}
      </form>
    </Gaveta>
  )
}

function Acesso({ dados, onFechar }) {
  const { membro, senha } = dados
  const link = new URL(urlDo('formacoes'), window.location.href).href
  const texto = `Paz e bem, ${membro.nome.split(' ')[0] || membro.usuario}! 🙏\n\nSeu acesso às formações da Restaurados na Cruz:\n${link}\n\nUsuário: ${membro.usuario}\nSenha provisória: ${senha}\n\nNo primeiro acesso você vai criar a sua própria senha.`
  const [copiado, setCopiado] = useState(false)
  const copiar = async () => {
    try { await navigator.clipboard.writeText(texto); setCopiado(true) } catch { setCopiado(false) }
  }
  return (
    <div className="p-gaveta-fundo p-gaveta-fundo--centro">
      <div className="p-confirmar p-acesso" role="dialog" aria-modal="true">
        <h3>Acesso de {membro.nome || membro.usuario}</h3>
        <p>Envie para a pessoa. No primeiro acesso ela é obrigada a criar a própria senha.</p>
        <dl>
          <dt>Endereço</dt><dd>{link}</dd>
          <dt>Usuário</dt><dd className="p-mono">{membro.usuario}</dd>
          <dt>Senha provisória</dt><dd className="p-mono p-acesso__senha">{senha}</dd>
        </dl>
        <div className="p-confirmar__acoes">
          <button className="p-btn" onClick={copiar}>{copiado ? 'Mensagem copiada ✓' : 'Copiar mensagem'}</button>
          <a className="p-btn" href={`https://wa.me/?text=${encodeURIComponent(texto)}`} target="_blank" rel="noreferrer">Enviar no WhatsApp</a>
          <button className="p-btn p-btn--claro" onClick={onFechar}>Pronto</button>
        </div>
      </div>
    </div>
  )
}

function LinkSenha({ dados, onFechar }) {
  const { membro, uid, token } = dados
  const link = new URL(urlDo('formacoes', `/redefinir/${uid}/${token}`), window.location.href).href
  const texto = `Paz e bem, ${membro.nome.split(' ')[0] || membro.usuario}! 🙏\n\nAqui está o link para criar uma nova senha na área de formações da Restaurados na Cruz:\n${link}\n\nSeu usuário é ${membro.usuario}. O link vale por 3 dias e só funciona uma vez.`
  const [copiado, setCopiado] = useState(false)
  const copiar = async () => {
    try { await navigator.clipboard.writeText(texto); setCopiado(true) } catch { setCopiado(false) }
  }
  return (
    <div className="p-gaveta-fundo p-gaveta-fundo--centro">
      <div className="p-confirmar p-acesso" role="dialog" aria-modal="true">
        <h3>Link de nova senha para {membro.nome || membro.usuario}</h3>
        <p>A pessoa abre o link, cria a senha nova e já entra. Vale por <strong>3 dias</strong> e só uma vez. A senha antiga continua valendo até ela trocar.</p>
        <dl>
          <dt>Usuário</dt><dd className="p-mono">{membro.usuario}</dd>
          <dt>Link</dt><dd className="p-mono p-acesso__link">{link}</dd>
        </dl>
        <div className="p-confirmar__acoes">
          <button className="p-btn" onClick={copiar}>{copiado ? 'Mensagem copiada ✓' : 'Copiar mensagem'}</button>
          <a className="p-btn" href={`https://wa.me/?text=${encodeURIComponent(texto)}`} target="_blank" rel="noreferrer">Enviar no WhatsApp</a>
          <button className="p-btn p-btn--claro" onClick={onFechar}>Pronto</button>
        </div>
      </div>
    </div>
  )
}
