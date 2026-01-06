import React, { useState, useEffect } from 'react';
import { Bell, CheckCircle, AlertTriangle, AlertCircle, X, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from 'sonner';
import { useNavigate } from 'react-router-dom';
import api from '@/lib/api';

export default function Alerts() {
  const navigate = useNavigate();
  const [alerts, setAlerts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [filter, setFilter] = useState('all'); // all, unresolved, resolved
  const [selectedAlert, setSelectedAlert] = useState(null);
  const [isAlertDialogOpen, setIsAlertDialogOpen] = useState(false);

  useEffect(() => {
    fetchAlerts();
    const interval = setInterval(fetchAlerts, 30000); // Refresh every 30 seconds
    return () => clearInterval(interval);
  }, []);

  const fetchAlerts = async () => {
    try {
      const response = await api.get('/alerts?limit=100');
      setAlerts(response.data);
    } catch (error) {
      toast.error('Failed to fetch alerts');
    } finally {
      setIsLoading(false);
    }
  };

  const handleResolve = async (alertId) => {
    try {
      await api.patch(`/alerts/${alertId}/resolve`);
      toast.success('Alert marked as resolved');
      fetchAlerts();
    } catch (error) {
      toast.error('Failed to resolve alert');
    }
  };

  const handleAlertClick = (alert) => {
    setSelectedAlert(alert);
    setIsAlertDialogOpen(true);
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'success': return 'bg-emerald-100 text-emerald-700 border-emerald-200';
      case 'failure': return 'bg-rose-100 text-rose-700 border-rose-200';
      case 'warning': return 'bg-amber-100 text-amber-700 border-amber-200';
      default: return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  const filteredAlerts = alerts.filter(alert => {
    if (filter === 'unresolved') return !alert.resolved;
    if (filter === 'resolved') return alert.resolved;
    return true;
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Bell className="w-8 h-8 text-indigo-500 animate-pulse" />
      </div>
    );
  }

  return (
    <div className="p-6 md:p-8 gradient-mesh min-h-full" data-testid="alerts-page">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold tracking-tight text-slate-900 mb-2" data-testid="alerts-title">Alerts</h1>
          <p className="text-base text-slate-600">View and manage monitoring alerts</p>
        </div>

        {/* Filter Buttons */}
        <div className="flex gap-2 mb-6" data-testid="alert-filters">
          <Button
            variant={filter === 'all' ? 'default' : 'outline'}
            onClick={() => setFilter('all')}
            data-testid="filter-all-btn"
          >
            All Alerts
          </Button>
          <Button
            variant={filter === 'unresolved' ? 'default' : 'outline'}
            onClick={() => setFilter('unresolved')}
            data-testid="filter-unresolved-btn"
          >
            Unresolved
          </Button>
          <Button
            variant={filter === 'resolved' ? 'default' : 'outline'}
            onClick={() => setFilter('resolved')}
            data-testid="filter-resolved-btn"
          >
            Resolved
          </Button>
        </div>

        {/* Alerts List */}
        <div className="space-y-4">
          {filteredAlerts.length === 0 ? (
            <Card className="p-12 bg-white rounded-2xl border border-slate-100 shadow-sm text-center" data-testid="no-alerts-message">
              <Bell className="w-12 h-12 text-slate-400 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-slate-900 mb-2">No alerts found</h3>
              <p className="text-sm text-slate-600">All your websites are running smoothly!</p>
            </Card>
          ) : (
            filteredAlerts.map((alert, idx) => (
              <Card
                key={alert.alert_id}
                className={`p-6 bg-white rounded-2xl border shadow-sm transition-all ${
                  alert.resolved
                    ? 'border-slate-200 opacity-60'
                    : 'border-rose-200 hover:shadow-md'
                }`}
                data-testid={`alert-card-${idx}`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-start gap-4 flex-1">
                    <div className={`p-2 rounded-lg ${
                      alert.resolved ? 'bg-slate-100' : 'bg-rose-100'
                    }`}>
                      {alert.resolved ? (
                        <CheckCircle className="w-6 h-6 text-slate-600" strokeWidth={1.5} />
                      ) : (
                        <AlertTriangle className="w-6 h-6 text-rose-600" strokeWidth={1.5} />
                      )}
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <h3 className="text-lg font-semibold text-slate-900" data-testid={`alert-website-name-${idx}`}>{alert.website_name}</h3>
                        {alert.resolved && (
                          <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-slate-100 text-slate-600" data-testid={`alert-resolved-badge-${idx}`}>
                            Resolved
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-slate-700 mb-3" data-testid={`alert-message-${idx}`}>{alert.message}</p>
                      <p className="text-xs text-slate-500">
                        {new Date(alert.timestamp).toLocaleString()}
                      </p>
                    </div>
                  </div>
                  {!alert.resolved && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleResolve(alert.alert_id)}
                      className="ml-4"
                      data-testid={`resolve-alert-btn-${idx}`}
                    >
                      <CheckCircle className="w-4 h-4 mr-2" />
                      Resolve
                    </Button>
                  )}
                </div>
              </Card>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
