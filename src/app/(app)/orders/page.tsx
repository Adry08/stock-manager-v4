// src/app/(app)/orders/page.tsx
'use client'

import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { OrderItem, Delivery } from '@/types'
import { Plus, Eye, Package, Truck, CheckCircle, Clock, Search, Filter, X } from 'lucide-react'
import Link from 'next/link'
import { CreateOrderModal } from '@/components/orders/CreateOrderModal'
import { useResponsive } from '@/hooks/useResponsive'
import { useToast } from '@/components/ui/Toast'

interface OrderWithDetails {
  id: string
  total_amount: number | null
  status: 'pending' | 'processing' | 'completed' | 'cancelled'
  created_at: string
  items: (OrderItem & { variant: { name: string; sku: string | null; product: { name: string } } })[]
  delivery: (Delivery & { status: string; client_name: string }) | null
}

export default function OrdersPage() {
  const { isMobile } = useResponsive()
  useToast()
  const [orders, setOrders] = useState<OrderWithDetails[]>([])
  const [filteredOrders, setFilteredOrders] = useState<OrderWithDetails[]>([])
  const [loading, setLoading] = useState(true)
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'processing' | 'completed' | 'cancelled'>('all')
  const [showFilters, setShowFilters] = useState(false)
  const supabase = createClient()

  const fetchOrders = useCallback(async () => {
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
      .order('created_at', { ascending: false })

    if (!error && data) {
      setOrders(data as OrderWithDetails[])
      setFilteredOrders(data as OrderWithDetails[])
    }
    setLoading(false)
  }, [supabase])

  useEffect(() => {
    fetchOrders()

    const channel = supabase
      .channel('orders_changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, () => fetchOrders())
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [supabase, fetchOrders])

  // Filtrer les commandes
  useEffect(() => {
    let filtered = [...orders]
    
    if (searchQuery) {
      filtered = filtered.filter(order => 
        order.id.toLowerCase().includes(searchQuery.toLowerCase())
      )
    }
    
    if (statusFilter !== 'all') {
      filtered = filtered.filter(order => order.status === statusFilter)
    }
    
    setFilteredOrders(filtered)
  }, [searchQuery, statusFilter, orders])

  const getStatusIcon = (status: string) => {
    switch(status) {
      case 'completed': return <CheckCircle className="h-3 w-3 md:h-4 md:w-4" />
      case 'processing': return <Clock className="h-3 w-3 md:h-4 md:w-4" />
      default: return <Clock className="h-3 w-3 md:h-4 md:w-4" />
    }
  }

  const getStatusColor = (status: string) => {
    const colors: Record<string, string> = {
      pending: 'bg-[var(--warning-light)] text-[var(--warning)]',
      processing: 'bg-[var(--info-light)] text-[var(--info)]',
      completed: 'bg-[var(--success-light)] text-[var(--success)]',
      cancelled: 'bg-[var(--error-light)] text-[var(--error)]'
    }
    return colors[status] || 'bg-[var(--bg-tertiary)] text-[var(--text-secondary)]'
  }

  const getDeliveryStatusColor = (status: string) => {
    const colors: Record<string, string> = {
      pending: 'bg-[var(--warning-light)] text-[var(--warning)]',
      shipped: 'bg-[var(--info-light)] text-[var(--info)]',
      delivered: 'bg-[var(--success-light)] text-[var(--success)]',
      cancelled: 'bg-[var(--error-light)] text-[var(--error)]'
    }
    return colors[status] || 'bg-[var(--bg-tertiary)] text-[var(--text-secondary)]'
  }

  const resetFilters = () => {
    setSearchQuery('')
    setStatusFilter('all')
    setShowFilters(false)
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
          <h1 className="text-2xl md:text-3xl font-bold text-[var(--text-primary)]">Commandes</h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            {filteredOrders.length} commande{filteredOrders.length !== 1 ? 's' : ''}
          </p>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className="bg-[var(--primary)] text-white px-3 md:px-4 py-2 rounded-xl flex items-center gap-2 hover:bg-[var(--primary-hover)] transition-all text-sm md:text-base"
        >
          <Plus className="h-4 w-4" /> 
          <span className="hidden sm:inline">Nouvelle commande</span>
        </button>
      </div>

      {/* Barre de recherche et filtres */}
      <div className="flex flex-col gap-3">
        <div className="flex gap-2">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-muted)]" />
            <input
              type="text"
              placeholder="Rechercher par ID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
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
          {(searchQuery || statusFilter !== 'all') && (
            <button
              onClick={resetFilters}
              className="px-3 py-2 rounded-xl border border-[var(--border)] text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)] transition-all"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        
        {/* Filtres déroulants */}
        {showFilters && (
          <div className="bg-[var(--bg-secondary)] rounded-xl border border-[var(--border)] p-4 animate-fade-in-up">
            <div className="flex flex-wrap gap-4">
              <div className="flex-1 min-w-[150px]">
                <label className="text-xs font-medium text-[var(--text-secondary)] mb-1 block">Statut</label>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as 'all' | 'pending' | 'processing' | 'completed' | 'cancelled')}
                  className="w-full px-3 py-2 bg-[var(--bg-tertiary)] border border-[var(--border)] rounded-lg text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                >
                  <option value="all">Tous</option>
                  <option value="pending">En attente</option>
                  <option value="processing">En cours</option>
                  <option value="completed">Terminées</option>
                  <option value="cancelled">Annulées</option>
                </select>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Liste des commandes */}
      {filteredOrders.length === 0 ? (
        <div className="bg-[var(--bg-secondary)] rounded-2xl border border-[var(--border)] p-8 md:p-12 text-center">
          <Package className="h-12 w-12 md:h-16 md:w-16 text-[var(--text-muted)] mx-auto mb-4" />
          <h3 className="text-lg font-medium text-[var(--text-primary)] mb-2">Aucune commande</h3>
          <p className="text-sm text-[var(--text-secondary)] mb-4">Créez votre première commande</p>
          <button
            onClick={() => setShowCreateModal(true)}
            className="bg-[var(--primary)] text-white px-4 py-2 rounded-xl hover:bg-[var(--primary-hover)] transition-all"
          >
            + Nouvelle commande
          </button>
        </div>
      ) : isMobile ? (
        // Vue mobile - Cartes
        <div className="space-y-3">
          {filteredOrders.map((order) => (
            <div key={order.id} className="bg-[var(--bg-secondary)] rounded-2xl border border-[var(--border)] p-4 shadow-[var(--shadow)]">
              <div className="flex justify-between items-start mb-3">
                <div>
                  <p className="font-mono text-sm font-medium text-[var(--text-primary)]">
                    #{order.id.slice(0, 8)}...
                  </p>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5">
                    {new Date(order.created_at).toLocaleDateString()}
                  </p>
                </div>
                <span className={`px-2 py-1 rounded-full text-xs font-medium flex items-center gap-1 ${getStatusColor(order.status)}`}>
                  {getStatusIcon(order.status)}
                  {order.status === 'pending' ? 'En attente' :
                   order.status === 'processing' ? 'En cours' :
                   order.status === 'completed' ? 'Terminée' : 'Annulée'}
                </span>
              </div>
              
              <div className="flex justify-between items-center mb-3">
                <span className="text-sm text-[var(--text-secondary)]">{order.items?.length || 0} article(s)</span>
                <span className="text-lg font-bold text-[var(--text-primary)]">
                  {order.total_amount?.toLocaleString()} MGA
                </span>
              </div>
              
              {order.delivery && (
                <div className="mb-3">
                  <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs ${getDeliveryStatusColor(order.delivery.status)}`}>
                    <Truck className="h-3 w-3" />
                    Livraison: {order.delivery.status === 'pending' ? 'En attente' :
                              order.delivery.status === 'shipped' ? 'Expédiée' :
                              order.delivery.status === 'delivered' ? 'Livrée' : 'Annulée'}
                  </span>
                </div>
              )}
              
              <Link
                href={`/orders/${order.id}`}
                className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-[var(--primary-light)] text-[var(--primary)] rounded-xl text-sm font-medium hover:bg-[var(--primary)] hover:text-white transition-all"
              >
                <Eye className="h-4 w-4" /> Voir détails
              </Link>
            </div>
          ))}
        </div>
      ) : (
        // Vue desktop - Tableau
        <div className="bg-[var(--bg-secondary)] rounded-2xl border border-[var(--border)] shadow-[var(--shadow)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-[var(--bg-tertiary)]">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-[var(--text-secondary)] uppercase">ID</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-[var(--text-secondary)] uppercase">Date</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-[var(--text-secondary)] uppercase">Articles</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-[var(--text-secondary)] uppercase">Total</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-[var(--text-secondary)] uppercase">Statut</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-[var(--text-secondary)] uppercase">Livraison</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-[var(--text-secondary)] uppercase">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {filteredOrders.map((order) => (
                  <tr key={order.id} className="hover:bg-[var(--bg-tertiary)] transition-colors">
                    <td className="px-4 py-3">
                      <span className="font-mono text-sm text-[var(--text-primary)]">
                        {order.id.slice(0, 8)}...
                      </span>
                    </td>
                    <td className="px-4 py-3 text-sm text-[var(--text-secondary)]">
                      {new Date(order.created_at).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3 text-sm text-[var(--text-secondary)]">
                      {order.items?.length || 0}
                    </td>
                    <td className="px-4 py-3 text-sm font-semibold text-[var(--text-primary)]">
                      {order.total_amount?.toLocaleString()} MGA
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(order.status)}`}>
                        {getStatusIcon(order.status)}
                        {order.status === 'pending' ? 'En attente' :
                         order.status === 'processing' ? 'En cours' :
                         order.status === 'completed' ? 'Terminée' : 'Annulée'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {order.delivery ? (
                        <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${getDeliveryStatusColor(order.delivery.status)}`}>
                          <Truck className="h-3 w-3" />
                          {order.delivery.status === 'pending' ? 'En attente' :
                           order.delivery.status === 'shipped' ? 'Expédiée' :
                           order.delivery.status === 'delivered' ? 'Livrée' : 'Annulée'}
                        </span>
                      ) : (
                        <span className="text-xs text-[var(--text-muted)]">-</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        href={`/orders/${order.id}`}
                        className="text-[var(--primary)] hover:text-[var(--primary-hover)] flex items-center gap-1 transition-colors"
                      >
                        <Eye className="h-4 w-4" /> Voir
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <CreateOrderModal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onSuccess={fetchOrders}
      />
    </div>
  )
}