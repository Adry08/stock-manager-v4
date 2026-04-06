// src/app/(app)/orders/[id]/page.tsx
'use client'

import { useEffect, useState, useCallback } from 'react'
import { useParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { OrderItem, Delivery } from '@/types'
import { ArrowLeft, Truck, CheckCircle, Printer, Package, Clock, MapPin, Phone, User } from 'lucide-react'
import Link from 'next/link'
import { useToast } from '@/components/ui/Toast'
import { useResponsive } from '@/hooks/useResponsive'

interface OrderWithDetails {
  id: string
  total_amount: number | null
  status: 'pending' | 'processing' | 'completed' | 'cancelled'
  created_at: string
  items: (OrderItem & { variant: { name: string; sku: string | null; product: { name: string } } })[]
  delivery: Delivery | null
}

export default function OrderDetailPage() {
  const { showToast } = useToast()
  useResponsive()
  const params = useParams()
  const orderId = params.id as string
  
  const [order, setOrder] = useState<OrderWithDetails | null>(null)
  const [loading, setLoading] = useState(true)
  const [updating, setUpdating] = useState(false)
  const supabase = createClient()

  const fetchOrder = useCallback(async () => {
    const { data, error } = await supabase
      .from('orders')
      .select(`
        *,
        items:order_items(
          *,
          variant:product_variants(
            name,
            sku,
            product:products(name)
          )
        ),
        delivery:deliveries(*)
      `)
      .eq('id', orderId)
      .single()

    if (!error && data) {
      setOrder(data as OrderWithDetails)
    }
    setLoading(false)
  }, [supabase, orderId])

  useEffect(() => {
    fetchOrder()
  }, [fetchOrder])

  const updateOrderStatus = async (status: 'pending' | 'processing' | 'completed' | 'cancelled') => {
    setUpdating(true)
    const { error } = await supabase
      .from('orders')
      .update({ status })
      .eq('id', orderId)

    if (error) {
      showToast({
        type: 'error',
        title: 'Erreur',
        message: 'Impossible de mettre à jour le statut'
      })
    } else {
      const statusLabels = {
        pending: 'en attente',
        processing: 'en cours',
        completed: 'terminée',
        cancelled: 'annulée'
      }
      showToast({
        type: 'success',
        title: 'Statut mis à jour',
        message: `Commande ${statusLabels[status]}`
      })
      fetchOrder()
    }
    setUpdating(false)
  }

  const updateDeliveryStatus = async (status: 'pending' | 'shipped' | 'delivered' | 'cancelled') => {
    if (!order?.delivery) return
    setUpdating(true)
    
    const updateData: Partial<Delivery> = { status }
    if (status === 'delivered') {
      updateData.delivered_at = new Date().toISOString()
    }
    
    const { error } = await supabase
      .from('deliveries')
      .update(updateData)
      .eq('id', order.delivery.id)

    if (error) {
      showToast({
        type: 'error',
        title: 'Erreur',
        message: 'Impossible de mettre à jour la livraison'
      })
    } else {
      const statusLabels = {
        pending: 'en attente',
        shipped: 'expédiée',
        delivered: 'livrée',
        cancelled: 'annulée'
      }
      showToast({
        type: 'success',
        title: 'Livraison mise à jour',
        message: `Livraison ${statusLabels[status]}`
      })
      fetchOrder()
    }
    setUpdating(false)
  }

  const getStatusColor = (status: string) => {
    const colors: Record<string, string> = {
      pending: 'bg-[var(--warning-light)] text-[var(--warning)]',
      processing: 'bg-[var(--info-light)] text-[var(--info)]',
      completed: 'bg-[var(--success-light)] text-[var(--success)]',
      cancelled: 'bg-[var(--error-light)] text-[var(--error)]',
      shipped: 'bg-[var(--info-light)] text-[var(--info)]',
      delivered: 'bg-[var(--success-light)] text-[var(--success)]'
    }
    return colors[status] || 'bg-[var(--bg-tertiary)] text-[var(--text-secondary)]'
  }

  const getStatusLabel = (status: string) => {
    const labels: Record<string, string> = {
      pending: 'En attente',
      processing: 'En cours',
      completed: 'Terminée',
      cancelled: 'Annulée',
      shipped: 'Expédiée',
      delivered: 'Livrée'
    }
    return labels[status] || status
  }

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[var(--primary)]"></div>
      </div>
    )
  }

  if (!order) {
    return (
      <div className="text-center py-12">
        <p className="text-[var(--text-secondary)]">Commande non trouvée</p>
        <Link href="/orders" className="text-[var(--primary)] hover:text-[var(--primary-hover)] mt-2 inline-block">
          Retour aux commandes
        </Link>
      </div>
    )
  }

  const isOrderLocked = order.status === 'completed' || order.status === 'cancelled'

  return (
    <div className="space-y-4 md:space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link 
            href="/orders" 
            className="p-2 hover:bg-[var(--bg-tertiary)] rounded-xl transition-colors"
          >
            <ArrowLeft className="h-5 w-5 text-[var(--text-secondary)]" />
          </Link>
          <div>
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-xl md:text-2xl font-bold text-[var(--text-primary)]">
                Commande #{order.id.slice(0, 8)}...
              </h1>
              <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(order.status)}`}>
                {getStatusLabel(order.status)}
              </span>
            </div>
            <p className="text-sm text-[var(--text-secondary)] mt-1">
              Créée le {new Date(order.created_at).toLocaleString()}
            </p>
          </div>
        </div>
        <button
          onClick={() => window.print()}
          className="p-2 text-[var(--text-secondary)] hover:text-[var(--primary)] rounded-xl hover:bg-[var(--primary-light)] transition-colors self-start sm:self-center"
        >
          <Printer className="h-5 w-5" />
        </button>
      </div>

      <div className="flex flex-col lg:flex-row gap-6">
        {/* Order Items - Colonne gauche */}
        <div className="lg:flex-1">
          <div className="bg-[var(--bg-secondary)] rounded-2xl border border-[var(--border)] shadow-[var(--shadow)] overflow-hidden">
            <div className="px-4 md:px-6 py-4 border-b border-[var(--border)]">
              <h2 className="text-lg font-semibold text-[var(--text-primary)] flex items-center gap-2">
                <Package className="h-5 w-5 text-[var(--primary)]" />
                Articles commandés
              </h2>
            </div>
            <div className="divide-y divide-[var(--border)]">
              {order.items.map((item) => (
                <div key={item.id} className="px-4 md:px-6 py-4">
                  <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2">
                    <div>
                      <p className="font-medium text-[var(--text-primary)]">
                        {item.variant.product.name} - {item.variant.name}
                      </p>
                      <p className="text-sm text-[var(--text-secondary)]">
                        SKU: {item.variant.sku || 'N/A'} • Qté: {item.quantity}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold text-[var(--text-primary)]">
                        {(item.price * item.quantity).toLocaleString()} MGA
                      </p>
                      <p className="text-xs text-[var(--text-muted)]">
                        {item.price.toLocaleString()} MGA / unité
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div className="px-4 md:px-6 py-4 border-t border-[var(--border)] bg-[var(--bg-tertiary)]">
              <div className="flex justify-between items-center">
                <span className="font-semibold text-[var(--text-primary)]">Total</span>
                <span className="text-xl font-bold text-[var(--primary)]">
                  {order.total_amount?.toLocaleString()} MGA
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Order Info - Colonne droite */}
        <div className="lg:w-80 space-y-4">
          {/* Status Card */}
          <div className="bg-[var(--bg-secondary)] rounded-2xl border border-[var(--border)] shadow-[var(--shadow)] p-4 md:p-5">
            <h3 className="font-semibold text-[var(--text-primary)] mb-4 flex items-center gap-2">
              <Clock className="h-4 w-4 text-[var(--primary)]" />
              Statut de la commande
            </h3>
            <div className="space-y-2">
              {(['pending', 'processing', 'completed', 'cancelled'] as const).map((status) => (
                <button
                  key={status}
                  onClick={() => updateOrderStatus(status)}
                  disabled={updating || isOrderLocked}
                  className={`w-full px-4 py-2.5 rounded-xl text-left flex items-center justify-between transition-all ${
                    order.status === status
                      ? getStatusColor(status)
                      : 'bg-[var(--bg-tertiary)] text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)]/70'
                  } ${isOrderLocked && status !== order.status ? 'opacity-50 cursor-not-allowed' : ''}`}
                >
                  <span className="text-sm font-medium">{getStatusLabel(status)}</span>
                  {order.status === status && <CheckCircle className="h-4 w-4" />}
                </button>
              ))}
            </div>
          </div>

          {/* Delivery Card */}
          {order.delivery && (
            <div className="bg-[var(--bg-secondary)] rounded-2xl border border-[var(--border)] shadow-[var(--shadow)] p-4 md:p-5">
              <h3 className="font-semibold text-[var(--text-primary)] mb-4 flex items-center gap-2">
                <Truck className="h-4 w-4 text-[var(--primary)]" />
                Livraison
              </h3>
              
              <div className="space-y-3 text-sm mb-4">
                <div className="flex items-start gap-2">
                  <User className="h-4 w-4 text-[var(--text-muted)] mt-0.5" />
                  <span className="text-[var(--text-primary)]">{order.delivery.client_name}</span>
                </div>
                {order.delivery.phone && (
                  <div className="flex items-center gap-2">
                    <Phone className="h-4 w-4 text-[var(--text-muted)]" />
                    <span className="text-[var(--text-secondary)]">{order.delivery.phone}</span>
                  </div>
                )}
                {order.delivery.address && (
                  <div className="flex items-start gap-2">
                    <MapPin className="h-4 w-4 text-[var(--text-muted)] mt-0.5" />
                    <span className="text-[var(--text-secondary)] flex-1">{order.delivery.address}</span>
                  </div>
                )}
                {order.delivery.delivery_fee > 0 && (
                  <div className="flex justify-between pt-2 border-t border-[var(--border)]">
                    <span className="text-[var(--text-secondary)]">Frais de livraison:</span>
                    <span className="font-medium text-[var(--text-primary)]">{order.delivery.delivery_fee.toLocaleString()} MGA</span>
                  </div>
                )}
                {order.delivery.scheduled_at && (
                  <p className="text-xs text-[var(--text-muted)]">
                    Prévue le: {new Date(order.delivery.scheduled_at).toLocaleString()}
                  </p>
                )}
                {order.delivery.delivered_at && (
                  <p className="text-xs text-[var(--success)]">
                    Livrée le: {new Date(order.delivery.delivered_at).toLocaleString()}
                  </p>
                )}
              </div>
              
              <div className="space-y-2 pt-2 border-t border-[var(--border)]">
                {(['pending', 'shipped', 'delivered', 'cancelled'] as const).map((status) => {
                  const isActive = order.delivery?.status === status
                  const isDisabled = updating || order.delivery?.status === 'delivered' || order.delivery?.status === 'cancelled'
                  
                  return (
                    <button
                      key={status}
                      onClick={() => updateDeliveryStatus(status)}
                      disabled={isDisabled}
                      className={`w-full px-4 py-2 rounded-xl text-left flex items-center justify-between transition-all text-sm ${
                        isActive
                          ? getStatusColor(status)
                          : 'bg-[var(--bg-tertiary)] text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)]/70'
                      } ${isDisabled && !isActive ? 'opacity-50 cursor-not-allowed' : ''}`}
                    >
                      <span>{getStatusLabel(status)}</span>
                      {isActive && <CheckCircle className="h-4 w-4" />}
                    </button>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}