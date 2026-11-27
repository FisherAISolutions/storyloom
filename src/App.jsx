import { Toaster } from '@/components/ui/toaster';
import { lazy, Suspense } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter as Router, Navigate, Route, Routes, useSearchParams } from 'react-router-dom';
import { queryClientInstance } from '@/lib/query-client';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import ProtectedRoute, { AdminRoute, ModerationRoute, PublicOnlyRoute } from '@/components/ProtectedRoute';
import ScrollToTop from '@/components/ScrollToTop';
import PageMetadata from '@/components/PageMetadata';
import PageNotFound from '@/lib/PageNotFound';
import Layout from '@/components/Layout';
import Login from '@/pages/Login';
import Register from '@/pages/Register';
import ForgotPassword from '@/pages/ForgotPassword';
import ResetPassword from '@/pages/ResetPassword';

const Home = lazy(() => import('@/pages/Home'));
const CreateStory = lazy(() => import('@/pages/CreateStory'));
const Characters = lazy(() => import('@/pages/Characters'));
const Library = lazy(() => import('@/pages/Library'));
const StoryEditor = lazy(() => import('@/pages/StoryEditor'));
const StoryReader = lazy(() => import('@/pages/StoryReader'));
const Pricing = lazy(() => import('@/pages/Pricing'));
const Billing = lazy(() => import('@/pages/Billing'));
const BillingSuccess = lazy(() => import('@/pages/BillingSuccess'));
const AdminAiEconomics = lazy(() => import('@/pages/AdminAiEconomics'));
const Privacy = lazy(() => import('@/pages/Privacy'));
const Terms = lazy(() => import('@/pages/Terms'));
const Support = lazy(() => import('@/pages/Support'));
const Community = lazy(() => import('@/pages/Community'));
const PublicStory = lazy(() => import('@/pages/PublicStory'));
const AdminCommunity = lazy(() => import('@/pages/AdminCommunity'));
const AdminControlCenter = lazy(() => import('@/pages/AdminControlCenter'));
const AffiliateReferral = lazy(() => import('@/pages/AffiliateReferral'));
const AffiliateDashboard = lazy(() => import('@/pages/AffiliateDashboard'));
const ReferralLanding = lazy(() => import('@/pages/ReferralLanding'));
const ReferralDashboard = lazy(() => import('@/pages/ReferralDashboard'));
const ProgramPolicies = lazy(() => import('@/pages/ProgramPolicies'));
const AuthorStorefront = lazy(() => import('@/pages/AuthorStorefront'));
const AuthorDashboard = lazy(() => import('@/pages/AuthorDashboard'));
const BuyerLibrary = lazy(() => import('@/pages/BuyerLibrary'));
const PersonalizeStory = lazy(() => import('@/pages/PersonalizeStory'));
const PrintPreparation = lazy(() => import('@/pages/PrintPreparation'));
const PrintOrders = lazy(() => import('@/pages/PrintOrders'));

const withPageLoader = (page) => (
  <Suspense fallback={<div className="flex justify-center py-24">Loading…</div>}>
    {page}
  </Suspense>
);

function AuthCallback() {
  const { isAuthenticated, isLoadingAuth, authChecked, authError } = useAuth();
  const [params] = useSearchParams();
  const requested = params.get('returnTo') || '/';
  const returnTo = requested.startsWith('/') && !requested.startsWith('//') && !requested.includes('\\')
    ? requested
    : '/';

  if (isLoadingAuth || !authChecked) {
    return <div className="fixed inset-0 flex items-center justify-center">Completing sign in…</div>;
  }
  if (isAuthenticated) return <Navigate to={returnTo} replace />;
  return <Navigate to={`/login${authError ? '?error=callback' : ''}`} replace />;
}

function AppRoutes() {
  return (
    <Routes>
      <Route element={<PublicOnlyRoute />}>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
      </Route>
      <Route path="/auth/callback" element={<AuthCallback />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/r/:code" element={withPageLoader(<AffiliateReferral />)} />
      <Route path="/invite/:code" element={withPageLoader(<ReferralLanding />)} />
      <Route element={<Layout />}>
        <Route path="/" element={withPageLoader(<Home />)} />
        <Route path="/pricing" element={withPageLoader(<Pricing />)} />
        <Route path="/privacy" element={withPageLoader(<Privacy />)} />
        <Route path="/terms" element={withPageLoader(<Terms />)} />
        <Route path="/support" element={withPageLoader(<Support />)} />
        <Route path="/policies/:program" element={withPageLoader(<ProgramPolicies />)} />
        <Route path="/community" element={withPageLoader(<Community />)} />
        <Route path="/community/:slug" element={withPageLoader(<PublicStory />)} />
        <Route path="/authors/:slug" element={withPageLoader(<AuthorStorefront />)} />
        <Route element={<ProtectedRoute />}>
          <Route path="/create" element={withPageLoader(<CreateStory />)} />
          <Route path="/characters" element={withPageLoader(<Characters />)} />
          <Route path="/library" element={withPageLoader(<Library />)} />
          <Route path="/story/:id" element={withPageLoader(<StoryEditor />)} />
          <Route path="/story/:id/read" element={withPageLoader(<StoryReader />)} />
          <Route path="/story/:id/print" element={withPageLoader(<PrintPreparation />)} />
          <Route path="/print-orders" element={withPageLoader(<PrintOrders />)} />
          <Route path="/billing" element={withPageLoader(<Billing />)} />
          <Route path="/billing/success" element={withPageLoader(<BillingSuccess />)} />
          <Route path="/affiliate" element={withPageLoader(<AffiliateDashboard />)} />
          <Route path="/referrals" element={withPageLoader(<ReferralDashboard />)} />
          <Route path="/author" element={withPageLoader(<AuthorDashboard />)} />
          <Route path="/author/dashboard" element={<Navigate to="/author" replace />} />
          <Route path="/purchases" element={withPageLoader(<BuyerLibrary />)} />
          <Route path="/community/:slug/personalize" element={withPageLoader(<PersonalizeStory />)} />
          <Route element={<AdminRoute />}>
            <Route path="/admin" element={withPageLoader(<AdminControlCenter />)} />
            <Route path="/admin/ai-economics" element={withPageLoader(<AdminAiEconomics />)} />
          </Route>
          <Route element={<ModerationRoute />}><Route path="/admin/community" element={withPageLoader(<AdminCommunity />)} /></Route>
        </Route>
      </Route>
      <Route path="*" element={<PageNotFound />} />
    </Routes>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <QueryClientProvider client={queryClientInstance}>
        <Router>
          <PageMetadata />
          <ScrollToTop />
          <AppRoutes />
        </Router>
        <Toaster />
      </QueryClientProvider>
    </AuthProvider>
  );
}
