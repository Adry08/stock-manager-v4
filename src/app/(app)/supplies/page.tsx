// src/app/(app)/supplies/page.tsx
'use client'

import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Supply, SupplyItem, ProductVariant } from '@/types'
import { Plus, Package, Building, MapPin, CheckCircle, X, Trash2, Clock, Loader2, Eye, Search } from 'lucide-react'
import { useToast } from '@/components/ui/Toast'
import { useResponsive } from '@/hooks/useResponsive'

interface SupplyWithDetails extends Supply {
  items: (SupplyItem & { variant: ProductVariant & { product: { name: string } } })[]
}

interface VariantWithDetails {
  id: string
  name: string
  sku: string | null
  product: { name: string }
  current_purchase_price: number
  currency: string
}

export default function SuppliesPage() {
  const { showToast } = useToast()
  const { isMobile } = useResponsive()
  const [supplies, setSupplies] = useState<SupplyWithDetails[]>([])
  const [loading, setLoading] = useState(true)
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [showDetailsModal, setShowDetailsModal] = useState<SupplyWithDetails | null>(null)
  const supabase = createClient()

  const fetchSupplies = useCallback(async () => {
    const { data, error } = await supabase
      .from('supplies')
      .select(`
        *,
        items:supply_items(
          *,
          variant:product_variants(
            *,
            product:products(name)
          )
        )
      `)
      .order('created_at', { ascending: false })

    if (!error && data) {
      setSupplies(data as SupplyWithDetails[])
    }
    setLoading(false)
  }, [supabase])

  useEffect(() => {
    fetchSupplies()

    const channel = supabase
      .channel('supplies_changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'supplies' }, () => fetchSupplies())
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [supabase, fetchSupplies])

  const handleReceiveStock = async (supply: SupplyWithDetails) => {
    if (confirm(`Réceptionner la commande #${supply.id.slice(0, 8)} ? Les quantités seront ajoutées au stock.`)) {
      const { error } = await supabase
        .from('supplies')
        .update({ received_at: new Date().toISOString() })
        .eq('id', supply.id)
      
      if (!error) {
        for (const item of supply.items) {
          await supabase
            .from('stock_movements')
            .insert({
              variant_id: item.variant_id,
              type: 'purchase',
              quantity: item.quantity,
              reference_type: 'supply',
              reference_id: supply.id
            })
        }
        
        showToast({
          type: 'success',
          title: 'Stock réceptionné',
          message: `${supply.items.length} article(s) ajouté(s) au stock`
        })
        
        fetchSupplies()
      } else {
        showToast({
          type: 'error',
          title: 'Erreur',
          message: 'Impossible de réceptionner le stock'
        })
      }
    }
  }

  const getStatusBadge = (supply: SupplyWithDetails) => {
    if (supply.received_at) {
      return {
        label: 'Réceptionné',
        color: 'bg-[var(--success-light)] text-[var(--success)]',
        icon: CheckCircle
      }
    }
    return {
      label: 'En attente',
      color: 'bg-[var(--warning-light)] text-[var(--warning)]',
      icon: Clock
    }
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
          <h1 className="text-2xl md:text-3xl font-bold text-[var(--text-primary)]">Approvisionnements</h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Gérez les commandes fournisseurs et la réception de stock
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

      {/* Liste des approvisionnements */}
      {supplies.length === 0 ? (
        <div className="bg-[var(--bg-secondary)] rounded-2xl border border-[var(--border)] p-8 md:p-12 text-center">
          <Package className="h-12 w-12 md:h-16 md:w-16 text-[var(--text-muted)] mx-auto mb-4" />
          <h3 className="text-lg font-medium text-[var(--text-primary)] mb-2">Aucune commande</h3>
          <p className="text-sm text-[var(--text-secondary)] mb-4">Créez votre première commande fournisseur</p>
          <button
            onClick={() => setShowCreateModal(true)}
            className="bg-[var(--primary)] text-white px-4 py-2 rounded-xl hover:bg-[var(--primary-hover)] transition-all"
          >
            Nouvelle commande
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:gap-5">
          {supplies.map((supply) => {
            const status = getStatusBadge(supply)
            const StatusIcon = status.icon
            const totalAmount = supply.items.reduce((sum, item) => sum + (item.quantity * (item.purchase_price || 0)), 0)
            const isReceived = !!supply.received_at
            
            return (
              <div key={supply.id} className="bg-[var(--bg-secondary)] rounded-2xl border border-[var(--border)] shadow-[var(--shadow)] hover:shadow-[var(--shadow-hover)] transition-all duration-300 overflow-hidden">
                <div className="p-4 md:p-5">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex flex-wrap items-center gap-3 mb-3">
                        <div className={`p-2 rounded-xl ${status.color}`}>
                          <StatusIcon className="h-4 w-4" />
                        </div>
                        <div>
                          <h3 className="font-semibold text-[var(--text-primary)]">
                            {supply.supplier_name || 'Fournisseur inconnu'}
                          </h3>
                          <p className="text-xs text-[var(--text-muted)]">
                            Commande #{supply.id.slice(0, 8)}... • {new Date(supply.created_at).toLocaleDateString()}
                          </p>
                        </div>
                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${status.color}`}>
                          {status.label}
                        </span>
                      </div>

                      {supply.location && (
                        <div className="flex items-center gap-2 text-sm text-[var(--text-secondary)] mb-2">
                          <MapPin className="h-4 w-4 text-[var(--text-muted)]" />
                          <span>{supply.location}</span>
                        </div>
                      )}

                      {supply.description && (
                        <p className="text-sm text-[var(--text-secondary)] mt-2">{supply.description}</p>
                      )}

                      {isReceived && supply.received_at && (
                        <div className="mt-2 text-xs text-[var(--success)] flex items-center gap-1">
                          <CheckCircle className="h-3 w-3" />
                          Réceptionné le {new Date(supply.received_at).toLocaleString()}
                        </div>
                      )}

                      <div className="mt-3 pt-3 border-t border-[var(--border)]">
                        <p className="text-xs font-medium text-[var(--text-secondary)] mb-2">
                          {supply.items.length} article(s) :
                        </p>
                        <div className="space-y-1">
                          {supply.items.slice(0, isMobile ? 2 : 3).map((item) => (
                            <div key={item.id} className="flex justify-between text-sm">
                              <span className="text-[var(--text-secondary)] truncate">
                                {item.variant.product.name} - {item.variant.name}
                              </span>
                              <span className="font-medium text-[var(--text-primary)] whitespace-nowrap ml-4">
                                {item.quantity} × {item.purchase_price?.toLocaleString()} MGA
                              </span>
                            </div>
                          ))}
                          {supply.items.length > (isMobile ? 2 : 3) && (
                            <p className="text-xs text-[var(--text-muted)]">
                              +{supply.items.length - (isMobile ? 2 : 3)} autre(s) article(s)
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="mt-3 pt-2 border-t border-[var(--border)] flex justify-between">
                        <span className="text-sm font-medium text-[var(--text-primary)]">Total commande</span>
                        <span className="text-base font-bold text-[var(--primary)]">
                          {totalAmount.toLocaleString()} MGA
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-row sm:flex-col gap-2 sm:min-w-[140px]">
                      <button
                        onClick={() => setShowDetailsModal(supply)}
                        className="flex-1 sm:w-full px-4 py-2 border border-[var(--border)] text-[var(--text-secondary)] rounded-xl hover:bg-[var(--bg-tertiary)] text-sm font-medium transition-all flex items-center justify-center gap-2"
                      >
                        <Eye className="h-4 w-4" />
                        Détails
                      </button>
                      {!isReceived && (
                        <button
                          onClick={() => handleReceiveStock(supply)}
                          className="flex-1 sm:w-full px-4 py-2 bg-[var(--success)] text-white rounded-xl hover:bg-[var(--success)]/80 text-sm font-medium transition-all flex items-center justify-center gap-2"
                        >
                          <CheckCircle className="h-4 w-4" />
                          Réceptionner
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Create Supply Modal */}
      {showCreateModal && (
        <CreateSupplyModal
          onClose={() => setShowCreateModal(false)}
          onSuccess={fetchSupplies}
        />
      )}

      {/* Details Modal */}
      {showDetailsModal && (
        <SupplyDetailsModal
          supply={showDetailsModal}
          onClose={() => setShowDetailsModal(null)}
          onReceive={() => {
            handleReceiveStock(showDetailsModal)
            setShowDetailsModal(null)
          }}
        />
      )}
    </div>
  )
}

// Create Supply Modal Component
function CreateSupplyModal({ onClose, onSuccess }: { onClose: () => void; onSuccess: () => void }) {
  const { showToast } = useToast()
  useResponsive()
  const [supplierName, setSupplierName] = useState('')
  const [location, setLocation] = useState('')
  const [description, setDescription] = useState('')
  const [items, setItems] = useState<{ variant_id: string; quantity: number; purchase_price: number }[]>([])
  const [variants, setVariants] = useState<VariantWithDetails[]>([])
  const [selectedVariant, setSelectedVariant] = useState('')
  const [quantity, setQuantity] = useState(1)
  const [purchasePrice, setPurchasePrice] = useState('')
  const [searchTerm, setSearchTerm] = useState('')
  const [showCustomForm, setShowCustomForm] = useState(false)
  const [customProductName, setCustomProductName] = useState('')
  const [customVariantName, setCustomVariantName] = useState('')
  const [customPrice, setCustomPrice] = useState('')
  const [customQuantity, setCustomQuantity] = useState(1)
  const [loading, setLoading] = useState(false)
  const supabase = createClient()

  // Récupérer toutes les variantes
  const fetchVariants = useCallback(async () => {
    const { data } = await supabase
      .from('product_variants')
      .select(`
        *,
        product:products(name),
        prices(*)
      `)
      .order('created_at', { ascending: false })

    if (data) {
      // Types locaux
      type VariantPrice = {
        type: string
        amount: number
        currency: string
      }

      type VariantWithProduct = {
        id: string
        name: string
        sku: string | null
        product: { name: string }
        prices: VariantPrice[]
        created_at: string
      }

      const variantsWithPrices = (data as VariantWithProduct[]).map((variant) => {
        const purchasePrice = variant.prices?.find((p) => p.type === 'purchase')
        return {
          id: variant.id,
          name: variant.name,
          sku: variant.sku,
          product: variant.product,
          current_purchase_price: purchasePrice?.amount || 0,
          currency: purchasePrice?.currency || 'MGA'
        }
      })
      setVariants(variantsWithPrices)
    }
  }, [supabase])

  useEffect(() => {
    fetchVariants()
  }, [fetchVariants])

  // Filtrer les variantes
  const filteredVariants = variants.filter(variant => 
    variant.product.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    variant.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (variant.sku && variant.sku.toLowerCase().includes(searchTerm.toLowerCase()))
  )

  const addItem = () => {
    if (!selectedVariant) {
      showToast({
        type: 'warning',
        title: 'Sélection requise',
        message: 'Veuillez sélectionner un produit'
      })
      return
    }
    const variant = variants.find(v => v.id === selectedVariant)
    if (!variant) return

    let price = parseFloat(purchasePrice)
    if (isNaN(price) || price <= 0) {
      price = variant.current_purchase_price
    }
    
    if (price <= 0) {
      showToast({
        type: 'warning',
        title: 'Prix requis',
        message: 'Veuillez saisir un prix unitaire valide'
      })
      return
    }

    const existingIndex = items.findIndex(i => i.variant_id === selectedVariant)
    if (existingIndex !== -1) {
      const newItems = [...items]
      newItems[existingIndex].quantity += quantity
      setItems(newItems)
      showToast({
        type: 'info',
        title: 'Quantité mise à jour',
        message: `${variant.product.name} - ${variant.name} : +${quantity}`
      })
    } else {
      setItems([...items, {
        variant_id: selectedVariant,
        quantity,
        purchase_price: price
      }])
      showToast({
        type: 'success',
        title: 'Article ajouté',
        message: `${variant.product.name} - ${variant.name} ajouté à la commande`
      })
    }
    
    setSelectedVariant('')
    setQuantity(1)
    setPurchasePrice('')
    setSearchTerm('')
  }

  const addCustomItem = () => {
    if (!customProductName.trim()) {
      showToast({
        type: 'warning',
        title: 'Nom requis',
        message: 'Veuillez saisir un nom de produit'
      })
      return
    }

    const price = parseFloat(customPrice)
    if (isNaN(price) || price <= 0) {
      showToast({
        type: 'warning',
        title: 'Prix requis',
        message: 'Veuillez saisir un prix unitaire valide'
      })
      return
    }

    setItems([...items, {
      variant_id: `custom_${Date.now()}`,
      quantity: customQuantity,
      purchase_price: price
    }])

    showToast({
      type: 'success',
      title: 'Article ajouté',
      message: `${customProductName}${customVariantName ? ` - ${customVariantName}` : ''} ajouté à la commande`
    })

    setShowCustomForm(false)
    setCustomProductName('')
    setCustomVariantName('')
    setCustomPrice('')
    setCustomQuantity(1)
  }

  const removeItem = (index: number) => {
    setItems(items.filter((_, i) => i !== index))
  }

  const updateItemQuantity = (index: number, newQuantity: number) => {
    if (newQuantity < 1) return
    const newItems = [...items]
    newItems[index].quantity = newQuantity
    setItems(newItems)
  }

  const totalAmount = items.reduce((sum, i) => sum + (i.quantity * i.purchase_price), 0)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (items.length === 0) {
      showToast({
        type: 'warning',
        title: 'Commande vide',
        message: 'Ajoutez au moins un article'
      })
      return
    }

    setLoading(true)

    try {
      const { data: supply, error: supplyError } = await supabase
        .from('supplies')
        .insert({
          supplier_name: supplierName || null,
          location: location || null,
          description: description || null
        })
        .select()
        .single()

      if (supplyError) throw supplyError

      for (const item of items) {
        const { error: itemError } = await supabase
          .from('supply_items')
          .insert({
            supply_id: supply.id,
            variant_id: item.variant_id.startsWith('custom_') ? null : item.variant_id,
            quantity: item.quantity,
            purchase_price: item.purchase_price
          })

        if (itemError) throw itemError
      }

      showToast({
        type: 'success',
        title: 'Commande créée',
        message: `Commande fournisseur #${supply.id.slice(0, 8)} créée avec succès`
      })

      onSuccess()
      onClose()
    } catch (error) {
      showToast({
        type: 'error',
        title: 'Erreur',
        message: error instanceof Error ? error.message : 'Impossible de créer la commande'
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-[var(--bg-secondary)] rounded-2xl w-full max-w-4xl max-h-[90vh] overflow-hidden shadow-2xl animate-fade-in-up">
        <div className="sticky top-0 bg-[var(--bg-secondary)] border-b border-[var(--border)] px-4 md:px-6 py-4 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-[var(--primary-light)]">
              <Package className="h-5 w-5 text-[var(--primary)]" />
            </div>
            <h2 className="text-lg md:text-xl font-bold text-[var(--text-primary)]">Nouvelle commande fournisseur</h2>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)] transition-colors">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 md:p-6 space-y-5 overflow-y-auto max-h-[calc(90vh-80px)]">
          {/* Supplier Info */}
          <div className="bg-[var(--bg-tertiary)] rounded-xl p-4 space-y-4">
            <h3 className="font-medium text-[var(--text-primary)] flex items-center gap-2 text-sm">
              <Building className="h-4 w-4 text-[var(--primary)]" />
              Informations fournisseur
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <input
                type="text"
                placeholder="Nom du fournisseur"
                value={supplierName}
                onChange={(e) => setSupplierName(e.target.value)}
                className="px-3 py-2 bg-[var(--bg-secondary)] border border-[var(--border)] rounded-xl text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
              />
              <input
                type="text"
                placeholder="Lieu / Adresse"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="px-3 py-2 bg-[var(--bg-secondary)] border border-[var(--border)] rounded-xl text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
              />
              <textarea
                placeholder="Description (optionnel)"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="col-span-2 px-3 py-2 bg-[var(--bg-secondary)] border border-[var(--border)] rounded-xl text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)] resize-none"
                rows={2}
              />
            </div>
          </div>

          {/* Add Items */}
          <div className="bg-[var(--bg-tertiary)] rounded-xl p-4 space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="font-medium text-[var(--text-primary)] flex items-center gap-2 text-sm">
                <Package className="h-4 w-4 text-[var(--primary)]" />
                Articles à commander
              </h3>
              <button
                type="button"
                onClick={() => setShowCustomForm(!showCustomForm)}
                className="text-sm text-[var(--primary)] hover:text-[var(--primary-hover)] flex items-center gap-1 transition-colors"
              >
                <Plus className="h-3 w-3" />
                {showCustomForm ? 'Annuler' : 'Ajouter hors catalogue'}
              </button>
            </div>

            {/* Recherche */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-muted)]" />
              <input
                type="text"
                placeholder="Rechercher un produit..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-3 py-2 bg-[var(--bg-secondary)] border border-[var(--border)] rounded-xl text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
              />
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <select
                value={selectedVariant}
                onChange={(e) => setSelectedVariant(e.target.value)}
                className="flex-1 px-3 py-2 bg-[var(--bg-secondary)] border border-[var(--border)] rounded-xl text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
              >
                <option value="">Sélectionner un produit...</option>
                {filteredVariants.map((variant) => (
                  <option key={variant.id} value={variant.id}>
                    {variant.product.name} - {variant.name}
                    {variant.current_purchase_price > 0 && ` (${variant.current_purchase_price.toLocaleString()} ${variant.currency})`}
                  </option>
                ))}
              </select>
              <div className="flex gap-2">
                <input
                  type="number"
                  min="1"
                  placeholder="Qté"
                  value={quantity}
                  onChange={(e) => setQuantity(parseInt(e.target.value) || 1)}
                  className="w-24 px-3 py-2 bg-[var(--bg-secondary)] border border-[var(--border)] rounded-xl text-center text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                />
                <input
                  type="number"
                  step="100"
                  placeholder="Prix"
                  value={purchasePrice}
                  onChange={(e) => setPurchasePrice(e.target.value)}
                  className="w-32 px-3 py-2 bg-[var(--bg-secondary)] border border-[var(--border)] rounded-xl text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                />
                <button
                  type="button"
                  onClick={addItem}
                  className="px-4 py-2 bg-[var(--primary)] text-white rounded-xl hover:bg-[var(--primary-hover)] transition-all"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Custom item form */}
            {showCustomForm && (
              <div className="border border-[var(--border)] rounded-xl p-4 space-y-3 bg-[var(--bg-secondary)]">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    placeholder="Nom du produit *"
                    value={customProductName}
                    onChange={(e) => setCustomProductName(e.target.value)}
                    className="px-3 py-2 bg-[var(--bg-secondary)] border border-[var(--border)] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                  />
                  <input
                    type="text"
                    placeholder="Variante (optionnel)"
                    value={customVariantName}
                    onChange={(e) => setCustomVariantName(e.target.value)}
                    className="px-3 py-2 bg-[var(--bg-secondary)] border border-[var(--border)] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                  />
                  <input
                    type="number"
                    min="1"
                    placeholder="Quantité"
                    value={customQuantity}
                    onChange={(e) => setCustomQuantity(parseInt(e.target.value) || 1)}
                    className="px-3 py-2 bg-[var(--bg-secondary)] border border-[var(--border)] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                  />
                  <input
                    type="number"
                    step="100"
                    placeholder="Prix unitaire *"
                    value={customPrice}
                    onChange={(e) => setCustomPrice(e.target.value)}
                    className="px-3 py-2 bg-[var(--bg-secondary)] border border-[var(--border)] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                  />
                </div>
                <button
                  type="button"
                  onClick={addCustomItem}
                  className="w-full px-4 py-2 bg-[var(--success)] text-white rounded-xl hover:bg-[var(--success)]/80 transition-all"
                >
                  Ajouter l&apos;article
                </button>
              </div>
            )}

            {/* Items list */}
            {items.length > 0 && (
              <div className="border border-[var(--border)] rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-[var(--bg-tertiary)]">
                      <tr>
                        <th className="px-3 py-2 text-left text-xs font-medium text-[var(--text-secondary)]">Produit</th>
                        <th className="px-3 py-2 text-left text-xs font-medium text-[var(--text-secondary)]">Qté</th>
                        <th className="px-3 py-2 text-left text-xs font-medium text-[var(--text-secondary)]">Prix unitaire</th>
                        <th className="px-3 py-2 text-left text-xs font-medium text-[var(--text-secondary)]">Total</th>
                        <th className="px-3 py-2 text-left text-xs font-medium text-[var(--text-secondary)]"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border)] bg-[var(--bg-secondary)]">
                      {items.map((item, index) => {
                        const variant = variants.find(v => v.id === item.variant_id)
                        const productName = variant 
                          ? `${variant.product.name} - ${variant.name}`
                          : item.variant_id.startsWith('custom_') ? 'Hors catalogue' : 'Produit'
                        return (
                          <tr key={index}>
                            <td className="px-3 py-2 text-sm text-[var(--text-primary)]">{productName}</td>
                            <td className="px-3 py-2">
                              <input
                                type="number"
                                min="1"
                                value={item.quantity}
                                onChange={(e) => updateItemQuantity(index, parseInt(e.target.value) || 1)}
                                className="w-20 px-2 py-1 bg-[var(--bg-secondary)] border border-[var(--border)] rounded-lg text-center text-sm focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                              />
                            </td>
                            <td className="px-3 py-2 text-sm text-[var(--text-secondary)]">
                              {item.purchase_price.toLocaleString()} MGA
                            </td>
                            <td className="px-3 py-2 text-sm font-semibold text-[var(--text-primary)]">
                              {(item.quantity * item.purchase_price).toLocaleString()} MGA
                            </td>
                            <td className="px-3 py-2">
                              <button
                                type="button"
                                onClick={() => removeItem(index)}
                                className="p-1 text-[var(--error)] hover:bg-[var(--error-light)] rounded-lg transition-colors"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                    <tfoot className="bg-[var(--bg-tertiary)]">
                      <tr>
                        <td colSpan={3} className="px-3 py-2 text-right font-semibold text-[var(--text-primary)]">Total:</td>
                        <td className="px-3 py-2 font-bold text-[var(--primary)]">
                          {totalAmount.toLocaleString()} MGA
                        </td>
                        
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex gap-3 pt-4 border-t border-[var(--border)]">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 border border-[var(--border)] rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)] transition-all"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={loading || items.length === 0}
              className="flex-1 bg-[var(--primary)] text-white px-4 py-2 rounded-xl hover:bg-[var(--primary-hover)] disabled:opacity-50 transition-all flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Création...
                </>
              ) : (
                'Créer la commande'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

// Supply Details Modal Component
function SupplyDetailsModal({ 
  supply, 
  onClose, 
  onReceive 
}: { 
  supply: SupplyWithDetails; 
  onClose: () => void; 
  onReceive: () => void;
}) {
  const isReceived = !!supply.received_at
  const totalAmount = supply.items.reduce((sum, item) => sum + (item.quantity * (item.purchase_price || 0)), 0)

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-[var(--bg-secondary)] rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden shadow-2xl animate-fade-in-up">
        <div className="sticky top-0 bg-[var(--bg-secondary)] border-b border-[var(--border)] px-4 md:px-6 py-4 flex justify-between items-center">
          <div>
            <h2 className="text-lg md:text-xl font-bold text-[var(--text-primary)]">
              Commande #{supply.id.slice(0, 8)}...
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              {new Date(supply.created_at).toLocaleString()}
            </p>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)] transition-colors">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-4 md:p-6 space-y-5 overflow-y-auto max-h-[calc(90vh-80px)]">
          {/* Fournisseur */}
          <div className="bg-[var(--bg-tertiary)] rounded-xl p-4">
            <h3 className="font-medium text-[var(--text-primary)] flex items-center gap-2 text-sm mb-3">
              <Building className="h-4 w-4 text-[var(--primary)]" />
              Fournisseur
            </h3>
            <p className="text-[var(--text-primary)]">{supply.supplier_name || 'Non renseigné'}</p>
            {supply.location && (
              <p className="text-sm text-[var(--text-secondary)] flex items-center gap-1 mt-1">
                <MapPin className="h-3 w-3" /> {supply.location}
              </p>
            )}
            {supply.description && (
              <p className="text-sm text-[var(--text-secondary)] mt-2">{supply.description}</p>
            )}
          </div>

          {/* Articles */}
          <div className="bg-[var(--bg-tertiary)] rounded-xl p-4">
            <h3 className="font-medium text-[var(--text-primary)] flex items-center gap-2 text-sm mb-3">
              <Package className="h-4 w-4 text-[var(--primary)]" />
              Articles commandés
            </h3>
            <div className="space-y-2">
              {supply.items.map((item) => (
                <div key={item.id} className="flex justify-between items-center py-2 border-b border-[var(--border)] last:border-0">
                  <div>
                    <p className="font-medium text-[var(--text-primary)]">
                      {item.variant.product.name} - {item.variant.name}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {item.quantity} × {item.purchase_price?.toLocaleString()} MGA
                    </p>
                  </div>
                  <p className="font-semibold text-[var(--text-primary)]">
                    {(item.quantity * (item.purchase_price || 0)).toLocaleString()} MGA
                  </p>
                </div>
              ))}
            </div>
            <div className="mt-3 pt-3 border-t border-[var(--border)] flex justify-between">
              <span className="font-semibold text-[var(--text-primary)]">Total</span>
              <span className="text-lg font-bold text-[var(--primary)]">{totalAmount.toLocaleString()} MGA</span>
            </div>
          </div>

          {/* Statut */}
          <div className={`rounded-xl p-4 ${isReceived ? 'bg-[var(--success-light)]' : 'bg-[var(--warning-light)]'}`}>
            <div className="flex items-center gap-2">
              {isReceived ? (
                <>
                  <CheckCircle className="h-5 w-5 text-[var(--success)]" />
                  <span className="font-medium text-[var(--success)]">
                    Réceptionné le {new Date(supply.received_at!).toLocaleString()}
                  </span>
                </>
              ) : (
                <>
                  <Clock className="h-5 w-5 text-[var(--warning)]" />
                  <span className="font-medium text-[var(--warning)]">En attente de réception</span>
                </>
              )}
            </div>
          </div>

          {/* Actions */}
          {!isReceived && (
            <button
              onClick={onReceive}
              className="w-full bg-[var(--success)] text-white px-4 py-3 rounded-xl hover:bg-[var(--success)]/80 transition-all flex items-center justify-center gap-2"
            >
              <CheckCircle className="h-4 w-4" />
              Réceptionner la commande
            </button>
          )}
        </div>
      </div>
    </div>
  )
}