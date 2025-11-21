"use client"

import { useState, useEffect } from "react"
import { Inter } from 'next/font/google'
import "./globals.css"
import Header from "@/components/Header"
import 'leaflet/dist/leaflet.css'
import { Toaster } from 'react-hot-toast'
import { getAvailableRewards, getUserByEmail } from '@/utils/db/actions'
import { LanguageProvider } from '@/i18n/LanguageContext'

const inter = Inter({ subsets: ['latin'], display: 'swap' })

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const [totalEarnings, setTotalEarnings] = useState(0)
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => {
    const fetchTotalEarnings = async () => {
      try {
        const userEmail = localStorage.getItem('userEmail')
        if (userEmail) {
          const user = await getUserByEmail(userEmail)
          console.log('user from layout', user);

          if (user) {
            const availableRewards = await getAvailableRewards(user.id) as any
            console.log('availableRewards from layout', availableRewards);

            setTotalEarnings(availableRewards)
          }
        }
      } catch (error) {
        console.error('Error fetching total earnings:', error)
      }
    }

    fetchTotalEarnings()
  }, [])

  const toggleMenu = () => {
    setMenuOpen(prev => !prev)
  }

  return (
    <LanguageProvider>
    <html lang="en">
      <head>
        <title>Wastify - Smart Waste Management System</title>
        <meta name="description" content="Wastify - A smart waste management system. Report waste, track collection, and contribute to a cleaner environment." />
        <meta name="keywords" content="Wastify, Waste Management, Smart Waste, Recycling, Environmental" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" href="/favicon.ico" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      </head>
      <body className={`${inter.className} min-h-screen bg-gradient-to-b from-gray-50 to-white overflow-x-hidden`}>
        <div className="flex flex-col min-h-screen">
          <Header totalEarnings={totalEarnings} onMenuClick={toggleMenu} />
          
          <main className="flex-1 container mx-auto relative pt-6">
            {children}
          </main>
          
          <footer className="border-t border-gray-200 py-8 bg-gray-50">
            <div className="container mx-auto px-4">
              <div className="grid md:grid-cols-3 gap-8 mb-6">
                <div>
                  <h3 className="font-bold text-gray-900 mb-3">Wastify</h3>
                  <p className="text-gray-600 text-sm">Smart Waste Management System</p>
                  <p className="text-gray-600 text-sm mt-2">Working towards a cleaner, greener environment</p>
                </div>
                <div>
                  <h3 className="font-bold text-gray-900 mb-3">Quick Links</h3>
                  <div className="flex flex-col gap-2">
                    <a href="#" className="text-gray-600 hover:text-gov-primary text-sm">About Us</a>
                    <a href="#" className="text-gray-600 hover:text-gov-primary text-sm">Contact</a>
                    <a href="#" className="text-gray-600 hover:text-gov-primary text-sm">Guidelines</a>
                    <a href="#" className="text-gray-600 hover:text-gov-primary text-sm">FAQs</a>
                  </div>
                </div>
                <div>
                  <h3 className="font-bold text-gray-900 mb-3">Contact Information</h3>
                  <p className="text-gray-600 text-sm">Wastify Support</p>
                  <p className="text-gray-600 text-sm mt-2">Email: support@wastify.com</p>
                </div>
              </div>
              <div className="border-t border-gray-300 pt-6">
                <div className="flex flex-col md:flex-row justify-between items-center">
                  <div className="flex items-center mb-4 md:mb-0">
                    <span className="text-gray-600 text-sm">© 2025 Wastify. All rights reserved</span>
                  </div>
                  <div className="flex gap-6">
                    <a href="#" className="text-gray-600 hover:text-gov-primary text-sm">Privacy Policy</a>
                    <a href="#" className="text-gray-600 hover:text-gov-primary text-sm">Terms of Service</a>
                    <a href="#" className="text-gray-600 hover:text-gov-primary text-sm">Accessibility</a>
                  </div>
                </div>
              </div>
            </div>
          </footer>
        </div>
        <Toaster
          position="top-right"
          toastOptions={{
            duration: 3000,
            style: {
              background: '#ffffff',
              color: '#1f2937',
              border: '1px solid #e5e7eb',
              boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
            },
          }}
        />
      </body>
    </html>
    </LanguageProvider>
  )
}
