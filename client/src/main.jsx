// App entry: mounts React with the router and the auth state around the whole app. A data router
// (createBrowserRouter), so pages can use useBlocker; App's own <Routes> still list every page.
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import App from './App.jsx';
import ErrorBoundary, { ErrorFallback } from './components/ui/ErrorBoundary.jsx';
import { AccessibilityProvider } from './context/AccessibilityContext.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import './index.css';

const router = createBrowserRouter([
  {
    path: '*',
    element: (
      <AccessibilityProvider>
        <AuthProvider>
          <App />
        </AuthProvider>
      </AccessibilityProvider>
    ),
    errorElement: <ErrorFallback />,
  },
]);

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <RouterProvider router={router} />
    </ErrorBoundary>
  </StrictMode>
);
