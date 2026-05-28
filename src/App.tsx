import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import Navbar from './components/Navbar';
import BottomNav from './components/BottomNav';
import Footer from './components/Footer';
import PageLoader from './components/PageLoader';
import HomePage from './pages/Home';
import MarketplacePage from './pages/Marketplace';
import SellPage from './pages/Sell';
import MessagesPage from './pages/Messages';
import WalletPage from './pages/Wallet';
import LoginPage from './pages/Login';
import ProfilePage from './pages/Profile';
import SellerDashboard from './pages/SellerDashboard';
import SalesHistoryPage from './pages/SalesHistory';
import InventoryPage from './pages/Inventory';
import SupportPage from './pages/Support';
import SellerVerificationForm from './components/SellerVerificationForm';
import SellerProfilePage from './pages/SellerProfile';
import AdminPage from './pages/Admin';
import TransactionsPage from './pages/Transactions';
import ProductDetailPage from './pages/ProductDetail';
import AnnouncementModal from './components/AnnouncementModal';
import AboutPage from './pages/About';
import CareersPage from './pages/Careers';
import BlogPage from './pages/Blog';
import SafetyPage from './pages/Safety';
import TermsPage from './pages/Terms';
import PressPage from './pages/Press';
import { Listing, DB_CATEGORY_MAP } from './types';
import { supabase } from './lib/supabaseClient';

function AppInner({ listings }: { listings: Listing[] }) {
  const location = useLocation();

  return (
    <div className="min-h-screen bg-brand-dark text-gray-100 selection:bg-brand-primary selection:text-brand-dark">
      <AnnouncementModal />
      <Navbar />
      <BottomNav />
      <PageLoader />
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={location.pathname}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
        >
          <Routes location={location}>
            <Route path="/" element={<HomePage trendingListings={listings.slice(0, 4)} />} />
            <Route path="/marketplace" element={<MarketplacePage />} />
            <Route path="/sell" element={<SellPage />} />
            <Route path="/messages" element={<MessagesPage />} />
            <Route path="/wallet" element={<WalletPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/seller-hub" element={<SellerDashboard />} />
            <Route path="/sales-history" element={<SalesHistoryPage />} />
            <Route path="/inventory" element={<InventoryPage />} />
            <Route path="/support" element={<SupportPage />} />
            <Route path="/verify-seller" element={<SellerVerificationForm />} />
            <Route path="/user/:id" element={<SellerProfilePage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/careers" element={<CareersPage />} />
            <Route path="/blog" element={<BlogPage />} />
            <Route path="/safety" element={<SafetyPage />} />
            <Route path="/terms" element={<TermsPage />} />
            <Route path="/press" element={<PressPage />} />
            <Route path="/admin" element={<AdminPage />} />
            <Route path="/transactions" element={<TransactionsPage />} />
            <Route path="/product/:id" element={<ProductDetailPage />} />
          </Routes>
          <Footer />
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

export default function App() {
  const [listings, setListings] = useState<Listing[]>([]);

  useEffect(() => {
    const fetchProducts = async () => {
      const { data, error } = await supabase
        .from('products')
        .select('*')
        .in('status', ['available', 'active'])
        .order('created_at', { ascending: false })
        .limit(100);
      if (error) { return; }
      if (!data) return;

      const sellerIds = [...new Set(data.map((p: any) => p.seller_id).filter(Boolean))];
      let sellerMap: Record<string, string> = {};
      if (sellerIds.length > 0) {
        const { data: profiles } = await supabase
          .from('profiles')
          .select('id, username, display_name')
          .in('id', sellerIds);
        if (profiles) {
          sellerMap = Object.fromEntries(
            profiles.map((p: any) => [p.id, p.display_name || p.username])
          );
        }
      }

      const mappedListings: Listing[] = data.map((product: any) => ({
        id: product.id,
        title: product.name || product.title,
        game: product.game_name || product.game || 'Unknown Game',
        price: Number(product.price),
        seller: sellerMap[product.seller_id] || product.seller_username || product.seller || 'Unknown Seller',
        seller_id: product.seller_id,
        rating: Number(product.avg_rating) || 0,
        image: product.image_url || product.images?.[0] || 'https://picsum.photos/seed/product/400/300',
        category: DB_CATEGORY_MAP[String(product.category).toLowerCase()] || 'Item',
        description: product.description,
        status: product.status === 'available' || product.status === 'active' ? 'Available' : 'Sold',
      }));
      setListings(mappedListings);
    };

    fetchProducts();
  }, []);

  return (
    <Router>
      <AppInner listings={listings} />
    </Router>
  );
}
