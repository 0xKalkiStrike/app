import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Globe, Activity, Clock, Search, AlertCircle, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { toast } from 'sonner';
import api from '@/lib/api';

export default function WebsiteDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [website, setWebsite] = useState(null);
  const [checks, setChecks] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedError, setSelectedError] = useState(null);
  const [isErrorDialogOpen, setIsErrorDialogOpen] = useState(false);

  useEffect(() => {
    fetchWebsiteDetails();
    fetchChecks();
  }, [id]);

  const fetchWebsiteDetails = async () => {
    try {
      const response = await api.get(`/websites/${id}`);
      setWebsite(response.data);
    } catch (error) {
      toast.error('Failed to fetch website details');
      navigate('/websites');
    } finally {
      setIsLoading(false);
    }
  };

  const fetchChecks = async () => {
    try {
      const response = await api.get(`/websites/${id}/checks?limit=50`);
      setChecks(response.data);
    } catch (error) {
      console.error('Failed to fetch checks');
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'success': return 'bg-emerald-100 text-emerald-700 border-emerald-200';
      case 'failure': return 'bg-rose-100 text-rose-700 border-rose-200';
      case 'warning': return 'bg-amber-100 text-amber-700 border-amber-200';
      default: return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  const handleErrorClick = (check) => {
    if (check.details?.error) {
      setSelectedError(check);
      setIsErrorDialogOpen(true);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Activity className="w-8 h-8 text-indigo-500 animate-pulse" />
      </div>
    );
  }

  const responseTimeData = checks
    .filter(c => c.response_time && c.check_type === 'load_time')
    .slice(0, 20)
    .reverse()
    .map((check, idx) => ({
      time: new Date(check.timestamp).toLocaleTimeString(),
      ms: check.response_time.toFixed(0)
    }));

  return (
    <div className="p-6 md:p-8 gradient-mesh min-h-full" data-testid="website-details-page">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <Button variant="ghost" onClick={() => navigate('/websites')} className="mb-4" data-testid="back-to-websites-btn">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Websites
          </Button>
          <div className="flex items-start justify-between">
            <div>
              <h1 className="text-4xl font-bold tracking-tight text-slate-900 mb-2" data-testid="website-name">{website?.name}</h1>
              <p className="text-base text-slate-600" data-testid="website-url">{website?.url}</p>
            </div>
            <span className={`px-3 py-1 text-sm font-semibold rounded-full border ${getStatusColor(website?.status)}`} data-testid="website-status">
              {website?.status}
            </span>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <Card className="p-6 bg-white rounded-2xl border border-slate-100 shadow-sm" data-testid="uptime-card">
            <Activity className="w-8 h-8 text-emerald-500 mb-3" strokeWidth={1.5} />
            <p className="text-sm text-slate-600 mb-1">Uptime</p>
            <p className="text-3xl font-bold text-slate-900">{website?.uptime_percentage.toFixed(2)}%</p>
          </Card>

          <Card className="p-6 bg-white rounded-2xl border border-slate-100 shadow-sm" data-testid="response-time-card">
            <Clock className="w-8 h-8 text-indigo-500 mb-3" strokeWidth={1.5} />
            <p className="text-sm text-slate-600 mb-1">Avg Response Time</p>
            <p className="text-3xl font-bold text-slate-900">{website?.avg_response_time.toFixed(0)} <span className="text-lg">ms</span></p>
          </Card>

          <Card className="p-6 bg-white rounded-2xl border border-slate-100 shadow-sm" data-testid="last-check-card">
            <Globe className="w-8 h-8 text-amber-500 mb-3" strokeWidth={1.5} />
            <p className="text-sm text-slate-600 mb-1">Last Check</p>
            <p className="text-lg font-semibold text-slate-900">
              {website?.last_check ? new Date(website.last_check).toLocaleString() : 'Never'}
            </p>
          </Card>
        </div>

        {/* Response Time Chart */}
        {responseTimeData.length > 0 && (
          <Card className="p-6 bg-white rounded-2xl border border-slate-100 shadow-sm mb-8" data-testid="response-time-chart">
            <h3 className="text-2xl font-semibold text-slate-800 mb-6">Load Time History</h3>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={responseTimeData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="time" stroke="#94a3b8" style={{ fontSize: '12px' }} />
                <YAxis stroke="#94a3b8" style={{ fontSize: '12px' }} />
                <Tooltip 
                  contentStyle={{ 
                    backgroundColor: '#fff', 
                    border: '1px solid #e2e8f0',
                    borderRadius: '8px',
                    boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)'
                  }}
                />
                <Line type="monotone" dataKey="ms" stroke="#6366f1" strokeWidth={2} dot={{ fill: '#6366f1', r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </Card>
        )}

        {/* Check History */}
        <Card className="p-6 bg-white rounded-2xl border border-slate-100 shadow-sm" data-testid="check-history">
          <h3 className="text-2xl font-semibold text-slate-800 mb-6">Check History</h3>
          <div className="space-y-3">
            {checks.length === 0 ? (
              <p className="text-sm text-slate-500 text-center py-8" data-testid="no-checks-message">No check history available</p>
            ) : (
              checks.map((check, idx) => (
                <div key={check.check_id} className="flex items-center justify-between p-4 rounded-lg border border-slate-200 hover:bg-slate-50 transition-colors" data-testid={`check-item-${idx}`}>
                  <div className="flex items-center gap-4">
                    <span className={`px-2.5 py-1 text-xs font-semibold rounded-full border ${getStatusColor(check.status)}`} data-testid={`check-status-${idx}`}>
                      {check.status}
                    </span>
                    <div>
                      <p className="text-sm font-medium text-slate-900">{check.check_type.toUpperCase().replace('_', ' ')}</p>
                      <p className="text-xs text-slate-500">{new Date(check.timestamp).toLocaleString()}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    {check.response_time && (
                      <p className="text-sm font-semibold text-slate-900">{check.response_time.toFixed(0)} ms</p>
                    )}
                    {check.details?.error && (
                      <p className="text-xs text-rose-600 max-w-xs truncate">{check.details.error}</p>
                    )}
                    {check.check_type === 'seo' && check.details?.score && (
                      <p className="text-sm font-semibold text-slate-900">Score: {check.details.score}</p>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
