// @ts-nocheck
'use client'
import { useState, useEffect } from 'react'
import {
  Globe,
  Recycle,
  Users,
  Coins,
  MapPin,
  ChevronRight,
  Leaf,
  Building2,
  FileText,
  Shield,
  TrendingUp,
  Award,
  Clock,
  Phone,
  Mail,
  Flag,
  Heart,
  BarChart3,
  CheckCircle2,
  Target,
  Zap,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Inter } from 'next/font/google'
import Link from 'next/link'
import Image from 'next/image'
import { getRecentReports, getAllRewards, getWasteCollectionTasks } from '@/utils/db/actions'
import { useLanguage } from '@/i18n/LanguageContext'

const inter = Inter({
  weight: ['400', '500', '600', '700'],
  subsets: ['latin'],
  display: 'swap',
  preload: true,
})

// Wastify Logo Component
function WastifyIcon() {
  return (
    <div className="flex justify-center items-center mx-auto mb-6">
      <div className="bg-gov-gradient p-6 rounded-full">
        <Recycle className="h-24 w-24 text-white" />
      </div>
    </div>
  );
}

// Feature Card Component
function FeatureCard({ icon: Icon, title, description }) {
  return (
    <div className="gov-card p-6 h-full">
      <div className="h-12 w-12 rounded-lg bg-gov-primary/10 flex items-center justify-center mb-4">
        <Icon className="h-6 w-6 text-gov-primary" />
      </div>
      <h3 className="text-lg font-semibold text-gray-900 mb-2">{title}</h3>
      <p className="gov-text text-sm">{description}</p>
    </div>
  );
}

// Impact Card Component
function ImpactCard({ title, value, icon: Icon, color = 'blue' }) {
  const colorClasses = {
    blue: 'bg-blue-50 text-blue-600',
    green: 'bg-green-50 text-green-600',
    orange: 'bg-orange-50 text-orange-600',
    purple: 'bg-purple-50 text-purple-600',
  };

  return (
    <div className="gov-card p-6">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-medium text-gray-600">{title}</h3>
        <div className={`h-10 w-10 rounded-lg flex items-center justify-center ${colorClasses[color]}`}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
      <p className="text-3xl font-bold text-gray-900">{value}</p>
    </div>
  );
}

// Step Component - Optimized (no animation)
function ProcessStep({ number, title, description, icon: Icon }) {
  return (
    <div className="relative flex flex-col items-center text-center">
      <div className="relative z-10 h-16 w-16 rounded-full bg-gov-gradient flex items-center justify-center mb-4 shadow-lg">
        <Icon className="h-8 w-8 text-white" />
      </div>
      <div className="absolute top-8 -right-8 w-16 h-0.5 bg-gray-300 hidden lg:block"></div>
      <h3 className="text-lg font-semibold text-gray-900 mb-2">{title}</h3>
      <p className="text-gray-600 text-sm max-w-xs">{description}</p>
      <div className="absolute -top-2 -right-2 h-8 w-8 rounded-full bg-gov-primary flex items-center justify-center text-sm font-bold text-white shadow">
        {number}
      </div>
    </div>
  );
}

// Progress Bar Component for Statistics
function ProgressBar({ label, value, max, color = 'blue', suffix = '' }) {
  const percentage = (value / max) * 100;
  const colorClasses = {
    blue: 'bg-blue-500',
    green: 'bg-green-500',
    orange: 'bg-orange-500',
    purple: 'bg-purple-500',
  };

  return (
    <div className="w-full">
      <div className="flex justify-between items-center mb-2">
        <span className="text-sm font-medium text-gray-700">{label}</span>
        <span className="text-sm font-bold text-gray-900">{value.toLocaleString()}{suffix}</span>
      </div>
      <div className="w-full bg-gray-200 rounded-full h-3 overflow-hidden">
        <div 
          className={`h-full ${colorClasses[color]} transition-all duration-1000 rounded-full`}
          style={{ width: `${Math.min(percentage, 100)}%` }}
        ></div>
      </div>
      <div className="text-xs text-gray-500 mt-1">Target: {max.toLocaleString()}{suffix}</div>
    </div>
  );
}

