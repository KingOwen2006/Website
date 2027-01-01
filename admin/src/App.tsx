import type {ReactNode} from 'react'
import {BrowserRouter, Navigate, Route, Routes} from 'react-router-dom'
import {AdminShell} from './components/AdminShell'
import {ShopPage} from './pages/ShopPage'
import {OrdersPage} from './pages/OrdersPage'
import {OrderEmailSettingsPage} from './pages/OrderEmailSettingsPage'
import {AuthProvider, useAuth} from './lib/auth'
import {AuthorEditPage} from './pages/AuthorEditPage'
import {AuthorsPage} from './pages/AuthorsPage'
import {ChapterEditPage} from './pages/ChapterEditPage'
import {ChaptersPage} from './pages/ChaptersPage'
import {LoginPage} from './pages/LoginPage'
import {MediaPage} from './pages/MediaPage'
import {PostEditPage} from './pages/PostEditPage'
import {PostsPage} from './pages/PostsPage'
import {SandboxPage} from './pages/SandboxPage'
import {TaxonomiesPage} from './pages/TaxonomiesPage'
import {TaxonomyEditPage} from './pages/TaxonomyEditPage'

function Guard({children}: {children: ReactNode}) {
  const {loading, signedIn} = useAuth()
  if (loading) return <div className="admin-content">Loading…</div>
  if (!signedIn) return <Navigate to="/login" replace />
  return <>{children}</>
}

function LocalOrders({children}: {children: ReactNode}) {
  if (import.meta.env.DEV) return <>{children}</>
  return <main className="admin-shop admin-orders">
    <header className="orders-page-title"><h1>Orders</h1><p>Delivery addresses and order emails are managed in your local admin.</p></header>
    <a className="wp-button" href="http://127.0.0.1:3333/orders">Open local order management</a>
  </main>
}

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '') || '/'}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route
            element={
              <Guard>
                <AdminShell />
              </Guard>
            }
          >
            <Route path="/" element={<Navigate to="/posts" replace />} />
            <Route path="/posts" element={<PostsPage />} />
            <Route path="/sandbox" element={<SandboxPage />} />
            <Route path="/shop" element={<ShopPage />} />
            <Route path="/orders" element={<LocalOrders><OrdersPage /></LocalOrders>} />
            <Route path="/orders/email-settings" element={<LocalOrders><OrderEmailSettingsPage /></LocalOrders>} />
            <Route path="/posts/year-1" element={<PostsPage />} />
            <Route path="/posts/year-2" element={<PostsPage />} />
            <Route path="/posts/drafts" element={<PostsPage />} />
            <Route path="/posts/published" element={<PostsPage />} />
            <Route path="/posts/scheduled" element={<PostsPage />} />
            <Route path="/posts/trash" element={<PostsPage />} />
            <Route path="/posts/:id" element={<PostEditPage />} />
            <Route path="/media" element={<MediaPage />} />
            <Route path="/authors" element={<AuthorsPage />} />
            <Route path="/authors/:id" element={<AuthorEditPage />} />
            <Route path="/categories" element={<TaxonomiesPage kind="category" />} />
            <Route path="/categories/:id" element={<TaxonomyEditPage kind="category" />} />
            <Route path="/tags" element={<TaxonomiesPage kind="tag" />} />
            <Route path="/tags/:id" element={<TaxonomyEditPage kind="tag" />} />
            <Route path="/course-years" element={<ChaptersPage />} />
            <Route path="/course-years/:id" element={<ChapterEditPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}
