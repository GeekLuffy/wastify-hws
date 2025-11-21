// @ts-nocheck
'use client'
import { useState, useEffect, useMemo } from "react"
import Link from "next/link"
import Image from "next/image"
import { usePathname } from 'next/navigation'
import { Button } from "@/components/ui/button"
import { Menu, Coins, Recycle, Bell, User, ChevronDown, LogIn, LogOut, MapPin, Trash, MessageSquare, Medal, Home, Cpu, Shield, ShoppingBag } from "lucide-react"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Badge } from "@/components/ui/badge"
import { Web3Auth } from "@web3auth/modal"
import { CHAIN_NAMESPACES, IProvider, WEB3AUTH_NETWORK } from "@web3auth/base"
import { EthereumPrivateKeyProvider } from "@web3auth/ethereum-provider"
import { useMediaQuery } from "@/hooks/useMediaQuery"
import { motion, AnimatePresence } from "framer-motion"
import { createUser, getUnreadNotifications, markNotificationAsRead, getUserByEmail, getUserBalance } from "@/utils/db/actions"
import { isAdmin, getUserRole, canCollect } from "@/utils/roles"
import { LanguageSwitcher } from "@/components/LanguageSwitcher"
import { useLanguage } from "@/i18n/LanguageContext"

const clientId = "BPdACh0Vyfh5g-q2JzbNwlH8ZHzDPmjFzVZ7nh2wTb3R_ZtMWCRjlWhwUgtQtxRK1MZ0LvzCZMaoXu_Ftkk7FZc";

const chainConfig = {
  chainNamespace: CHAIN_NAMESPACES.EIP155,
  chainId: "0x7a69", // 31337 in hex - POA Chain
  rpcTarget: "https://p01--poa-chain--wdqd5crrcgfg.code.run/",
  displayName: "Proof-of-Art Network",
  blockExplorerUrl: "", // Add if you have a block explorer
  ticker: "POA",
  tickerName: "POA",
  logo: "https://cryptologos.cc/logos/ethereum-eth-logo.png", // Update with POA logo if available
};

const privateKeyProvider = new EthereumPrivateKeyProvider({
  config: { chainConfig },
});

const web3auth = new Web3Auth({
  clientId,
  web3AuthNetwork: WEB3AUTH_NETWORK.TESTNET,
  privateKeyProvider,
});

interface HeaderProps {
  onMenuClick: () => void;
  totalEarnings: number;
}

// Header links will be dynamically generated using translations
const getHeaderLinks = (t: any) => [
  { href: "/", icon: Home, label: t.header.home },
  { href: "/report", icon: MapPin, label: t.header.reportWaste },
  { href: "/collect", icon: Trash, label: t.header.collectWaste },
  { href: "/marketplace", icon: ShoppingBag, label: t.header.marketplace },
  { href: "/rewards", icon: Coins, label: t.header.rewards },
  { href: "/leaderboard", icon: Medal, label: t.header.leaderboard },
  { href: "/iot-dashboard", icon: Cpu, label: t.header.iotDashboard },
  { href: "/messages", icon: MessageSquare, label: t.header.helpBot },
];

