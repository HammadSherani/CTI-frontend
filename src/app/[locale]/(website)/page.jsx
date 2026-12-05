'use client';
import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { clearHomeData, fetchHome } from '@/store/home';

// Components
import Hero from '@/components/website/home/hero';
import Categories from '@/components/website/home/categories';
import PromoBanner from '@/components/website/home/Promo';
import RefurbishedTabs from '@/components/website/home/RefurbishedTabs';
import PromoImages from '@/components/website/home/promoImages';
import SellingProducts from '@/components/website/home/sellingProducts';
import PromotionalBanners from '@/components/website/home/promotionsBanner';
import OurPartners from '@/components/website/home/ourPartners';
import OurProcess from '@/components/website/home/ourProcess';
import BottomPromoImages from '@/components/website/home/bottomPromoImages';
import FilterBar from '@/components/website/FilterBar';
import OurServices from '@/components/website/home/ourServices';
import SellGadgets from '@/components/website/home/SellGadgets';
import TopSellingBrandsSection from '@/components/website/home/topSellingBrands';
import TopRepairman from '@/components/website/home/TopRepairman';
import SponsoredRepairmen from '@/components/website/SponsoredRepairmen';
import TopSellers from '@/components/website/home/TopSellers';
import BecomePartner from '@/components/website/home/becomePartner';
import Testimonials from '@/components/website/home/testimonials';
import AcademySection from '@/components/website/home/MobileAcademySection';
import DownloadApp from '@/components/website/home/downloadApp';
import Footer from '@/components/website/Footer';
import FAQ from '@/components/website/home/FAQ';
import BlogSection from '@/components/website/home/blogSection';
import { HeroSkeleton, CategoriesSkeleton, ServicesSkeleton, RepairmanSkeleton, VideoSkeleton } from '@/components/website/skeletons/home';
import VideoSection from '@/components/website/home/video';
import StaticSections from '@/components/website/home/staticSections';
import GoodProducts from '@/components/website/home/goodProduct';
import ScrollToTop from '@/components/ScrollToTop';
import Stores from '@/components/website/home/stores';
import HowItWorks from '@/components/website/home/works';
import OurDeals from '@/components/website/home/ourDeals';
import TermsSection from '@/components/website/home/terms';
import InsuranceSection from '@/components/website/home/InsuranceSection';


function Home() {
  const dispatch = useDispatch();
  const { homeData, loading, error } = useSelector((state) => state.home);
  const [initialLoad, setInitialLoad] = useState(!homeData);
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, []);
  useEffect(() => {
    if (!homeData) {
      setInitialLoad(true);

      dispatch(fetchHome())
        .unwrap()
        .catch((error) => {
          dispatch(clearHomeData());
          console.error("Error fetching home data:", error);
        })
        .finally(() => {
          setInitialLoad(false);
        });
    } else {
      setInitialLoad(false);
    }
  }, [dispatch, homeData]);

  // Show full page skeleton on initial load
  if (initialLoad) {
    return (
      <div className="space-y-8">
        <HeroSkeleton />
        <ServicesSkeleton />
        <VideoSkeleton />
        <CategoriesSkeleton />
        <RepairmanSkeleton count={4} />
      </div>
    );
  }

  return (
    <div className="space-y-8 ">
      <Hero />

      <OurServices />
      <SellGadgets />
      <VideoSection />
      <TopSellingBrandsSection />
      {/* <SellingProducts title="Products" titleHighlight="New" /> */}
      <StaticSections />
      <FAQ />
      <GoodProducts title="Products" titleHighlight="Sponsored" />
      <Stores />
      <HowItWorks />
      <SponsoredRepairmen placement="home" title="Featured repairmen" className="max-w-7xl mx-auto px-4 py-8" />
      <TopRepairman />
      <TopSellers />
      <Testimonials />
      <OurDeals />
      <BlogSection />
      <InsuranceSection />
      <DownloadApp />
      <TermsSection />
      <ScrollToTop />
    </div>
  );
}

export default Home;