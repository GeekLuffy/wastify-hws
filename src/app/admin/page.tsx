'use client'
import { useState, useEffect } from 'react'
import { Shield, Users, Trash2, Settings as SettingsIcon, AlertCircle, CheckCircle, Loader, Coins, Bell, Globe, Save, Calendar, Zap, TrendingUp } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { toast } from 'react-hot-toast'
import { useRouter } from 'next/navigation'
import { ethers } from 'ethers'
import { getUserByEmail, getAllUsers, updateUserRole, getRecentReports, getAllRewards, getAllSettings, setSetting, getSetting, deleteReport } from '@/utils/db/actions'
import { isAdmin, getUserRole } from '@/utils/roles'
import { adminMintTokens, connectWallet, getTokenBalance } from '@/utils/contractInteraction'

type User = {
  id: number
  email: string
  name: string
  role: string
  createdAt: Date
}

export default function AdminPage() {
  const router = useRouter()
  const [user, setUser] = useState<User | null>(null)
  const [users, setUsers] = useState<User[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<'users' | 'reports' | 'analytics' | 'tokens' | 'settings' | 'scheduling'>('users')
  const [selectedUserId, setSelectedUserId] = useState<number | null>(null)
  const [newRole, setNewRole] = useState<'user' | 'driver' | 'admin'>('user')

  useEffect(() => {
    const checkAdmin = async () => {
      const email = localStorage.getItem('userEmail')
      if (!email) {
        toast.error('Please log in to access admin panel')
        router.push('/login')
        return
      }

      const currentUser = await getUserByEmail(email)
      if (!currentUser) {
        toast.error('User not found')
        router.push('/')
        return
      }

      const userRole = getUserRole(currentUser)
      if (!isAdmin(userRole)) {
        toast.error('Access denied. Admin privileges required.')
        router.push('/')
        return
      }

      setUser(currentUser as User)
      await loadUsers()
      setLoading(false)
    }

    checkAdmin()
  }, [router])

  const loadUsers = async () => {
    try {
      const allUsers = await getAllUsers()
      setUsers(allUsers as User[])
    } catch (error) {
      console.error('Error loading users:', error)
      toast.error('Failed to load users')
    }
  }

  const handleRoleUpdate = async (userId: number, userEmail: string) => {
    try {
      // Prevent changing kewojpro@gmail.com from admin role
      if (userEmail === 'kewojpro@gmail.com' && newRole !== 'admin') {
        toast.error('Cannot change admin role for kewojpro@gmail.com. This account must remain as admin.')
        setSelectedUserId(null)
        return
      }
      
      const updated = await updateUserRole(userId, newRole)
      if (updated) {
        toast.success(`User role updated to ${newRole}`)
        await loadUsers()
        setSelectedUserId(null)
      } else {
        toast.error('Failed to update user role')
      }
    } catch (error) {
      console.error('Error updating role:', error)
      toast.error('Failed to update user role')
    }
  }

  const getRoleBadgeColor = (role: string) => {
    switch (role) {
      case 'admin':
        return 'bg-red-50 text-red-700 border-red-200'
      case 'driver':
        return 'bg-blue-50 text-blue-700 border-blue-200'
      case 'user':
        return 'bg-green-50 text-green-700 border-green-200'
      default:
        return 'bg-gray-50 text-gray-700 border-gray-200'
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <Loader className="animate-spin h-10 w-10 text-primary" />
      </div>
    )
  }

  return (
    <div className="max-w-7xl mx-auto">
      <div className="mb-8">
        <h1 className="text-3xl md:text-4xl font-bold text-gray-900 mb-2 flex items-center">
          <Shield className="inline-block mr-3 h-8 w-8 text-primary" />
          Admin Dashboard
        </h1>
        <p className="text-gray-600 text-lg">Manage users, reports, and system settings</p>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 mb-6 border-b border-gray-200">
        <button
          onClick={() => setActiveTab('users')}
          className={`px-4 py-2 font-medium transition-colors ${
            activeTab === 'users'
              ? 'text-primary border-b-2 border-primary'
              : 'text-gray-600 hover:text-gray-900'
          }`}
        >
          <Users className="inline-block mr-2 h-4 w-4" />
          Users
        </button>
        <button
          onClick={() => setActiveTab('reports')}
          className={`px-4 py-2 font-medium transition-colors ${
            activeTab === 'reports'
              ? 'text-primary border-b-2 border-primary'
              : 'text-gray-600 hover:text-gray-900'
          }`}
        >
          <Trash2 className="inline-block mr-2 h-4 w-4" />
          Reports
        </button>
        <button
          onClick={() => setActiveTab('analytics')}
          className={`px-4 py-2 font-medium transition-colors ${
            activeTab === 'analytics'
              ? 'text-primary border-b-2 border-primary'
              : 'text-gray-600 hover:text-gray-900'
          }`}
        >
          <SettingsIcon className="inline-block mr-2 h-4 w-4" />
          Analytics
        </button>
        <button
          onClick={() => setActiveTab('tokens')}
          className={`px-4 py-2 font-medium transition-colors ${
            activeTab === 'tokens'
              ? 'text-primary border-b-2 border-primary'
              : 'text-gray-600 hover:text-gray-900'
          }`}
        >
          <Coins className="inline-block mr-2 h-4 w-4" />
          Tokens
        </button>
        <button
          onClick={() => setActiveTab('settings')}
          className={`px-4 py-2 font-medium transition-colors ${
            activeTab === 'settings'
              ? 'text-primary border-b-2 border-primary'
              : 'text-gray-600 hover:text-gray-900'
          }`}
        >
          <SettingsIcon className="inline-block mr-2 h-4 w-4" />
          Settings
        </button>
        <button
          onClick={() => setActiveTab('scheduling')}
          className={`px-4 py-2 font-medium transition-colors ${
            activeTab === 'scheduling'
              ? 'text-primary border-b-2 border-primary'
              : 'text-gray-600 hover:text-gray-900'
          }`}
        >
          <Calendar className="inline-block mr-2 h-4 w-4" />
          Scheduling
        </button>
      </div>

      {/* Users Tab */}
      {activeTab === 'users' && (
        <div className="glass-effect rounded-2xl p-6">
          <h2 className="text-2xl font-semibold text-gray-900 mb-6">User Management</h2>
          
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-700">ID</th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-700">Name</th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-700">Email</th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-700">Role</th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-700">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-gray-50">
                    <td className="px-4 py-4 text-sm text-gray-900">{u.id}</td>
                    <td className="px-4 py-4 text-sm text-gray-900">{u.name}</td>
                    <td className="px-4 py-4 text-sm text-gray-900">{u.email}</td>
                    <td className="px-4 py-4">
                      <span className={`px-2 py-1 rounded-full text-xs font-medium border ${getRoleBadgeColor(u.role)}`}>
                        {u.role}
                      </span>
                    </td>
                    <td className="px-4 py-4">
                      {selectedUserId === u.id ? (
                        <div className="flex gap-2 items-center">
                          <select
                            value={newRole}
                            onChange={(e) => setNewRole(e.target.value as 'user' | 'driver' | 'admin')}
                            className="bg-white border border-gray-300 text-gray-900 rounded px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                          >
                            <option value="user">User</option>
                            <option value="driver">Driver</option>
                            <option value="admin">Admin</option>
                          </select>
                          <Button
                            onClick={() => handleRoleUpdate(u.id, u.email)}
                            size="sm"
                            className="bg-primary hover:bg-primary/90 text-white"
                          >
                            Save
                          </Button>
                          <Button
                            onClick={() => setSelectedUserId(null)}
                            size="sm"
                            variant="outline"
                            className="border-gray-300 text-gray-700 hover:bg-gray-50"
                          >
                            Cancel
                          </Button>
                        </div>
                      ) : (
                        <Button
                          onClick={() => {
                            setSelectedUserId(u.id)
                            setNewRole(u.role as 'user' | 'driver' | 'admin')
                          }}
                          size="sm"
                          variant="outline"
                          className="border-gray-300 text-gray-700 hover:bg-gray-50"
                          disabled={u.email === 'kewojpro@gmail.com'}
                        >
                          {u.email === 'kewojpro@gmail.com' ? 'Protected Admin' : 'Change Role'}
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Reports Tab */}
      {activeTab === 'reports' && (
        <div className="glass-effect rounded-2xl p-6">
          <h2 className="text-2xl font-semibold text-gray-900 mb-6">All Reports</h2>
          <ReportsList />
        </div>
      )}

      {/* Analytics Tab */}
      {activeTab === 'analytics' && (
        <div className="glass-effect rounded-2xl p-6">
          <h2 className="text-2xl font-semibold text-gray-900 mb-6">System Analytics</h2>
          <AnalyticsView />
        </div>
      )}

      {/* Tokens Tab */}
      {activeTab === 'tokens' && (
        <TokenManagementView />
      )}

      {/* Settings Tab */}
      {activeTab === 'settings' && (
        <SettingsView currentUser={user} />
      )}

      {/* Scheduling Tab */}
      {activeTab === 'scheduling' && (
        <SchedulingView />
      )}
    </div>
  )
}

function ReportsList() {
  const [reports, setReports] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [deletingId, setDeletingId] = useState<number | null>(null)

  const loadReports = async () => {
    try {
      const allReports = await getRecentReports(50)
      setReports(allReports)
    } catch (error) {
      console.error('Error loading reports:', error)
      toast.error('Failed to load reports')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadReports()
  }, [])

  const handleDeleteReport = async (reportId: number) => {
    if (!confirm('Are you sure you want to delete this report? This will also remove any collection records associated with it.')) {
      return
    }

    setDeletingId(reportId)
    try {
      const success = await deleteReport(reportId)
      if (success) {
        toast.success('Report and related records deleted successfully')
        await loadReports() // Reload reports after deletion
      } else {
        toast.error('Failed to delete report')
      }
    } catch (error: any) {
      console.error('Error deleting report:', error)
      const errorMessage = error?.message || 'Failed to delete report. Please try again.'
      toast.error(errorMessage)
    } finally {
      setDeletingId(null)
    }
  }

  if (loading) {
    return <Loader className="animate-spin h-8 w-8 text-primary mx-auto" />
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead className="bg-gray-50">
          <tr>
            <th className="px-4 py-3 text-left text-sm font-medium text-gray-700">ID</th>
            <th className="px-4 py-3 text-left text-sm font-medium text-gray-700">Location</th>
            <th className="px-4 py-3 text-left text-sm font-medium text-gray-700">Waste Type</th>
            <th className="px-4 py-3 text-left text-sm font-medium text-gray-700">Amount</th>
            <th className="px-4 py-3 text-left text-sm font-medium text-gray-700">Status</th>
            <th className="px-4 py-3 text-left text-sm font-medium text-gray-700">Date</th>
            <th className="px-4 py-3 text-left text-sm font-medium text-gray-700">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-200">
          {reports.map((report) => (
            <tr key={report.id} className="hover:bg-gray-50">
              <td className="px-4 py-4 text-sm text-gray-900">{report.id}</td>
              <td className="px-4 py-4 text-sm text-gray-900">{report.location.substring(0, 30)}...</td>
              <td className="px-4 py-4 text-sm text-gray-900">{report.wasteType}</td>
              <td className="px-4 py-4 text-sm text-gray-900">{report.amount}</td>
              <td className="px-4 py-4">
                <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                  report.status === 'verified' ? 'bg-green-50 text-green-700' :
                  report.status === 'pending' ? 'bg-amber-50 text-amber-700' :
                  'bg-blue-50 text-blue-700'
                }`}>
                  {report.status}
                </span>
              </td>
              <td className="px-4 py-4 text-sm text-gray-900">
                {new Date(report.createdAt).toLocaleDateString()}
              </td>
              <td className="px-4 py-4">
                <Button
                  onClick={() => handleDeleteReport(report.id)}
                  size="sm"
                  variant="outline"
                  disabled={deletingId === report.id}
                  className="border-red-300 text-red-700 hover:bg-red-50 hover:border-red-400"
                >
                  {deletingId === report.id ? (
                    <>
                      <Loader className="h-3 w-3 mr-1 animate-spin" />
                      Deleting...
                    </>
                  ) : (
                    <>
                      <Trash2 className="h-3 w-3 mr-1" />
                      Delete
                    </>
                  )}
                </Button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function AnalyticsView() {
  const [stats, setStats] = useState({
    totalUsers: 0,
    totalReports: 0,
    totalRewards: 0,
    pendingReports: 0
  })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const loadStats = async () => {
      try {
        const [users, reports, rewards] = await Promise.all([
          getAllUsers(),
          getRecentReports(1000),
          getAllRewards()
        ])
        
        setStats({
          totalUsers: users.length,
          totalReports: reports.length,
          totalRewards: rewards.length,
          pendingReports: reports.filter((r: any) => r.status === 'pending').length
        })
      } catch (error) {
        console.error('Error loading stats:', error)
      } finally {
        setLoading(false)
      }
    }
    loadStats()
  }, [])

  if (loading) {
    return <Loader className="animate-spin h-8 w-8 text-primary mx-auto" />
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
      <div className="glass-effect rounded-xl p-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-gray-600 text-sm">Total Users</p>
            <p className="text-3xl font-bold text-gray-900 mt-2">{stats.totalUsers}</p>
          </div>
          <Users className="h-10 w-10 text-primary" />
        </div>
      </div>
      
      <div className="glass-effect rounded-xl p-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-gray-600 text-sm">Total Reports</p>
            <p className="text-3xl font-bold text-gray-900 mt-2">{stats.totalReports}</p>
          </div>
          <Trash2 className="h-10 w-10 text-primary" />
        </div>
      </div>
      
      <div className="glass-effect rounded-xl p-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-gray-600 text-sm">Pending Reports</p>
            <p className="text-3xl font-bold text-gray-900 mt-2">{stats.pendingReports}</p>
          </div>
          <AlertCircle className="h-10 w-10 text-amber-600" />
        </div>
      </div>
      
      <div className="glass-effect rounded-xl p-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-gray-600 text-sm">Total Rewards</p>
            <p className="text-3xl font-bold text-gray-900 mt-2">{stats.totalRewards}</p>
          </div>
          <CheckCircle className="h-10 w-10 text-green-600" />
        </div>
      </div>
    </div>
  )
}

function SettingsView({ currentUser }: { currentUser: User | null }) {
  const [settings, setSettings] = useState({
    pointsPerReport: '10',
    pointsPerCollection: '20',
    minCollectionReward: '10',
    maxCollectionReward: '60',
    websiteName: 'WastiFY',
    websiteDescription: 'Eco-Friendly Waste Management Platform',
    enableNotifications: 'true',
    enableEmailNotifications: 'true',
    maintenanceMode: 'false',
    maxReportsPerDay: '10',
  })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    const loadSettings = async () => {
      try {
        const allSettings = await getAllSettings()
        const settingsMap: Record<string, string> = {}
        
        allSettings.forEach(setting => {
          settingsMap[setting.key] = setting.value
        })

        // Merge with defaults
        setSettings(prev => ({
          pointsPerReport: settingsMap.points_per_report || prev.pointsPerReport,
          pointsPerCollection: settingsMap.points_per_collection || prev.pointsPerCollection,
          minCollectionReward: settingsMap.min_collection_reward || prev.minCollectionReward,
          maxCollectionReward: settingsMap.max_collection_reward || prev.maxCollectionReward,
          websiteName: settingsMap.website_name || prev.websiteName,
          websiteDescription: settingsMap.website_description || prev.websiteDescription,
          enableNotifications: settingsMap.enable_notifications || prev.enableNotifications,
          enableEmailNotifications: settingsMap.enable_email_notifications || prev.enableEmailNotifications,
          maintenanceMode: settingsMap.maintenance_mode || prev.maintenanceMode,
          maxReportsPerDay: settingsMap.max_reports_per_day || prev.maxReportsPerDay,
        }))
      } catch (error) {
        console.error('Error loading settings:', error)
        toast.error('Failed to load settings')
      } finally {
        setLoading(false)
      }
    }
    loadSettings()
  }, [])

  const handleChange = (key: string, value: string) => {
    setSettings(prev => ({
      ...prev,
      [key]: value
    }))
  }

  const handleSave = async () => {
    if (!currentUser) {
      toast.error('User not found')
      return
    }

    setSaving(true)
    try {
      const settingsToSave = [
        { key: 'points_per_report', value: settings.pointsPerReport, desc: 'Points awarded for reporting waste' },
        { key: 'points_per_collection', value: settings.pointsPerCollection, desc: 'Points awarded for collecting waste' },
        { key: 'min_collection_reward', value: settings.minCollectionReward, desc: 'Minimum reward for collection' },
        { key: 'max_collection_reward', value: settings.maxCollectionReward, desc: 'Maximum reward for collection' },
        { key: 'website_name', value: settings.websiteName, desc: 'Website name' },
        { key: 'website_description', value: settings.websiteDescription, desc: 'Website description' },
        { key: 'enable_notifications', value: settings.enableNotifications, desc: 'Enable push notifications' },
        { key: 'enable_email_notifications', value: settings.enableEmailNotifications, desc: 'Enable email notifications' },
        { key: 'maintenance_mode', value: settings.maintenanceMode, desc: 'Maintenance mode (true/false)' },
        { key: 'max_reports_per_day', value: settings.maxReportsPerDay, desc: 'Maximum reports a user can submit per day' },
      ]

      for (const setting of settingsToSave) {
        await setSetting(setting.key, setting.value, setting.desc, currentUser.id)
      }

      toast.success('Settings saved successfully!')
    } catch (error) {
      console.error('Error saving settings:', error)
      toast.error('Failed to save settings')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <Loader className="animate-spin h-10 w-10 text-primary" />
      </div>
    )
  }

  return (
    <div className="glass-effect rounded-2xl p-6">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-semibold text-gray-900">Website Settings</h2>
        <Button
          onClick={handleSave}
          disabled={saving}
          className="bg-primary hover:bg-primary/90 text-white"
        >
          <Save className="h-4 w-4 mr-2" />
          {saving ? 'Saving...' : 'Save All Settings'}
        </Button>
      </div>

      <div className="space-y-6">
        {/* Points & Rewards Section */}
        <div className="border-b border-gray-200 pb-6">
          <div className="flex items-center mb-4">
            <Coins className="h-5 w-5 mr-2 text-primary" />
            <h3 className="text-xl font-semibold text-gray-900">Points & Rewards</h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Points per Report
              </label>
              <Input
                type="number"
                value={settings.pointsPerReport}
                onChange={(e) => handleChange('pointsPerReport', e.target.value)}
                className="bg-white border-gray-300 text-gray-900"
                min="0"
              />
              <p className="text-xs text-gray-500 mt-1">Points awarded when a user reports waste</p>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Points per Collection
              </label>
              <Input
                type="number"
                value={settings.pointsPerCollection}
                onChange={(e) => handleChange('pointsPerCollection', e.target.value)}
                className="bg-white border-gray-300 text-gray-900"
                min="0"
              />
              <p className="text-xs text-gray-500 mt-1">Base points for collecting waste</p>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Min Collection Reward
              </label>
              <Input
                type="number"
                value={settings.minCollectionReward}
                onChange={(e) => handleChange('minCollectionReward', e.target.value)}
                className="bg-white border-gray-300 text-gray-900"
                min="0"
              />
              <p className="text-xs text-gray-500 mt-1">Minimum reward range for collection</p>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Max Collection Reward
              </label>
              <Input
                type="number"
                value={settings.maxCollectionReward}
                onChange={(e) => handleChange('maxCollectionReward', e.target.value)}
                className="bg-white border-gray-300 text-gray-900"
                min="0"
              />
              <p className="text-xs text-gray-500 mt-1">Maximum reward range for collection</p>
            </div>
          </div>
        </div>

        {/* Website Configuration Section */}
        <div className="border-b border-gray-200 pb-6">
          <div className="flex items-center mb-4">
            <Globe className="h-5 w-5 mr-2 text-primary" />
            <h3 className="text-xl font-semibold text-gray-900">Website Configuration</h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Website Name
              </label>
              <Input
                type="text"
                value={settings.websiteName}
                onChange={(e) => handleChange('websiteName', e.target.value)}
                className="bg-white border-gray-300 text-gray-900"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Website Description
              </label>
              <Input
                type="text"
                value={settings.websiteDescription}
                onChange={(e) => handleChange('websiteDescription', e.target.value)}
                className="bg-white border-gray-300 text-gray-900"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Max Reports Per Day
              </label>
              <Input
                type="number"
                value={settings.maxReportsPerDay}
                onChange={(e) => handleChange('maxReportsPerDay', e.target.value)}
                className="bg-white border-gray-300 text-gray-900"
                min="1"
              />
              <p className="text-xs text-gray-500 mt-1">Maximum reports a user can submit per day</p>
            </div>
          </div>
        </div>

        {/* Notifications Section */}
        <div className="border-b border-gray-200 pb-6">
          <div className="flex items-center mb-4">
            <Bell className="h-5 w-5 mr-2 text-primary" />
            <h3 className="text-xl font-semibold text-gray-900">Notifications</h3>
          </div>
          <div className="space-y-4">
            <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Enable Push Notifications
                </label>
                <p className="text-xs text-gray-500">Send push notifications to users</p>
              </div>
              <select
                value={settings.enableNotifications}
                onChange={(e) => handleChange('enableNotifications', e.target.value)}
                className="bg-white border border-gray-300 text-gray-900 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary"
              >
                <option value="true">Enabled</option>
                <option value="false">Disabled</option>
              </select>
            </div>
            <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Enable Email Notifications
                </label>
                <p className="text-xs text-gray-500">Send email notifications to users</p>
              </div>
              <select
                value={settings.enableEmailNotifications}
                onChange={(e) => handleChange('enableEmailNotifications', e.target.value)}
                className="bg-white border border-gray-300 text-gray-900 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary"
              >
                <option value="true">Enabled</option>
                <option value="false">Disabled</option>
              </select>
            </div>
          </div>
        </div>

        {/* System Settings Section */}
        <div>
          <div className="flex items-center mb-4">
            <SettingsIcon className="h-5 w-5 mr-2 text-primary" />
            <h3 className="text-xl font-semibold text-gray-900">System Settings</h3>
          </div>
          <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Maintenance Mode
              </label>
              <p className="text-xs text-gray-500">Put the website in maintenance mode</p>
            </div>
            <select
              value={settings.maintenanceMode}
              onChange={(e) => handleChange('maintenanceMode', e.target.value)}
              className="bg-white border border-gray-300 text-gray-900 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary"
            >
              <option value="false">Disabled</option>
              <option value="true">Enabled</option>
            </select>
          </div>
        </div>
      </div>
    </div>
  )
}

function SchedulingView() {
  const [schedulingStatus, setSchedulingStatus] = useState<'idle' | 'running' | 'completed'>('idle')
  const [schedulingResults, setSchedulingResults] = useState<{
    assigned: number;
    failed: number;
    details: Array<{ taskId: number; driverId: number; reason: string }>;
  } | null>(null)
  const [predictions, setPredictions] = useState<any[]>([])
  const [workloadForecast, setWorkloadForecast] = useState<any[]>([])

  const handleAutoSchedule = async () => {
    setSchedulingStatus('running')
    try {
      const { autoScheduleTasks } = await import('@/utils/autoScheduler')
      const results = await autoScheduleTasks()
      setSchedulingResults(results)
      setSchedulingStatus('completed')
      toast.success(`Auto-scheduling completed! ${results.assigned} tasks assigned, ${results.failed} failed.`)
    } catch (error) {
      console.error('Error running auto-schedule:', error)
      toast.error('Failed to run auto-scheduling')
      setSchedulingStatus('idle')
    }
  }

  const loadPredictions = async () => {
    try {
      const { predictOptimalCollectionTime, forecastDriverWorkload } = await import('@/utils/predictiveAnalysis')
      const { getWasteCollectionTasks } = await import('@/utils/db/actions')
      
      const tasks = await getWasteCollectionTasks(20)
      const pendingTasks = tasks.filter(t => t.status === 'pending')
      
      const predictionPromises = pendingTasks.map(async (task) => {
        const fillLevel = (task as any).fillLevel;
        const prediction = await predictOptimalCollectionTime(
          task.id,
          task.location,
          task.wasteType,
          task.amount,
          new Date(task.date),
          fillLevel
        )
        return { task, prediction }
      })
      
      const predictionsData = await Promise.all(predictionPromises)
      setPredictions(predictionsData)
      
      const forecast = await forecastDriverWorkload(7)
      setWorkloadForecast(forecast)
    } catch (error) {
      console.error('Error loading predictions:', error)
      toast.error('Failed to load predictions')
    }
  }

  useEffect(() => {
    loadPredictions()
  }, [])

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-2xl font-semibold text-gray-900 flex items-center">
              <Zap className="h-6 w-6 mr-2 text-primary" />
              Automatic Scheduling
            </h2>
            <p className="text-gray-600 mt-1">Automatically assign pending tasks to available drivers</p>
          </div>
          <Button
            onClick={handleAutoSchedule}
            disabled={schedulingStatus === 'running'}
            className="bg-primary hover:bg-primary/90 text-white"
          >
            {schedulingStatus === 'running' ? (
              <>
                <Loader className="animate-spin h-4 w-4 mr-2" />
                Scheduling...
              </>
            ) : (
              <>
                <Zap className="h-4 w-4 mr-2" />
                Run Auto-Schedule
              </>
            )}
          </Button>
        </div>

        {schedulingResults && (
          <div className="mt-4 p-4 bg-gray-50 rounded-lg">
            <div className="grid grid-cols-3 gap-4 mb-4">
              <div className="text-center">
                <div className="text-3xl font-bold text-green-600">{schedulingResults.assigned}</div>
                <div className="text-sm text-gray-600">Tasks Assigned</div>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold text-red-600">{schedulingResults.failed}</div>
                <div className="text-sm text-gray-600">Failed</div>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold text-blue-600">{schedulingResults.details.length}</div>
                <div className="text-sm text-gray-600">Total Processed</div>
              </div>
            </div>
            <div className="max-h-60 overflow-y-auto">
              <h3 className="font-semibold text-gray-900 mb-2">Assignment Details:</h3>
              {schedulingResults.details.map((detail, idx) => (
                <div key={idx} className="text-sm text-gray-700 py-1">
                  Task #{detail.taskId}: {detail.reason}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-2xl font-semibold text-gray-900 flex items-center">
              <TrendingUp className="h-6 w-6 mr-2 text-primary" />
              Predictive Analysis
            </h2>
            <p className="text-gray-600 mt-1">ML-based predictions for optimal collection scheduling</p>
          </div>
          <Button
            onClick={loadPredictions}
            variant="outline"
            className="border-primary text-primary hover:bg-primary/10"
          >
            Refresh Predictions
          </Button>
        </div>

        {predictions.length > 0 && (
          <div className="mt-4 space-y-3">
            <h3 className="font-semibold text-gray-900">Task Predictions:</h3>
            <div className="max-h-96 overflow-y-auto space-y-2">
              {predictions.map(({ task, prediction }) => {
                const fillLevel = (task as any).fillLevel;
                return (
                  <div key={task.id} className="p-3 bg-gray-50 rounded-lg border border-gray-200">
                    <div className="flex justify-between items-start">
                      <div>
                        <div className="font-medium text-gray-900">Task #{task.id} - {task.wasteType}</div>
                        <div className="text-sm text-gray-600">{task.location}</div>
                        {fillLevel !== undefined && (
                          <div className="mt-2">
                            <div className="flex items-center gap-2 text-xs">
                              <span className="text-gray-600">Fill Level:</span>
                              <span className={`font-semibold ${
                                fillLevel >= 75 ? 'text-red-600' :
                                fillLevel >= 50 ? 'text-orange-600' :
                                fillLevel >= 25 ? 'text-yellow-600' : 'text-green-600'
                              }`}>
                                {Math.round(fillLevel)}%
                              </span>
                            </div>
                            <div className="w-full bg-gray-200 rounded-full h-1.5 mt-1 overflow-hidden">
                              <div 
                                className={`h-full transition-all ${
                                  fillLevel >= 75 ? 'bg-red-500' :
                                  fillLevel >= 50 ? 'bg-orange-500' :
                                  fillLevel >= 25 ? 'bg-yellow-500' : 'bg-green-500'
                                }`}
                                style={{ width: `${fillLevel}%` }}
                              ></div>
                            </div>
                          </div>
                        )}
                      </div>
                      <div className="text-right">
                        <div className={`text-sm font-semibold ${
                          prediction.urgencyScore > 70 ? 'text-red-600' :
                          prediction.urgencyScore > 40 ? 'text-orange-600' : 'text-green-600'
                        }`}>
                          Urgency: {prediction.urgencyScore}/100
                        </div>
                        <div className="text-xs text-gray-600">
                          Optimal: {prediction.optimalCollectionTime.toLocaleString()}
                        </div>
                      </div>
                    </div>
                    <div className="mt-2 flex gap-4 text-xs text-gray-600">
                      <span>Est. Duration: {prediction.estimatedCollectionDuration} min</span>
                      <span>Drivers: {prediction.recommendedDriverCount}</span>
                      <span>Confidence: {(prediction.confidence * 100).toFixed(0)}%</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {workloadForecast.length > 0 && (
          <div className="mt-6">
            <h3 className="font-semibold text-gray-900 mb-3">7-Day Workload Forecast:</h3>
            <div className="grid grid-cols-7 gap-2">
              {workloadForecast.map((day, idx) => (
                <div key={idx} className="p-3 bg-blue-50 rounded-lg border border-blue-200 text-center">
                  <div className="text-xs text-gray-600 mb-1">
                    {day.date.toLocaleDateString('en-US', { weekday: 'short' })}
                  </div>
                  <div className="text-lg font-bold text-blue-600">{day.estimatedTasks}</div>
                  <div className="text-xs text-gray-600">tasks</div>
                  <div className="text-xs text-gray-500 mt-1">
                    {Math.round(day.estimatedDuration / 60)}h
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function TokenManagementView() {
  const [walletAddress, setWalletAddress] = useState<string>('')
  const [recipientAddress, setRecipientAddress] = useState<string>('')
  const [amount, setAmount] = useState<string>('')
  const [loading, setLoading] = useState(false)
  const [recipientBalance, setRecipientBalance] = useState<string>('')
  const [checkingBalance, setCheckingBalance] = useState(false)

  useEffect(() => {
    const connectAdminWallet = async () => {
      try {
        const address = await connectWallet()
        setWalletAddress(address)
        // Set admin's own address as default recipient
        setRecipientAddress(address)
      } catch (error) {
        console.error('Error connecting wallet:', error)
        toast.error('Failed to connect wallet. Please make sure MetaMask is installed and connected to POA Chain.')
      }
    }
    connectAdminWallet()
  }, [])

  const handleCheckBalance = async () => {
    if (!recipientAddress || !ethers.utils.isAddress(recipientAddress)) {
      toast.error('Please enter a valid Ethereum address')
      return
    }

    setCheckingBalance(true)
    try {
      const balance = await getTokenBalance(recipientAddress)
      setRecipientBalance(balance)
      toast.success(`Balance: ${balance} RC`)
    } catch (error) {
      console.error('Error checking balance:', error)
      toast.error('Failed to check balance')
      setRecipientBalance('')
    } finally {
      setCheckingBalance(false)
    }
  }

  const handleMintTokens = async () => {
    if (!recipientAddress || !ethers.utils.isAddress(recipientAddress)) {
      toast.error('Please enter a valid Ethereum address')
      return
    }

    if (!amount || parseFloat(amount) <= 0) {
      toast.error('Please enter a valid amount greater than 0')
      return
    }

    if (!walletAddress) {
      toast.error('Please connect your wallet first')
      return
    }

    setLoading(true)
    try {
      await adminMintTokens(recipientAddress, amount)
      toast.success(`Successfully minted ${amount} RC tokens to ${recipientAddress.slice(0, 6)}...${recipientAddress.slice(-4)}`)
      
      // Refresh balance after minting
      if (recipientAddress) {
        const newBalance = await getTokenBalance(recipientAddress)
        setRecipientBalance(newBalance)
      }
      
      // Clear amount field
      setAmount('')
    } catch (error: any) {
      console.error('Error minting tokens:', error)
      const errorMessage = error?.message || 'Failed to mint tokens'
      toast.error(errorMessage)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="glass-effect rounded-2xl p-6">
      <div className="mb-6">
        <div className="flex items-center mb-2">
          <Coins className="h-6 w-6 mr-2 text-primary" />
          <h2 className="text-2xl font-semibold text-gray-900">Token Management</h2>
        </div>
        <p className="text-gray-600">Mint Wastify Coins (WC) tokens to any address, including yourself</p>
      </div>

      {!walletAddress && (
        <div className="mb-6 p-4 bg-amber-50 border border-amber-200 rounded-lg">
          <div className="flex items-center">
            <AlertCircle className="h-5 w-5 text-amber-600 mr-2" />
            <p className="text-amber-800">Please connect your wallet to manage tokens. Only the contract owner can mint tokens.</p>
          </div>
        </div>
      )}

      {walletAddress && (
        <div className="mb-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
          <div className="flex items-center">
            <CheckCircle className="h-5 w-5 text-blue-600 mr-2" />
            <div>
              <p className="text-blue-800 font-medium">Wallet Connected</p>
              <p className="text-blue-700 text-sm">{walletAddress.slice(0, 6)}...{walletAddress.slice(-4)}</p>
            </div>
          </div>
        </div>
      )}

      <div className="space-y-6">
        {/* Recipient Address */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Recipient Address
          </label>
          <div className="flex gap-2">
            <Input
              type="text"
              value={recipientAddress}
              onChange={(e) => setRecipientAddress(e.target.value)}
              placeholder="0x..."
              className="bg-white border-gray-300 text-gray-900 flex-1"
            />
            <Button
              onClick={handleCheckBalance}
              disabled={checkingBalance || !recipientAddress}
              variant="outline"
              className="border-gray-300 text-gray-700 hover:bg-gray-50"
            >
              {checkingBalance ? (
                <>
                  <Loader className="h-4 w-4 mr-1 animate-spin" />
                  Checking...
                </>
              ) : (
                'Check Balance'
              )}
            </Button>
          </div>
          {recipientBalance && (
            <p className="text-sm text-gray-600 mt-2">
              Current Balance: <span className="font-semibold">{recipientBalance} RC</span>
            </p>
          )}
          <p className="text-xs text-gray-500 mt-1">
            Enter the Ethereum address to receive tokens. You can mint to yourself or any other address.
          </p>
        </div>

        {/* Amount */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Amount (RC)
          </label>
          <Input
            type="number"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="1000"
            min="0"
            step="0.000001"
            className="bg-white border-gray-300 text-gray-900"
          />
          <p className="text-xs text-gray-500 mt-1">
            Enter the amount of Wastify Coins (WC) to mint. 1 WC = 1 token (18 decimals).
          </p>
        </div>

        {/* Quick Amount Buttons */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Quick Amounts
          </label>
          <div className="flex gap-2 flex-wrap">
            {['100', '500', '1000', '5000', '10000'].map((quickAmount) => (
              <Button
                key={quickAmount}
                onClick={() => setAmount(quickAmount)}
                variant="outline"
                size="sm"
                className="border-gray-300 text-gray-700 hover:bg-gray-50"
              >
                {quickAmount} RC
              </Button>
            ))}
          </div>
        </div>

        {/* Mint Button */}
        <div className="pt-4 border-t border-gray-200">
          <Button
            onClick={handleMintTokens}
            disabled={loading || !walletAddress || !recipientAddress || !amount}
            className="w-full bg-primary hover:bg-primary/90 text-white py-6 text-lg font-semibold"
          >
            {loading ? (
              <>
                <Loader className="h-5 w-5 mr-2 animate-spin" />
                Minting Tokens...
              </>
            ) : (
              <>
                <Coins className="h-5 w-5 mr-2" />
                Mint {amount || '0'} RC Tokens
              </>
            )}
          </Button>
          <p className="text-xs text-gray-500 mt-2 text-center">
            ⚠️ Only the contract owner can mint tokens. Make sure you're connected with the owner wallet.
          </p>
        </div>
      </div>
    </div>
  )
}
