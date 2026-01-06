import React, { useState, useEffect } from 'react';
import { Bell, CheckCircle, AlertTriangle, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { toast } from 'sonner';
import { useNavigate } from 'react-router-dom';
import api from '@/lib/api';
import { AlertDetailsModal } from '@/components/AlertDetailsModal';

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

  const getSeverityColor = (severity) => {
    switch (severity) {
      case 'critical': return 'bg-red-100 text-red-700 border-red-300';
      case 'high': return 'bg-orange-100 text-orange-700 border-orange-300';
      case 'medium': return 'bg-amber-100 text-amber-700 border-amber-300';
      case 'low': return 'bg-yellow-100 text-yellow-700 border-yellow-300';
      default: return 'bg-slate-100 text-slate-700 border-slate-300';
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
                className={`p-6 bg-white rounded-2xl border shadow-sm transition-all cursor-pointer ${
                  alert.resolved
                    ? 'border-slate-200 opacity-60 hover:opacity-80'
                    : alert.severity === 'critical'
                    ? 'border-red-300 hover:shadow-lg hover:border-red-400'
                    : alert.severity === 'high'
                    ? 'border-orange-300 hover:shadow-lg hover:border-orange-400'
                    : 'border-rose-200 hover:shadow-md hover:border-rose-300'
                }`}
                onClick={() => handleAlertClick(alert)}
                data-testid={`alert-card-${idx}`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-start gap-4 flex-1">
                    <div className={`p-2 rounded-lg ${
                      alert.resolved ? 'bg-slate-100' : 
                      alert.severity === 'critical' ? 'bg-red-100' :
                      alert.severity === 'high' ? 'bg-orange-100' : 'bg-rose-100'
                    }`}>
                      {alert.resolved ? (
                        <CheckCircle className="w-6 h-6 text-slate-600" strokeWidth={1.5} />
                      ) : (
                        <AlertTriangle className={`w-6 h-6 ${
                          alert.severity === 'critical' ? 'text-red-600' :
                          alert.severity === 'high' ? 'text-orange-600' : 'text-rose-600'
                        }`} strokeWidth={1.5} />
                      )}
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2 flex-wrap">
                        <h3 className="text-lg font-semibold text-slate-900" data-testid={`alert-website-name-${idx}`}>
                          {alert.website_name}
                        </h3>
                        {alert.severity && (
                          <span className={`px-2.5 py-0.5 text-xs font-bold rounded-full border ${getSeverityColor(alert.severity)}`}>
                            {alert.severity.toUpperCase()}
                          </span>
                        )}
                        {alert.resolved && (
                          <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-slate-100 text-slate-600" data-testid={`alert-resolved-badge-${idx}`}>
                            Resolved
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-slate-700 mb-3" data-testid={`alert-message-${idx}`}>{alert.message}</p>
                      <div className="flex items-center gap-4 text-xs text-slate-500 flex-wrap">
                        <span>{new Date(alert.timestamp).toLocaleString()}</span>
                        {alert.failed_checks && alert.failed_checks.length > 0 && (
                          <span className="flex items-center gap-1">
                            <AlertCircle className="w-3 h-3" />
                            {alert.failed_checks.length} failed check{alert.failed_checks.length > 1 ? 's' : ''}
                          </span>
                        )}
                        {alert.error_categories && alert.error_categories.length > 0 && (
                          <span className="flex items-center gap-1">
                            {alert.error_categories.map((cat, i) => (
                              <span key={i} className="px-2 py-0.5 bg-slate-100 rounded text-xs font-medium">
                                {cat}
                              </span>
                            ))}
                          </span>
                        )}
                        {alert.remediation_suggestions && alert.remediation_suggestions.length > 0 && (
                          <span className="text-emerald-600 font-semibold flex items-center gap-1">
                            💡 {alert.remediation_suggestions.length} solution{alert.remediation_suggestions.length > 1 ? 's' : ''} available
                          </span>
                        )}
                        <span className="text-indigo-600 hover:text-indigo-700 font-medium">
                          Click for AI analysis →
                        </span>
                      </div>
                    </div>
                  </div>
                  {!alert.resolved && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleResolve(alert.alert_id);
                      }}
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

        {/* Use Advanced Alert Details Modal */}
        <AlertDetailsModal
          alert={selectedAlert}
          isOpen={isAlertDialogOpen}
          onClose={() => setIsAlertDialogOpen(false)}
          onResolve={handleResolve}
        />
      </div>
    </div>
  );
}
