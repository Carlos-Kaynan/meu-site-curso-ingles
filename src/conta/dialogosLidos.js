import { useEffect, useSyncExternalStore } from 'react'
import { auth, usarEmulador } from './firebase'
import { useUsuario } from './sessao'

// Quais diálogos o aluno já marcou como lidos. Só existe para quem fez login:
// fica na conta, no Firestore, no documento  usuarios/{id do aluno}/dialogos/lidos  →  { numeros: [1, 3, 7] }
// (as regras de segurança já deixam cada aluno gravar dentro da própria pasta).

// A parte do Firestore só é baixada quando alguém logado precisa dela (import() "preguiçoso").
// Usamos a versão "lite" (leve): só lê e grava documentos, sem tempo real nem modo offline,
// para não deixar a página principal mais pesada para quem não tem conta.
let firestorePronto = null
function carregarFirestore() {
  firestorePronto ??= import('firebase/firestore/lite').then((firestore) => {
    const banco = firestore.getFirestore(auth.app)
    if (usarEmulador) firestore.connectFirestoreEmulator(banco, '127.0.0.1', 8080)
    return { firestore, banco }
  })
  return firestorePronto
}

async function lerDaConta(uid) {
  const { firestore, banco } = await carregarFirestore()
  const snap = await firestore.getDoc(firestore.doc(banco, `usuarios/${uid}/dialogos/lidos`))
  return snap.exists() ? (snap.data().numeros ?? []) : []
}

async function gravarNaConta(uid, numeros) {
  const { firestore, banco } = await carregarFirestore()
  await firestore.setDoc(firestore.doc(banco, `usuarios/${uid}/dialogos/lidos`), {
    numeros,
    atualizadoEm: new Date().toISOString(),
  })
}

// Guardado fora dos componentes, para a lista e a tela do diálogo verem a mesma informação.
// numeros: null enquanto carrega; depois, a lista de números lidos.
let estado = { uid: null, numeros: null }
const ouvintes = new Set()
function mudarEstado(novo) {
  estado = novo
  ouvintes.forEach((avisar) => avisar())
}
function inscrever(avisar) {
  ouvintes.add(avisar)
  return () => ouvintes.delete(avisar)
}

// Hook para os componentes. Devolve:
//   ativo      → false se as contas estiverem desligadas (nada aparece)
//   logado     → se há alguém logado
//   carregando → enquanto busca a lista na conta
//   estaLido(numero) e alternar(numero) → para o selo "✓ Lido" e o botão
export function useDialogosLidos() {
  const usuario = useUsuario()
  const uid = usuario?.uid ?? null
  const atual = useSyncExternalStore(inscrever, () => estado)

  // Quando alguém entra, busca a lista na conta; quando sai, esquece a lista.
  useEffect(() => {
    if (!uid) {
      if (estado.uid) mudarEstado({ uid: null, numeros: null })
      return
    }
    if (estado.uid === uid) return
    mudarEstado({ uid, numeros: null })
    lerDaConta(uid)
      .then((numeros) => estado.uid === uid && mudarEstado({ uid, numeros }))
      .catch(() => estado.uid === uid && mudarEstado({ uid, numeros: [] }))
  }, [uid])

  const numeros = atual.uid === uid && atual.numeros ? atual.numeros : []

  // Marca ou desmarca. A tela muda na hora; se a gravação falhar, volta como estava e devolve false.
  async function alternar(numero) {
    if (!uid || !atual.numeros) return false
    const antes = estado.numeros
    const depois = antes.includes(numero) ? antes.filter((n) => n !== numero) : [...antes, numero].sort((a, b) => a - b)
    mudarEstado({ uid, numeros: depois })
    try {
      await gravarNaConta(uid, depois)
      return true
    } catch {
      if (estado.uid === uid) mudarEstado({ uid, numeros: antes })
      return false
    }
  }

  return {
    ativo: Boolean(auth),
    logado: Boolean(usuario),
    carregando: usuario === undefined || (Boolean(uid) && (atual.uid !== uid || atual.numeros === null)),
    quantos: numeros.length,
    estaLido: (numero) => numeros.includes(numero),
    alternar,
  }
}
