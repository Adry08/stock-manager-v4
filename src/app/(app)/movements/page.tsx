// src/app/(app)/movements/page.tsx

'use client'

import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { ActivityLog, isProductData, isStockMovementData } from '@/types'
import { 
  Search, 
  Filter, 
  ChevronLeft, 
  ChevronRight, 
  Trash2, 
  Calendar,
  Package,
  ShoppingCart,
  Boxes,
  TrendingUp,
  Download,
  AlertCircle,
  Loader2
} from 'lucide-react'
import { useResponsive } from '@/hooks/useResponsive'
import { useToast } from '@/components/ui/Toast'

export default function MovementsPage() {
  const { showToast } = useToast()
  const { isMobile } = useResponsive()
  const [logs, setLogs] = useState<ActivityLog[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedLogs, setSelectedLogs] = useState<Set<string>>(new Set())
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)

  const [page, setPage] = useState(1)
  const [totalCount, setTotalCount] = useState(0)

  const [tableFilter, setTableFilter] = useState<string[]>([])
  const [actionFilter, setActionFilter] = useState<string[]>([])
  const [searchTerm, setSearchTerm] = useState('')
  const [dateRange, setDateRange] = useState<{ start: string; end: string }>({ start: '', end: '' })
  const [isFilterOpen, setIsFilterOpen] = useState(false)

  const pageSize = isMobile ? 10 : 20
  const supabase = createClient()

  // Options pour les filtres
  const tableOptions = [
    { value: 'products', label: 'Produits', icon: Package },
    { value: 'product_variants', label: 'Variantes', icon: Boxes },
    { value: 'orders', label: 'Commandes', icon: ShoppingCart },
    { value: 'stock_movements', label: 'Mouvements de stock', icon: TrendingUp }
  ]

  const actionOptions = [
    { value: 'INSERT', label: 'Création', color: 'text-[var(--success)] bg-[var(--success-light)]' },
    { value: 'UPDATE', label: 'Modification', color: 'text-[var(--info)] bg-[var(--info-light)]' },
    { value: 'DELETE', label: 'Suppression', color: 'text-[var(--error)] bg-[var(--error-light)]' }
  ]

  const fetchLogs = useCallback(async () => {
    setLoading(true)

    const from = (page - 1) * pageSize
    const to = from + pageSize - 1

    let query = supabase
      .from('activity_logs')
      .select('*', { count: 'exact' })
      .order('created_at', { ascending: false })
      .range(from, to)

    if (tableFilter.length > 0) {
      query = query.in('table_name', tableFilter)
    }
    if (actionFilter.length > 0) {
      query = query.in('action', actionFilter)
    }

    const { data, count, error } = await query

    if (error) {
      console.error(error)
      showToast({
        type: 'error',
        title: 'Erreur',
        message: 'Impossible de charger les activités'
      })
      setLoading(false)
      return
    }

    setLogs(data || [])
    setTotalCount(count || 0)
    setLoading(false)
  }, [page, pageSize, tableFilter, actionFilter, supabase, showToast])

  useEffect(() => {
    fetchLogs()
  }, [fetchLogs])

  const totalPages = Math.ceil(totalCount / pageSize)

  const getLabel = (log: ActivityLog) => {
    const data = log.new_data || log.old_data

    switch (log.table_name) {
      case 'products':
        if (isProductData(data)) {
          if (log.action === 'INSERT') return { text: `Produit créé: ${data.name}`, icon: '✨' }
          if (log.action === 'DELETE') return { text: `Produit supprimé: ${data.name}`, icon: '🗑️' }
          return { text: `Produit modifié: ${data.name}`, icon: '✏️' }
        }
        return { text: `${log.action} sur produit`, icon: '📦' }
      
      case 'orders':
        if (log.action === 'INSERT') return { text: 'Nouvelle commande', icon: '🛒' }
        if (log.action === 'UPDATE') return { text: 'Commande mise à jour', icon: '🔄' }
        return { text: `${log.action} sur commande`, icon: '📋' }
      
      case 'stock_movements':
        if (isStockMovementData(data)) {
          const typeIcon = data.type === 'purchase' ? '📥' : data.type === 'sale' ? '📤' : '📊'
          return { text: `Mouvement stock (${data.type}) : ${data.quantity} unités`, icon: typeIcon }
        }
        return { text: 'Mouvement stock', icon: '📊' }
      
      case 'product_variants':
        if (isProductData(data)) {
          if (log.action === 'INSERT') return { text: `Variante créée: ${data.name}`, icon: '➕' }
          if (log.action === 'DELETE') return { text: `Variante supprimée: ${data.name}`, icon: '❌' }
          return { text: `Variante modifiée: ${data.name}`, icon: '✏️' }
        }
        return { text: `${log.action} sur variante`, icon: '🔧' }
      
      default:
        return { text: `${log.action} sur ${log.table_name}`, icon: '📝' }
    }
  }

  const toggleSelectAll = () => {
    if (selectedLogs.size === logs.length) {
      setSelectedLogs(new Set())
    } else {
      setSelectedLogs(new Set(logs.map(log => log.id)))
    }
  }

  const toggleSelectLog = (id: string) => {
    const newSelected = new Set(selectedLogs)
    if (newSelected.has(id)) {
      newSelected.delete(id)
    } else {
      newSelected.add(id)
    }
    setSelectedLogs(newSelected)
  }

  const handleDeleteSelected = async () => {
    if (selectedLogs.size === 0) return

    const { error } = await supabase
      .from('activity_logs')
      .delete()
      .in('id', Array.from(selectedLogs))

    if (error) {
      showToast({
        type: 'error',
        title: 'Erreur',
        message: 'Impossible de supprimer les logs'
      })
      return
    }

    showToast({
      type: 'success',
      title: 'Supprimé',
      message: `${selectedLogs.size} activité(s) supprimée(s)`
    })
    setSelectedLogs(new Set())
    setShowDeleteConfirm(false)
    fetchLogs()
  }

  const handleResetFilters = () => {
    setTableFilter([])
    setActionFilter([])
    setSearchTerm('')
    setDateRange({ start: '', end: '' })
    setPage(1)
    setIsFilterOpen(false)
  }

  const getActionBadge = (action: string) => {
    const actionConfig = actionOptions.find(opt => opt.value === action)
    return (
      <span className={`px-2 py-1 rounded-full text-xs font-medium ${actionConfig?.color || 'bg-[var(--bg-tertiary)] text-[var(--text-secondary)]'}`}>
        {actionConfig?.label || action}
      </span>
    )
  }

  const filteredLogs = logs.filter(log => {
    if (searchTerm) {
      const label = getLabel(log).text.toLowerCase()
      return label.includes(searchTerm.toLowerCase())
    }
    return true
  })

  const getTableIcon = (tableName: string) => {
    const option = tableOptions.find(opt => opt.value === tableName)
    if (option) {
      const Icon = option.icon
      return <Icon className="h-4 w-4" />
    }
    return <Package className="h-4 w-4" />
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <Loader2 className="w-10 h-10 animate-spin text-[var(--primary)] mx-auto mb-4" />
          <p className="text-[var(--text-secondary)]">Chargement des activités...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4 md:space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl md:text-3xl font-bold text-[var(--text-primary)]">Activité globale</h1>
        <p className="text-sm text-[var(--text-secondary)] mt-1">
          Suivez toutes les actions effectuées dans l&apos;application
        </p>
      </div>

      {/* Barre d'actions principale */}
      <div className="bg-[var(--bg-secondary)] rounded-2xl border border-[var(--border)] shadow-[var(--shadow)] p-4">
        <div className="flex flex-col sm:flex-row gap-3">
          {/* Recherche */}
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] w-4 h-4" />
            <input
              type="text"
              placeholder="Rechercher une activité..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-[var(--bg-secondary)] border border-[var(--border)] rounded-xl text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)] transition-all"
            />
          </div>

          {/* Boutons d'action */}
          <div className="flex gap-2">
            <button
              onClick={() => setIsFilterOpen(!isFilterOpen)}
              className={`flex items-center gap-2 px-3 md:px-4 py-2 rounded-xl border transition-all ${
                isFilterOpen 
                  ? 'bg-[var(--primary-light)] border-[var(--primary)] text-[var(--primary)]' 
                  : 'border-[var(--border)] text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)]'
              }`}
            >
              <Filter className="w-4 h-4" />
              <span className="text-sm">Filtres</span>
              {(tableFilter.length > 0 || actionFilter.length > 0) && (
                <span className="bg-[var(--primary)] text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">
                  {tableFilter.length + actionFilter.length}
                </span>
              )}
            </button>

            {selectedLogs.size > 0 && (
              <button
                onClick={() => setShowDeleteConfirm(true)}
                className="flex items-center gap-2 px-3 md:px-4 py-2 bg-[var(--error)] text-white rounded-xl hover:bg-[var(--error)]/80 transition-all"
              >
                <Trash2 className="w-4 h-4" />
                <span className="text-sm hidden sm:inline">Supprimer ({selectedLogs.size})</span>
              </button>
            )}

            <button className="flex items-center gap-2 px-3 md:px-4 py-2 border border-[var(--border)] rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)] transition-all">
              <Download className="w-4 h-4" />
              <span className="text-sm hidden sm:inline">Exporter</span>
            </button>
          </div>
        </div>

        {/* Panneau des filtres avancés */}
        {isFilterOpen && (
          <div className="mt-4 pt-4 border-t border-[var(--border)] animate-fade-in-up">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Filtre par table */}
              <div>
                <label className="block text-sm font-medium text-[var(--text-primary)] mb-2">
                  Tables
                </label>
                <div className="space-y-2">
                  {tableOptions.map((option) => {
                    const Icon = option.icon
                    return (
                      <label key={option.value} className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={tableFilter.includes(option.value)}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setTableFilter([...tableFilter, option.value])
                            } else {
                              setTableFilter(tableFilter.filter(v => v !== option.value))
                            }
                            setPage(1)
                          }}
                          className="rounded border-[var(--border)] text-[var(--primary)] focus:ring-[var(--primary)]"
                        />
                        <Icon className="w-4 h-4 text-[var(--text-muted)]" />
                        <span className="text-sm text-[var(--text-secondary)]">{option.label}</span>
                      </label>
                    )
                  })}
                </div>
              </div>

              {/* Filtre par action */}
              <div>
                <label className="block text-sm font-medium text-[var(--text-primary)] mb-2">
                  Actions
                </label>
                <div className="space-y-2">
                  {actionOptions.map((option) => (
                    <label key={option.value} className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={actionFilter.includes(option.value)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setActionFilter([...actionFilter, option.value])
                          } else {
                            setActionFilter(actionFilter.filter(v => v !== option.value))
                          }
                          setPage(1)
                        }}
                        className="rounded border-[var(--border)] text-[var(--primary)] focus:ring-[var(--primary)]"
                      />
                      <span className={`text-sm ${option.color.split(' ')[0]}`}>
                        {option.label}
                      </span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Filtre par date */}
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-[var(--text-primary)] mb-2">
                  Période
                </label>
                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="flex-1 relative">
                    <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] w-4 h-4" />
                    <input
                      type="date"
                      value={dateRange.start}
                      onChange={(e) => setDateRange({ ...dateRange, start: e.target.value })}
                      className="w-full pl-9 pr-3 py-2 bg-[var(--bg-secondary)] border border-[var(--border)] rounded-xl text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                    />
                  </div>
                  <span className="self-center text-[var(--text-muted)] hidden sm:inline">→</span>
                  <div className="flex-1 relative">
                    <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] w-4 h-4" />
                    <input
                      type="date"
                      value={dateRange.end}
                      onChange={(e) => setDateRange({ ...dateRange, end: e.target.value })}
                      className="w-full pl-9 pr-3 py-2 bg-[var(--bg-secondary)] border border-[var(--border)] rounded-xl text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Boutons reset et appliquer */}
            <div className="flex justify-end gap-3 mt-4 pt-4 border-t border-[var(--border)]">
              <button
                onClick={handleResetFilters}
                className="px-4 py-2 text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)] rounded-xl transition-all"
              >
                Réinitialiser
              </button>
              <button
                onClick={() => setIsFilterOpen(false)}
                className="px-4 py-2 bg-[var(--primary)] text-white rounded-xl hover:bg-[var(--primary-hover)] transition-all"
              >
                Appliquer
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Statistiques rapides - responsive */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 md:gap-4">
        <div className="bg-[var(--bg-secondary)] rounded-xl border border-[var(--border)] p-3 md:p-4">
          <p className="text-xs text-[var(--text-secondary)]">Total activités</p>
          <p className="text-xl md:text-2xl font-bold text-[var(--text-primary)]">{totalCount}</p>
        </div>
        <div className="bg-[var(--bg-secondary)] rounded-xl border border-[var(--border)] p-3 md:p-4">
          <p className="text-xs text-[var(--text-secondary)]">Sélectionnées</p>
          <p className="text-xl md:text-2xl font-bold text-[var(--primary)]">{selectedLogs.size}</p>
        </div>
        <div className="bg-[var(--bg-secondary)] rounded-xl border border-[var(--border)] p-3 md:p-4">
          <p className="text-xs text-[var(--text-secondary)]">Page</p>
          <p className="text-xl md:text-2xl font-bold text-[var(--text-primary)]">{page} / {totalPages}</p>
        </div>
        <div className="bg-[var(--bg-secondary)] rounded-xl border border-[var(--border)] p-3 md:p-4">
          <p className="text-xs text-[var(--text-secondary)]">Filtres actifs</p>
          <p className="text-xl md:text-2xl font-bold text-[var(--text-primary)]">{tableFilter.length + actionFilter.length}</p>
        </div>
      </div>

      {/* Liste des activités */}
      <div className="bg-[var(--bg-secondary)] rounded-2xl border border-[var(--border)] shadow-[var(--shadow)] overflow-hidden">
        {/* En-tête avec sélection */}
        {filteredLogs.length > 0 && (
          <div className="bg-[var(--bg-tertiary)] border-b border-[var(--border)] px-4 py-3">
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={selectedLogs.size === logs.length && logs.length > 0}
                onChange={toggleSelectAll}
                className="rounded border-[var(--border)] text-[var(--primary)] focus:ring-[var(--primary)]"
              />
              <span className="text-sm font-medium text-[var(--text-primary)]">
                {selectedLogs.size === logs.length && logs.length > 0 ? 'Désélectionner tout' : 'Sélectionner tout'}
              </span>
            </label>
          </div>
        )}

        {/* Liste */}
        <div className="divide-y divide-[var(--border)]">
          {filteredLogs.length === 0 ? (
            <div className="p-8 md:p-12 text-center">
              <AlertCircle className="w-10 h-10 md:w-12 md:h-12 text-[var(--text-muted)] mx-auto mb-3" />
              <p className="text-[var(--text-secondary)]">Aucune activité trouvée</p>
              <p className="text-xs text-[var(--text-muted)] mt-1">Essayez de modifier vos filtres</p>
            </div>
          ) : (
            filteredLogs.map((log) => {
              const { text, icon } = getLabel(log)
              const isSelected = selectedLogs.has(log.id)
              
              return (
                <div
                  key={log.id}
                  className={`group hover:bg-[var(--bg-tertiary)] transition-colors ${
                    isSelected ? 'bg-[var(--primary-light)]/20' : ''
                  }`}
                >
                  <div className="px-3 md:px-4 py-3 md:py-4">
                    <div className="flex items-start gap-3">
                      {/* Checkbox */}
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleSelectLog(log.id)}
                        className="mt-1 rounded border-[var(--border)] text-[var(--primary)] focus:ring-[var(--primary)]"
                      />

                      {/* Icône */}
                      <div className="flex-shrink-0 w-8 h-8 md:w-10 md:h-10 bg-[var(--bg-tertiary)] rounded-xl flex items-center justify-center text-base md:text-xl">
                        {icon}
                      </div>

                      {/* Contenu */}
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                          <div>
                            <p className="text-sm font-medium text-[var(--text-primary)]">
                              {text}
                            </p>
                            <div className="flex flex-wrap items-center gap-2 mt-1">
                              {getActionBadge(log.action)}
                              <div className="flex items-center gap-1 text-xs text-[var(--text-muted)]">
                                {getTableIcon(log.table_name)}
                                <span>{log.table_name}</span>
                              </div>
                            </div>
                          </div>
                          <div className="text-xs text-[var(--text-muted)] whitespace-nowrap">
                            {new Date(log.created_at).toLocaleString('fr-FR', {
                              dateStyle: 'medium',
                              timeStyle: 'short'
                            })}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )
            })
          )}
        </div>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mt-4">
          <button
            onClick={() => setPage(p => Math.max(1, p - 1))}
            disabled={page === 1}
            className="flex items-center gap-2 px-4 py-2 border border-[var(--border)] rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)] transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Précédent</span>
          </button>

          <div className="flex gap-1 md:gap-2">
            {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
              let pageNum = page
              if (totalPages <= 5) {
                pageNum = i + 1
              } else if (page <= 3) {
                pageNum = i + 1
              } else if (page >= totalPages - 2) {
                pageNum = totalPages - 4 + i
              } else {
                pageNum = page - 2 + i
              }
              
              return (
                <button
                  key={pageNum}
                  onClick={() => setPage(pageNum)}
                  className={`w-8 h-8 md:w-10 md:h-10 rounded-xl transition-all ${
                    page === pageNum
                      ? 'bg-[var(--primary)] text-white'
                      : 'border border-[var(--border)] text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)]'
                  }`}
                >
                  {pageNum}
                </button>
              )
            })}
          </div>

          <button
            onClick={() => setPage(p => Math.min(totalPages, p + 1))}
            disabled={page === totalPages}
            className="flex items-center gap-2 px-4 py-2 border border-[var(--border)] rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)] transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <span>Suivant</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Modal de confirmation de suppression */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-[var(--bg-secondary)] rounded-2xl shadow-2xl max-w-md w-full mx-4 p-6 animate-fade-in-up">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 bg-[var(--error-light)] rounded-full flex items-center justify-center">
                <Trash2 className="w-6 h-6 text-[var(--error)]" />
              </div>
              <h3 className="text-lg font-semibold text-[var(--text-primary)]">
                Confirmer la suppression
              </h3>
            </div>
            
            <p className="text-[var(--text-secondary)] mb-6">
              Êtes-vous sûr de vouloir supprimer {selectedLogs.size} activité{selectedLogs.size > 1 ? 's' : ''} ? 
              Cette action est irréversible.
            </p>

            <div className="flex gap-3 justify-end">
              <button
                onClick={() => setShowDeleteConfirm(false)}
                className="px-4 py-2 border border-[var(--border)] rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)] transition-all"
              >
                Annuler
              </button>
              <button
                onClick={handleDeleteSelected}
                className="px-4 py-2 bg-[var(--error)] text-white rounded-xl hover:bg-[var(--error)]/80 transition-all"
              >
                Supprimer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}