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
                    : 'border-rose-200 hover:shadow-md hover:border-rose-300'
                }`}
                onClick={() => handleAlertClick(alert)}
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
                      <div className="flex items-center gap-4 text-xs text-slate-500">
                        <span>{new Date(alert.timestamp).toLocaleString()}</span>
                        {alert.failed_checks && alert.failed_checks.length > 0 && (
                          <span className="flex items-center gap-1">
                            <AlertCircle className="w-3 h-3" />
                            {alert.failed_checks.length} failed check{alert.failed_checks.length > 1 ? 's' : ''}
                          </span>
                        )}
                        <span className="text-indigo-600 hover:text-indigo-700 font-medium">
                          Click for details →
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

        {/* Alert Details Dialog */}
        <Dialog open={isAlertDialogOpen} onOpenChange={setIsAlertDialogOpen}>
          <DialogContent className="max-w-5xl max-h-[85vh] overflow-hidden flex flex-col" data-testid="alert-details-dialog">
            <DialogHeader>
              <div className="flex items-center justify-between">
                <DialogTitle className="flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5 text-rose-600" />
                  Alert Details
                </DialogTitle>
                <Button 
                  variant="ghost" 
                  size="icon" 
                  onClick={() => setIsAlertDialogOpen(false)}
                  data-testid="close-alert-dialog-btn"
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            </DialogHeader>
            
            {selectedAlert && (
              <div className="overflow-y-auto space-y-4 pr-2">
                {/* Alert Info */}
                <div className="bg-slate-50 p-4 rounded-lg border border-slate-200">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-sm text-slate-500 font-medium mb-1">Website</p>
                      <div className="flex items-center gap-2">
                        <p className="text-base font-semibold text-slate-900">{selectedAlert.website_name}</p>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-6 px-2"
                          onClick={() => {
                            navigate(`/websites/${selectedAlert.website_id}`);
                            setIsAlertDialogOpen(false);
                          }}
                          data-testid="view-website-btn"
                        >
                          <ExternalLink className="w-3 h-3" />
                        </Button>
                      </div>
                      {selectedAlert.website_url && (
                        <p className="text-xs text-slate-600 mt-1">{selectedAlert.website_url}</p>
                      )}
                    </div>
                    <div>
                      <p className="text-sm text-slate-500 font-medium mb-1">Alert Time</p>
                      <p className="text-base text-slate-900">{new Date(selectedAlert.timestamp).toLocaleString()}</p>
                    </div>
                    <div>
                      <p className="text-sm text-slate-500 font-medium mb-1">Status</p>
                      <span className={`inline-flex px-2.5 py-0.5 text-xs font-semibold rounded-full ${
                        selectedAlert.resolved ? 'bg-slate-100 text-slate-600' : 'bg-rose-100 text-rose-700'
                      }`}>
                        {selectedAlert.resolved ? 'Resolved' : 'Active'}
                      </span>
                    </div>
                    <div>
                      <p className="text-sm text-slate-500 font-medium mb-1">Alert ID</p>
                      <p className="text-xs text-slate-900 font-mono">{selectedAlert.alert_id}</p>
                    </div>
                  </div>
                </div>

                {/* Summary */}
                <div>
                  <h4 className="text-sm font-semibold text-slate-900 mb-2">Alert Summary</h4>
                  <div className="bg-rose-50 p-4 rounded-lg border border-rose-200">
                    <p className="text-sm text-rose-900">{selectedAlert.message}</p>
                  </div>
                </div>

                {/* Failed Checks Details */}
                {selectedAlert.failed_checks && selectedAlert.failed_checks.length > 0 && (
                  <div>
                    <h4 className="text-sm font-semibold text-slate-900 mb-3">Failed Checks ({selectedAlert.failed_checks.length})</h4>
                    <div className="space-y-3">
                      {selectedAlert.failed_checks.map((check, checkIdx) => (
                        <div key={checkIdx} className="bg-white border border-slate-200 rounded-lg p-4">
                          <div className="flex items-start justify-between mb-3">
                            <div className="flex items-center gap-3">
                              <span className={`px-2.5 py-1 text-xs font-semibold rounded-full border ${getStatusColor(check.status)}`}>
                                {check.status}
                              </span>
                              <div>
                                <p className="text-sm font-semibold text-slate-900">
                                  {check.check_type.toUpperCase().replace('_', ' ')}
                                </p>
                                <p className="text-xs text-slate-500">
                                  {new Date(check.timestamp).toLocaleString()}
                                </p>
                              </div>
                            </div>
                            {check.response_time && (
                              <p className="text-sm font-semibold text-slate-900">{check.response_time.toFixed(0)} ms</p>
                            )}
                          </div>

                          {/* Error Details */}
                          {check.details?.error && (
                            <div className="space-y-3 mt-3 pt-3 border-t border-slate-200">
                              {/* Error Type */}
                              {check.details.error_type && (
                                <div>
                                  <p className="text-xs font-semibold text-slate-700 mb-1">Error Type</p>
                                  <div className="bg-rose-50 p-2 rounded border border-rose-200">
                                    <code className="text-xs text-rose-700 font-mono">{check.details.error_type}</code>
                                  </div>
                                </div>
                              )}

                              {/* Error Message */}
                              <div>
                                <p className="text-xs font-semibold text-slate-700 mb-1">Error Message</p>
                                <div className="bg-rose-50 p-3 rounded border border-rose-200">
                                  <p className="text-xs text-rose-900 font-mono whitespace-pre-wrap break-words">
                                    {check.details.error}
                                  </p>
                                </div>
                              </div>

                              {/* Stack Trace */}
                              {check.details.error_details && (
                                <div>
                                  <p className="text-xs font-semibold text-slate-700 mb-1">Stack Trace</p>
                                  <div className="bg-slate-900 p-3 rounded border border-slate-700 overflow-x-auto max-h-48 overflow-y-auto">
                                    <pre className="text-xs text-slate-200 font-mono whitespace-pre-wrap break-words">
                                      {check.details.error_details}
                                    </pre>
                                  </div>
                                </div>
                              )}

                              {/* Troubleshooting Tips */}
                              <div>
                                <p className="text-xs font-semibold text-slate-700 mb-1">Troubleshooting Tips</p>
                                <div className="bg-amber-50 p-3 rounded border border-amber-200">
                                  <ul className="text-xs text-amber-900 list-disc list-inside space-y-1">
                                    {check.details.error_type === 'TimeoutError' && (
                                      <>
                                        <li>Website took too long to respond (timeout exceeded)</li>
                                        <li>Check if server is experiencing high load</li>
                                      </>
                                    )}
                                    {check.details.error_type === 'ConnectTimeout' && (
                                      <>
                                        <li>Unable to establish connection to server</li>
                                        <li>Verify website is accessible and not down</li>
                                      </>
                                    )}
                                    {check.details.error_type === 'ConnectError' && (
                                      <>
                                        <li>Connection failed - website may be down or unreachable</li>
                                        <li>Check DNS settings and firewall configuration</li>
                                      </>
                                    )}
                                    {check.details.error_type === 'SSLError' && (
                                      <>
                                        <li>SSL certificate issue detected</li>
                                        <li>Verify certificate is valid and not expired</li>
                                      </>
                                    )}
                                    <li>Review error details and stack trace above</li>
                                    <li>Contact system administrator if issue persists</li>
                                  </ul>
                                </div>
                              </div>
                            </div>
                          )}

                          {/* SEO Issues */}
                          {check.check_type === 'seo' && check.details?.issues && check.details.issues.length > 0 && (
                            <div className="mt-3 pt-3 border-t border-slate-200">
                              <p className="text-xs font-semibold text-slate-700 mb-2">SEO Issues Found</p>
                              <ul className="text-xs text-slate-700 list-disc list-inside space-y-1 bg-amber-50 p-3 rounded border border-amber-200">
                                {check.details.issues.map((issue, issueIdx) => (
                                  <li key={issueIdx}>{issue}</li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Resolution Action */}
                {!selectedAlert.resolved && (
                  <div className="pt-4 border-t border-slate-200">
                    <Button
                      onClick={() => {
                        handleResolve(selectedAlert.alert_id);
                        setIsAlertDialogOpen(false);
                      }}
                      className="w-full bg-emerald-500 hover:bg-emerald-600"
                      data-testid="resolve-alert-modal-btn"
                    >
                      <CheckCircle className="w-4 h-4 mr-2" />
                      Mark as Resolved
                    </Button>
                  </div>
                )}
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
