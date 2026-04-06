// src/components/orders/CreateOrderModal.tsx
'use client'

import { useState, useEffect, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Plus, Trash2, Truck, Package, Search, Loader2 } from 'lucide-react'
import { useToast } from '@/components/ui/Toast'
import { useResponsive } from '@/hooks/useResponsive'
import { Modal } from '@/components/ui/Modal'

interface VariantWithDetails {
  id: string
  name: string
  sku: string | null
  stock: number
  current_price: number
  currency: string
  product: { name: string }
}

interface OrderItem {
  variant_id: string
  variant_name: string
  product_name: string
  quantity: number
  price: number
  stock: number
}

interface CreateOrderModalProps {
  isOpen: boolean
  onClose: () => void
  onSuccess: () => void
}

export function CreateOrderModal({ isOpen, onClose, onSuccess }: CreateOrderModalProps) {
  const { showToast } = useToast()
  useResponsive()
  const [items, setItems] = useState<OrderItem[]>([])
  const [variants, setVariants] = useState<VariantWithDetails[]>([])
  const [selectedVariant, setSelectedVariant] = useState('')
  const [quantity, setQuantity] = useState(1)
  const [loading, setLoading] = useState(false)
  const [loadingVariants, setLoadingVariants] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  
  // Delivery info
  const [hasDelivery, setHasDelivery] = useState(false)
  const [clientName, setClientName] = useState('')
  const [phone, setPhone] = useState('')
  const [address, setAddress] = useState('')
  const [deliveryFee, setDeliveryFee] = useState('0')
  const [scheduledDate, setScheduledDate] = useState('')
  
  const supabase = createClient()

  const fetchVariants = useCallback(async () => {
    setLoadingVariants(true)
    const { data } = await supabase
      .from('product_variants')
      .select(`
        *,
        product:products(name),
        prices!inner(*)
      `)
      .eq('prices.type', 'sale')
      .order('created_at', { ascending: false })

    if (data) {
      const variantsWithStock = await Promise.all(
        data.map(async (variant) => {
          const { data: movements } = await supabase
            .from('stock_movements')
            .select('type, quantity')
            .eq('variant_id', variant.id)
          
          const stock = movements?.reduce((sum, m) => {
            if (m.type === 'sale' || m.type === 'loss') return sum - m.quantity
            return sum + m.quantity
          }, 0) || 0
          
          const salePrice = variant.prices?.find((p: { type: string }) => p.type === 'sale')
          
          return {
            id: variant.id,
            name: variant.name,
            sku: variant.sku,
            stock,
            current_price: salePrice?.amount || 0,
            currency: salePrice?.currency || 'MGA',
            product: variant.product
          }
        })
      )
      setVariants(variantsWithStock)
    }
    setLoadingVariants(false)
  }, [supabase])

  useEffect(() => {
    if (isOpen) {
      fetchVariants()
    }
  }, [isOpen, fetchVariants])

  const filteredVariants = variants.filter(variant => 
    variant.product.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    variant.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (variant.sku && variant.sku.toLowerCase().includes(searchTerm.toLowerCase()))
  )

  const addItem = () => {
    if (!selectedVariant) {
      showToast({ type: 'warning', title: 'Sélection requise', message: 'Veuillez sélectionner un produit' })
      return
    }
    const variant = variants.find(v => v.id === selectedVariant)
    if (!variant) return
    
    const existingItem = items.find(i => i.variant_id === selectedVariant)
    const newQuantity = (existingItem?.quantity || 0) + quantity
    
    if (newQuantity > variant.stock) {
      showToast({ type: 'error', title: 'Stock insuffisant', message: `Seulement ${variant.stock} unités disponibles` })
      return
    }
    
    if (existingItem) {
      setItems(items.map(i => i.variant_id === selectedVariant ? { ...i, quantity: i.quantity + quantity } : i))
    } else {
      setItems([...items, {
        variant_id: variant.id,
        variant_name: variant.name,
        product_name: variant.product.name,
        quantity,
        price: variant.current_price,
        stock: variant.stock
      }])
    }
    
    setSelectedVariant('')
    setQuantity(1)
    setSearchTerm('')
    showToast({ type: 'success', title: 'Article ajouté', message: `${variant.product.name} - ${variant.name} ajouté` })
  }

  const removeItem = (index: number) => setItems(items.filter((_, i) => i !== index))
  
  const updateQuantity = (index: number, newQuantity: number) => {
    const item = items[index]
    if (newQuantity > item.stock) {
      showToast({ type: 'error', title: 'Stock insuffisant', message: `Seulement ${item.stock} unités disponibles` })
      return
    }
    if (newQuantity < 1) return
    const newItems = [...items]
    newItems[index].quantity = newQuantity
    setItems(newItems)
  }

  const calculateTotal = () => {
    const subtotal = items.reduce((sum, item) => sum + (item.price * item.quantity), 0)
    const fee = parseFloat(deliveryFee) || 0
    return subtotal + fee
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (items.length === 0) {
      showToast({ type: 'warning', title: 'Commande vide', message: 'Ajoutez au moins un article' })
      return
    }
    if (hasDelivery && !clientName) {
      showToast({ type: 'warning', title: 'Informations manquantes', message: 'Veuillez saisir le nom du client' })
      return
    }
    
    setLoading(true)
    try {
      const totalAmount = calculateTotal()
      const { data: order, error: orderError } = await supabase.from('orders').insert({ total_amount: totalAmount, status: 'pending' }).select().single()
      if (orderError) throw orderError
      
      for (const item of items) {
        await supabase.from('order_items').insert({ order_id: order.id, variant_id: item.variant_id, quantity: item.quantity, price: item.price })
        await supabase.from('stock_movements').insert({ variant_id: item.variant_id, type: 'sale', quantity: item.quantity, reference_type: 'order', reference_id: order.id })
      }
      
      if (hasDelivery && clientName) {
        await supabase.from('deliveries').insert({ order_id: order.id, client_name: clientName, phone: phone || null, address: address || null, delivery_fee: parseFloat(deliveryFee) || 0, status: 'pending', scheduled_at: scheduledDate || null })
      }
      
      showToast({ type: 'success', title: 'Commande créée', message: `Commande #${order.id.slice(0, 8)} créée` })
      onSuccess()
      onClose()
      resetForm()
    } catch (error) {
      showToast({ type: 'error', title: 'Erreur', message: 'Impossible de créer la commande' + error})
    } finally {
      setLoading(false)
    }
  }

  const resetForm = () => {
    setItems([])
    setSelectedVariant('')
    setQuantity(1)
    setSearchTerm('')
    setHasDelivery(false)
    setClientName('')
    setPhone('')
    setAddress('')
    setDeliveryFee('0')
    setScheduledDate('')
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Nouvelle commande"
      icon={<Package className="h-5 w-5 text-[var(--primary)]" />}
      maxWidth="xl"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Add Items */}
        <div className="bg-[var(--bg-tertiary)] rounded-xl p-4 space-y-4">
          <h3 className="font-medium text-[var(--text-primary)] text-sm">Ajouter des articles</h3>
          
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-muted)]" />
            <input
              type="text"
              placeholder="Rechercher un produit..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-[var(--bg-secondary)] border border-[var(--border)] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
            />
          </div>
          
          <div className="flex flex-col sm:flex-row gap-3">
            <select
              value={selectedVariant}
              onChange={(e) => setSelectedVariant(e.target.value)}
              className="flex-1 px-3 py-2 bg-[var(--bg-secondary)] border border-[var(--border)] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
              disabled={loadingVariants}
            >
              <option value="">Sélectionner un produit...</option>
              {filteredVariants.map((variant) => (
                <option key={variant.id} value={variant.id}>
                  {variant.product.name} - {variant.name} ({variant.current_price.toLocaleString()} {variant.currency}) - Stock: {variant.stock}
                </option>
              ))}
            </select>
            <div className="flex gap-2">
              <input
                type="number"
                min="1"
                value={quantity}
                onChange={(e) => setQuantity(parseInt(e.target.value) || 1)}
                className="w-24 px-3 py-2 bg-[var(--bg-secondary)] border border-[var(--border)] rounded-xl text-center text-sm focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
              />
              <button type="button" onClick={addItem} className="px-4 py-2 bg-[var(--primary)] text-white rounded-xl hover:bg-[var(--primary-hover)]">
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>

          {items.length > 0 && (
            <div className="border border-[var(--border)] rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[500px]">
                  <thead className="bg-[var(--bg-tertiary)]">
                    <tr>
                      <th className="px-3 py-2 text-left text-xs font-medium text-[var(--text-secondary)]">Produit</th>
                      <th className="px-3 py-2 text-left text-xs font-medium text-[var(--text-secondary)]">Qté</th>
                      <th className="px-3 py-2 text-left text-xs font-medium text-[var(--text-secondary)] hidden sm:table-cell">Prix</th>
                      <th className="px-3 py-2 text-left text-xs font-medium text-[var(--text-secondary)]">Total</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {items.map((item, index) => (
                      <tr key={index}>
                        <td className="px-3 py-2 text-sm">
                          <p className="font-medium">{item.product_name}</p>
                          <p className="text-xs text-[var(--text-muted)]">{item.variant_name}</p>
                        </td>
                        <td className="px-3 py-2">
                          <input type="number" min="1" value={item.quantity} onChange={(e) => updateQuantity(index, parseInt(e.target.value) || 1)} className="w-16 px-2 py-1 border border-[var(--border)] rounded-lg text-center text-sm" />
                        </td>
                        <td className="px-3 py-2 text-sm hidden sm:table-cell">{item.price.toLocaleString()} MGA</td>
                        <td className="px-3 py-2 text-sm font-semibold">{(item.price * item.quantity).toLocaleString()} MGA</td>
                        <td className="px-3 py-2">
                          <button type="button" onClick={() => removeItem(index)} className="p-1 text-[var(--error)] hover:bg-[var(--error-light)] rounded-lg">
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-[var(--bg-tertiary)]">
                    <tr>
                      <td colSpan={3} className="px-3 py-2 text-right font-semibold">Total:</td>
                      <td className="px-3 py-2 font-bold text-[var(--primary)]">{calculateTotal().toLocaleString()} MGA</td>
                      <td></td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Delivery Toggle - Version mobile optimisée */}
        <div className="bg-[var(--bg-tertiary)] rounded-xl p-4">
          <label className="flex items-center justify-between cursor-pointer">
            <div className="flex items-center gap-2">
              <Truck className="h-4 w-4 text-[var(--primary)]" />
              <span className="text-sm font-medium text-[var(--text-primary)]">Livraison</span>
            </div>
            <div className="relative inline-flex items-center">
              <input type="checkbox" checked={hasDelivery} onChange={(e) => setHasDelivery(e.target.checked)} className="sr-only peer" />
              <div className="w-11 h-6 bg-[var(--border)] peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-[var(--primary)]/30 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[var(--primary)]"></div>
            </div>
          </label>
          
          {hasDelivery && (
            <div className="mt-4 space-y-3">
              {/* Nom du client - plein largeur sur mobile */}
              <input
                type="text"
                placeholder="Nom du client *"
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                className="w-full px-3 py-2.5 bg-[var(--bg-secondary)] border border-[var(--border)] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
              />
              
              {/* Téléphone - plein largeur sur mobile */}
              <input
                type="tel"
                placeholder="Téléphone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3 py-2.5 bg-[var(--bg-secondary)] border border-[var(--border)] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
              />
              
              {/* Adresse - plein largeur sur mobile */}
              <textarea
                placeholder="Adresse de livraison"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full px-3 py-2.5 bg-[var(--bg-secondary)] border border-[var(--border)] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[var(--primary)] resize-none"
                rows={2}
              />
              
              {/* Frais et date - grille adaptative */}
              <div className="flex flex-col sm:flex-row gap-3">
                <input
                  type="number"
                  step="100"
                  placeholder="Frais de livraison"
                  value={deliveryFee}
                  onChange={(e) => setDeliveryFee(e.target.value)}
                  className="flex-1 px-3 py-2.5 bg-[var(--bg-secondary)] border border-[var(--border)] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                />
                <input
                  type="datetime-local"
                  value={scheduledDate}
                  onChange={(e) => setScheduledDate(e.target.value)}
                  className="flex-1 px-3 py-2.5 bg-[var(--bg-secondary)] border border-[var(--border)] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                />
              </div>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex gap-3 pt-4">
          <button type="button" onClick={onClose} className="flex-1 px-4 py-2.5 border border-[var(--border)] rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)]">
            Annuler
          </button>
          <button
            type="submit"
            disabled={loading || items.length === 0}
            className="flex-1 bg-[var(--primary)] text-white px-4 py-2.5 rounded-xl hover:bg-[var(--primary-hover)] disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Créer la commande'}
          </button>
        </div>
      </form>
    </Modal>
  )
}