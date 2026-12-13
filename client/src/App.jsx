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
import CuratorPage from './pages/CuratorPage.jsx';
import EditorPage from './pages/EditorPage.jsx';
import ExhibitionPage from './pages/ExhibitionPage.jsx';
import { usePreventFileDrop } from './hooks/usePreventFileDrop.js';
import ExplorePage from './pages/ExplorePage.jsx';
import HomePage from './pages/HomePage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import MyExhibitionsPage from './pages/MyExhibitionsPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';
import ProfilePage from './pages/ProfilePage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';

function Layout() {
  const { pathname } = useLocation();
  usePreventFileDrop();

  // A new page starts at the top (the router keeps the old scroll position otherwise)
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#content"
        className="sr-only z-50 rounded-full bg-ink px-4 py-2 text-cream focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>
      <Navbar />
      <ServerWakeNotice />
      {/* A div, not <main>: every page renders its own <main> */}
      <div id="content" className="flex-1">
        <FlashNotice />
        <Outlet />
      </div>
      <Footer />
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
