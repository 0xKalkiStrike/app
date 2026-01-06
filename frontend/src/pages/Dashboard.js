import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Globe, TrendingUp, AlertTriangle, Activity, Clock, Zap } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { toast } from 'sonner';
import api from '@/lib/api';

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [websites, setWebsites] = useState([]);
  const [recentAlerts, setRecentAlerts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 60000); // Refresh every minute
    return () => clearInterval(interval);
  }, []);

  const fetchData = async () => {
    try {
      const [statsRes, websitesRes, alertsRes] = await Promise.all([
        api.get('/stats/dashboard'),
        api.get('/websites'),
        api.get('/alerts?limit=5')
      ]);
      
      setStats(statsRes.data);
      setWebsites(websitesRes.data);
      setRecentAlerts(alertsRes.data);
      
      // Check for new alerts and show browser notification
      alertsRes.data.forEach(alert => {
        if (!alert.resolved && 'Notification' in window && Notification.permission === 'granted') {
          new Notification('Website Alert', {
            body: `${alert.website_name}: ${alert.message}`,
            icon: '/favicon.ico'
          });
        }
      });
    } catch (error) {
      toast.error('Failed to fetch dashboard data');
    } finally {
      setIsLoading(false);
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'online': return 'bg-emerald-100 text-emerald-700 border-emerald-200';
      case 'offline': return 'bg-rose-100 text-rose-700 border-rose-200';
      case 'warning': return 'bg-amber-100 text-amber-700 border-amber-200';
      default: return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Activity className="w-8 h-8 text-indigo-500 animate-pulse" />
      </div>
    );
  }

  const mockChartData = [
    { time: '00:00', uptime: 98 },
    { time: '04:00', uptime: 97 },
    { time: '08:00', uptime: 99 },
    { time: '12:00', uptime: 100 },
    { time: '16:00', uptime: 98 },
    { time: '20:00', uptime: 99 },
    { time: '23:59', uptime: 100 },
  ];

  return (
    <div className="p-6 md:p-8 gradient-mesh min-h-full" data-testid="dashboard-page">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold tracking-tight text-slate-900 mb-2" data-testid="dashboard-title">Dashboard</h1>
          <p className="text-base text-slate-600">Monitor all your websites in one place</p>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <Card className="p-6 bg-white rounded-2xl border border-slate-100 shadow-sm hover:shadow-md transition-shadow" data-testid="stat-total-websites">
            <div className="flex items-center justify-between mb-4">
              <Globe className="w-10 h-10 text-indigo-500" strokeWidth={1.5} />
              <span className="text-xs font-medium uppercase tracking-wider text-slate-500">Total</span>
            </div>
            <p className="text-3xl font-bold text-slate-900">{stats?.total_websites || 0}</p>
            <p className="text-sm text-slate-600 mt-1">Websites</p>
          </Card>

          <Card className="p-6 bg-white rounded-2xl border border-slate-100 shadow-sm hover:shadow-md transition-shadow" data-testid="stat-online">
            <div className="flex items-center justify-between mb-4">
              <TrendingUp className="w-10 h-10 text-emerald-500" strokeWidth={1.5} />
              <span className="text-xs font-medium uppercase tracking-wider text-slate-500">Online</span>
            </div>
            <p className="text-3xl font-bold text-emerald-600">{stats?.online || 0}</p>
            <p className="text-sm text-slate-600 mt-1">Active Sites</p>
          </Card>

          <Card className="p-6 bg-white rounded-2xl border border-slate-100 shadow-sm hover:shadow-md transition-shadow" data-testid="stat-offline">
            <div className="flex items-center justify-between mb-4">
              <AlertTriangle className="w-10 h-10 text-rose-500" strokeWidth={1.5} />
              <span className="text-xs font-medium uppercase tracking-wider text-slate-500">Issues</span>
            </div>
            <p className="text-3xl font-bold text-rose-600">{stats?.offline || 0}</p>
            <p className="text-sm text-slate-600 mt-1">Down Sites</p>
          </Card>

          <Card className="p-6 bg-white rounded-2xl border border-slate-100 shadow-sm hover:shadow-md transition-shadow" data-testid="stat-alerts">
            <div className="flex items-center justify-between mb-4">
              <Zap className="w-10 h-10 text-amber-500" strokeWidth={1.5} />
              <span className="text-xs font-medium uppercase tracking-wider text-slate-500">Alerts</span>
            </div>
            <p className="text-3xl font-bold text-amber-600">{stats?.unresolved_alerts || 0}</p>
            <p className="text-sm text-slate-600 mt-1">Unresolved</p>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Uptime Chart */}
          <Card className="lg:col-span-2 p-6 bg-white rounded-2xl border border-slate-100 shadow-sm" data-testid="uptime-chart">
            <h3 className="text-2xl font-semibold text-slate-800 mb-6">Overall Uptime</h3>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={mockChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="time" stroke="#94a3b8" style={{ fontSize: '12px' }} />
                <YAxis stroke="#94a3b8" style={{ fontSize: '12px' }} domain={[95, 100]} />
                <Tooltip 
                  contentStyle={{ 
                    backgroundColor: '#fff', 
                    border: '1px solid #e2e8f0',
                    borderRadius: '8px',
                    boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)'
                  }}
                />
                <Line type="monotone" dataKey="uptime" stroke="#6366f1" strokeWidth={2} dot={{ fill: '#6366f1', r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </Card>

          {/* Recent Alerts */}
          <Card className="p-6 bg-white rounded-2xl border border-slate-100 shadow-sm" data-testid="recent-alerts">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-2xl font-semibold text-slate-800">Recent Alerts</h3>
              <Link to="/alerts" className="text-sm text-indigo-600 hover:text-indigo-700 font-medium" data-testid="view-all-alerts-link">View all</Link>
            </div>
            <div className="space-y-3">
              {recentAlerts.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-8" data-testid="no-alerts-message">No recent alerts</p>
              ) : (
                recentAlerts.map((alert, idx) => (
                  <div key={idx} className="p-3 rounded-lg bg-slate-50 border border-slate-200" data-testid={`alert-item-${idx}`}>
                    <p className="text-sm font-medium text-slate-900">{alert.website_name}</p>
                    <p className="text-xs text-slate-600 mt-1">{alert.message}</p>
                    <p className="text-xs text-slate-500 mt-1 flex items-center">
                      <Clock className="w-3 h-3 mr-1" />
                      {new Date(alert.timestamp).toLocaleString()}
                    </p>
                  </div>
                ))
              )}
            </div>
          </Card>
        </div>

        {/* Website List */}
        <div className="mt-8">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-2xl font-semibold text-slate-800">Your Websites</h3>
            <Link to="/websites" data-testid="view-all-websites-link">
              <span className="text-sm text-indigo-600 hover:text-indigo-700 font-medium">View all</span>
            </Link>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {websites.slice(0, 6).map((website, idx) => (
              <Link key={website.website_id} to={`/websites/${website.website_id}`} data-testid={`website-card-${idx}`}>
                <Card className="p-6 bg-white rounded-2xl border border-slate-100 shadow-sm hover:shadow-md hover:border-indigo-100 hover:ring-2 hover:ring-indigo-500/10 transition-all cursor-pointer">
                  <div className="flex items-start justify-between mb-4">
                    <Globe className="w-8 h-8 text-indigo-500" strokeWidth={1.5} />
                    <span className={`px-2.5 py-0.5 text-xs font-semibold rounded-full border ${getStatusColor(website.status)}`} data-testid={`website-status-${idx}`}>
                      {website.status}
                    </span>
                  </div>
                  <h4 className="text-lg font-semibold text-slate-900 mb-2">{website.name}</h4>
                  <p className="text-sm text-slate-600 truncate mb-3">{website.url}</p>
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>Uptime: {website.uptime_percentage.toFixed(1)}%</span>
                    <span>{website.avg_response_time.toFixed(0)}ms</span>
                  </div>
                </Card>
              </Link>
            ))}
          </div>
          
          {websites.length === 0 && (
            <Card className="p-12 bg-white rounded-2xl border border-slate-100 shadow-sm text-center" data-testid="no-websites-message">
              <Globe className="w-12 h-12 text-slate-400 mx-auto mb-4" />
              <h4 className="text-lg font-semibold text-slate-900 mb-2">No websites yet</h4>
              <p className="text-sm text-slate-600 mb-4">Start monitoring your websites by adding them</p>
              <Link to="/websites">
                <span className="text-sm text-indigo-600 hover:text-indigo-700 font-medium" data-testid="add-first-website-link">Add your first website</span>
              </Link>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
