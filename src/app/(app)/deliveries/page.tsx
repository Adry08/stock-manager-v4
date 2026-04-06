// src/app/(app)/deliveries/page.tsx
'use client'

import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Delivery, Order } from '@/types'
import { Search, Filter, Truck, Calendar, Phone, MapPin, CheckCircle, XCircle, Clock, Eye, ChevronRight } from 'lucide-react'
import Link from 'next/link'
import { useToast } from '@/components/ui/Toast'
import { useResponsive } from '@/hooks/useResponsive'

interface DeliveryWithDetails extends Delivery {
  order: Order & { 
    items?: { quantity: number }[] 
  }
}

type DeliveryStatus = 'pending' | 'shipped' | 'delivered' | 'cancelled'

export default function DeliveriesPage() {
  const { showToast } = useToast()
  const { isMobile } = useResponsive()
  const [, setDeliveries] = useState<DeliveryWithDetails[]>([])
  const [filteredDeliveries, setFilteredDeliveries] = useState<DeliveryWithDetails[]>([])
  const [loading, setLoading] = useState(true)
  const [filters, setFilters] = useState({
    status: '',
    search: '',
    dateFrom: '',
    dateTo: ''
  })
  const [showFilters, setShowFilters] = useState(false)
  const [updating, setUpdating] = useState(false)
  const supabase = createClient()

  const fetchDeliveries = useCallback(async () => {
    let query = supabase
      .from('deliveries')
      .select(`
        *,
        order:orders(*)
      `)
      .order('created_at', { ascending: false })

    if (filters.status) {
      query = query.eq('status', filters.status)
    }

    if (filters.search) {
      query = query.ilike('client_name', `%${filters.search}%`)
    }

    if (filters.dateFrom) {
      query = query.gte('created_at', filters.dateFrom)
    }

    if (filters.dateTo) {
      query = query.lte('created_at', `${filters.dateTo}T23:59:59`)
    }

    const { data, error } = await query

    if (!error && data) {
      setDeliveries(data as DeliveryWithDetails[])
      setFilteredDeliveries(data as DeliveryWithDetails[])
    }
    setLoading(false)
  }, [supabase, filters])

  useEffect(() => {
    fetchDeliveries()

    const channel = supabase
      .channel('deliveries_changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'deliveries' }, () => fetchDeliveries())
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [supabase, fetchDeliveries])

  const updateDeliveryStatus = async (id: string, status: DeliveryStatus) => {
    setUpdating(true)
    const updateData: Partial<Delivery> = { status }
    if (status === 'delivered') {
      updateData.delivered_at = new Date().toISOString()
    }

    const { error } = await supabase
      .from('deliveries')
      .update(updateData)
      .eq('id', id)

    if (error) {
      showToast({
        type: 'error',
        title: 'Erreur',
        message: 'Impossible de mettre à jour le statut'
      })
    } else {
      const statusMessages = {
        pending: 'en attente',
        shipped: 'expédiée',
        delivered: 'livrée',
        cancelled: 'annulée'
      }
      showToast({
        type: 'success',
        title: 'Statut mis à jour',
        message: `Livraison ${statusMessages[status]}`
      })
      fetchDeliveries()
    }
    setUpdating(false)
  }

  const getStatusColor = (status: string) => {
    const colors: Record<string, string> = {
      pending: 'bg-[var(--warning-light)] text-[var(--warning)]',
      shipped: 'bg-[var(--info-light)] text-[var(--info)]',
      delivered: 'bg-[var(--success-light)] text-[var(--success)]',
      cancelled: 'bg-[var(--error-light)] text-[var(--error)]'
    }
    return colors[status] || 'bg-[var(--bg-tertiary)] text-[var(--text-secondary)]'
  }

  const getStatusIcon = (status: string) => {
    switch(status) {
      case 'pending': return <Clock className="h-4 w-4" />
      case 'shipped': return <Truck className="h-4 w-4" />
      case 'delivered': return <CheckCircle className="h-4 w-4" />
      case 'cancelled': return <XCircle className="h-4 w-4" />
      default: return <Clock className="h-4 w-4" />
    }
  }

  const getStatusLabel = (status: string) => {
    const labels: Record<string, string> = {
      pending: 'En attente',
      shipped: 'Expédiée',
      delivered: 'Livrée',
      cancelled: 'Annulée'
    }
    return labels[status] || status
  }

  const getNextStatus = (currentStatus: DeliveryStatus): { next: DeliveryStatus | null; label: string; color: string } => {
    switch(currentStatus) {
      case 'pending':
        return { next: 'shipped', label: 'Expédier', color: 'bg-[var(--info)] hover:bg-[var(--info)]/80' }
      case 'shipped':
        return { next: 'delivered', label: 'Marquer livrée', color: 'bg-[var(--success)] hover:bg-[var(--success)]/80' }
      case 'delivered':
        return { next: null, label: 'Terminée', color: 'bg-[var(--success)]' }
      case 'cancelled':
        return { next: null, label: 'Annulée', color: 'bg-[var(--error)]' }
      default:
        return { next: null, label: 'Inconnu', color: 'bg-[var(--bg-tertiary)]' }
    }
  }

  const resetFilters = () => {
    setFilters({
      status: '',
      search: '',
      dateFrom: '',
      dateTo: ''
    })
    setShowFilters(false)
    showToast({
      type: 'info',
      title: 'Filtres réinitialisés',
      message: 'Toutes les livraisons sont affichées'
    })
  }

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[var(--primary)]"></div>
      </div>
    )
  }

  return (
    <div className="space-y-4 md:space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-[var(--text-primary)]">Livraisons</h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            {filteredDeliveries.length} livraison{filteredDeliveries.length !== 1 ? 's' : ''}
          </p>
        </div>
      </div>

      {/* Barre de recherche et filtres */}
      <div className="flex flex-col gap-3">
        <div className="flex gap-2">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-muted)]" />
            <input
              type="text"
              placeholder="Rechercher par nom du client..."
              value={filters.search}
              onChange={(e) => setFilters({ ...filters, search: e.target.value })}
              className="w-full pl-9 pr-3 py-2 bg-[var(--bg-secondary)] border border-[var(--border)] rounded-xl text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)] transition-all"
            />
          </div>
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`px-3 py-2 rounded-xl border transition-all flex items-center gap-2 ${showFilters ? 'bg-[var(--primary-light)] border-[var(--primary)] text-[var(--primary)]' : 'border-[var(--border)] text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)]'}`}
          >
            <Filter className="h-4 w-4" />
            <span className="hidden sm:inline text-sm">Filtres</span>
          </button>
          {(filters.status || filters.search || filters.dateFrom || filters.dateTo) && (
            <button
              onClick={resetFilters}
              className="px-3 py-2 rounded-xl border border-[var(--border)] text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)] transition-all"
            >
              <XCircle className="h-4 w-4" />
            </button>
          )}
        </div>
        
        {/* Filtres déroulants */}
        {showFilters && (
          <div className="bg-[var(--bg-secondary)] rounded-xl border border-[var(--border)] p-4 animate-fade-in-up">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <select
                value={filters.status}
                onChange={(e) => setFilters({ ...filters, status: e.target.value })}
                className="px-3 py-2 bg-[var(--bg-tertiary)] border border-[var(--border)] rounded-lg text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
              >
                <option value="">Tous les statuts</option>
                <option value="pending">En attente</option>
                <option value="shipped">Expédiée</option>
                <option value="delivered">Livrée</option>
                <option value="cancelled">Annulée</option>
              </select>

              <input
                type="date"
                value={filters.dateFrom}
                onChange={(e) => setFilters({ ...filters, dateFrom: e.target.value })}
                className="px-3 py-2 bg-[var(--bg-tertiary)] border border-[var(--border)] rounded-lg text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                placeholder="Date début"
              />

              <input
                type="date"
                value={filters.dateTo}
                onChange={(e) => setFilters({ ...filters, dateTo: e.target.value })}
                className="px-3 py-2 bg-[var(--bg-tertiary)] border border-[var(--border)] rounded-lg text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                placeholder="Date fin"
              />
            </div>
          </div>
        )}
      </div>

      {/* Liste des livraisons */}
      {filteredDeliveries.length === 0 ? (
        <div className="bg-[var(--bg-secondary)] rounded-2xl border border-[var(--border)] p-8 md:p-12 text-center">
          <Truck className="h-12 w-12 md:h-16 md:w-16 text-[var(--text-muted)] mx-auto mb-4" />
          <h3 className="text-lg font-medium text-[var(--text-primary)] mb-2">Aucune livraison</h3>
          <p className="text-sm text-[var(--text-secondary)]">Les livraisons apparaîtront ici lorsque des commandes seront créées</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-5">
          {filteredDeliveries.map((delivery) => {
            const nextAction = getNextStatus(delivery.status as DeliveryStatus)
            const isDelivered = delivery.status === 'delivered'
            const isCancelled = delivery.status === 'cancelled'
            
            return (
              <div 
                key={delivery.id} 
                className="bg-[var(--bg-secondary)] rounded-2xl border border-[var(--border)] shadow-[var(--shadow)] hover:shadow-[var(--shadow-hover)] transition-all duration-300 overflow-hidden"
              >
                <div className="p-4 md:p-5">
                  {/* En-tête avec statut */}
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <div className={`p-2 rounded-xl ${getStatusColor(delivery.status)}`}>
                        {getStatusIcon(delivery.status)}
                      </div>
                      <div>
                        <h3 className="font-semibold text-[var(--text-primary)]">
                          {delivery.client_name || 'Client inconnu'}
                        </h3>
                        <p className="text-xs text-[var(--text-muted)]">
                          Commande #{delivery.order_id?.slice(0, 8)}... • {new Date(delivery.created_at).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(delivery.status)}`}>
                      {getStatusLabel(delivery.status)}
                    </span>
                  </div>

                  {/* Détails du client */}
                  <div className="space-y-2 mb-4">
                    {delivery.phone && (
                      <div className="flex items-center gap-2 text-sm text-[var(--text-secondary)]">
                        <Phone className="h-4 w-4 text-[var(--text-muted)]" />
                        <span>{delivery.phone}</span>
                      </div>
                    )}
                    {delivery.address && (
                      <div className="flex items-start gap-2 text-sm text-[var(--text-secondary)]">
                        <MapPin className="h-4 w-4 text-[var(--text-muted)] mt-0.5 shrink-0" />
                        <span className="break-words">{delivery.address}</span>
                      </div>
                    )}
                    {delivery.scheduled_at && (
                      <div className="flex items-center gap-2 text-sm text-[var(--text-secondary)]">
                        <Calendar className="h-4 w-4 text-[var(--text-muted)]" />
                        <span>Prévue: {new Date(delivery.scheduled_at).toLocaleDateString()}</span>
                      </div>
                    )}
                  </div>

                  {/* Frais et date de livraison */}
                  <div className="flex flex-wrap justify-between items-center gap-2 mb-4 text-sm">
                    {delivery.delivery_fee > 0 && (
                      <span className="text-[var(--text-secondary)]">
                        Frais: <span className="font-medium text-[var(--text-primary)]">{delivery.delivery_fee.toLocaleString()} MGA</span>
                      </span>
                    )}
                    {delivery.delivered_at && (
                      <span className="text-xs text-[var(--success)] flex items-center gap-1">
                        <CheckCircle className="h-3 w-3" />
                        Livrée le {new Date(delivery.delivered_at).toLocaleDateString()}
                      </span>
                    )}
                  </div>

                  {/* Timeline de statut (masquée sur mobile très petit) */}
                  {!isMobile && (
                    <div className="mt-4 pt-4 border-t border-[var(--border)]">
                      <div className="flex items-center justify-between">
                        {['pending', 'shipped', 'delivered'].map((step, idx) => {
                          const stepStatus = delivery.status
                          
                          let isCompleted = false
                          if (step === 'pending') {
                            isCompleted = stepStatus !== 'cancelled'
                          } else if (step === 'shipped') {
                            isCompleted = stepStatus === 'shipped' || stepStatus === 'delivered'
                          } else if (step === 'delivered') {
                            isCompleted = stepStatus === 'delivered'
                          }
                          
                          const isActive = step === stepStatus
                          const stepLabels = { pending: 'Attente', shipped: 'Expédiée', delivered: 'Livrée' }
                          
                          return (
                            <div key={step} className="flex-1 text-center">
                              <div className={`relative ${idx < 2 ? 'after:absolute after:top-4 after:left-1/2 after:w-full after:h-0.5' : ''} ${
                                isCompleted ? 'after:bg-[var(--success)]' : 'after:bg-[var(--border)]'
                              }`}>
                                <div className={`relative z-10 w-8 h-8 mx-auto rounded-full flex items-center justify-center ${
                                  isCompleted ? 'bg-[var(--success)] text-white' : 
                                  isActive ? 'bg-[var(--primary)] text-white' : 'bg-[var(--bg-tertiary)] text-[var(--text-muted)]'
                                }`}>
                                  {step === 'pending' && <Clock className="h-4 w-4" />}
                                  {step === 'shipped' && <Truck className="h-4 w-4" />}
                                  {step === 'delivered' && <CheckCircle className="h-4 w-4" />}
                                </div>
                              </div>
                              <p className={`text-xs mt-2 ${
                                isCompleted ? 'text-[var(--success)]' : isActive ? 'text-[var(--primary)] font-medium' : 'text-[var(--text-muted)]'
                              }`}>
                                {stepLabels[step as keyof typeof stepLabels]}
                              </p>
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  )}

                  {/* Actions */}
                  <div className="flex flex-col sm:flex-row gap-2 mt-4 pt-4 border-t border-[var(--border)]">
                    {nextAction.next && !isDelivered && !isCancelled && (
                      <button
                        onClick={() => updateDeliveryStatus(delivery.id, nextAction.next!)}
                        disabled={updating}
                        className={`flex-1 px-4 py-2 ${nextAction.color} text-white rounded-xl text-sm font-medium transition-all disabled:opacity-50`}
                      >
                        {nextAction.label}
                      </button>
                    )}
                    <Link
                      href={`/orders/${delivery.order_id}`}
                      className="flex-1 px-4 py-2 border border-[var(--border)] text-[var(--text-secondary)] rounded-xl hover:bg-[var(--bg-tertiary)] text-sm font-medium text-center transition-all flex items-center justify-center gap-2"
                    >
                      <Eye className="h-4 w-4" />
                      Voir la commande
                      <ChevronRight className="h-3 w-3" />
                    </Link>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}