// components/Testimonials.jsx
"use client";

import React from "react";
import { motion } from "framer-motion";
import { Swiper, SwiperSlide } from "swiper/react";
import { Navigation, Pagination, Autoplay } from "swiper/modules";

import "swiper/css";
import "swiper/css/navigation";
import "swiper/css/pagination";
import { useSelector } from "react-redux";
import { Icon } from "@iconify/react";
import Image from "next/image";
import Marquee from "react-fast-marquee";

const cardVariants = {
  hidden: { opacity: 0, y: 40, scale: 0.95 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { type: "spring", stiffness: 80, damping: 15, duration: 0.6 },
  },
};

function Testimonials() {
  const { reviews } = useSelector((state) => state.home || {});

  // the reviews the admin added in Home Reviews (sent by the /home API)
  const items = React.useMemo(() => {
    if (!reviews) return [];
    return Array.isArray(reviews) ? reviews : [reviews];
  }, [reviews]);

  // a review photo opens large when clicked
  const [openImage, setOpenImage] = React.useState(null);

  const BRANDS = [
    { src: "/assets/home/brands/1.png", name: "Sony" },
    { src: "/assets/home/brands/2.png", name: "Nokia" },
    { src: "/assets/home/brands/3.png", name: "Huawei" },
    { src: "/assets/home/brands/4.png", name: "Motorola" },
    { src: "/assets/home/brands/5.png", name: "Google" },
    { src: "/assets/home/brands/6.png", name: "OnePlus" },
    { src: "/assets/home/brands/7.png", name: "Realme" },
    { src: "/assets/home/brands/8.png", name: "Oppo" },
    { src: "/assets/home/brands/9.png", name: "Vivo" },
    { src: "/assets/home/brands/10.png", name: "Tecno" },
    { src: "/assets/home/brands/11.png", name: "Xiaomi" },
    { src: "/assets/home/brands/12.png", name: "Infinix" },
    { src: "/assets/home/brands/13.png", name: "Samsung" },
  ];
  return (
    <section className="relative  overflow-hidden">
      <div className="absolute top-20 -left-40 w-80 h-80 bg-teal-500/10 rounded-full blur-3xl"></div>
      <div className="absolute bottom-20 -right-40 w-80 h-80 bg-teal-500/10 rounded-full blur-3xl"></div>

      <div className="w-full bg-gradient-to-r from-primary-400 to-primary-700 text-gray-900 relative z-10">
      <div className="max-w-7xl mx-auto p-10 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-4">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 0.7 }}
            className="mb-12 md:mb-16"
          >
            <h2 className="text-xl md:text-2xl lg:text-3xl font-bold text-white mb-6 leading-tight">
              Trusted by <span className="text-primary-900">169.65 Lac+</span> Happy Users and Major Brands since 2015
            </h2>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 0.7, delay: 0.2 }}
            className="flex flex-col md:flex-row justify-center items-center gap-6 mb-16 md:mb-20"
          >
            <div className="flex flex-col gap-4">
              <div className="flex items-center gap-3 bg-white opacity-90 p-4 md:w-[250px] w-full rounded-md">
                <div className="w-12 h-12 bg-primary-400 rounded-full flex items-center justify-center">
                  <Icon icon="mdi:account-group" className="text-3xl font-bold text-white" />
                </div>
                <div>
                  <p className="text-2xl md:text-2xl font-bold text-primary-500">123.8 + Lac</p>
                  <p className="text-sm text-primary-500">Happy Customer</p>
                </div>
              </div>

              <div className="flex items-center gap-3 bg-white opacity-90 p-4 md:w-[250px] w-full rounded-md">
                <div className="w-12 h-12 bg-primary-400 rounded-full flex items-center justify-center">
                  <Icon icon="streamline-flex:credit-card-approved-remix" className="text-3xl font-bold text-white" />
                </div>
                <div>
                  <p className="text-2xl md:text-2xl font-bold text-primary-500">185.8 + Lac</p>
                  <p className="text-sm text-primary-500">Loans Approved</p>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-4">
              <div className="flex items-center gap-3 bg-white opacity-90 p-4 md:w-[250px] w-full rounded-md">
                <div className="w-12 h-12 bg-primary-400 rounded-full flex items-center justify-center">
                  <Icon icon="mdi:currency-try" className="text-3xl font-bold text-white" />
                </div>
                <div>
                  <p className="text-2xl md:text-2xl font-bold text-primary-500">93212.8 Cr</p>
                  <p className="text-sm text-primary-500">Cash Given</p>
                </div>
              </div>

              <div className="flex items-center gap-3 bg-white opacity-90 p-4 md:w-[250px] w-full rounded-md">
                <div className="w-12 h-12 bg-primary-400 rounded-full flex items-center justify-center">
                  <Icon icon="mdi:award" className="text-3xl font-bold text-white" />
                </div>
                <div>
                  <p className="text-2xl md:text-2xl font-bold text-primary-500">Since 2015</p>
                  <p className="text-sm text-primary-500">Years of Excellence</p>
                </div>
              </div>
            </div>
          </motion.div>
        </div>

        {items.length > 0 && (
        <Swiper
          modules={[Navigation, Pagination, Autoplay]}
          spaceBetween={24}
          slidesPerView={1}
          breakpoints={{
            640: { slidesPerView: 2, spaceBetween: 24 },
            1024: { slidesPerView: 3, spaceBetween: 24 },
            1280: { slidesPerView: 4, spaceBetween: 24 },
          }}
          loop={items.length > 4}
          autoplay={{
            delay: 4500,
            disableOnInteraction: false,
            pauseOnMouseEnter: true,
          }}
          pagination={{
            clickable: true,
            bulletClass: "swiper-custom-bullet",
            bulletActiveClass: "swiper-custom-bullet-active",
          }}
          navigation={true}
        >
          {items.map((item, index) => (
            <SwiperSlide key={item._id || item.id || index} className="!h-auto">
              <motion.div
                variants={cardVariants}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true, margin: "-50px" }}
                transition={{ delay: index * 0.1 }}
                className="bg-teal-50/20  backdrop-blur-sm rounded-2xl p-6 border border-teal-200/30 cursor-pointer  hover:scale-105 transition-transform duration-300 h-full min-h-[300px] mb-8 flex flex-col"
              >
                <div className="flex flex-row items-center gap-3">
                  {(() => {
                    const name = item.username || item.customerName || 'Customer';
                    const imageSrc = item.profilePhoto || item.customerAvatar || item.avatar;
                    const fallback = name.charAt(0).toUpperCase() || 'C';

                    return imageSrc ? (
                      <Image
                        src={imageSrc}
                        alt={name || "name"}
                        width={48}
                        height={48}
                        className="w-12 h-12 rounded-full object-cover border-2 border-primary-400/50"
                      />
                    ) : (
                      <div className="w-12 h-12 text-primary-700 flex items-center justify-center rounded-full  bg-[#D9D9D9] font-semibold border-2 border-primary-400/50">
                        {fallback}
                      </div>
                    );
                  })()}
                  <div className="text-center">
                    <h4 className="font-bold capitalize text-white text-md">{item.username || item.customerName || 'Customer'}</h4>
                    {item.type && (
                      <span className="text-xs bg-primary-900/50 text-white px-2 py-0.5 rounded-full capitalize">
                        {item.type}
                      </span>
                    )}
                  </div>
                </div>

                {/* Rating stars if available */}
                {item.rating && (
                  <div className="flex items-center gap-0.5 mt-3 px-2">
                    {[...Array(5)].map((_, i) => (
                      <Icon
                        key={i}
                        icon="mdi:star"
                        className={`w-4 h-4 ${i < item.rating ? 'text-amber-400' : 'text-gray-400/50'}`}
                      />
                    ))}
                  </div>
                )}

                {/* Review Text */}
                <p className={`text-white opacity-90 ${item.rating ? 'mt-2' : 'mt-3'} flex-grow text-sm line-clamp-5 leading-relaxed font-medium text-left p-2`}>
                  {item.reviewText || item.text || ''}
                </p>

                {/* Photo added with the review */}
                {item.image && (
                  <button
                    type="button"
                    onClick={() => setOpenImage(item.image)}
                    className="mt-2 mx-2 block overflow-hidden rounded-xl border border-white/30"
                    aria-label="Open review photo"
                  >
                    <Image
                      src={item.image}
                      alt={`Photo from ${item.username || 'customer'}`}
                      width={400}
                      height={160}
                      className="w-full h-36 object-cover"
                    />
                  </button>
                )}
                {/* Quote Icon */}
                <div className="flex flex-row justify-between items-center mt-4">
                  <svg className="w-8 h-8 text-primary-900" fill="currentColor" viewBox="0 0 20 20">
                    <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                  </svg>

                  <p className="text-primary-900 text-xs">{new Date(item.createdAt || item.updatedAt || Date.now()).toLocaleDateString()}</p>

                </div>
              </motion.div>
            </SwiperSlide>
          ))}
        </Swiper>
        )}
      </div>
      </div>

      {openImage && (
        <div
          className="fixed inset-0 z-[100] bg-black/80 flex items-center justify-center p-4"
          onClick={() => setOpenImage(null)}
          role="dialog"
          aria-modal="true"
        >
          <button
            type="button"
            onClick={() => setOpenImage(null)}
            className="absolute top-4 right-4 text-white bg-black/50 rounded-full p-2"
            aria-label="Close"
          >
            <Icon icon="mdi:close" className="text-2xl" />
          </button>
          <Image
            src={openImage}
            alt="Review photo"
            width={1200}
            height={900}
            className="max-h-[85vh] w-auto h-auto object-contain rounded-lg"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}

      <section
        aria-label="Supported brands"
        className="py-2 w-full bg-gradient-to-r from-primary-400 to-primary-700 border-t border-2 border-gray-200/50  overflow-hidden"
      >
        <div className="  px-4 md:px-3">
          <Marquee speed={40} gradient={false} pauseOnHover autoFill>
            {BRANDS.map(({ src, name }) => (
              <div
                key={name}
                className="flex items-center justify-center md:mx-2 py-2"
              >
                <Image
                  src={src}
                  alt={name}
                  width={100}
                  height={100}
                  loading="lazy"
                  decoding="async"
                  draggable={false}
                  className="h-10 md:h-12 w-auto object-contain opacity-80 hover:opacity-100 hover:scale-110 transition duration-300"
                />
              </div>
            ))}
          </Marquee>
        </div>
      </section>


      {/* Custom styles */}
      <style jsx global>{`
        .swiper-custom-bullet {
          width: 10px;
          height: 10px;
          background: #d1d5db;
          opacity: 0.5;
          border-radius: 50%;
          transition: all 0.4s cubic-bezier(0.4, 0, 0.2, 1);
        }

        .swiper-custom-bullet-active {
          background: linear-gradient(135deg, #0d9488 0%, #14b8a6 100%);
          opacity: 1;
          width: 32px;
          border-radius: 6px;
        }
        .swiper-button-next,
        .swiper-button-prev {
          color: #ffffff !important;
          // background: rgba(255, 255, 255, 0.1);
          background: linear-gradient(135deg, #d6811a 0%, #e08414 100%);
          width: 48px;
          height: 48px;
          border-radius: 50%;
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.2);
          border: 1px solid rgba(255, 255, 255, 0.2);
          transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
          backdrop-filter: blur(10px);
        }

        .swiper-button-next::after,
        .swiper-button-prev::after {
          font-size: 18px !important;
          font-weight: bold;
        }

        .swiper-button-next:hover,
        .swiper-button-prev:hover {
          background: linear-gradient(135deg, #d6811a 0%, #e08414 100%);
          color: white !important;
          box-shadow: 0 8px 20px rgba(204, 132, 16, 0.3);
          transform: scale(1.05);
        }
      `}</style>
    </section>
  );
}

export default Testimonials;