// Statistics Card
function GovStatCard({ icon: Icon, title, value, subtitle, color = 'blue' }) {
  const colorClasses = {
    blue: 'bg-blue-50 text-blue-600 border-blue-200',
    green: 'bg-green-50 text-green-600 border-green-200',
    orange: 'bg-orange-50 text-orange-600 border-orange-200',
    purple: 'bg-purple-50 text-purple-600 border-purple-200',
  };

  return (
    <div className={`gov-card p-6 border-2 ${colorClasses[color]}`}>
      <div className="flex items-center gap-3 mb-3">
        <div className={`p-2 rounded-lg ${colorClasses[color]} bg-opacity-20`}>
          <Icon className="h-6 w-6" />
        </div>
        <h3 className="font-semibold text-gray-900">{title}</h3>
      </div>
      <p className="text-3xl font-bold text-gray-900 mb-1">{value}</p>
      {subtitle && <p className="text-sm text-gray-600">{subtitle}</p>}
    </div>
  );
}

export default function Home() {
  const { t } = useLanguage();
  const [impactData, setImpactData] = useState({
    wasteCollected: 0,
    reportsSubmitted: 0,
    tokensEarned: 0,
    co2Offset: 0
  });

  useEffect(() => {
    async function fetchImpactData() {
      try {
        const reports = await getRecentReports(100);
        const rewards = await getAllRewards();
        const tasks = await getWasteCollectionTasks(100);

        const wasteCollected = tasks.reduce((total, task) => {
          const match = task.amount.match(/(\d+(\.\d+)?)/);
          const amount = match ? parseFloat(match[0]) : 0;
          return total + amount;
        }, 0);

        const reportsSubmitted = reports.length;
        const tokensEarned = rewards.reduce((total, reward) => total + (reward.points || 0), 0);
        const co2Offset = wasteCollected * 0.5;

        setImpactData({
          wasteCollected: Math.round(wasteCollected * 10) / 10,
          reportsSubmitted,
          tokensEarned,
          co2Offset: Math.round(co2Offset * 10) / 10
        });
      } catch (error) {
        console.error("Error fetching impact data:", error);
      }
    }

    fetchImpactData();
  }, []);

  return (
    <div className={`${inter.className} space-y-16`}>
      {/* Hero Section */}
      <section className="relative bg-gradient-to-br from-blue-50 via-white to-blue-50 py-12 -mt-6 rounded-b-3xl overflow-hidden">
        <div className="absolute inset-0 opacity-5">
          <Image
            src="https://images.unsplash.com/photo-1581092160562-40aa08e78837?w=1920&h=1080&fit=crop"
            alt="Background Pattern"
            fill
            className="object-cover"
            unoptimized
          />
        </div>
        <div className="max-w-6xl mx-auto text-center relative z-10 px-4">
          <WastifyIcon />
          
          <div className="inline-block mb-4">
            <span className="bg-gov-gradient text-white text-xs font-semibold px-4 py-1.5 rounded-full">
              Smart Waste Management
            </span>
          </div>
          
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold mb-4 text-gray-900 leading-tight">
            {t.home.title}
          </h1>
          <h2 className="text-xl sm:text-2xl md:text-3xl font-semibold mb-4 text-gov-primary">
            {t.home.subtitle}
          </h2>
          
          <p className="text-base md:text-lg text-gray-700 max-w-3xl mx-auto leading-relaxed mb-8">
            {t.home.description}
          </p>
          
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-6">
            <Link href="/report">
              <Button 
                size="lg"
                className="w-full sm:w-auto bg-gov-gradient hover:opacity-90 text-white px-8 py-4 rounded-lg font-semibold shadow-md text-base"
              >
                {t.home.reportWasteLocation}
                <MapPin className="ml-2.5 h-5 w-5" />
              </Button>
            </Link>
            <Link href="/collect">
              <Button 
                size="lg"
                variant="outline"
                className="w-full sm:w-auto bg-white hover:bg-gray-50 text-gov-primary px-8 py-4 rounded-lg font-semibold border-2 border-gov-primary text-base"
              >
                {t.home.viewCollectionTasks}
                <Recycle className="ml-2.5 h-5 w-5" />
              </Button>
            </Link>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-4 text-xs text-gray-600">
            <div className="flex items-center gap-1">
              <Shield className="h-4 w-4 text-gov-primary" />
              <span>Verified Platform</span>
            </div>
            <div className="flex items-center gap-1">
              <Heart className="h-4 w-4 text-green-600" />
              <span>Community Driven</span>
            </div>
          </div>
        </div>
      </section>


      {/* Impact Statistics */}
      <section className="py-10">
        <div className="max-w-6xl mx-auto px-4">
          <div className="text-center mb-8">
            <h2 className="text-2xl md:text-3xl font-bold text-gray-900 mb-2">{t.home.ourCollectiveImpact}</h2>
            <p className="gov-text text-base max-w-2xl mx-auto">
              Together, we are making our environment cleaner and more sustainable
            </p>
          </div>
          
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <ImpactCard 
              title={t.home.totalWasteCollected} 
              value={`${impactData.wasteCollected} kg`} 
              icon={Recycle} 
              color="green" 
            />
            <ImpactCard 
              title={t.home.citizenReports} 
              value={impactData.reportsSubmitted.toString()} 
              icon={FileText} 
              color="blue" 
            />
            <ImpactCard 
              title={t.home.pointsDistributed} 
              value={impactData.tokensEarned.toLocaleString()} 
              icon={Award} 
              color="purple" 
            />
            <ImpactCard 
              title={t.home.co2Offset} 
              value={`${impactData.co2Offset} kg`} 
              icon={Globe} 
              color="orange" 
            />
          </div>
        </div>
      </section>


      {/* How It Works */}
      <section className="gov-section bg-gray-50">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="gov-heading">{t.home.howItWorks}</h2>
            <p className="gov-text text-base max-w-2xl mx-auto">
              {t.home.howItWorksDesc}
            </p>
          </div>
          
          <div className="grid md:grid-cols-3 gap-12 relative">
            <ProcessStep 
              number={1}
              icon={MapPin} 
              title={t.home.step1Report}
              description={t.home.step1Desc}
            />
            <ProcessStep 
              number={2}
              icon={Recycle} 
              title={t.home.step2Collection}
              description={t.home.step2Desc}
            />
            <ProcessStep 
              number={3}
              icon={Award} 
              title={t.home.step3Verification}
              description={t.home.step3Desc}
            />
          </div>
        </div>
      </section>

      {/* Key Features */}
      <section className="py-12">
        <div className="max-w-6xl mx-auto px-4">
          <div className="text-center mb-10">
            <h2 className="text-2xl md:text-3xl font-bold text-gray-900 mb-2">System Features</h2>
            <p className="gov-text text-base max-w-2xl mx-auto">
              Comprehensive digital solution for modern waste management
            </p>
          </div>
          
          <div className="grid md:grid-cols-3 gap-8">
            <FeatureCard
              icon={MapPin}
              title="GPS-Based Reporting"
              description="Precise location tracking for waste spots using GPS technology for accurate collection."
            />
            <FeatureCard
              icon={Recycle}
              title="Real-Time Tracking"
              description="Monitor waste collection status and collector assignments in real-time."
            />
            <FeatureCard
              icon={Users}
              title="Citizen Engagement"
              description="Active community participation in maintaining cleanliness and environmental sustainability."
            />
            <FeatureCard
              icon={Award}
              title="Reward System"
              description="Incentive-based system to encourage citizen participation in waste reporting."
            />
            <FeatureCard
              icon={TrendingUp}
              title="Analytics Dashboard"
              description="Comprehensive data analysis and reporting for efficient operations."
            />
            <FeatureCard
              icon={Shield}
              title="Verified Data"
              description="All submissions are verified to ensure authenticity."
            />
          </div>
        </div>
      </section>


      {/* About Wastify */}
      <section className="gov-section bg-gradient-to-br from-blue-50 to-white">
        <div className="max-w-6xl mx-auto">
          <div className="grid md:grid-cols-2 gap-12 items-center">
            <div>
              <h2 className="gov-heading">About Wastify</h2>
              
              <div className="space-y-3 gov-text text-sm">
                <p>
                  Wastify is a smart waste management platform that connects communities to create cleaner, 
                  more sustainable environments. Our platform enables citizens to report waste locations, 
                  track collection activities, and contribute to environmental sustainability.
                </p>
                <p>
                  We leverage cutting-edge technology to streamline waste management processes, making it 
                  easier for everyone to participate in keeping our communities clean and green.
                </p>
                <div className="bg-green-50 p-3 rounded-lg border-l-4 border-green-600">
                  <p className="font-semibold text-green-800">
                    "Cleanliness is next to Godliness" - Mahatma Gandhi
                  </p>
                  <p className="text-xs text-green-700 mt-1">Join us in creating a cleaner future</p>
                </div>
              </div>
              <div className="mt-6 flex flex-wrap gap-3 text-xs">
                <div className="flex items-center gap-2 text-gray-600 bg-white px-3 py-2 rounded-md shadow-sm">
                  <Clock className="h-4 w-4 text-gov-primary" />
                  <span>24/7 Service</span>
                </div>
                <div className="flex items-center gap-2 text-gray-600 bg-white px-3 py-2 rounded-md shadow-sm">
                  <Shield className="h-4 w-4 text-gov-primary" />
                  <span>Verified System</span>
                </div>
                <div className="flex items-center gap-2 text-gray-600 bg-white px-3 py-2 rounded-md shadow-sm">
                  <Users className="h-4 w-4 text-gov-primary" />
                  <span>Community Driven</span>
                </div>
              </div>
            </div>
            
            <div className="gov-card p-8">
              <h3 className="gov-subheading">Contact Information</h3>
              <div className="space-y-4 mt-4">
                <div className="flex items-start gap-3">
                  <Mail className="h-5 w-5 text-gov-primary mt-0.5" />
                  <div>
                    <p className="font-semibold text-gray-900">Email</p>
                    <p className="text-gray-600 text-sm">support@wastify.com</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Call to Action */}
      <section className="pb-16">
        <div className="max-w-4xl mx-auto px-4">
          <div className="gov-card p-8 md:p-12 text-center relative overflow-hidden">
            <div className="absolute inset-0 bg-gov-gradient opacity-5"></div>
            
            <div className="relative z-10">
              <Leaf className="h-12 w-12 mx-auto text-gov-primary mb-4"/>
              
              <h2 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-3">
                Join the Wastify Community
              </h2>
              <p className="text-gray-700 text-base mb-6 max-w-2xl mx-auto">
                Every report matters. Join thousands of users contributing to a cleaner, 
                greener environment. Start reporting waste locations today.
              </p>
              
              <Link href="/report">
                <Button 
                  size="lg"
                  className="bg-gov-gradient hover:opacity-90 text-white px-8 py-4 rounded-lg font-semibold shadow-md text-base"
                >
                  Start Contributing Now
                  <ChevronRight className="ml-2 h-5 w-5" />
                </Button>
              </Link>
              
              <div className="mt-6 flex flex-wrap justify-center gap-3 text-xs text-gray-600">
                <span className="bg-blue-50 px-3 py-1 rounded-full">🌱 Sustainable</span>
                <span className="bg-green-50 px-3 py-1 rounded-full">♻️ Recycling</span>
                <span className="bg-purple-50 px-3 py-1 rounded-full">🤝 Community</span>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
