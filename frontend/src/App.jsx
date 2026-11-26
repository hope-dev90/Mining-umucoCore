import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { GoogleOAuthProvider } from '@react-oauth/google';
import './shared/styles/global.css';
import { AuthProvider, useAuth } from './shared/contexts/AuthContext';
import { LanguageProvider } from './shared/contexts/LanguageContext';
import { SavedProvider } from './lib/SavedContext';
import Layout from './components/Layout';
import { Loading } from './components/ui';

import Home from './pages/Home';
import Minerals from './pages/Minerals';
import MineralDetail from './pages/MineralDetail';
import Rocks from './pages/Rocks';
import RockDetail from './pages/RockDetail';
import MapPage from './pages/MapPage';
import Geology from './pages/Geology';
import Mining from './pages/Mining';
import Learn from './pages/Learn';
import ArticleDetail from './pages/ArticleDetail';
import SearchPage from './pages/SearchPage';
import Login from './pages/Login';
import NotFound from './pages/NotFound';
import DashboardLayout from './dashboard/DashboardLayout';
import Overview from './dashboard/Overview';
import SavedPage from './dashboard/SavedPage';
import ContentPage from './dashboard/ContentPage';
import AuditPage from './dashboard/AuditPage';
import ModelsPage from './dashboard/ModelsPage';
import { EDITOR_ROLES } from './components/Navbar';

// Same Google client as UmucoCore.rw — one account across the ecosystem.
const GOOGLE_CLIENT_ID = '829742825170-qu62f7f662o16iv6hcpgcep8g80fotb9.apps.googleusercontent.com';

function PrivateRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <Loading />;
  return user ? children : <Navigate to="/login" replace />;
}

function EditorRoute({ children }) {
  const { user } = useAuth();
  return EDITOR_ROLES.includes(user?.role) ? children : <Navigate to="/dashboard" replace />;
}

export default function App() {
  return (
    <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
      <AuthProvider>
        <LanguageProvider>
          <SavedProvider>
            <BrowserRouter>
              <Routes>
                <Route element={<Layout />}>
                  <Route index element={<Home />} />
                  <Route path="minerals" element={<Minerals />} />
                  <Route path="minerals/:slug" element={<MineralDetail />} />
                  <Route path="rocks" element={<Rocks />} />
                  <Route path="rocks/:slug" element={<RockDetail />} />
                  <Route path="map" element={<MapPage />} />
                  <Route path="geology" element={<Geology />} />
                  <Route path="mining" element={<Mining />} />
                  <Route path="learn" element={<Learn />} />
                  <Route path="articles/:slug" element={<ArticleDetail />} />
                  <Route path="search" element={<SearchPage />} />
                  <Route path="login" element={<Login />} />
                  <Route path="saved" element={<Navigate to="/dashboard/saved" replace />} />
                  <Route path="admin" element={<Navigate to="/dashboard/content" replace />} />
                  <Route path="*" element={<NotFound />} />
                </Route>

                {/* Separate Mining dashboard (own shell, signed-in users only) */}
                <Route path="dashboard" element={<PrivateRoute><DashboardLayout /></PrivateRoute>}>
                  <Route index element={<Overview />} />
                  <Route path="saved" element={<SavedPage />} />
                  <Route path="models" element={<ModelsPage />} />
                  {/* Explore pages reuse the public components inside the dashboard shell */}
                  <Route path="minerals" element={<Minerals />} />
                  <Route path="minerals/:slug" element={<MineralDetail />} />
                  <Route path="rocks" element={<Rocks />} />
                  <Route path="rocks/:slug" element={<RockDetail />} />
                  <Route path="map" element={<MapPage />} />
                  <Route path="geology" element={<Geology />} />
                  <Route path="mining" element={<Mining />} />
                  <Route path="learn" element={<Learn />} />
                  <Route path="articles/:slug" element={<ArticleDetail />} />
                  <Route path="search" element={<SearchPage />} />
                  <Route path="content" element={<EditorRoute><ContentPage /></EditorRoute>} />
                  <Route path="audit" element={<EditorRoute><AuditPage /></EditorRoute>} />
                  <Route path="*" element={<Navigate to="/dashboard" replace />} />
                </Route>
              </Routes>
            </BrowserRouter>
          </SavedProvider>
        </LanguageProvider>
      </AuthProvider>
    </GoogleOAuthProvider>
  );
}