export default function Header({ onMenuClick, totalEarnings }: HeaderProps) {
  const { t } = useLanguage();
  const [provider, setProvider] = useState<IProvider | null>(null);
  const [loggedIn, setLoggedIn] = useState(false);
  const [loading, setLoading] = useState(true);
  const [userInfo, setUserInfo] = useState<any>(null);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const pathname = usePathname()
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const isMobile = useMediaQuery("(max-width: 768px)")
  const [balance, setBalance] = useState(0)

  useEffect(() => {
    const init = async () => {
      try {
        await web3auth.initModal();
        setProvider(web3auth.provider);

        if (web3auth.connected) {
          setLoggedIn(true);
          const user = await web3auth.getUserInfo();
          setUserInfo(user);
          if (user.email) {
            localStorage.setItem('userEmail', user.email);
            try {
              const existingUser = await getUserByEmail(user.email);
              if (!existingUser) {
                await createUser(user.email, user.name || 'Anonymous User', 'user');
              } else {
                setCurrentUser(existingUser);
              }
            } catch (error) {
              console.error("Error handling user:", error);
            }
          }
        }
      } catch (error) {
        console.error("Error initializing Web3Auth:", error);
      } finally {
        setLoading(false);
      }
    };

    init();
  }, []);

  useEffect(() => {
    const fetchUserBalance = async () => {
      const userEmail = localStorage.getItem('userEmail');
      if (userEmail) {
        try {
          const user = await getUserByEmail(userEmail);
          if (user) {
            setCurrentUser(user);
            const userBalance = await getUserBalance(user.id);
            setBalance(userBalance);
          }
        } catch (error) {
          console.error('Error fetching user balance:', error);
        }
      }
    };

    fetchUserBalance();
    
    const intervalId = setInterval(fetchUserBalance, 30000);

    return () => clearInterval(intervalId);
  }, []);

  const login = async () => {
    try {
      const web3authProvider = await web3auth.connect();
      setProvider(web3authProvider);
      setLoggedIn(true);
      const user = await web3auth.getUserInfo();
      setUserInfo(user);
      if (user.email) {
        localStorage.setItem('userEmail', user.email);
        const existingUser = await getUserByEmail(user.email);
        if (!existingUser) {
          await createUser(user.email, user.name || 'Anonymous User', 'user');
        } else {
          setCurrentUser(existingUser);
          const userBalance = await getUserBalance(existingUser.id);
          setBalance(userBalance);
        }
      }
    } catch (error) {
      console.error("Error during login:", error);
    }
  };

  const logout = async () => {
    try {
      await web3auth.logout();
      setProvider(null);
      setLoggedIn(false);
      setUserInfo(null);
      setBalance(0);
      localStorage.removeItem('userEmail');
    } catch (error) {
      console.error("Error during logout:", error);
    }
  };

  const handleNotificationClick = async (notificationId: number) => {
    await markNotificationAsRead(notificationId);
    setNotifications(prevNotifications => prevNotifications.filter(notification => notification.id !== notificationId));
  };

  const toggleMobileMenu = () => {
    setIsMobileMenuOpen(!isMobileMenuOpen);
  };

  const closeMobileMenu = () => {
    setIsMobileMenuOpen(false);
  };

  // Memoize filtered links based on user login status and role
  const headerLinks = getHeaderLinks(t);
  const visibleLinks = useMemo(() => {
    return headerLinks.filter((item) => {
      // Hide "Collect Waste" from users who are not logged in or are normal users
      if (item.href === '/collect') {
        if (!loggedIn || !currentUser) return false;
        const userRole = getUserRole(currentUser);
        return canCollect(userRole);
      }
      // Hide "IoT Dashboard" from users who are not logged in, or are users/drivers (only show to admins)
      if (item.href === '/iot-dashboard') {
        if (!loggedIn || !currentUser) return false;
        const userRole = getUserRole(currentUser);
        return isAdmin(userRole);
      }
      // Show all other links
      return true;
    });
  }, [loggedIn, currentUser, t]);

  if (loading) {
    return (
      <div className="fixed inset-0 bg-white flex items-center justify-center">
        <div className="flex flex-col items-center">
          <Recycle className="h-12 w-12 text-gov-primary animate-spin-slow" />
          <p className="mt-4 text-gray-900 font-medium">Loading Portal...</p>
        </div>
      </div>
    );
  }

  return (
    <header className="sticky top-0 z-50 border-b border-gray-200 backdrop-blur-md bg-white shadow-sm">
      
      <div className="container mx-auto px-4 py-3">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-8">
            <Link href="/" className="flex items-center">
              <div className="flex items-center gap-3">
                <div className="bg-gov-gradient p-2 rounded-full">
                  <Recycle className="h-6 w-6 text-white" />
                </div>
                <div className="flex flex-col">
                  <span className="font-bold text-base text-gray-900">Wastify</span>
                  <span className="text-[10px] text-gray-600 -mt-1 tracking-wide">SMART WASTE MANAGEMENT</span>
                </div>
              </div>
            </Link>
            
            {!isMobile && (
              <nav className="hidden md:flex items-center gap-1">
                {visibleLinks.map((item) => {
                    const isActive = pathname === item.href;
                    return (
                      <Link key={item.href} href={item.href}>
                        <div className={`header-link ${isActive ? 'active' : ''}`}>
                          <item.icon className={`h-4 w-4 ${isActive ? 'text-gov-primary' : 'text-gray-600'}`} />
                          <span className="text-sm">{item.label}</span>
                        </div>
                      </Link>
                    );
                  })}
                {currentUser && isAdmin(getUserRole(currentUser)) && (
                  <Link href="/admin">
                    <div className={`header-link ${pathname === '/admin' ? 'active' : ''}`}>
                      <Shield className={`h-4 w-4 ${pathname === '/admin' ? 'text-gov-primary' : 'text-gray-600'}`} />
                      <span className="text-sm">{t.header.admin}</span>
                    </div>
                  </Link>
                )}
              </nav>
            )}
          </div>
          
          <div className="flex items-center gap-2 sm:gap-3">
            <LanguageSwitcher />
            
            <div className="bg-gov-gradient rounded-md px-3 py-1.5 flex items-center shadow-sm">
              <Coins className="h-4 w-4 mr-2 text-white" />
              <span className="font-semibold text-white text-sm">{balance.toFixed(0)} {t.header.points}</span>
            </div>
            
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="relative text-gray-600 hover:text-gov-primary hover:bg-blue-50">
                  <Bell className="h-5 w-5" />
                  {notifications.length > 0 && (
                    <Badge className="absolute -top-1 -right-1 px-1 min-w-[1.2rem] h-5 bg-red-500 text-white">
                      {notifications.length}
                    </Badge>
                  )}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-80 bg-white border-gray-200">
                <div className="px-4 py-3 border-b border-gray-200">
                  <h3 className="font-semibold text-gray-900">{t.header.notifications}</h3>
                </div>
                {notifications.length > 0 ? (
                  notifications.map((notification) => (
                    <DropdownMenuItem 
                      key={notification.id} 
                      onClick={() => handleNotificationClick(notification.id)}
                      className="px-4 py-3 hover:bg-gray-50 cursor-pointer"
                    >
                      <div className="flex flex-col">
                        <div className="flex items-center">
                          {notification.type === 'reward' && <Coins className="h-4 w-4 mr-2 text-gov-primary" />}
                          {notification.type === 'collection' && <Trash className="h-4 w-4 mr-2 text-gov-secondary" />}
                          <span className="font-medium text-gray-900">{notification.type}</span>
                        </div>
                        <span className="text-sm text-gray-600 mt-1">{notification.message}</span>
                      </div>
                    </DropdownMenuItem>
                  ))
                ) : (
                  <div className="px-4 py-8 text-center text-gray-500">
                    <Bell className="h-8 w-8 mx-auto mb-2 opacity-50" />
                    <p>{t.header.noNotifications}</p>
                  </div>
                )}
              </DropdownMenuContent>
            </DropdownMenu>

            {loggedIn ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button 
                    variant="ghost" 
                    className="relative flex items-center gap-2 text-gray-700 hover:text-gov-primary hover:bg-blue-50 rounded-md px-3 py-1.5"
                  >
                    <div className="h-8 w-8 rounded-full bg-gov-primary/10 flex items-center justify-center">
                      <User className="h-4 w-4 text-gov-primary" />
                    </div>
                    <span className="hidden md:inline font-medium text-sm">{userInfo?.name?.split(' ')[0] || 'User'}</span>
                    <ChevronDown className="h-4 w-4 opacity-60" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56 bg-white border-gray-200">
                  <div className="px-4 py-3 border-b border-gray-200">
                    <p className="text-xs text-gray-500">Signed in as</p>
                    <p className="font-medium text-gray-900 mt-0.5">{userInfo?.email}</p>
                  </div>
                  <DropdownMenuItem 
                    onClick={logout}
                    className="px-4 py-2.5 hover:bg-gray-50 cursor-pointer text-gray-700 hover:text-red-600"
                  >
                    <LogOut className="mr-2 h-4 w-4" />
                    <span>{t.header.logout}</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Button 
                onClick={login} 
                className="bg-gov-gradient hover:opacity-90 text-white rounded-md px-4 py-2 font-semibold shadow-sm text-sm"
              >
                <LogIn className="mr-2 h-4 w-4" />
                <span>{t.header.citizenLogin}</span>
              </Button>
            )}
            
            {isMobile && (
              <Button 
                variant="ghost" 
                size="icon" 
                onClick={toggleMobileMenu} 
                className="text-gray-600 hover:text-gov-primary hover:bg-blue-50"
              >
                <Menu className="h-6 w-6" />
              </Button>
            )}
          </div>
        </div>

        <AnimatePresence>
          {isMobile && isMobileMenuOpen && (
            <motion.div 
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.3, ease: "easeInOut" }}
              className="absolute top-full left-0 w-full bg-white border-b border-gray-200 shadow-lg md:hidden overflow-hidden"
            >
              <nav className="flex flex-col p-4 space-y-1">
                {visibleLinks.map((item) => {
                    const isActive = pathname === item.href;
                    return (
                      <Link 
                        key={item.href} 
                        href={item.href}
                        onClick={closeMobileMenu}
                      >
                        <div 
                          className={`flex items-center p-3 rounded-md text-base font-medium transition-colors duration-200 ${ 
                            isActive 
                              ? 'bg-blue-50 text-gov-primary' 
                              : 'text-gray-700 hover:bg-gray-50 hover:text-gov-primary'
                          }`}
                        >
                          <item.icon className={`h-5 w-5 mr-3 ${isActive ? 'text-gov-primary' : 'text-gray-500'}`} />
                          <span>{item.label}</span>
                        </div>
                      </Link>
                    );
                  })}
                {currentUser && isAdmin(getUserRole(currentUser)) && (
                  <Link href="/admin" onClick={closeMobileMenu}>
                    <div 
                      className={`flex items-center p-3 rounded-md text-base font-medium transition-colors duration-200 ${ 
                        pathname === '/admin'
                          ? 'bg-blue-50 text-gov-primary' 
                          : 'text-gray-700 hover:bg-gray-50 hover:text-gov-primary'
                      }`}
                    >
                      <Shield className={`h-5 w-5 mr-3 ${pathname === '/admin' ? 'text-gov-primary' : 'text-gray-500'}`} />
                      <span>{t.header.admin}</span>
                    </div>
                  </Link>
                )}
                <div className="pt-4 mt-4 border-t border-gray-200">
                  {loggedIn ? (
                    <Button 
                      variant="ghost" 
                      onClick={() => { logout(); closeMobileMenu(); }} 
                      className="w-full justify-start text-gray-700 hover:bg-red-50 hover:text-red-600"
                    >
                      <LogOut className="mr-3 h-5 w-5" />
                      {t.header.logout}
                    </Button>
                  ) : (
                    <Button 
                      variant="ghost" 
                      onClick={() => { login(); closeMobileMenu(); }} 
                      className="w-full justify-start text-gray-700 hover:bg-blue-50 hover:text-gov-primary"
                    >
                      <LogIn className="mr-3 h-5 w-5" />
                      {t.header.citizenLogin}
                    </Button>
                  )}
                </div>
              </nav>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </header>
  );
}
