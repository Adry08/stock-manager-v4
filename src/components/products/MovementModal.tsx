// src/components/products/MovementModal.tsx
'use client'

import { useState, useEffect, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { createMovement } from '@/lib/actions/movements'
import { StockMovement } from '@/types'
import { TrendingUp, TrendingDown, AlertCircle, RefreshCw, Undo, Package, Loader2 } from 'lucide-react'
import { useResponsive } from '@/hooks/useResponsive'
import { Modal } from '@/components/ui/Modal'

interface MovementModalProps {
  isOpen: boolean
  onClose: () => void
  variantId?: string
  variantName?: string
  productName: string
  onSuccess: () => void
}

interface MovementWithUser extends StockMovement {
  user?: {
    email: string
  }
}

type MovementType = 'purchase' | 'sale' | 'adjustment' | 'loss' | 'return'

const movementTypes: { value: MovementType; label: string; color: string; icon: React.FC<{ className?: string }> }[] = [
  { value: 'purchase', label: 'Achat', color: 'success', icon: TrendingUp },
  { value: 'sale', label: 'Vente', color: 'error', icon: TrendingDown },
  { value: 'adjustment', label: 'Ajustement', color: 'warning', icon: RefreshCw },
  { value: 'loss', label: 'Perte', color: 'error', icon: AlertCircle },
  { value: 'return', label: 'Retour', color: 'info', icon: Undo },
]

export function MovementModal({ isOpen, onClose, variantId, variantName, productName, onSuccess }: MovementModalProps) {
  const { isMobile } = useResponsive()
  const [movements, setMovements] = useState<MovementWithUser[]>([])
  const [loading, setLoading] = useState(true)
  const [newMovement, setNewMovement] = useState<{ type: MovementType; quantity: number }>({ type: 'purchase', quantity: 1 })
  const [submitting, setSubmitting] = useState(false)
  const supabase = createClient()

  const fetchMovements = useCallback(async () => {
    if (!variantId) return
    
    const { data } = await supabase
      .from('stock_movements')
      .select(`
        *,
        user:users(email)
      `)
      .eq('variant_id', variantId)
      .order('created_at', { ascending: false })
      .limit(isMobile ? 20 : 50)

    if (data) setMovements(data as MovementWithUser[])
    setLoading(false)
  }, [supabase, variantId, isMobile])

  useEffect(() => {
    if (isOpen && variantId) {
      fetchMovements()
    }
  }, [isOpen, variantId, fetchMovements])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!variantId) return
    
    setSubmitting(true)
    try {
      await createMovement({
        variant_id: variantId,
        type: newMovement.type,
        quantity: newMovement.quantity
      })
      await fetchMovements()
      onSuccess()
      setNewMovement({ type: 'purchase', quantity: 1 })
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Erreur lors de la création du mouvement')
    } finally {
      setSubmitting(false)
    }
  }

  const getMovementColor = (type: string) => {
    const colors: Record<string, string> = {
      purchase: 'bg-[var(--success-light)] text-[var(--success)]',
      sale: 'bg-[var(--error-light)] text-[var(--error)]',
      adjustment: 'bg-[var(--warning-light)] text-[var(--warning)]',
      loss: 'bg-[var(--error-light)] text-[var(--error)]',
      return: 'bg-[var(--info-light)] text-[var(--info)]'
    }
    return colors[type] || 'bg-[var(--bg-tertiary)] text-[var(--text-secondary)]'
  }

  const getMovementIcon = (type: string) => {
    const movement = movementTypes.find(m => m.value === type)
    const Icon = movement?.icon || Package
    return <Icon className="h-4 w-4" />
  }

  const getButtonColor = (type: MovementType) => {
    const colors: Record<MovementType, string> = {
      purchase: 'bg-[var(--success)] hover:bg-[var(--success)]/80',
      sale: 'bg-[var(--error)] hover:bg-[var(--error)]/80',
      adjustment: 'bg-[var(--warning)] hover:bg-[var(--warning)]/80',
      loss: 'bg-[var(--error)] hover:bg-[var(--error)]/80',
      return: 'bg-[var(--info)] hover:bg-[var(--info)]/80'
    }
    return colors[type]
  }

  const title = variantName 
    ? `${productName} - ${variantName}`
    : productName

  const currentMovementType = movementTypes.find(m => m.value === newMovement.type)

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      icon={<Package className="h-5 w-5 text-[var(--primary)]" />}
      maxWidth="lg"
    >
      {/* Formulaire d'ajout */}
      <form onSubmit={handleSubmit} className="mb-6 p-4 bg-[var(--bg-tertiary)] rounded-xl">
        <h3 className="font-medium text-[var(--text-primary)] mb-3 text-sm">Ajouter un mouvement</h3>
        <div className="flex flex-col sm:flex-row gap-3">
          <select
            value={newMovement.type}
            onChange={(e) => setNewMovement({ ...newMovement, type: e.target.value as MovementType })}
            className="flex-1 px-3 py-2.5 bg-[var(--bg-secondary)] border border-[var(--border)] rounded-xl text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
          >
            {movementTypes.map((type) => (
              <option key={type.value} value={type.value}>
                {type.label}
              </option>
            ))}
          </select>
          <input
            type="number"
            min="1"
            value={newMovement.quantity}
            onChange={(e) => setNewMovement({ ...newMovement, quantity: parseInt(e.target.value) || 1 })}
            className="w-full sm:w-24 px-3 py-2.5 bg-[var(--bg-secondary)] border border-[var(--border)] rounded-xl text-center text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
          />
          <button
            type="submit"
            disabled={submitting}
            className={`px-4 py-2.5 rounded-xl text-white transition-colors ${getButtonColor(newMovement.type)} disabled:opacity-50 flex items-center justify-center gap-2`}
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              `Ajouter ${currentMovementType?.label}`
            )}
          </button>
        </div>
      </form>

      {/* Liste des mouvements */}
      <h3 className="font-medium text-[var(--text-primary)] mb-3 text-sm">Historique</h3>
      {loading ? (
        <div className="text-center py-8 text-[var(--text-secondary)]">
          <Loader2 className="h-8 w-8 animate-spin mx-auto mb-3 text-[var(--primary)]" />
          Chargement...
        </div>
      ) : movements.length === 0 ? (
        <div className="text-center py-8 text-[var(--text-secondary)]">
          <Package className="h-12 w-12 mx-auto mb-3 opacity-50" />
          <p>Aucun mouvement</p>
        </div>
      ) : (
        <div className="space-y-2 max-h-[400px] overflow-y-auto">
          {movements.map((movement) => (
            <div
              key={movement.id}
              className="flex flex-col sm:flex-row sm:items-center justify-between p-3 bg-[var(--bg-tertiary)] rounded-xl hover:bg-[var(--bg-tertiary)]/70 transition-colors gap-2"
            >
              <div className="flex items-center gap-3">
                <div className={`p-2 rounded-lg ${getMovementColor(movement.type)}`}>
                  {getMovementIcon(movement.type)}
                </div>
                <div>
                  <p className="font-medium text-[var(--text-primary)] text-sm">
                    {movement.type === 'purchase' && '+'}
                    {movement.type === 'sale' && '-'}
                    {movement.type === 'adjustment' && '±'}
                    {movement.type === 'loss' && '-'}
                    {movement.type === 'return' && '+'}
                    {movement.quantity} unités
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">
                    {new Date(movement.created_at).toLocaleString()}
                    {movement.user && ` • par ${movement.user.email}`}
                  </p>
                </div>
              </div>
              <span className={`px-2 py-1 rounded-full text-xs font-medium ${getMovementColor(movement.type)} self-start sm:self-center`}>
                {movement.type === 'purchase' ? 'ACHAT' :
                 movement.type === 'sale' ? 'VENTE' :
                 movement.type === 'adjustment' ? 'AJUSTEMENT' :
                 movement.type === 'loss' ? 'PERTE' : 'RETOUR'}
              </span>
            </div>
          ))}
        </div>
      )}
    </Modal>
  )
}