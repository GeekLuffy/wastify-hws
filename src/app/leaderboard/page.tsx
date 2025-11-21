'use client'
import { useState, useEffect } from 'react'
import { getAllRewards, getUserByEmail, getUserBalance } from '@/utils/db/actions'
import { Loader, Award, User, Trophy, Crown, Coins, Sparkles } from 'lucide-react'
import { toast } from 'react-hot-toast'

type Reward = {
  id: number
  userId: number
  points: number
  level: number
  createdAt: Date
  userName: string | null
}

export default function LeaderboardPage() {
  const [rewards, setRewards] = useState<Reward[]>([])
  const [loading, setLoading] = useState(true)
  const [user, setUser] = useState<{ id: number; email: string; name: string } | null>(null)
  const [userPoints, setUserPoints] = useState(0)
  const [userRank, setUserRank] = useState(0)

  useEffect(() => {
    const fetchRewardsAndUser = async () => {
      setLoading(true)
      try {
        const fetchedRewards = await getAllRewards()
        console.log('Fetched rewards in leaderboard:', fetchedRewards)
        setRewards(fetchedRewards)

        const userEmail = localStorage.getItem('userEmail')
        console.log('Current user email:', userEmail)
        
        if (userEmail) {
          const fetchedUser = await getUserByEmail(userEmail)
          console.log('Fetched user:', fetchedUser)
          
          if (fetchedUser) {
            setUser(fetchedUser)
            
            // Find user's points and rank
            const userReward = fetchedRewards.find(r => r.userId === fetchedUser.id)
            console.log('User reward:', userReward)
            
            if (userReward) {
              setUserPoints(userReward.points)
              const rank = fetchedRewards.findIndex(r => r.userId === fetchedUser.id) + 1
              console.log('User rank:', rank)
              setUserRank(rank)
            } else {
              // If user doesn't have a reward entry yet, get their balance directly
              const balance = await getUserBalance(fetchedUser.id)
              console.log('User balance:', balance)
              setUserPoints(balance)
              
              // Calculate rank based on points
              if (balance > 0) {
                const rank = fetchedRewards.findIndex(r => r.points < balance) + 1
                console.log('Calculated user rank:', rank)
                setUserRank(rank > 0 ? rank : fetchedRewards.length + 1)
              } else {
                setUserRank(0)
              }
            }
          } else {
            toast.error('User not found. Please log in again.')
          }
        } else {
          toast.error('User not logged in. Please log in.')
        }
      } catch (error) {
        console.error('Error fetching rewards and user:', error)
        toast.error('Failed to load leaderboard. Please try again.')
      } finally {
        setLoading(false)
      }
    }

    fetchRewardsAndUser()
  }, [])

  const getLeaderRank = (index: number) => {
    if (index === 0) return '🥇 Champion';
    if (index === 1) return '🥈 Silver';
    if (index === 2) return '🥉 Bronze';
    return `#${index + 1}`;
  };

  return (
    <div className="max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-3xl md:text-4xl font-bold text-gray-900">
          <Trophy className="inline-block mr-3 h-8 w-8 text-[#F7C948]" />
          Leaderboard
        </h1>
        
        <div className="flex items-center rounded-full px-4 py-2 bg-yellow-50 border border-yellow-200">
          <Sparkles className="h-5 w-5 text-[#F7C948] mr-2" />
          <span className="text-gray-700 font-medium">Top contributors</span>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center items-center h-64">
          <div className="flex flex-col items-center">
            <Loader className="animate-spin h-10 w-10 text-gov-primary mb-3" />
            <p className="text-gray-600">Loading leaderboard data...</p>
          </div>
        </div>
      ) : (
        <>
          {user && (
            <div className="mb-8 relative overflow-hidden">
              <div className="absolute inset-0 bg-gov-gradient opacity-5 rounded-2xl"></div>
              <div className="gov-card rounded-2xl p-6 relative">
                <div className="flex flex-col md:flex-row items-center md:justify-between gap-6">
                  <div className="flex items-center">
                    <div className="h-16 w-16 rounded-full bg-blue-100 flex items-center justify-center mr-4 relative">
                      <User className="h-8 w-8 text-gov-primary" />
                      {userRank <= 3 && (
                        <div className="absolute -top-1 -right-1 bg-[#F7C948] h-6 w-6 rounded-full flex items-center justify-center border-2 border-white">
                          <Crown className="h-3 w-3 text-gray-900" />
                        </div>
                      )}
                    </div>
                    <div>
                      <h2 className="text-xl md:text-2xl font-bold text-gray-900">{user.name}</h2>
                      <p className="text-gray-600">Your current standing</p>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-8">
                    <div className="text-center">
                      <div className="text-gray-600 text-sm mb-1">Rank</div>
                      <div className="text-2xl md:text-3xl font-bold text-gray-900 flex items-center justify-center">
                        {userRank > 0 ? (
                          <span className="flex items-center">
                            {userRank <= 3 && (
                              <Crown className="h-5 w-5 mr-1 text-[#F7C948]" />
                            )}
                            #{userRank}
                          </span>
                        ) : (
                          "N/A"
                        )}
                      </div>
                    </div>
                    
                    <div className="text-center relative">
                      <div className="text-gray-600 text-sm mb-1">Your Points</div>
                      <div className="text-2xl md:text-3xl font-bold text-gray-900 flex items-center justify-center">
                        <Coins className="h-5 w-5 mr-2 text-gov-primary" />
                        {userPoints.toLocaleString()}
                      </div>
                      <div className="absolute top-0 right-0 transform translate-x-1/2 -translate-y-1/4 animate-pulse">
                        <Sparkles className="h-4 w-4 text-gov-primary/60" />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="rounded-2xl overflow-hidden border border-gray-200">
            <div className="gov-gradient p-5 flex justify-between items-center">
              <div className="text-lg md:text-xl font-bold text-white">Top Performers</div>
              <Award className="h-6 w-6 text-white" />
            </div>
            
            <div className="gov-card backdrop-blur-md">
              <div className="flex flex-col divide-y divide-gray-200">
                {rewards.length === 0 && user ? (
                  // If there are no other users but we have current user data, show them
                  <div className="p-5 flex items-center justify-between bg-blue-50">
                    <div className="flex items-center">
                      <div className="h-12 w-12 rounded-full flex items-center justify-center mr-4 bg-yellow-100">
                        <Crown className="h-6 w-6 text-[#F7C948]" />
                      </div>
                      <div>
                        <div className="flex items-center">
                          <h3 className="font-semibold text-gray-900 text-lg">{user.name}</h3>
                          <span className="ml-2 text-xs px-2 py-0.5 rounded bg-yellow-100 text-yellow-700">
                            🥇 Champion
                          </span>
                        </div>
                        <div className="text-gray-600 text-sm mt-1">Level 1</div>
                      </div>
                    </div>
                    <div className="flex items-center bg-blue-100 rounded-full px-3 py-1.5">
                      <Coins className="h-4 w-4 mr-2 text-gov-primary" />
                      <span className="font-semibold text-gray-900">{userPoints.toLocaleString()}</span>
                    </div>
                  </div>
                ) : (
                  // Otherwise show all users in order
                  rewards.slice(0, 3).map((reward, index) => (
                    <div 
                      key={reward.id} 
                      className={`p-5 flex items-center justify-between ${user && user.id === reward.userId ? 'bg-blue-50' : 'bg-white'}`}
                    >
                      <div className="flex items-center">
                        <div className={`h-12 w-12 rounded-full flex items-center justify-center mr-4 ${
                          index === 0 ? 'bg-yellow-100' : index === 1 ? 'bg-gray-100' : 'bg-orange-100'
                        }`}>
                          <Crown className={`h-6 w-6 ${
                            index === 0 ? 'text-[#F7C948]' : index === 1 ? 'text-gray-600' : 'text-orange-600'
                          }`} />
                        </div>
                        <div>
                          <div className="flex items-center">
                            <h3 className="font-semibold text-gray-900 text-lg">{reward.userName}</h3>
                            <span className={`ml-2 text-xs px-2 py-0.5 rounded ${
                              index === 0 ? 'bg-yellow-100 text-yellow-700' : 
                              index === 1 ? 'bg-gray-100 text-gray-700' : 
                              'bg-orange-100 text-orange-700'
                            }`}>
                              {getLeaderRank(index)}
                            </span>
                          </div>
                          <div className="text-gray-600 text-sm mt-1">Level {reward.level}</div>
                        </div>
                      </div>
                      <div className="flex items-center bg-blue-100 rounded-full px-3 py-1.5">
                        <Coins className="h-4 w-4 mr-2 text-gov-primary" />
                        <span className="font-semibold text-gray-900">{reward.points.toLocaleString()}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
              
              {rewards.length > 3 && (
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="bg-gray-50">
                        <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Rank</th>
                        <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">User</th>
                        <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Level</th>
                        <th className="px-6 py-3 text-right text-xs font-semibold text-gray-700 uppercase tracking-wider">Points</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200 bg-white">
                      {rewards.slice(3).map((reward, idx) => {
                        const actualIndex = idx + 3;
                        return (
                          <tr 
                            key={reward.id} 
                            className={`hover:bg-gray-50 transition-colors ${
                              user && user.id === reward.userId ? 'bg-blue-50' : ''
                            }`}
                          >
                            <td className="px-6 py-4 whitespace-nowrap">
                              <div className="text-sm font-medium text-gray-900">{actualIndex + 1}</div>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <div className="flex items-center">
                                <div className="h-8 w-8 rounded-full bg-blue-100 flex items-center justify-center mr-3">
                                  <User className="h-4 w-4 text-gov-primary" />
                                </div>
                                <div className="text-sm font-medium text-gray-900">{reward.userName}</div>
                              </div>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <span className="px-2 py-1 text-xs rounded-full bg-gray-100 text-gray-700">
                                Level {reward.level}
                              </span>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-right">
                              <div className="text-sm font-semibold text-gray-900 flex items-center justify-end">
                                <Coins className="h-4 w-4 mr-1 text-gov-primary" />
                                {reward.points.toLocaleString()}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  )
}