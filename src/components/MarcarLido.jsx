import { useState } from 'react'
import { useDialogosLidos } from '../conta/dialogosLidos'

// Fim do diálogo: botão "Marcar como lido" (só para quem fez login).
function MarcarLido({ numero }) {
  const { ativo, logado, carregando, estaLido, alternar } = useDialogosLidos()
  const [erro, setErro] = useState('')

  if (!ativo) return null // contas desligadas: não mostra nada

  if (!logado && !carregando) {
    return (
      <p className="marcar-lido marcar-lido-convite">
        🔒 <a href="#/entrar">Entre na sua conta</a> para marcar os diálogos que você já leu.
      </p>
    )
  }

  const lido = estaLido(numero)

  async function clicar() {
    setErro('')
    const deuCerto = await alternar(numero)
    if (!deuCerto) setErro('Não foi possível salvar. Confira sua internet e tente de novo.')
  }

  return (
    <div className={`marcar-lido ${lido ? 'lido' : ''}`}>
      <p className="marcar-lido-texto">{lido ? '✅ Você já leu este diálogo.' : 'Terminou de ler? Marque para acompanhar seu progresso.'}</p>
      <button
        type="button"
        className={`botao ${lido ? 'botao-contorno' : 'botao-principal'}`}
        onClick={clicar}
        disabled={carregando}
        aria-pressed={lido}
      >
        {carregando ? 'Carregando…' : lido ? 'Desmarcar' : '✓ Marcar como lido'}
      </button>
      {erro && (
        <p className="marcar-lido-erro" role="alert">
          {erro}
        </p>
      )}
    </div>
  )
}

export default MarcarLido
