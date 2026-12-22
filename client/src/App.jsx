// All routes of the app (plan section 9); every page shares the Navbar + Footer layout.
import { useEffect } from 'react';
import { Outlet, Route, Routes, useLocation } from 'react-router';
import AdminRoute from './components/layout/AdminRoute.jsx';
import FlashNotice from './components/layout/FlashNotice.jsx';
import Footer from './components/layout/Footer.jsx';
import Navbar from './components/layout/Navbar.jsx';
import ProtectedRoute from './components/layout/ProtectedRoute.jsx';
import ServerWakeNotice from './components/layout/ServerWakeNotice.jsx';
import AdminPage from './pages/AdminPage.jsx';
import ArtworkPage from './pages/ArtworkPage.jsx';
import CollectionPage from './pages/CollectionPage.jsx';
import CollectionsPage, { CollectionDetailPage } from './pages/CollectionsPage.jsx';
import CuratorPage from './pages/CuratorPage.jsx';
import EditorialStudioPage from './pages/EditorialStudioPage.jsx';
import EditorPage from './pages/EditorPage.jsx';
import ExhibitionPage from './pages/ExhibitionPage.jsx';
import { usePreventFileDrop } from './hooks/usePreventFileDrop.js';
import ExplorePage from './pages/ExplorePage.jsx';
import FeedPage from './pages/FeedPage.jsx';
import HomePage from './pages/HomePage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import MyExhibitionsPage from './pages/MyExhibitionsPage.jsx';
import NotificationsPage from './pages/NotificationsPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';
import ProfilePage from './pages/ProfilePage.jsx';
import PublicationReaderPage from './pages/PublicationReaderPage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';

function Layout() {
  const { pathname } = useLocation();
  usePreventFileDrop();

  // A new page starts at the top (the router keeps the old scroll position otherwise)
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  const isHome = pathname === '/';

  return (
    <div className="museum-stone-canvas relative flex min-h-dvh flex-col overflow-x-clip">
      {/* Seamless full-viewport Renaissance architectural backdrop on every inner page (never cuts off on scroll) */}
      {!isHome && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
        >
          <img
            src="/gallery-arch-bg.jpg"
            alt=""
            className="size-full object-cover object-left-top opacity-78"
          />
          <div className="absolute inset-0 bg-linear-to-r from-ivory/20 via-ivory/52 to-ivory/34" />
          <div className="absolute inset-0 bg-linear-to-b from-ivory/25 via-ivory/18 to-ivory/45" />
        </div>
      )}

      <a
        href="#content"
        className="sr-only z-50 rounded-full bg-ink px-4 py-2 text-cream focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>
      <Navbar />
      <ServerWakeNotice />
      {/* A div, not <main>: every page renders its own <main> */}
      <div id="content" className="relative z-10 flex-1">
        <FlashNotice />
        <Outlet />
      </div>
      <div className="relative z-10">
        <Footer />
      </div>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="explore" element={<ExplorePage />} />
        <Route path="collection" element={<CollectionPage />} />
        <Route path="collection/:metObjectId" element={<ArtworkPage />} />
        <Route
          path="feed"
          element={
            <ProtectedRoute>
              <FeedPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="notifications"
          element={
            <ProtectedRoute>
              <NotificationsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="collections"
          element={
            <ProtectedRoute>
              <CollectionsPage />
            </ProtectedRoute>
          }
        />
        <Route path="collections/:id" element={<CollectionDetailPage />} />
        <Route
          path="exhibitions/new"
          element={
            <ProtectedRoute>
              <EditorPage />
            </ProtectedRoute>
          }
        />
        <Route path="exhibitions/:id" element={<ExhibitionPage />} />
        <Route path="curators/:username" element={<CuratorPage />} />
        <Route
          path="exhibitions/:id/edit"
          element={
            <ProtectedRoute>
              <EditorPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="exhibitions/:exhibitionId/publish"
          element={
            <ProtectedRoute>
              <EditorialStudioPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="studio/:publicationId"
          element={
            <ProtectedRoute>
              <EditorialStudioPage />
            </ProtectedRoute>
          }
        />
        <Route path="publications/:id" element={<PublicationReaderPage />} />
        <Route
          path="me"
          element={
            <ProtectedRoute>
              <MyExhibitionsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="profile"
          element={
            <ProtectedRoute>
              <ProfilePage />
            </ProtectedRoute>
          }
        />
        <Route path="login" element={<LoginPage />} />
        <Route path="register" element={<RegisterPage />} />
        <Route
          path="admin"
          element={
            <AdminRoute>
              <AdminPage />
            </AdminRoute>
          }
        />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
