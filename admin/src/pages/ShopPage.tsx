import {useEffect, useState, type FormEvent} from 'react'
import {Link} from 'react-router-dom'
import {MediaPicker} from '../components/MediaPicker'
import {createDocument, patchDocument, query} from '../lib/api'
import {localAdmin} from '../lib/public-site'

const shopBaseUrl = localAdmin ? 'http://127.0.0.1:5173' : 'https://beta.kingowen.fyi'

type Product = {
  _id: string; title: string; slug?: {current: string}; summary?: string; description?: string;
  category?: string; price: number; status: 'draft' | 'published' | 'unlisted'; availability: string; requiresShipping?: boolean;
  images?: {_type: 'image'; _key: string; alt: string; previewUrl?: string; asset: {_type: 'reference'; _ref: string}}[];
  details?: string[]; sortOrder?: number;
}
type Settings = {_id?: string; title?: string; intro?: string; delivery?: string; returns?: string; shippingPrice?: number; shippingCountries?: string[]}
type Order = {_id: string; sessionId: string; paidAt: string; amount: number; currency: string}
type Shop = {products: Product[]; settings: Settings | null; orders: Order[]}

export function ShopPage() {
  const [data, setData] = useState<Shop>({products: [], settings: null, orders: []})
  const [product, setProduct] = useState<Product | null>(null)
  const [settings, setSettings] = useState<Settings>({})
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)
  const [picker, setPicker] = useState(false)
  function editProduct(next: Product) {
    setProduct({...next, slug: next.slug ?? {current: next.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}})
    setMessage('')
  }
  async function load() {
    const next = await query<Shop>('shop')
    setData(next)
    setSettings(next.settings ?? {})
  }
  useEffect(() => { void load().catch((e: Error) => setMessage(e.message)) }, [])
  async function save(event: FormEvent, kind: 'product' | 'settings') {
    event.preventDefault()
    setSaving(true)
    setMessage('')
    try {
      const value = kind === 'product' ? product : settings
      if (!value) return
      const {_id, ...fields} = value
      if (kind === 'settings') {
        const shippingPrice = settings.shippingPrice ?? 0
        if (!Number.isFinite(shippingPrice) || shippingPrice < 0) throw new Error('Enter a valid delivery charge of £0 or more.')
        Object.assign(fields, {shippingPrice, shippingCountries: settings.shippingCountries?.length ? settings.shippingCountries : ['GB']})
      }
      if (kind === 'product' && product) {
        if (data.products.some(item => item._id !== product._id && item.slug?.current === product.slug?.current))
          throw new Error('Another product already uses that page slug. Choose a different one.')
        if (product.status !== 'draft' && product.availability === 'available' && !product.images?.length)
          throw new Error('Add at least one product image before making this product available.')
        Object.assign(fields, {
          images: product.images?.map(({previewUrl: _previewUrl, ...image}) => image) ?? [],
          details: product.details?.map(line => line.trim()).filter(Boolean) ?? [],
        })
      }
      if (_id) await patchDocument(_id, kind === 'product' ? 'shopProduct' : 'shopSettings', fields)
      else {
        const result = await createDocument(kind === 'product' ? 'shopProduct' : 'shopSettings', fields)
        if (kind === 'product' && product) setProduct({...product, _id: result.document._id})
      }
      await load()
      setMessage(kind === 'settings' ? 'Shop settings saved. Refresh the shop to see changes.' : product?.status === 'draft'
        ? 'Draft saved. This product is hidden from the shop.' : product?.status === 'unlisted'
          ? 'Unlisted product saved. Share its direct link below; it will not appear in the shop grid.' : 'Product saved. Refresh the shop to see changes.')
    } catch (e) { setMessage(e instanceof Error ? e.message : 'Save failed') }
    finally { setSaving(false) }
  }
  return <div className="admin-content admin-shop">
    <h1 className="page-title">Shop</h1>
    <p>Create a draft, add a price and photos, then choose Published to show it in the shop, or Unlisted to share it by link. Set availability to Available when you are ready to take orders.</p>
    <p><a href={`${shopBaseUrl}/shop/`} target="_blank" rel="noopener noreferrer">Open shop preview ↗</a></p>
    <p role="status">{message}</p>
    <button type="button" className="wp-button" onClick={() => editProduct({_id: '', title: '', price: 0, status: 'draft', availability: 'coming-soon', requiresShipping: true})}>New product</button>
    <ul className="admin-shop-products">{data.products.map(p => <li key={p._id}><button type="button" className="wp-button secondary" onClick={() => editProduct(p)}>{p.title} · £{p.price.toFixed(2)} · {p.status === 'draft' ? 'Draft' : p.status === 'unlisted' ? 'Unlisted' : p.availability}</button></li>)}</ul>
    {product && <form onSubmit={e => void save(e, 'product')}>
      <h2>{product._id ? 'Edit product' : 'New product'}</h2>
      <label className="field">Name<input required maxLength={100} value={product.title} onChange={e => setProduct({...product, title: e.target.value})} /></label>
      <label className="field">Page slug<input required pattern="[a-z0-9]+(-[a-z0-9]+)*" value={product.slug?.current ?? ''} onChange={e => setProduct({...product, slug: {current: e.target.value}})} /></label>
      <label className="field">Visibility<select value={product.status} onChange={e => setProduct({...product, status: e.target.value as Product['status']})}>
        <option value="draft">Draft · hidden from shop</option><option value="published">Published · visible in shop</option><option value="unlisted">Unlisted · direct link only</option></select></label>
      {product._id && product.status !== 'draft' && product.slug?.current && <label className="field">Product link<input readOnly value={`${shopBaseUrl}/shop/?product=${encodeURIComponent(product.slug.current)}`} onFocus={e => e.currentTarget.select()} /><span>Save your changes before sharing. Unlisted products stay out of the shop grid and search.</span></label>}
      <label className="field">Price (GBP)<input required type="number" min=".50" step=".01" value={product.price} onChange={e => setProduct({...product, price: Number(e.target.value)})} /></label>
      <label className="field">Category<input value={product.category ?? ''} onChange={e => setProduct({...product, category: e.target.value})} /></label>
      <label className="field">Summary<textarea maxLength={220} value={product.summary ?? ''} onChange={e => setProduct({...product, summary: e.target.value})} /></label>
      <label className="field">Description<textarea rows={7} value={product.description ?? ''} onChange={e => setProduct({...product, description: e.target.value})} /></label>
      <label className="field">Details (one per line)<textarea value={(product.details ?? []).join('\n')} onChange={e => setProduct({...product, details: e.target.value.split('\n')})} /></label>
      <label className="field">Availability<select value={product.availability} onChange={e => setProduct({...product, availability: e.target.value})}>
        <option value="coming-soon">Coming soon</option><option value="available">Available · made to order</option><option value="sold-out">Sold out</option></select></label>
      <label><input type="checkbox" checked={product.requiresShipping ?? false} onChange={e => setProduct({...product, requiresShipping: e.target.checked})} /> Physical product · collect a delivery address</label>
      <p>Available products are made to order. Use Sold out to stop new purchases. Delivery charges and countries are set below.</p>
      <label className="field">Sort order<input type="number" value={product.sortOrder ?? 0} onChange={e => setProduct({...product, sortOrder: Number(e.target.value)})} /></label>
      <h3>Images</h3>
      {(product.images ?? []).map((image, index) => <div className="admin-shop-image" key={image._key}>
        {image.previewUrl && <img src={image.previewUrl} alt={image.alt || product.title} width="120" height="120" />}
        <label className="field">Image {index + 1} description<input required value={image.alt} onChange={e => setProduct({...product, images: product.images?.map((item, i) => i === index ? {...item, alt: e.target.value} : item)})} /></label>
        <button type="button" className="wp-button secondary" onClick={() => setProduct({...product, images: product.images?.filter((_, i) => i !== index)})}>Remove image {index + 1}</button>
      </div>)}
      <p><button className="wp-button secondary" type="button" onClick={() => setPicker(true)}>Add image from media</button></p>
      <button className="wp-button" disabled={saving}>Save product</button>
      <MediaPicker open={picker} onClose={() => setPicker(false)} onSelect={asset => setProduct({...product, images: [...(product.images ?? []), {_type: 'image', _key: crypto.randomUUID(), alt: product.title, previewUrl: asset.url, asset: {_type: 'reference', _ref: asset._id}}]})} />
    </form>}
    <form onSubmit={e => void save(e, 'settings')}>
      <h2>Shop settings</h2>
      {(['title', 'intro'] as const).map(key => <label className="field" key={key}>{key === 'title' ? 'Shop heading' : 'Shop introduction'}<textarea value={settings[key] ?? ''} onChange={e => setSettings({...settings, [key]: e.target.value})} /></label>)}
      <label className="field">Flat delivery charge (GBP)<input type="number" min="0" step=".01" value={settings.shippingPrice ?? 0} onChange={e => setSettings({...settings, shippingPrice: Number(e.target.value)})} /></label>
      <label className="field">Delivery countries (comma separated codes)<input pattern="[A-Z]{2}(,\s*[A-Z]{2})*" placeholder="GB" value={(settings.shippingCountries ?? []).join(', ')} onChange={e => setSettings({...settings, shippingCountries: e.target.value.split(',').map(s => s.trim()).filter(Boolean)})} /></label>
      <button className="wp-button" disabled={saving}>Save settings</button>
    </form>
    <h2>Recent paid orders</h2>
    <p><Link to="/orders">Manage orders and delivery addresses →</Link></p>
    <p>View shipping details and send delivery updates in the private Orders page.</p>
    <ul>{data.orders.map(order => <li key={order._id}>{order.paidAt} · {(order.amount / 100).toFixed(2)} {order.currency.toUpperCase()} · {order.sessionId}</li>)}</ul>
  </div>
}
